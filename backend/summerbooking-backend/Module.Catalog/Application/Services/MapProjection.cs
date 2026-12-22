using BuildingBlocks.Application.Concurrency;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Module.Catalog.Domain.ValueObjects;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>Layout e postazioni nei DTO delle API: file come URL, riferimenti interni come id pubblici.</summary>
public sealed class MapProjection
{
	private readonly IMapRepository _map;
	private readonly IMediaAssetRepository _media;
	private readonly ISectorRepository _sectors;
	private readonly IMediaUrls _urls;

	public MapProjection(IMapRepository map, IMediaAssetRepository media, ISectorRepository sectors, IMediaUrls urls)
	{
		_map = map;
		_media = media;
		_sectors = sectors;
		_urls = urls;
	}

	public string? Url(MediaRef? reference) => _urls.Resolve(reference);

	public async Task<MapDto> MapAsync(long propertyId, MapLayout? layout, IReadOnlyList<MapSpot> spots, CancellationToken ct = default)
	{
		var sectors = (await _sectors.ListAsync(propertyId, ct)).OrderBy(s => s.SortOrder).ThenBy(s => s.Name).Select(SectorDto.FromEntity).ToList();
		var used = spots.Where(s => s.BeachElementId is not null).Select(s => s.BeachElementId!.Value).ToHashSet();
		var elements = used.Count == 0 ? [] : (await _map.ListBeachElementsAsync(false, ct)).Where(e => used.Contains(e.Id)).ToList();
		var refs = await _media.FindRefsAsync(elements.Where(e => e.MediaAssetId is not null).Select(e => e.MediaAssetId!.Value).ToList(), ct);
		return new MapDto(await SettingsAsync(layout, ct), await SpotsAsync(propertyId, spots, ct), sectors,
			elements.Select(e => new MapBeachElementDto(e.PublicId, e.Code, e.Name, e.MediaAssetId is { } id ? _urls.Resolve(refs.GetValueOrDefault(id)) : null)).ToList());
	}

	public async Task<MapSettingsDto> SettingsAsync(MapLayout? layout, CancellationToken ct = default)
	{
		var specialIcons = layout?.SpecialIcons.ToList() ?? [];
		var assetIds = new[] { layout?.TemplateAssetId, layout?.UmbrellaFreeAssetId, layout?.UmbrellaOccupiedAssetId }
			.Where(id => id is not null).Select(id => id!.Value)
			.Concat(specialIcons.Select(i => i.MediaAssetId))
			.Distinct().ToList();

		var defaults = await _map.ListDefaultIconsAsync(ct);
		var refs = await _media.FindRefsAsync(assetIds.Concat(defaults.Select(d => d.MediaAssetId)).Distinct().ToList(), ct);
		// Più voci con la stessa immagine: vale quella con il nome, perché il gestionale riconosce sfondi e icone dal nome.
		var iconsByAsset = (await _map.ListIconsByAssetAsync(assetIds, ct))
			.GroupBy(i => i.MediaAssetId).ToDictionary(g => g.Key, g => g.OrderBy(i => i.Code is null).ThenBy(i => i.Id).First());

		MapIconRefDto Slot(long? assetId, MapIconState state)
		{
			if (assetId is { } id)
			{
				// Un'icona scelta senza nome non è mai «nessuna icona»: il gestionale la mostra come icona da sostituire.
				var icon = iconsByAsset.GetValueOrDefault(id);
				var name = icon?.Code;
				return new MapIconRefDto(icon?.PublicId, name, _urls.Resolve(refs.GetValueOrDefault(id)), name is not null && icon!.IsDefault);
			}
			var fallback = defaults.FirstOrDefault(d => d.Category?.Code == MapIconCategoryCode.Umbrella && d.Type == state);
			return new MapIconRefDto(fallback?.PublicId, null, fallback is null ? null : _urls.Resolve(refs.GetValueOrDefault(fallback.MediaAssetId)), true);
		}

		MapIconPairDto Pair(long? free, long? occupied) => new(Slot(free, MapIconState.Free), Slot(occupied, MapIconState.Occupied));

		var customArticles = Enumerable.Range(1, MapLayoutSpecialIcon.MaxVariant).Select(v => (short)v)
			.Select(v => new CustomArticleIconsDto(v, Pair(
				specialIcons.FirstOrDefault(i => i.Variant == v && i.State == MapIconState.Free)?.MediaAssetId,
				specialIcons.FirstOrDefault(i => i.Variant == v && i.State == MapIconState.Occupied)?.MediaAssetId)))
			.ToList();

		MapBackgroundDto? background = null;
		if (layout?.TemplateAssetId is { } templateId)
		{
			var icon = layout.IsCustomTemplate ? null : iconsByAsset.GetValueOrDefault(templateId);
			background = new MapBackgroundDto(icon?.PublicId, icon?.Code, _urls.Resolve(refs.GetValueOrDefault(templateId)), layout.IsCustomTemplate);
		}

		return new MapSettingsDto(
			layout?.GridRows ?? 0, layout?.GridColumns ?? 0, layout?.TiltDegrees ?? 0, layout?.BackgroundColor, background,
			new MapIconsDto(Pair(layout?.UmbrellaFreeAssetId, layout?.UmbrellaOccupiedAssetId), customArticles),
			layout?.ResetDeletesBookings ?? false, BackgroundVersion(layout), ConfigurationVersion(layout));
	}

