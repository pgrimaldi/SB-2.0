using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Security;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>Impostazioni › Configura mappa: reticolo, sfondo, icone; più i cataloghi di icone ed elementi spiaggia.</summary>
public sealed class MapSettingsService
{
	private readonly IMapRepository _map;
	private readonly IMediaAssetRepository _media;
	private readonly IPropertyFileStorage _images;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly MapProjection _projection;
	private readonly SaveMapSettingsRequestValidator _validator;
	private readonly UpdateMapBackgroundRequestValidator _backgroundValidator;
	private readonly UpdateMapConfigurationRequestValidator _configurationValidator;

	public MapSettingsService(
		IMapRepository map, IMediaAssetRepository media, IPropertyFileStorage images, IUnitOfWork unitOfWork, CurrentProperty property, ICurrentUser user,
		CatalogAudit audit, MapProjection projection, SaveMapSettingsRequestValidator validator,
		UpdateMapBackgroundRequestValidator backgroundValidator, UpdateMapConfigurationRequestValidator configurationValidator)
	{
		_backgroundValidator = backgroundValidator;
		_configurationValidator = configurationValidator;
		_map = map;
		_media = media;
		_images = images;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_projection = projection;
		_validator = validator;
	}

	public async Task<MapDto> GetMapAsync(CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		return await _projection.MapAsync(propertyId, await _map.FindLayoutAsync(propertyId, ct), await _map.ListSpotsAsync(propertyId, ct), ct);
	}

	public async Task<MapSettingsDto> GetSettingsAsync(CancellationToken ct = default)
		=> await _projection.SettingsAsync(await _map.FindLayoutAsync(await _property.IdAsync(ct), ct), ct);

