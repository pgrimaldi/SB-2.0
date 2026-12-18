using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Text;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>Impostazioni › Opzioni prenotazioni online: postazioni, servizi, limiti di soggiorno e legenda della mappa online.</summary>
public sealed class OnlineSettingsService
{
	private readonly IOnlineSettingsRepository _repository;
	private readonly ISectorRepository _sectors;
	private readonly IMapRepository _map;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly CatalogAudit _audit;
	private readonly CatalogMedia _media;
	private readonly SaveServiceOnlineSettingsRequestValidator _serviceValidator;
	private readonly SaveStayLimitRequestValidator _limitValidator;
	private readonly SaveLegendRequestValidator _legendValidator;
	private readonly SaveOnlineSettingsPageRequestValidator _pageValidator;
	private readonly IRichTextSanitizer _html;

	public OnlineSettingsService(
		IOnlineSettingsRepository repository, ISectorRepository sectors, IMapRepository map, IUnitOfWork unitOfWork, CurrentProperty property,
		CatalogAudit audit, CatalogMedia media, SaveServiceOnlineSettingsRequestValidator serviceValidator,
		SaveStayLimitRequestValidator limitValidator, SaveLegendRequestValidator legendValidator, SaveOnlineSettingsPageRequestValidator pageValidator,
		IRichTextSanitizer html)
	{
		_pageValidator = pageValidator;
		_html = html;
		_repository = repository;
		_sectors = sectors;
		_map = map;
		_unitOfWork = unitOfWork;
		_property = property;
		_audit = audit;
		_media = media;
		_serviceValidator = serviceValidator;
		_limitValidator = limitValidator;
		_legendValidator = legendValidator;
	}

	public async Task<OnlineSettingsDto> GetAsync(CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		return await ToDtoAsync(propertyId, await _repository.FindAsync(propertyId, ct), ct);
	}

	/// <summary>Opzioni dei servizi senza versione (snapshot di configurazione).</summary>
	public async Task<ServiceOnlineSettingsDto> GetServicesAsync(CancellationToken ct = default)
		=> ToDto(await _repository.FindServiceSettingsAsync(await _property.IdAsync(ct), ct));

	/// <summary>Versione delle opzioni dei servizi mai salvate: il primo salvataggio la rimanda e crea la riga.</summary>
	public const string UnsavedServicesVersion = "0";

	/// <summary>Popup delle opzioni dei servizi, con la versione.</summary>
	public async Task<ServiceOnlineSettingsPageDto> GetServicesPageAsync(CancellationToken ct = default)
		=> ToPageDto(await _repository.FindServiceSettingsAsync(await _property.IdAsync(ct), ct));