	/// <summary>Versione dell'immagine di sfondo. Una mappa mai salvata (o eliminata) ha quella di una mappa vuota.</summary>
	public static string BackgroundVersion(MapLayout? layout)
		=> VersionTag.FromHash(new { layout?.TemplateAssetId, IsCustom = layout?.IsCustomTemplate ?? false });

	/// <summary>Versione di reticolo, inclinazione, colore, modo di reimpostazione e icone, con le icone in ordine fisso.</summary>
	public static string ConfigurationVersion(MapLayout? layout)
		=> VersionTag.FromHash(new
		{
			Rows = layout?.GridRows ?? 0,
			Columns = layout?.GridColumns ?? 0,
			Tilt = layout?.TiltDegrees ?? 0,
			layout?.BackgroundColor,
			Reset = layout?.ResetDeletesBookings ?? false,
			layout?.UmbrellaFreeAssetId,
			layout?.UmbrellaOccupiedAssetId,
			Special = (layout?.SpecialIcons ?? []).OrderBy(i => i.Variant).ThenBy(i => i.State)
				.Select(i => new[] { i.Variant, (long)i.State, i.MediaAssetId }).ToList(),
		});

	public async Task<IReadOnlyList<MapSpotDto>> SpotsAsync(long propertyId, IReadOnlyList<MapSpot> spots, CancellationToken ct = default)
	{
		var sectors = (await _sectors.ListAsync(propertyId, ct)).ToDictionary(s => s.Id, s => (Guid?)s.PublicId);
		var elements = spots.Any(s => s.IsBeachElement)
			? (await _map.ListBeachElementsAsync(false, ct)).ToDictionary(e => e.Id, e => (Guid?)e.PublicId)
			: [];

		return spots
			.OrderBy(s => s.GridRow).ThenBy(s => s.GridColumn)
			.Select(s => new MapSpotDto(
				s.PublicId, s.GridRow ?? 0, s.GridColumn ?? 0, s.RowSpan, s.ColumnSpan, Codes.Of(s.SpotType), s.Label,
				s.SectorId is { } sectorId ? sectors.GetValueOrDefault(sectorId) : null, s.IsArea, s.AreaSeatCount, s.IsAgreementOnly,
				s.RotationDegrees, s.OffsetX, s.OffsetY,
				s.BeachElementId is { } elementId ? elements.GetValueOrDefault(elementId) : null,
				SpotVersion(s)))
			.ToList();
	}

	/// <summary>
	/// Versione di una postazione: hash dei soli dati che la modifica scrive. Il numero di riga di PostgreSQL non va bene,
	/// perché cambia anche con rotazione, spostamento e scorrimento di righe e colonne, che il pannello non salva.
	/// </summary>
	public static string SpotVersion(MapSpot spot)
		=> VersionTag.FromHash(new
		{
			Type = (int)spot.SpotType,
			spot.Label,
			spot.SectorId,
			spot.IsArea,
			spot.AreaSeatCount,
			spot.IsAgreementOnly,
			spot.BeachElementId,
		});
}
