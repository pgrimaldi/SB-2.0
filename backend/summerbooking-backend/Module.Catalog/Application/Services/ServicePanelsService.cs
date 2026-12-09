using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;
using Shared.Utils;
using static Module.Catalog.Application.Services.ServicePanelSupport;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Impostazioni › Servizi, tab Servizi Bar, Servizi e Servizi Orari: tabelle, eliminazioni e duplicazioni in blocco, e i
/// pannelli letti e salvati una tab alla volta. Ogni salvataggio controlla la versione della sua tab sotto il lock della
/// riga del servizio e scrive solo i dati di quella tab.
/// </summary>
public sealed class ServicePanelsService
{
	private readonly IServiceCatalogRepository _repository;
	private readonly ISectorRepository _sectors;
	private readonly ISeasonRepository _seasons;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly CatalogMedia _media;
	private readonly VatPolicy _vat;
	private readonly IRequestLanguage _language;
	private readonly IServiceTimeSlotUsage _slotUsage;
	private readonly IDateTimeProvider _clock;
	private readonly BarServiceTableQueryValidator _barTable;
	private readonly PricedServiceTableQueryValidator _pricedTable;
	private readonly NamedServiceTableQueryValidator _namedTable;

	public ServicePanelsService(
		IServiceCatalogRepository repository, ISectorRepository sectors, ISeasonRepository seasons, IUnitOfWork unitOfWork, CurrentProperty property,
		ICurrentUser user, CatalogAudit audit, CatalogMedia media, VatPolicy vat, IRequestLanguage language, IServiceTimeSlotUsage slotUsage,
		IDateTimeProvider clock, BarServiceTableQueryValidator barTable, PricedServiceTableQueryValidator pricedTable,
		NamedServiceTableQueryValidator namedTable)
	{
		_repository = repository;
		_sectors = sectors;
		_seasons = seasons;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_media = media;
		_vat = vat;
		_language = language;
		_slotUsage = slotUsage;
		_clock = clock;
		_barTable = barTable;
		_pricedTable = pricedTable;
		_namedTable = namedTable;
	}

	public static string IdField(ServiceSaleKind kind) => kind switch
	{
		ServiceSaleKind.Bar => "idBarServices",
		ServiceSaleKind.Normal => "idStandardServices",
		_ => "idHourlyServices",
	};

	// ---- tabelle ----

	public async Task<TablePage<BarServiceRowDto>> BarTableAsync(TableQuery query, CancellationToken ct = default)
	{
		var (rows, total) = await PageAsync(ServiceSaleKind.Bar, query, _barTable, ct);
		return new TablePage<BarServiceRowDto>(total, rows.Select(r => new BarServiceRowDto(r.PublicId, r.Name, r.Category is { } c ? Codes.Of(c) : null, r.Price)).ToList());
	}

	public async Task<TablePage<StandardServiceRowDto>> StandardTableAsync(TableQuery query, CancellationToken ct = default)
	{
		var (rows, total) = await PageAsync(ServiceSaleKind.Normal, query, _pricedTable, ct);
		return new TablePage<StandardServiceRowDto>(total, rows.Select(r => new StandardServiceRowDto(r.PublicId, r.Name, r.Price)).ToList());
	}

	public async Task<TablePage<HourlyServiceRowDto>> HourlyTableAsync(TableQuery query, CancellationToken ct = default)
	{
		var (rows, total) = await PageAsync(ServiceSaleKind.Hourly, query, _namedTable, ct);
		return new TablePage<HourlyServiceRowDto>(total, rows.Select(r => new HourlyServiceRowDto(r.PublicId, r.Name)).ToList());
	}

	private async Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> PageAsync(
		ServiceSaleKind kind, TableQuery query, TableQueryValidator validator, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		validator.EnsureValid(query);
		var sort = string.IsNullOrEmpty(query.SortField) ? ServicePanelSortFields.ServiceName : query.SortField;
		return await _repository.ListServicePageAsync(
			new NamedPageFilter(propertyId, _language.Language, query.SearchText, sort, query.Descending, query.Page, query.PageSize), kind, ct);
	}