	/// <summary>
	/// Salvataggio con il controllo di versione: il token della riga e l'indice unico per stabilimento fanno sì che di due
	/// salvataggi con la stessa versione uno solo riesca, anche il primo in assoluto.
	/// </summary>
	public async Task<ServiceOnlineSettingsPageDto> SaveServicesAsync(SaveServiceOnlineSettingsRequest r, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_serviceValidator.EnsureValid(r);
		var settings = await _repository.FindServiceSettingsAsync(propertyId, ct);
		VersionTag.EnsureMatches(ToPageDto(settings).Version, expectedVersion);
		if (settings is null)
		{
			settings = ServiceBookingSettings.Create(propertyId);
			_repository.AddServiceSettings(settings);
		}
		Codes.TryParse<SurchargeType>(r.SurchargeType, out var surcharge);
		settings.Update(new ServiceBookingSettingsData(
			r.IsEnabled, surcharge, r.SurchargeValue, r.RequiresManualConfirmation, _html.Sanitize(Clean(r.SectionTitle)), _html.Sanitize(Clean(r.UsefulInfo)),
			PaymentMethods(r.PaymentMethods)));
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.ServiceOnlineSettingsUpdated, new Dictionary<string, object?> { ["isEnabled"] = r.IsEnabled }, ct);
		return ToPageDto(settings);
	}

	// ----- Pannello «Opzioni prenotazioni online»: opzioni, limiti e legenda insieme -----

	public async Task<OnlineSettingsPageDto> GetPageAsync(CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		return await PageAsync(propertyId, await _repository.FindAsync(propertyId, ct), await _repository.ListLegendAsync(propertyId, ct), ct);
	}

	/// <summary>
	/// Salva opzioni, postazioni, periodi, limiti e legenda in una transazione sola, con la versione di tutto il pannello.
	/// I limiti e le voci rimandati con il loro id si aggiornano, quelli nuovi si creano, quelli mancanti si eliminano.
	/// </summary>
	public async Task<OnlineSettingsPageDto> SavePageAsync(SaveOnlineSettingsPageRequest r, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_pageValidator.EnsureValid(r);
		bool limitsChanged, legendChanged;
		short settingsDepositPercent;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			await _repository.DeferOverlapConstraintsAsync(ct);
			var current = await _repository.FindAsync(propertyId, ct);
			var legend = await _repository.ListLegendAsync(propertyId, ct);
			VersionTag.EnsureMatches((await PageAsync(propertyId, current, legend, ct)).Version, expectedVersion);

			var limits = r.StayLimits!.Select(i => i!).ToList();
			var sectors = (await _sectors.ListAsync(propertyId, ct)).ToDictionary(s => s.PublicId);
			if (limits.Any(l => !sectors.ContainsKey(l.SectorId!.Value)))
				throw DomainException.NotFound(CatalogErrors.SectorNotFound);
			var savedLimits = (current?.StayLimits ?? []).ToDictionary(l => l.PublicId);
			if (limits.Any(l => l.Id is { } id && !savedLimits.ContainsKey(id)))
				throw DomainException.NotFound(CatalogErrors.StayLimitNotFound);
			var icons = await LegendAssetsAsync(r.Legend!.Select(i => i!).ToList(), legend, ct);
			var spotPublicIds = (r.AllowedSpotIds ?? []).Distinct().ToList();
			var spots = await _repository.FindSpotIdsAsync(propertyId, spotPublicIds, ct);
			var missing = spotPublicIds.Where(id => !spots.ContainsKey(id)).ToList();
			if (missing.Count > 0)
				throw DomainException.Unprocessable(CatalogErrors.MapSpotNotFound, new Dictionary<string, object?> { ["ids"] = missing });
			var overlap = limits.SelectMany((a, i) => limits.Skip(i + 1).Select(b => (a, b)))
				.Any(p => p.a.SectorId == p.b.SectorId && p.a.StartsOn <= p.b.EndsOn && p.b.StartsOn <= p.a.EndsOn);
			if (overlap)
				throw DomainException.Conflict(CatalogErrors.StayLimitOverlap);

			var settings = current ?? NewSettings(propertyId);
			if (settings.Id == 0)
				await _unitOfWork.SaveChangesAsync(ct);
			Codes.TryParse<SurchargeType>(r.SurchargeType, out var surcharge);
			Codes.TryParse<OnlineBookingScope>(r.Scope, out var scope);
			settings.Update(new OnlineBookingSettingsData(
				r.IsEnabled, r.IsMapPick, r.IsLocationRestricted, r.IsPeriodRestricted, surcharge, r.SurchargeValue, r.IsBlocked,
				r.RequiresManualConfirmation, r.AllowsSameDayBooking, r.AllowsHalfDay, r.MorningFrom, r.MorningTo, r.AfternoonFrom, r.AfternoonTo,
				r.AfternoonConversionTime, r.AllowsSeasonal, r.AllowsSharing, r.MaxSpotsPerBooking, r.MaxBookingsPerDay, r.BookingHorizonDays, scope,
				PaymentMethods(r.PaymentMethods), _html.Sanitize(Clean(r.UsefulInfo)), _html.Sanitize(Clean(r.GoodToKnow))));
			settings.SetOnlineBookingBlock(OnlineBookingBlocks.Hours[r.OnlineBookingBlock!]);
			if (r.DepositPercent is { } deposit)
				settings.SetDepositPercent(deposit);
			settings.ReplaceLocations(spots.Values.ToList());
			settings.ClearPeriods();
			settings.AddPeriods((r.AllowedPeriods ?? []).OrderBy(p => p.StartsOn).Select(p => (p.StartsOn, p.EndsOn)));

			settingsDepositPercent = settings.DepositPercent;
			limitsChanged = ApplyStayLimits(settings, limits, savedLimits, sectors);
			legendChanged = ApplyLegend(propertyId, r.Legend!.Select(i => i!).ToList(), legend, icons);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}

		await RecordAsync(AuditActionCodes.Catalog.OnlineSettingsUpdated, new Dictionary<string, object?>
		{
			["isEnabled"] = r.IsEnabled,
			["isBlocked"] = r.IsBlocked,
			["paymentMethods"] = r.PaymentMethods,
			["depositPercent"] = settingsDepositPercent,
		}, ct);
		if (limitsChanged)
			await RecordAsync(AuditActionCodes.Catalog.StayLimitsUpdated, new Dictionary<string, object?> { ["limits"] = r.StayLimits!.Count }, ct);
		if (legendChanged)
			await RecordAsync(AuditActionCodes.Catalog.OnlineLegendUpdated, new Dictionary<string, object?> { ["items"] = r.Legend!.Count }, ct);
		_unitOfWork.ClearTracking();
		return await GetPageAsync(ct);
	}

	private OnlineBookingSettings NewSettings(long propertyId)
	{
		var settings = OnlineBookingSettings.Create(propertyId);
		_repository.Add(settings);
		return settings;
	}

	/// <summary>Limiti: si aggiornano quelli con id, si creano i nuovi, si eliminano quelli mancanti. True se qualcosa cambia.</summary>
	private static bool ApplyStayLimits(
		OnlineBookingSettings settings, IReadOnlyList<SaveStayLimitItem> items, IReadOnlyDictionary<Guid, OnlineStayLimit> saved,
		IReadOnlyDictionary<Guid, MapSector> sectors)
	{
		var changed = false;
		var kept = items.Where(i => i.Id is not null).Select(i => i.Id!.Value).ToHashSet();
		foreach (var removed in saved.Values.Where(l => !kept.Contains(l.PublicId)).ToList())
		{
			settings.StayLimits.Remove(removed);
			changed = true;
		}
		foreach (var item in items)
		{
			var sectorId = sectors[item.SectorId!.Value].Id;
			if (item.Id is { } id)
			{
				var limit = saved[id];
				if (limit.SectorId != sectorId || limit.StartsOn != item.StartsOn || limit.EndsOn != item.EndsOn || limit.MinDays != item.MinDays || limit.MaxDays != item.MaxDays)
				{
					limit.Update(sectorId, item.StartsOn!.Value, item.EndsOn!.Value, item.MinDays, item.MaxDays);
					changed = true;
				}
			}
			else
			{
				settings.StayLimits.Add(OnlineStayLimit.Create(settings.Id, sectorId, item.StartsOn!.Value, item.EndsOn!.Value, item.MinDays, item.MaxDays));
				changed = true;
			}
		}
		return changed;
	}

	/// <summary>
	/// File dell'icona di ogni voce: la stessa icona letta resta anche se non è più attiva; un'icona diversa deve essere
	/// attiva nel catalogo; senza id ma con un link, la voce tiene l'icona che ha.
	/// </summary>
	private async Task<IReadOnlyList<long?>> LegendAssetsAsync(IReadOnlyList<SaveLegendPageItem> items, IReadOnlyList<MapLegendItem> saved, CancellationToken ct)
	{
		var byId = saved.ToDictionary(i => i.PublicId);
		var currentIcons = await IconIdsAsync(saved, ct);
		var assets = new List<long?>();
		foreach (var item in items)
		{
			var existing = item.Id is { } id ? byId.GetValueOrDefault(id) : null;
			if (item.IconId is { } iconId)
			{
				if (existing?.IconAssetId is { } asset && currentIcons.GetValueOrDefault(asset) == iconId)
					assets.Add(asset);
				else
					assets.Add((await _map.FindIconAsync(iconId, ct) ?? throw DomainException.NotFound(CatalogErrors.MapIconNotFound)).MediaAssetId);
			}
			else
				assets.Add(item.IconUrl is not null ? existing?.IconAssetId : null);
		}
		return assets;
	}

	/// <summary>Legenda: le voci con il loro id si aggiornano, le nuove si creano, le mancanti si eliminano. True se qualcosa cambia.</summary>
	private bool ApplyLegend(long propertyId, IReadOnlyList<SaveLegendPageItem> items, IReadOnlyList<MapLegendItem> saved, IReadOnlyList<long?> assets)
	{
		var byId = saved.ToDictionary(i => i.PublicId);
		var kept = new HashSet<Guid>();
		var changed = false;
		var added = new List<MapLegendItem>();
		for (var i = 0; i < items.Count; i++)
		{
			var label = items[i].Label!.Trim();
			if (items[i].Id is { } id && byId.TryGetValue(id, out var existing) && kept.Add(id))
			{
				if (existing.Label != label || existing.IconAssetId != assets[i] || existing.SortOrder != i)
				{
					existing.Update(label, assets[i], (short)i);
					changed = true;
				}
			}
			else
			{
				added.Add(MapLegendItem.Create(propertyId, label, assets[i], (short)i));
				changed = true;
			}
		}
		var removed = saved.Where(s => !kept.Contains(s.PublicId)).ToList();
		if (removed.Count > 0)
		{
			_repository.RemoveLegend(removed);
			changed = true;
		}
		_repository.AddLegend(added);
		return changed;
	}

	/// <summary>Per ogni file d'icona, l'icona del catalogo che lo usa (quella attiva, se più d'una).</summary>
	private async Task<Dictionary<long, Guid>> IconIdsAsync(IReadOnlyList<MapLegendItem> items, CancellationToken ct)
	{
		var assetIds = items.Where(i => i.IconAssetId is not null).Select(i => i.IconAssetId!.Value).Distinct().ToList();
		return (await _map.ListIconsByAssetAsync(assetIds, ct)).GroupBy(i => i.MediaAssetId).ToDictionary(g => g.Key, g => g.First().PublicId);
	}

	/// <summary>
	/// Il pannello e la sua versione: copre quello che il salvataggio scrive. Non contano l'ordine di postazioni e metodi
	/// di pagamento, il link delle icone e la sospensione decisa dalla piattaforma.
	/// </summary>
	private async Task<OnlineSettingsPageDto> PageAsync(long propertyId, OnlineBookingSettings? s, IReadOnlyList<MapLegendItem> legend, CancellationToken ct)
	{
		var options = await ToDtoAsync(propertyId, s, ct);
		var limits = await ToDtoAsync(propertyId, s?.StayLimits ?? [], ct);
		var icons = await IconIdsAsync(legend, ct);
		var urls = await _media.UrlsAsync(legend.Select(i => i.IconAssetId), ct);
		var items = legend.OrderBy(i => i.SortOrder).ThenBy(i => i.Id)
			.Select(i => new LegendPageItemDto(i.PublicId, i.Label, i.IconAssetId is { } a && icons.TryGetValue(a, out var g) ? g : null, urls.UrlOf(i.IconAssetId)))
			.ToList();
		var slug = await _repository.FindSlugAsync(propertyId, ct);
		var page = new OnlineSettingsPageDto(
			options.IsEnabled, options.IsSuspendedByPlatform, slug, options.IsMapPick, options.IsLocationRestricted, options.AllowedSpotIds,
			options.IsPeriodRestricted, options.AllowedPeriods, options.SurchargeType, options.SurchargeValue, options.IsBlocked,
			options.OnlineBookingBlock, options.RequiresManualConfirmation, options.AllowsSameDayBooking, options.AllowsHalfDay, options.MorningFrom,
			options.MorningTo, options.AfternoonFrom, options.AfternoonTo, options.AfternoonConversionTime, options.AllowsSeasonal,
			options.AllowsSharing, options.MaxSpotsPerBooking, options.MaxBookingsPerDay, options.BookingHorizonDays, options.Scope,
			options.PaymentMethods, options.UsefulInfo, options.GoodToKnow, options.DepositPercent, limits, items, "");
		var hashed = page with
		{
			IsSuspendedByPlatform = false,
			Slug = null,
			AllowedSpotIds = page.AllowedSpotIds.Order().ToList(),
			PaymentMethods = page.PaymentMethods.Order(StringComparer.Ordinal).ToList(),
			Legend = items.Select(i => i with { IconUrl = null }).ToList(),
		};
		return page with { Version = VersionTag.FromHash(hashed) };
	}

	public async Task<IReadOnlyList<StayLimitDto>> ListStayLimitsAsync(CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		var settings = await _repository.FindAsync(propertyId, ct);
		return await ToDtoAsync(propertyId, settings?.StayLimits ?? [], ct);
	}

	public async Task<StayLimitDto> CreateStayLimitAsync(SaveStayLimitRequest r, CancellationToken ct = default)
	{
		_limitValidator.EnsureValid(r);
		var propertyId = await _property.IdAsync(ct);
		var settings = await SettingsAsync(propertyId, ct);
		if (settings.Id == 0)
			await _unitOfWork.SaveChangesAsync(ct);

		var sector = await SectorAsync(propertyId, r.SectorId, ct);
		EnsureNoOverlap(settings, sector.Id, r, null);
		var limit = OnlineStayLimit.Create(settings.Id, sector.Id, r.StartsOn, r.EndsOn, r.MinDays, r.MaxDays);
		settings.StayLimits.Add(limit);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordLimitAsync(limit, sector, ct);
		return new StayLimitDto(limit.PublicId, sector.PublicId, limit.StartsOn, limit.EndsOn, limit.MinDays, limit.MaxDays);
	}

	public async Task<StayLimitDto> UpdateStayLimitAsync(Guid id, SaveStayLimitRequest r, CancellationToken ct = default)
	{
		_limitValidator.EnsureValid(r);
		var propertyId = await _property.IdAsync(ct);
		var settings = await _repository.FindAsync(propertyId, ct);
		var limit = settings?.StayLimits.FirstOrDefault(l => l.PublicId == id) ?? throw DomainException.NotFound(CatalogErrors.StayLimitNotFound);

		var sector = await SectorAsync(propertyId, r.SectorId, ct);
		EnsureNoOverlap(settings!, sector.Id, r, limit.Id);
		limit.Update(sector.Id, r.StartsOn, r.EndsOn, r.MinDays, r.MaxDays);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordLimitAsync(limit, sector, ct);
		return new StayLimitDto(limit.PublicId, sector.PublicId, limit.StartsOn, limit.EndsOn, limit.MinDays, limit.MaxDays);
	}

	public async Task DeleteStayLimitAsync(Guid id, CancellationToken ct = default)
	{
		var settings = await _repository.FindAsync(await _property.IdAsync(ct), ct);
		var limit = settings?.StayLimits.FirstOrDefault(l => l.PublicId == id) ?? throw DomainException.NotFound(CatalogErrors.StayLimitNotFound);
		settings!.StayLimits.Remove(limit);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.StayLimitsUpdated, new Dictionary<string, object?> { ["deleted"] = id }, ct);
	}

	public async Task<IReadOnlyList<LegendItemDto>> GetLegendAsync(CancellationToken ct = default)
		=> await GetLegendAsync(await _property.IdAsync(ct), ct);

	/// <summary>Legenda della mappa online di uno stabilimento (anche per il sito pubblico).</summary>
	public async Task<IReadOnlyList<LegendItemDto>> GetLegendAsync(long propertyId, CancellationToken ct = default)
		=> await ToDtoAsync(await _repository.ListLegendAsync(propertyId, ct), ct);

	/// <summary>Legenda della mappa online: sostituita per intero, nell'ordine ricevuto.</summary>
	public async Task<IReadOnlyList<LegendItemDto>> SaveLegendAsync(SaveLegendRequest r, CancellationToken ct = default)
	{
		_legendValidator.EnsureValid(r);
		var propertyId = await _property.IdAsync(ct);
		var items = new List<MapLegendItem>();
		for (var i = 0; i < r.Items.Count; i++)
		{
			long? assetId = null;
			if (r.Items[i].IconId is { } iconId)
				assetId = (await _map.FindIconAsync(iconId, ct) ?? throw DomainException.NotFound(CatalogErrors.MapIconNotFound)).MediaAssetId;
			items.Add(MapLegendItem.Create(propertyId, r.Items[i].Label, assetId, (short)i));
		}

		_repository.RemoveLegend(await _repository.ListLegendAsync(propertyId, ct));
		_repository.AddLegend(items);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.OnlineLegendUpdated, new Dictionary<string, object?> { ["items"] = items.Count }, ct);
		return await ToDtoAsync(items, ct);
	}

	private static void EnsureNoOverlap(OnlineBookingSettings settings, long sectorId, SaveStayLimitRequest r, long? exceptId)
	{
		if (settings.StayLimits.Any(l => l.Id != exceptId && l.SectorId == sectorId && l.StartsOn <= r.EndsOn && r.StartsOn <= l.EndsOn))
			throw DomainException.Conflict(CatalogErrors.StayLimitOverlap);
	}

	private async Task<OnlineBookingSettings> SettingsAsync(long propertyId, CancellationToken ct)
	{
		var settings = await _repository.FindAsync(propertyId, ct);
		if (settings is null)
		{
			settings = OnlineBookingSettings.Create(propertyId);
			_repository.Add(settings);
		}
		return settings;
	}

	private async Task<MapSector> SectorAsync(long propertyId, Guid id, CancellationToken ct)
		=> await _sectors.FindAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.SectorNotFound);

	private async Task<OnlineSettingsDto> ToDtoAsync(long propertyId, OnlineBookingSettings? s, CancellationToken ct)
	{
		var suspended = await _repository.IsOnlineSalesSuspendedAsync(propertyId, ct);
		var spots = s is null ? [] : await _repository.FindSpotPublicIdsAsync(s.AllowedLocations.Select(l => l.SpotId).ToList(), ct);
		return new OnlineSettingsDto(
			s?.IsEnabled ?? false, suspended, s?.IsMapPick ?? false, s?.IsLocationRestricted ?? false, spots, s?.IsPeriodRestricted ?? false,
			(s?.AllowedPeriods ?? []).OrderBy(p => p.StartsOn).Select(p => new DateRangeDto(p.StartsOn, p.EndsOn)).ToList(),
			Codes.Of(s?.SurchargeType ?? SurchargeType.Disable), s?.SurchargeValue ?? 0, s?.IsOnlinePaymentBlocked ?? false,
			s?.RequiresManualConfirmation ?? false, s?.AllowsSameDayBooking ?? false, s?.AllowsHalfDay ?? false, s?.MorningFrom, s?.MorningTo,
			s?.AfternoonFrom, s?.AfternoonTo, s?.AfternoonConversionTime, s?.AllowsSeasonal ?? false, s?.AllowsSharing ?? false,
			s?.MaxSpotsPerBooking, s?.MaxBookingsPerDay, s?.BookingHorizonDays, Codes.Of(s?.AllowOnlineBookingScope ?? OnlineBookingScope.All),
			(s?.EnabledPaymentMethods ?? []).Select(m => Codes.Of(m)).ToList(), s?.UsefulInfo, s?.GoodToKnow,
			OnlineBookingBlocks.Code(s?.OnlineBookingBlockHours), s?.DepositPercent ?? OnlineBookingSettings.DefaultDepositPercent);
	}

	private static ServiceOnlineSettingsPageDto ToPageDto(ServiceBookingSettings? s)
	{
		var dto = ToDto(s);
		return new ServiceOnlineSettingsPageDto(dto.IsEnabled, dto.SurchargeType, dto.SurchargeValue, dto.RequiresManualConfirmation, dto.SectionTitle,
			dto.UsefulInfo, dto.PaymentMethods, s is null ? UnsavedServicesVersion : VersionTag.FromRowVersion(s.Version));
	}

	private static ServiceOnlineSettingsDto ToDto(ServiceBookingSettings? s) => new(
		s?.IsEnabled ?? false, Codes.Of(s?.SurchargeType ?? SurchargeType.Disable), s?.SurchargeValue ?? 0, s?.RequiresManualConfirmation ?? false,
		s?.SectionTitle, s?.UsefulInfo, (s?.EnabledPaymentMethods ?? []).Select(m => Codes.Of(m)).ToList());

	private async Task<IReadOnlyList<StayLimitDto>> ToDtoAsync(long propertyId, IEnumerable<OnlineStayLimit> limits, CancellationToken ct)
	{
		// anche le file eliminate: il limite si legge con l'id vero della fila e il salvataggio risponde che quella fila non c'è più
		var list = limits.ToList();
		var sectors = (await _sectors.FindRefsAsync(list.Select(l => l.SectorId).Distinct().ToList(), ct)).ToDictionary(s => s.Id, s => s.PublicId);
		return list.OrderBy(l => l.StartsOn).ThenBy(l => l.SectorId)
			.Select(l => new StayLimitDto(l.PublicId, sectors.GetValueOrDefault(l.SectorId), l.StartsOn, l.EndsOn, l.MinDays, l.MaxDays))
			.ToList();
	}

	private async Task<IReadOnlyList<LegendItemDto>> ToDtoAsync(IReadOnlyList<MapLegendItem> items, CancellationToken ct)
	{
		var assetIds = items.Where(i => i.IconAssetId is not null).Select(i => i.IconAssetId!.Value).Distinct().ToList();
		var icons = (await _map.ListIconsByAssetAsync(assetIds, ct)).GroupBy(i => i.MediaAssetId).ToDictionary(g => g.Key, g => g.First().PublicId);
		var urls = await _media.UrlsAsync(items.Select(i => i.IconAssetId), ct);
		return items.OrderBy(i => i.SortOrder)
			.Select(i => new LegendItemDto(i.Label, i.IconAssetId is { } a && icons.TryGetValue(a, out var g) ? g : null, urls.UrlOf(i.IconAssetId)))
			.ToList();
	}

	private static List<OnlinePaymentMethod> PaymentMethods(IEnumerable<string> codes)
		=> codes.Select(c => Codes.TryParse<OnlinePaymentMethod>(c, out var m) ? m : default).Distinct().ToList();

	private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

	private Task RecordLimitAsync(OnlineStayLimit limit, MapSector sector, CancellationToken ct)
		=> RecordAsync(AuditActionCodes.Catalog.StayLimitsUpdated, new Dictionary<string, object?>
		{
			["sector"] = sector.Name,
			["startsOn"] = limit.StartsOn,
			["endsOn"] = limit.EndsOn,
			["minDays"] = limit.MinDays,
			["maxDays"] = limit.MaxDays,
		}, ct);

	private Task RecordAsync(string actionCode, IReadOnlyDictionary<string, object?> metadata, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.Property, _property.PublicId, metadata, ct);
}