	/// <summary>
	/// Reticolo, inclinazione, colore e sfondo del catalogo. Controllo della versione e scrittura stanno sotto il lock
	/// dello stabilimento: di due salvataggi con la stessa versione passa solo il primo, anche sulla mappa mai salvata.
	/// </summary>
	/// <param name="expectedVersion"><see cref="MapSettingsDto.ConfigurationVersion"/> letta.</param>
	public async Task<MapSettingsDto> SaveSettingsAsync(SaveMapSettingsRequest request, string expectedVersion, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var propertyId = await _property.IdAsync(ct);
		await using var tx = await _unitOfWork.BeginTransactionAsync(ct);
		var layout = await LockedLayoutAsync(propertyId, expectedVersion, MapProjection.ConfigurationVersion, ct);
		await EnsureSpotsInsideAsync(propertyId, request.Rows, request.Columns, ct);

		layout.SetGrid(request.Rows, request.Columns, request.TiltDegrees);
		layout.SetResetMode(request.ResetDeletesBookings);
		if (request.BackgroundIconId is { } backgroundId)
			layout.SetBackground((await IconAsync(backgroundId, MapIconCategoryCode.Template, null, ct)).MediaAssetId, false, request.BackgroundColor);
		else
			layout.SetBackground(layout.IsCustomTemplate ? layout.TemplateAssetId : null, layout.IsCustomTemplate, request.BackgroundColor);

		await _unitOfWork.SaveChangesAsync(ct);
		await tx.CommitAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.MapSettingsUpdated, new Dictionary<string, object?>
		{
			["rows"] = request.Rows,
			["columns"] = request.Columns,
			["tiltDegrees"] = request.TiltDegrees,
			["resetDeletesBookings"] = request.ResetDeletesBookings,
		}, ct);
		return await ReloadedSettingsAsync(propertyId, ct);
	}

	/// <summary>
	/// Sfondo scelto per nome fra quelli del catalogo: quello caricato dal gestore, se c'era, non si usa più. Reticolo,
	/// colore e icone non cambiano. Controllo della versione dello sfondo e scrittura stanno sotto il lock dello
	/// stabilimento.
	/// </summary>
	/// <param name="expectedVersion"><see cref="MapSettingsDto.BackgroundVersion"/> letta; null se manca <c>If-Match</c>.</param>
	/// <returns>La nuova versione dello sfondo.</returns>
	public async Task<string> UpdateBackgroundAsync(UpdateMapBackgroundRequest request, string? expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_backgroundValidator.EnsureValid(request);
		var required = RequiredVersion(expectedVersion);
		var name = request.BackgroundName!.Trim();

		await using var tx = await _unitOfWork.BeginTransactionAsync(ct);
		var layout = await LockedLayoutAsync(propertyId, required, MapProjection.BackgroundVersion, ct);
		var icon = (await NamedIconsAsync([name], ct))[name];
		layout.SetBackground(icon.MediaAssetId, false, layout.BackgroundColor);

		await _unitOfWork.SaveChangesAsync(ct);
		await tx.CommitAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.MapBackgroundUpdated, new Dictionary<string, object?> { ["name"] = name }, ct);
		return MapProjection.BackgroundVersion(layout);
	}

	/// <summary>
	/// Riquadro «Imposta reticolo» in una transazione: reticolo, inclinazione e tutte le icone per nome (null toglie
	/// l'icona scelta). Sfondo, colore e modo di reimpostazione non cambiano.
	/// </summary>
	/// <param name="expectedVersion"><see cref="MapSettingsDto.ConfigurationVersion"/> letta; null se manca <c>If-Match</c>.</param>
	/// <returns>La nuova versione della configurazione.</returns>
	public async Task<string> UpdateConfigurationAsync(UpdateMapConfigurationRequest request, string? expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_configurationValidator.EnsureValid(request);
		var required = RequiredVersion(expectedVersion);
		var rows = (short)request.RowQuantity!.Value;
		var columns = (short)request.MaxRowItemQuantity!.Value;
		var tilt = (short)request.TiltDegrees!.Value;
		var umbrella = request.UmbrellaIcons!;
		var articles = request.CustomArticleIcons!;

		await using var tx = await _unitOfWork.BeginTransactionAsync(ct);
		var layout = await LockedLayoutAsync(propertyId, required, MapProjection.ConfigurationVersion, ct);
		await EnsureSpotsInsideAsync(propertyId, rows, columns, ct);

		var names = new[] { umbrella.FreeIcon, umbrella.OccupiedIcon }
			.Concat(articles.SelectMany(a => new[] { a.FreeIcon, a.OccupiedIcon }))
			.Select(MapIconCodes.Normalize).OfType<string>().Distinct().ToList();
		var icons = await NamedIconsAsync(names, ct);
		long? Asset(string? name) => MapIconCodes.Normalize(name) is { } code ? icons[code].MediaAssetId : null;

		layout.SetGrid(rows, columns, tilt);
		layout.SetUmbrellaIcons(Asset(umbrella.FreeIcon), Asset(umbrella.OccupiedIcon));
		foreach (var article in articles)
		{
			layout.SetSpecialIcon(article.Variant, MapIconState.Free, Asset(article.FreeIcon));
			layout.SetSpecialIcon(article.Variant, MapIconState.Occupied, Asset(article.OccupiedIcon));
		}

		await _unitOfWork.SaveChangesAsync(ct);
		await tx.CommitAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.MapSettingsUpdated, new Dictionary<string, object?>
		{
			["rows"] = rows,
			["columns"] = columns,
			["tiltDegrees"] = tilt,
		}, ct);
		await RecordAsync(AuditActionCodes.Catalog.MapIconsUpdated, new Dictionary<string, object?> { ["article"] = "all" }, ct);
		return MapProjection.ConfigurationVersion(layout);
	}

	/// <summary>Sfondo caricato dal gestore: sostituisce quello del catalogo.</summary>
	public async Task<MapSettingsDto> UploadBackgroundAsync(string fileName, string contentType, long length, Stream content, CancellationToken ct = default)
	{
		UploadRules.EnsureImage(contentType, length, CatalogErrors.MapInvalidImage);

		var propertyId = await _property.IdAsync(ct);
		var layout = await LayoutAsync(propertyId, ct);
		var stored = await _images.SaveAsync(fileName, content, contentType, ct);
		var asset = MediaAsset.Upload(stored.Ref, MediaKind.Photo, stored.Sha256, stored.ByteSize, stored.ContentType, propertyId);
		_media.Add(asset);
		await _unitOfWork.SaveChangesAsync(ct);

		layout.SetBackground(asset.Id, true, layout.BackgroundColor);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.MapBackgroundUpdated, new Dictionary<string, object?> { ["custom"] = true }, ct);
		return await _projection.SettingsAsync(layout, ct);
	}

	public async Task<MapSettingsDto> RemoveBackgroundAsync(CancellationToken ct = default)
	{
		var layout = await LayoutAsync(await _property.IdAsync(ct), ct);
		layout.SetBackground(null, false, layout.BackgroundColor);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.MapBackgroundUpdated, new Dictionary<string, object?> { ["removed"] = true }, ct);
		return await _projection.SettingsAsync(layout, ct);
	}

	/// <param name="expectedVersion"><see cref="MapSettingsDto.ConfigurationVersion"/> letta; null = nessun controllo.</param>
	public async Task<MapSettingsDto> SaveUmbrellaIconsAsync(SaveMapIconPairRequest request, string? expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		await using var tx = await _unitOfWork.BeginTransactionAsync(ct);
		var layout = await LockedLayoutAsync(propertyId, expectedVersion, MapProjection.ConfigurationVersion, ct);
		var (free, occupied) = await PairAsync(request, ct);
		layout.SetUmbrellaIcons(free, occupied);
		return await SaveIconsAsync(layout, tx, "umbrella", ct);
	}

	/// <param name="expectedVersion"><see cref="MapSettingsDto.ConfigurationVersion"/> letta; null = nessun controllo.</param>
	public async Task<MapSettingsDto> SaveCustomArticleIconsAsync(short variant, SaveMapIconPairRequest request, string? expectedVersion, CancellationToken ct = default)
	{
		if (variant is < 1 or > MapLayoutSpecialIcon.MaxVariant)
			throw DomainException.NotFound(CatalogErrors.MapIconNotFound);
		var propertyId = await _property.IdAsync(ct);
		await using var tx = await _unitOfWork.BeginTransactionAsync(ct);
		var layout = await LockedLayoutAsync(propertyId, expectedVersion, MapProjection.ConfigurationVersion, ct);
		var (free, occupied) = await PairAsync(request, ct);
		layout.SetSpecialIcon(variant, MapIconState.Free, free);
		layout.SetSpecialIcon(variant, MapIconState.Occupied, occupied);
		return await SaveIconsAsync(layout, tx, $"custom_article{variant}", ct);
	}

	/// <param name="category">Codice della categoria (template, umbrella…); null = tutte.</param>
	public async Task<IReadOnlyList<MapIconDto>> ListIconsAsync(string? category, CancellationToken ct = default)
	{
		MapIconCategoryCode? code = null;
		if (!string.IsNullOrEmpty(category))
			code = Codes.TryParse<MapIconCategoryCode>(category, out var parsed) ? parsed : throw DomainException.BadRequest(ValidationErrorCodes.Invalid);
		var icons = await _map.ListIconsAsync(code, ct);
		var refs = await _media.FindRefsAsync(icons.Select(i => i.MediaAssetId).Distinct().ToList(), ct);
		return icons.Select(i => new MapIconDto(
				i.PublicId, Codes.Of(i.Category!.Code), Codes.Of(i.Type), i.Name, i.Code, _projection.Url(refs.GetValueOrDefault(i.MediaAssetId)), i.IsDefault))
			.ToList();
	}

	public async Task<IReadOnlyList<MapBeachElementDto>> ListBeachElementsAsync(CancellationToken ct = default)
	{
		var elements = await _map.ListBeachElementsAsync(true, ct);
		var refs = await _media.FindRefsAsync(elements.Where(e => e.MediaAssetId is not null).Select(e => e.MediaAssetId!.Value).ToList(), ct);
		return elements.Select(e => new MapBeachElementDto(
				e.PublicId, e.Code, e.Name, e.MediaAssetId is { } id ? _projection.Url(refs.GetValueOrDefault(id)) : null))
			.ToList();
	}

	/// <summary>Mappa dello stabilimento sotto lock, con il controllo della versione dei dati che il salvataggio scrive.</summary>
	/// <param name="version">Versione da confrontare: dello sfondo o della configurazione.</param>
	private async Task<MapLayout> LockedLayoutAsync(long propertyId, string? expectedVersion, Func<MapLayout?, string> version, CancellationToken ct)
	{
		await _map.LockPropertyAsync(propertyId, ct);
		var layout = await _map.FindLayoutAsync(propertyId, ct);
		if (expectedVersion is not null)
			VersionTag.EnsureMatches(version(layout), expectedVersion);
		if (layout is null)
		{
			layout = MapLayout.Create(propertyId, _user.UserId);
			_map.AddLayout(layout);
		}
		return layout;
	}

	private static string RequiredVersion(string? expectedVersion)
		=> expectedVersion ?? throw DomainException.PreconditionRequired(CommonErrorCodes.PreconditionRequired);

	/// <summary>Ridurre il reticolo non elimina postazioni: per quello ci sono l'eliminazione di righe e colonne.</summary>
	private async Task EnsureSpotsInsideAsync(long propertyId, short rows, short columns, CancellationToken ct)
	{
		var spots = await _map.ListSpotsAsync(propertyId, ct);
		if (spots.Any(s => s.GridRow + s.RowSpan - 1 > rows || s.GridColumn + s.ColumnSpan - 1 > columns))
			throw DomainException.Conflict(CatalogErrors.MapSpotsOutsideGrid, new Dictionary<string, object?>
			{
				["rows"] = spots.Max(s => s.GridRow + s.RowSpan - 1),
				["columns"] = spots.Max(s => s.GridColumn + s.ColumnSpan - 1),
			});
	}

	/// <summary>
	/// Voci del catalogo per nome. Lo stato della voce non conta: lo stesso nome vale come icona libera e occupata. Un
	/// nome valido senza voce vuol dire che le immagini del catalogo non sono state caricate in questo ambiente.
	/// </summary>
	private async Task<IReadOnlyDictionary<string, MapIcon>> NamedIconsAsync(IReadOnlyCollection<string> names, CancellationToken ct)
	{
		var icons = (await _map.ListIconsByCodeAsync(names, ct)).ToDictionary(i => i.Code!, StringComparer.Ordinal);
		var missing = names.FirstOrDefault(n => !icons.TryGetValue(n, out var icon) || icon.Category?.Code != MapIconCodes.CategoryOf(n));
		if (missing is not null)
			throw DomainException.Unprocessable(CatalogErrors.MapIconNotFound, new Dictionary<string, object?> { ["name"] = missing });
		return icons;
	}

	private async Task<MapSettingsDto> SaveIconsAsync(MapLayout layout, ICatalogTransaction tx, string article, CancellationToken ct)
	{
		await _unitOfWork.SaveChangesAsync(ct);
		await tx.CommitAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.MapIconsUpdated, new Dictionary<string, object?> { ["article"] = article }, ct);
		return await ReloadedSettingsAsync(layout.PropertyId, ct);
	}

	/// <summary>Impostazioni rilette dal database dopo il salvataggio, così le versioni sono quelle della prossima lettura.</summary>
	private async Task<MapSettingsDto> ReloadedSettingsAsync(long propertyId, CancellationToken ct)
	{
		_unitOfWork.ClearTracking();
		return await _projection.SettingsAsync(await _map.FindLayoutAsync(propertyId, ct), ct);
	}

	private async Task<(long? Free, long? Occupied)> PairAsync(SaveMapIconPairRequest request, CancellationToken ct)
	{
		long? free = request.FreeIconId is { } f ? (await IconAsync(f, MapIconCategoryCode.Umbrella, MapIconState.Free, ct)).MediaAssetId : null;
		long? occupied = request.OccupiedIconId is { } o ? (await IconAsync(o, MapIconCategoryCode.Umbrella, MapIconState.Occupied, ct)).MediaAssetId : null;
		return (free, occupied);
	}

	private async Task<MapIcon> IconAsync(Guid id, MapIconCategoryCode category, MapIconState? state, CancellationToken ct)
	{
		var icon = await _map.FindIconAsync(id, ct) ?? throw DomainException.NotFound(CatalogErrors.MapIconNotFound);
		if (icon.Category?.Code != category || (state is not null && icon.Type != state))
			throw DomainException.Unprocessable(CatalogErrors.MapIconNotAllowed, new Dictionary<string, object?>
			{
				["category"] = Codes.Of(category),
				["state"] = state is { } s ? Codes.Of(s) : null,
			});
		return icon;
	}

	private async Task<MapLayout> LayoutAsync(long propertyId, CancellationToken ct)
	{
		var layout = await _map.FindLayoutAsync(propertyId, ct);
		if (layout is null)
		{
			layout = MapLayout.Create(propertyId, _user.UserId);
			_map.AddLayout(layout);
		}
		return layout;
	}

	private Task RecordAsync(string actionCode, IReadOnlyDictionary<string, object?> metadata, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.Map, _property.PublicId, metadata, ct);
}