	// ---- eliminazioni e duplicazioni ----

	/// <summary>Elimina tutti i servizi o nessuno; ognuno esce dai prezzi automatici che lo comprendono.</summary>
	public async Task DeleteAllAsync(ServiceSaleKind kind, ServicePanelIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		IdsValidator(kind).EnsureValid(request);
		var items = await LoadAllAsync(propertyId, kind, Ids(kind, request), withChildren: false, ct);
		foreach (var item in items)
		{
			foreach (var price in await _repository.ListAutomaticForServiceAsync(item.Id, ct))
				price.SetServices(price.Services.Where(s => s.SaleItemId != item.Id).Select(s => s.SaleItemId).ToList());
			_repository.Remove(item);
		}
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var item in items)
			await RecordAsync(AuditActionCodes.Catalog.ServiceDeleted, item, ct);
	}

	/// <summary>
	/// Duplica tutti i servizi o nessuno. Un servizio che non si può copiare così com'è (IVA non più ammessa, periodo, icona o
	/// settore eliminati) dà il suo errore, con il suo nome.
	/// </summary>
	public async Task DuplicateAllAsync(ServiceSaleKind kind, ServicePanelIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		IdsValidator(kind).EnsureValid(request);
		var sources = await LoadAllAsync(propertyId, kind, Ids(kind, request), withChildren: true, ct);
		var deletedKeys = await _seasons.ListDeletedPeriodKeysAsync(propertyId, ct);
		var icons = await _repository.FindIconRefsAsync(sources.Where(s => s.IconId is not null).Select(s => s.IconId!.Value).Distinct().ToList(), ct);
		var sectors = (await _sectors.FindRefsAsync(sources.SelectMany(s => s.Sectors.Select(x => x.SectorId)).Distinct().ToList(), ct)).ToDictionary(s => s.Id);
		foreach (var source in sources)
		{
			var name = DisplayName(source);
			var rates = source.HourlyOptions.Select(o => o.VatRate).Prepend(source.VatRate).OfType<decimal>().Distinct();
			foreach (var rate in rates)
				await DuplicateCheckAsync(() => _vat.ResolveAsync(propertyId, rate, null, ct), name);
			if (source.PeriodPrices.Any(p => deletedKeys.Contains(p.TariffPeriodGroup))
				|| source.HourlyOptions.Any(o => o.PeriodGroupKey is { } k && deletedKeys.Contains(k)))
				throw DomainException.Unprocessable(CatalogErrors.DuplicatePeriodNotFound, Named(name));
			if (source.IconId is { } icon && (!icons.TryGetValue(icon, out var iconRef) || !iconRef.IsSelectable))
				throw DomainException.Unprocessable(CatalogErrors.DuplicateIconNotFound, Named(name));
			if (source.Sectors.Any(x => !sectors.TryGetValue(x.SectorId, out var sector) || sector.IsDeleted))
				throw DomainException.Unprocessable(CatalogErrors.DuplicateSectorNotFound, Named(name));
		}

		var names = new CopyNameSets(await _repository.ListServiceNamesByLanguageAsync(propertyId, kind, ct), ServiceSaleItem.NameMaxLength);
		var copies = sources.Select(s => s.CopyAs(names.Next(s.DefaultLanguage, s.Name),
			names.Next(s.Translations.Select(t => (t.Language, t.Name))), _user.UserId)).ToList();
		foreach (var copy in copies)
			_repository.Add(copy);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var copy in copies)
			await RecordAsync(AuditActionCodes.Catalog.ServiceDuplicated, copy, ct);
	}

	private static async Task DuplicateCheckAsync(Func<Task> check, string serviceName)
	{
		try
		{
			await check();
		}
		catch (DomainException e) when (e.Code == CatalogErrors.VatRateNotAllowed)
		{
			throw DomainException.Unprocessable(CatalogErrors.DuplicateVatRateNotAllowed, new Dictionary<string, object?>
			{
				["serviceName"] = serviceName,
				["rates"] = e.Args?.GetValueOrDefault("rates"),
			});
		}
	}

	private static Dictionary<string, object?> Named(string name) => new() { ["serviceName"] = name };

	private string DisplayName(ServiceSaleItem s)
		=> s.Translations.FirstOrDefault(t => t.Language == _language.Language)?.Name ?? s.Name;

	// ---- creazione ----

	/// <summary>Crea un servizio con le tre tab.</summary>
	/// <returns>L'id pubblico del servizio.</returns>
	public async Task<Guid> CreateAsync(ServiceSaleKind kind, SaveServicePanelRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		ServicePanelValidators.For(kind, ServicePanelTab.Create).EnsureValid(request);
		var item = ServiceSaleItem.Create(propertyId, kind, _user.UserId);
		await ApplyGeneralAsync(item, request, ct);
		await ApplyPricesAsync(item, request, ct);
		await ApplyBookingAsync(item, request, ct);
		_repository.Add(item);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.ServiceCreated, item, ct);
		return item.PublicId;
	}

	// ---- letture ----

	public async Task<object> GetGeneralAsync(ServiceSaleKind kind, string? id, CancellationToken ct = default)
		=> await GeneralDtoAsync(await LoadAsync(kind, id, ct), ct);

	public async Task<ServicePricesDto> GetPricesAsync(ServiceSaleKind kind, string? id, CancellationToken ct = default)
		=> await PricesDtoAsync(await LoadAsync(kind, id, ct), ct);

	public async Task<ServiceBookingOptionsDto> GetBookingAsync(ServiceSaleKind kind, string? id, CancellationToken ct = default)
		=> BookingDto(await LoadAsync(kind, id, ct));

	public static string VersionOf(object dto) => dto switch
	{
		BarServiceGeneralDto d => d.Version,
		ServiceGeneralDto d => d.Version,
		_ => throw new ArgumentException("Lettura senza versione.", nameof(dto)),
	};

	// ---- salvataggi ----

	public Task<string> UpdateGeneralAsync(ServiceSaleKind kind, SaveServicePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(kind, ServicePanelTab.General, request, expectedVersion,
			async item => VersionOf(await GeneralDtoAsync(item, ct)), item => ApplyGeneralAsync(item, request, ct),
			async item => VersionOf(await GeneralDtoAsync(item, ct)), ct);

	public Task<string> UpdatePricesAsync(ServiceSaleKind kind, SaveServicePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(kind, ServicePanelTab.Prices, request, expectedVersion,
			async item => (await PricesDtoAsync(item, ct)).Version, item => ApplyPricesAsync(item, request, ct),
			async item => (await PricesDtoAsync(item, ct)).Version, ct);

	public Task<string> UpdateBookingAsync(ServiceSaleKind kind, SaveServicePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(kind, ServicePanelTab.Booking, request, expectedVersion,
			item => Task.FromResult(BookingDto(item).Version), item => ApplyBookingAsync(item, request, ct),
			item => Task.FromResult(BookingDto(item).Version), ct);

	private async Task<string> SaveTabAsync(
		ServiceSaleKind kind, ServicePanelTab tab, SaveServicePanelRequest request, string expectedVersion, Func<ServiceSaleItem, Task<string>> version,
		Func<ServiceSaleItem, Task> apply, Func<ServiceSaleItem, Task<string>> newVersion, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		ServicePanelValidators.For(kind, tab).EnsureValid(request);
		var id = ParseId(IdOf(kind, request), CatalogErrors.ServiceNotFound);
		ServiceSaleItem item;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockServiceAsync(propertyId, id, ct);
			item = await FindAsync(propertyId, kind, id, ct);
			VersionTag.EnsureMatches(await version(item), expectedVersion);
			await apply(item);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.ServiceUpdated, item, ct);
		_unitOfWork.ClearTracking();
		return await newVersion(await FindAsync(propertyId, kind, id, ct));
	}

	private static string? IdOf(ServiceSaleKind kind, SaveServicePanelRequest r) => kind switch
	{
		ServiceSaleKind.Bar => r.IdBarService,
		ServiceSaleKind.Normal => r.IdStandardService,
		_ => r.IdHourlyService,
	};

	// ---- Info Generali ----

	private async Task ApplyGeneralAsync(ServiceSaleItem item, SaveServicePanelRequest r, CancellationToken ct)
	{
		var (language, name, description, others) = Texts(r.DefaultLanguage, r.Translations);
		var iconId = await ResolveIconAsync(_repository, item.Kind, r.Icon, item.IconId, ct);
		BarCategory? category = item.Kind == ServiceSaleKind.Bar && Codes.TryParse<BarCategory>(r.Category, out var c) ? c : null;
		item.SetDefaultLanguage(language);
		item.UpdateGeneral(name, description, category, iconId, iconId is null || iconId == item.IconId ? item.IconAssetId : null, r.IsHighlighted!.Value);
		item.SetTranslations(others);
	}

	private async Task<object> GeneralDtoAsync(ServiceSaleItem s, CancellationToken ct)
	{
		var icons = s.IconId is { } iconId ? await _repository.FindIconRefsAsync([iconId], ct) : new Dictionary<int, ServiceIconRef>();
		var urls = await _media.UrlsAsync([s.IconAssetId], ct);
		var image = s.IconAssetId is { } asset ? urls.UrlOf(asset) : null;
		var texts = Texts(s.DefaultLanguage, s.Name, s.Description, s.Translations.Select(t => (t.Language, t.Name, t.Description)));
		var icon = IconName(s.IconId, icons);
		if (s.Kind == ServiceSaleKind.Bar)
		{
			var bar = new BarServiceGeneralDto(s.PublicId, SupportedLanguages.Code(s.DefaultLanguage), texts, s.Category is { } c ? Codes.Of(c) : null,
				icon, null, s.IsHighlighted, "");
			return bar with { ImageUrl = image, Version = VersionTag.FromHash(bar) };
		}
		var general = new ServiceGeneralDto(s.Kind == ServiceSaleKind.Normal ? s.PublicId : null, s.Kind == ServiceSaleKind.Hourly ? s.PublicId : null,
			SupportedLanguages.Code(s.DefaultLanguage), texts, icon, null, s.IsHighlighted, "");
		return general with { ImageUrl = image, Version = VersionTag.FromHash(general) };
	}

	// ---- Prezzi ----

	private async Task ApplyPricesAsync(ServiceSaleItem item, SaveServicePanelRequest r, CancellationToken ct)
	{
		var propertyId = item.PropertyId;
		var hourly = item.Kind == ServiceSaleKind.Hourly;
		var options = hourly ? Availabilities(r) : [];

		// IVA: un servizio senza aliquota resta esente; un servizio orario senza aliquota prende quella della prima disponibilità.
		decimal? vatRate = r.VatRate;
		if (vatRate is null && hourly && item.VatNature is null)
		{
			var all = options.Select(o => o.Option.VatRate)
				.Concat((r.BookingOptions is not null && item.Id == 0
					? (r.BookingOptions ?? []).SelectMany(o => o?.AvailabilityOptions ?? []).OfType<AvailabilityPanelDto>().Select(a => a.VatRate)
					: item.HourlyOptions.Where(h => h.BookingOption is not null || h.BookingOptionId is not null).Select(h => h.VatRate)))
				.ToList();
			if (all.Count == 0 || all.Any(v => v is null))
				throw new ValidationFailedException([new FieldError("vatRate", ValidationErrorCodes.Invalid)]);
			vatRate = all[0];
		}
		var (rate, nature) = vatRate is null
			? (null, item.VatNature ?? (await _vat.ResolveAsync(propertyId, null, null, ct)).Nature)
			: await _vat.ResolveAsync(propertyId, vatRate, null, ct);
		foreach (var optionRate in options.Select(o => o.Option.VatRate).OfType<decimal>().Distinct())
			await _vat.ResolveAsync(propertyId, optionRate, null, ct);

		var periodPrices = hourly ? new Dictionary<short, decimal>()
			: (r.PeriodPrices ?? []).OfType<PeriodPricePanelDto>().Where(p => p.Price is not null).ToDictionary(p => p.IdPeriod!.Value, p => p.Price!.Value);
		var keys = periodPrices.Keys.Concat(options.Where(o => o.PeriodKey is not null).Select(o => o.PeriodKey!.Value)).Distinct().ToList();
		if (keys.Count > 0)
		{
			var allowed = ((await _seasons.FindAsync(propertyId, ct))?.TariffPeriods.Select(p => p.PeriodGroupKey) ?? [])
				.Concat(item.PeriodPrices.Select(p => p.TariffPeriodGroup))
				.Concat(item.HourlyOptions.Where(o => o.PeriodGroupKey is not null).Select(o => o.PeriodGroupKey!.Value))
				.ToHashSet();
			if (keys.Any(k => !allowed.Contains(k)))
				throw DomainException.Unprocessable(CatalogErrors.PeriodNotFound);
		}
		var sectorIds = r.IdSectors is { Count: > 0 } ? await ContentMapping.SectorIdsAsync(_sectors, propertyId, r.IdSectors, ct) : [];

		item.UpdatePrices(r.Price!.Value, rate, nature, r.IsOnlinePurchaseEnabled!.Value, r.IsPeriodPricingEnabled!.Value, sectorIds.Count > 0);
		if (item.Kind == ServiceSaleKind.Bar)
			item.ReplaceVariants((r.Variants ?? []).OfType<VariantPanelDto>().Select(v => (v.VariantName!.Trim(), v.Price!.Value)).ToList());
		if (!hourly)
			item.SetPeriodPrices(periodPrices);
		item.SetSectors(sectorIds);
		if (hourly)
			await EnsureSlotsFreeAsync(item.SyncPriceHourly(options.Select(o => (o.PeriodKey, o.Option)).ToList()), ct);
	}

	/// <summary>Le disponibilità in vigore del corpo della tab Prezzi, con il loro periodo.</summary>
	private static List<(short? PeriodKey, HourlyOptionData Option)> Availabilities(SaveServicePanelRequest r)
		=> r.IsPeriodPricingEnabled == true
			? (r.PeriodAvailabilities ?? []).OfType<PeriodAvailabilityPanelDto>()
				.SelectMany(p => (p.AvailabilityOptions ?? []).OfType<AvailabilityPanelDto>().Select(a => (p.IdPeriod, Hourly(a)))).ToList()
			: (r.AvailabilityOptions ?? []).OfType<AvailabilityPanelDto>().Select(a => ((short?)null, Hourly(a))).ToList();

	private static HourlyOptionData Hourly(AvailabilityPanelDto a) => new(
		ParseTime(a.StartTime), ParseTime(a.EndTime), Weekdays(a.DaysOfWeek),
		(a.TimeSlotPrices ?? []).OfType<TimeSlotPricePanelDto>()
			.Select(s => new HourlySlotData(PanelRules.Minutes(s.TimeSlot), s.IsEnabled ?? false, s.Price, s.IdTimeSlot)).ToList(),
		a.CustomTimeSlotMinuteQuantity is { } minutes
			? new HourlySlotData((short)minutes, a.IsCustomTimeSlotEnabled ?? false, a.CustomTimeSlotPrice, a.IdCustomTimeSlot)
			: null,
		a.VatRate, Small(a.MaxBookingPerTimeSlotQuantity), a.HasFixedTimeSlots ?? false);

	private async Task<ServicePricesDto> PricesDtoAsync(ServiceSaleItem s, CancellationToken ct)
	{
		var deletedKeys = await _seasons.ListDeletedPeriodKeysAsync(s.PropertyId, ct);
		var sectors = s.IsSectorRestricted
			? (await _sectors.FindRefsAsync(s.Sectors.Select(x => x.SectorId).ToList(), ct)).OrderBy(x => x.SortOrder).ThenBy(x => x.Id).Select(x => x.PublicId).ToList()
			: [];
		var hourly = s.Kind == ServiceSaleKind.Hourly;
		var priceOptions = s.HourlyOptions.Where(o => o.BookingOption is null && o.BookingOptionId is null).ToList();
		var dto = new ServicePricesDto(
			s.Price, s.VatNature is null ? s.VatRate : null,
			s.Kind == ServiceSaleKind.Bar ? s.Variants.OrderBy(v => v.SortOrder).Select(v => new VariantPanelDto(v.Name, v.Price)).ToList() : null,
			s.HasPeriodPrices,
			hourly ? null : s.PeriodPrices.Where(p => !deletedKeys.Contains(p.TariffPeriodGroup)).OrderBy(p => p.TariffPeriodGroup)
				.Select(p => new PeriodPricePanelDto(p.TariffPeriodGroup, p.Price)).ToList(),
			hourly ? (s.HasPeriodPrices ? [] : priceOptions.Where(o => o.PeriodGroupKey is null).OrderBy(o => o.SortOrder).Select(AvailabilityDto).ToList()) : null,
			hourly
				? (s.HasPeriodPrices
					? priceOptions.Where(o => o.PeriodGroupKey is { } k && !deletedKeys.Contains(k)).GroupBy(o => o.PeriodGroupKey!.Value).OrderBy(g => g.Key)
						.Select(g => new PeriodAvailabilityPanelDto(g.Key, g.OrderBy(o => o.SortOrder).Select(o => (AvailabilityPanelDto?)AvailabilityDto(o)).ToList())).ToList()
					: [])
				: null,
			sectors, s.IsPurchasable, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	/// <summary>Le otto durate del pannello sempre, poi quelle non integrate che la disponibilità ha.</summary>
	private static AvailabilityPanelDto AvailabilityDto(ServiceHourlyOption o)
	{
		var slots = o.Slots.Where(s => s.DeletedAt is null).ToList();
		var standard = PanelRules.Durations.Select((d, i) => (d.Code, d.Minutes, Slot: slots.FirstOrDefault(s => !s.IsCustom && s.DurationMinutes == d.Minutes), i))
			.Where(x => x.i < PanelRules.IntegratedDurations || x.Slot is not null)
			.Select(x => new TimeSlotPricePanelDto(x.Code, x.Slot?.IsActive ?? false, x.Slot?.Price, x.Slot?.PublicId))
			.ToList();
		var custom = slots.FirstOrDefault(s => s.IsCustom);
		return new AvailabilityPanelDto(
			Time(o.TimeFrom), Time(o.TimeTo), Iso(o.Weekdays).Select(d => (int?)d).ToList(), standard.Select(x => (TimeSlotPricePanelDto?)x).ToList(),
			custom?.IsActive ?? false, custom?.DurationMinutes, custom?.Price, o.VatRate, o.MaxPerSlot, o.HasFixedTimeSlots, custom?.PublicId);
	}

	// ---- Prenotazioni ----

	private async Task ApplyBookingAsync(ServiceSaleItem item, SaveServicePanelRequest r, CancellationToken ct)
	{
		var hourly = item.Kind == ServiceSaleKind.Hourly;
		var options = (r.BookingOptions ?? []).OfType<BookingOptionPanelDto>().Select(o => new ServiceBookingOptionData(
			Day(o.DateFrom), Day(o.DateTo), hourly ? ContentMapping.Weekdays(o.Weekdays?.OfType<string>().ToList()) : [],
			ParseTime(o.ManagementStartTime), ParseTime(o.ManagementEndTime), ParseTime(o.OnlineStartTime), ParseTime(o.OnlineEndTime),
			Small(o.MaxBookingPerHourQuantity), Small(o.MaxBookingPerDayQuantity), hourly ? Small(o.MaxPerSlot) : null, Small(o.IntervalMinutes),
			Small(o.MinItemPerBookingQuantity), Small(o.MaxItemPerBookingQuantity),
			hourly ? (o.AvailabilityOptions ?? []).OfType<AvailabilityPanelDto>().Select(Hourly).ToList() : null)).ToList();
		foreach (var rate in options.SelectMany(o => o.Hourly ?? []).Select(h => h.VatRate).OfType<decimal>().Distinct())
			await _vat.ResolveAsync(item.PropertyId, rate, null, ct);
		await EnsureSlotsFreeAsync(item.SyncBookingOptions(options), ct);
	}

	private static ServiceBookingOptionsDto BookingDto(ServiceSaleItem s)
	{
		var hourly = s.Kind == ServiceSaleKind.Hourly;
		var options = s.BookingOptions.OrderBy(o => o.SortOrder).Select(o => new BookingOptionPanelDto(
			UtcDay(o.StartsOn), UtcDay(o.EndsOn), hourly ? ContentMapping.CodesOf(o.Weekdays).Select(d => (string?)d).ToList() : [],
			Time(o.ManagementFrom), Time(o.ManagementTo), Time(o.OnlineFrom), Time(o.OnlineTo), o.MaxPerHour, o.MaxPerDay, hourly ? o.MaxPerSlot : null,
			o.IntervalMinutes, o.MinItems, o.MaxItems,
			hourly ? s.HourlyOptions.Where(h => h.BookingOption == o).OrderBy(h => h.SortOrder).Select(h => (AvailabilityPanelDto?)AvailabilityDto(h)).ToList() : null))
			.ToList();
		var dto = new ServiceBookingOptionsDto(options, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	/// <summary>Una durata tolta ma prenotata da oggi in poi non si elimina: 409 con quante prenotazioni la usano.</summary>
	private async Task EnsureSlotsFreeAsync(IReadOnlyList<ServiceSaleItemTimeSlot> removed, CancellationToken ct)
	{
		var ids = removed.Where(s => s.Id != 0).Select(s => s.PublicId).ToList();
		if (ids.Count == 0)
			return;
		var today = DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow));
		var used = await _slotUsage.CountFutureBookingsAsync(_property.PublicId, ids, today, ct);
		if (removed.FirstOrDefault(s => used.ContainsKey(s.PublicId)) is { } slot)
			throw DomainException.Conflict(CatalogErrors.ServiceTimeSlotInUse, new Dictionary<string, object?>
			{
				["timeSlot"] = PanelRules.Durations.FirstOrDefault(d => d.Minutes == slot.DurationMinutes && !slot.IsCustom).Code ?? "custom",
				["durationMinutes"] = slot.DurationMinutes,
				["idTimeSlot"] = slot.PublicId,
				["bookings"] = used[slot.PublicId],
			});
	}

	// ---- comuni ----

	private async Task<ServiceSaleItem> LoadAsync(ServiceSaleKind kind, string? id, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		return await FindAsync(propertyId, kind, ParseId(id, CatalogErrors.ServiceNotFound), ct);
	}

	private async Task<ServiceSaleItem> FindAsync(long propertyId, ServiceSaleKind kind, Guid id, CancellationToken ct)
		=> await _repository.FindAsync(propertyId, id, ct) is { } item && item.Kind == kind
			? item
			: throw DomainException.NotFound(CatalogErrors.ServiceNotFound);

	private async Task<IReadOnlyList<ServiceSaleItem>> LoadAllAsync(
		long propertyId, ServiceSaleKind kind, IReadOnlyList<Guid> ids, bool withChildren, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (withChildren ? await _repository.FindManyWithChildrenAsync(propertyId, distinct, ct) : await _repository.FindManyAsync(propertyId, distinct, ct))
			.Where(s => s.Kind == kind).ToDictionary(s => s.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.ServiceNotFound)).ToList();
	}

	private static IReadOnlyList<Guid> Ids(ServiceSaleKind kind, ServicePanelIdsRequest r) => (kind switch
	{
		ServiceSaleKind.Bar => r.IdBarServices,
		ServiceSaleKind.Normal => r.IdStandardServices,
		_ => r.IdHourlyServices,
	})!;

	private static ServicePanelIdsValidator IdsValidator(ServiceSaleKind kind) => kind switch
	{
		ServiceSaleKind.Bar => BarIds,
		ServiceSaleKind.Normal => StandardIds,
		_ => HourlyIds,
	};

	private static readonly BarServiceIdsValidator BarIds = new();
	private static readonly StandardServiceIdsValidator StandardIds = new();
	private static readonly HourlyServiceIdsValidator HourlyIds = new();

	private Task RecordAsync(string actionCode, ServiceSaleItem item, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.Service, item.PublicId,
			new Dictionary<string, object?> { ["name"] = item.Name, ["kind"] = Codes.Of(item.Kind) }, ct);
}
