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
using Shared.Dtos;
using Shared.Localization;
using static Module.Catalog.Application.Services.ServicePanelSupport;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Impostazioni › Servizi, tab Prezzi Automatici: tabella, eliminazioni e duplicazioni in blocco, i servizi da scegliere e
/// i pannelli letti e salvati una tab alla volta, con la versione della tab sotto il lock della riga.
/// </summary>
public sealed class AutomaticPricePanelsService
{
	private static readonly AutomaticPriceCreateValidator CreateValidator = new();
	private static readonly AutomaticPriceGeneralValidator GeneralValidator = new();
	private static readonly AutomaticPriceValidityValidator ValidityValidator = new();
	private static readonly AutomaticPriceIdsValidator IdsValidator = new();

	private readonly IServiceCatalogRepository _repository;
	private readonly ISectorRepository _sectors;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly CatalogAudit _audit;
	private readonly CatalogMedia _media;
	private readonly VatPolicy _vat;
	private readonly IRequestLanguage _language;
	private readonly PricedServiceTableQueryValidator _table;

	public AutomaticPricePanelsService(
		IServiceCatalogRepository repository, ISectorRepository sectors, IUnitOfWork unitOfWork, CurrentProperty property, CatalogAudit audit,
		CatalogMedia media, VatPolicy vat, IRequestLanguage language, PricedServiceTableQueryValidator table)
	{
		_repository = repository;
		_sectors = sectors;
		_unitOfWork = unitOfWork;
		_property = property;
		_audit = audit;
		_media = media;
		_vat = vat;
		_language = language;
		_table = table;
	}

	public async Task<TablePage<AutomaticPriceRowDto>> TableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_table.EnsureValid(query);
		var sort = string.IsNullOrEmpty(query.SortField) ? ServicePanelSortFields.ServiceName : query.SortField;
		var (rows, total) = await _repository.ListAutomaticPageAsync(
			new NamedPageFilter(propertyId, _language.Language, query.SearchText, sort, query.Descending, query.Page, query.PageSize), ct);
		return new TablePage<AutomaticPriceRowDto>(total, rows.Select(r => new AutomaticPriceRowDto(r.PublicId, r.Name, r.Price)).ToList());
	}

	/// <summary>I servizi dello stabilimento per tipo, con il nome nella lingua richiesta.</summary>
	public async Task<AutomaticPriceServicesDto> ServicesAsync(CancellationToken ct = default)
	{
		var all = await _repository.ListServiceNamesAsync(await _property.IdAsync(ct), _language.Language, ct);
		IReadOnlyList<ComboboxItem> Of(ServiceSaleKind kind) => all.Where(s => s.Kind == kind).Select(s => Item(s.PublicId, s.Name)).ToList();
		return new AutomaticPriceServicesDto(Of(ServiceSaleKind.Bar), Of(ServiceSaleKind.Normal), Of(ServiceSaleKind.Hourly));
	}

	public async Task DeleteAllAsync(ServicePanelIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		IdsValidator.EnsureValid(request);
		var prices = await LoadAllAsync(propertyId, request.IdAutomaticPrices!, ct);
		foreach (var price in prices)
			_repository.RemoveAutomatic(price);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var price in prices)
			await RecordAsync(AuditActionCodes.Catalog.AutomaticPriceDeleted, price, ct);
	}

	/// <summary>Duplica tutti i prezzi automatici o nessuno; la copia si applica agli stessi servizi.</summary>
	public async Task DuplicateAllAsync(ServicePanelIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		IdsValidator.EnsureValid(request);
		var sources = await LoadAllAsync(propertyId, request.IdAutomaticPrices!, ct);
		var icons = await _repository.FindIconRefsAsync(sources.Where(s => s.IconId is not null).Select(s => s.IconId!.Value).Distinct().ToList(), ct);
		var sectors = (await _sectors.FindRefsAsync(sources.SelectMany(s => s.Sectors.Select(x => x.SectorId)).Distinct().ToList(), ct)).ToDictionary(s => s.Id);
		foreach (var source in sources)
		{
			var name = source.Translations.FirstOrDefault(t => t.Language == _language.Language)?.Name ?? source.Name;
			if (source.VatRate is { } rate)
				try
				{
					await _vat.ResolveAsync(propertyId, rate, null, ct);
				}
				catch (DomainException e) when (e.Code == CatalogErrors.VatRateNotAllowed)
				{
					throw DomainException.Unprocessable(CatalogErrors.DuplicateVatRateNotAllowed,
						new Dictionary<string, object?> { ["serviceName"] = name, ["rates"] = e.Args?.GetValueOrDefault("rates") });
				}
			if (source.IconId is { } icon && (!icons.TryGetValue(icon, out var iconRef) || !iconRef.IsSelectable))
				throw DomainException.Unprocessable(CatalogErrors.DuplicateIconNotFound, new Dictionary<string, object?> { ["serviceName"] = name });
			if (source.Sectors.Any(x => !sectors.TryGetValue(x.SectorId, out var sector) || sector.IsDeleted))
				throw DomainException.Unprocessable(CatalogErrors.DuplicateSectorNotFound, new Dictionary<string, object?> { ["serviceName"] = name });
		}
		var names = new CopyNameSets(await _repository.ListAutomaticNamesByLanguageAsync(propertyId, ct), AutomaticPrice.NameMaxLength);
		var copies = sources.Select(s => s.CopyAs(names.Next(s.DefaultLanguage, s.Name), names.Next(s.Translations.Select(t => (t.Language, t.Name))))).ToList();
		foreach (var copy in copies)
			_repository.AddAutomatic(copy);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var copy in copies)
			await RecordAsync(AuditActionCodes.Catalog.AutomaticPriceDuplicated, copy, ct);
	}

	/// <returns>L'id pubblico del prezzo automatico.</returns>
	public async Task<Guid> CreateAsync(SaveAutomaticPricePanelRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		CreateValidator.EnsureValid(request);
		var price = AutomaticPrice.Create(propertyId);
		await ApplyGeneralAsync(price, request, ct);
		await ApplyValidityAsync(price, request, ct);
		_repository.AddAutomatic(price);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.AutomaticPriceCreated, price, ct);
		return price.PublicId;
	}

	public async Task<AutomaticPriceGeneralDto> GetGeneralAsync(string? id, CancellationToken ct = default)
		=> await GeneralDtoAsync(await LoadAsync(id, ct), ct);

	public async Task<AutomaticPriceValidityDto> GetValidityAsync(string? id, CancellationToken ct = default)
		=> await ValidityDtoAsync(await LoadAsync(id, ct), ct);

	public Task<string> UpdateGeneralAsync(SaveAutomaticPricePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(GeneralValidator, request, expectedVersion, async p => (await GeneralDtoAsync(p, ct)).Version, p => ApplyGeneralAsync(p, request, ct), ct);

	public Task<string> UpdateValidityAsync(SaveAutomaticPricePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(ValidityValidator, request, expectedVersion, async p => (await ValidityDtoAsync(p, ct)).Version, p => ApplyValidityAsync(p, request, ct), ct);

	/// <summary>Toglie l'immagine caricata: il prezzo automatico resta senza immagine e senza icona.</summary>
	public async Task<AutomaticPriceDto> RemoveImageAsync(Guid id, AutomaticPricesService prices, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		var price = await _repository.FindAutomaticAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.AutomaticPriceNotFound);
		if (price.IconAssetId is not null)
		{
			price.UpdateGeneral(price.Name, price.Description, null, null);
			await _unitOfWork.SaveChangesAsync(ct);
			await RecordAsync(AuditActionCodes.Catalog.AutomaticPriceUpdated, price, ct);
		}
		return await prices.GetAsync(id, ct);
	}

	private async Task<string> SaveTabAsync(
		AutomaticPricePanelValidator validator, SaveAutomaticPricePanelRequest request, string expectedVersion, Func<AutomaticPrice, Task<string>> version,
		Func<AutomaticPrice, Task> apply, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		validator.EnsureValid(request);
		var id = ParseId(request.IdAutomaticPrice, CatalogErrors.AutomaticPriceNotFound);
		AutomaticPrice price;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockAutomaticAsync(propertyId, id, ct);
			price = await _repository.FindAutomaticAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.AutomaticPriceNotFound);
			VersionTag.EnsureMatches(await version(price), expectedVersion);
			await apply(price);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.AutomaticPriceUpdated, price, ct);
		_unitOfWork.ClearTracking();
		return await version((await _repository.FindAutomaticAsync(propertyId, id, ct))!);
	}

	private async Task ApplyGeneralAsync(AutomaticPrice price, SaveAutomaticPricePanelRequest r, CancellationToken ct)
	{
		var (language, name, description, others) = Texts(r.DefaultLanguage, r.Translations);
		var iconId = await ResolveIconAsync(_repository, null, r.Icon, price.IconId, ct);
		price.SetDefaultLanguage(language);
		price.UpdateGeneral(name, description, iconId, iconId is null || iconId == price.IconId ? price.IconAssetId : null);
		price.SetTranslations(others);
	}

	private async Task ApplyValidityAsync(AutomaticPrice price, SaveAutomaticPricePanelRequest r, CancellationToken ct)
	{
		var (rate, nature) = r.VatRate is null
			? (null, price.VatNature ?? (await _vat.ResolveAsync(price.PropertyId, null, null, ct)).Nature)
			: await _vat.ResolveAsync(price.PropertyId, r.VatRate, null, ct);
		var serviceIds = new List<long>();
		foreach (var (ids, kind) in new[] { (r.IdBarServices, ServiceSaleKind.Bar), (r.IdStandardServices, ServiceSaleKind.Normal), (r.IdHourlyServices, ServiceSaleKind.Hourly) })
		{
			var wanted = (ids ?? []).Distinct().ToList();
			var found = await _repository.FindIdsAsync(price.PropertyId, wanted, ct);
			var kinds = await _repository.FindServiceRefsAsync(found.Values.ToList(), ct);
			if (found.Count != wanted.Count || kinds.Values.Any(k => k.Kind != kind))
				throw DomainException.NotFound(CatalogErrors.ServiceNotFound);
			serviceIds.AddRange(found.Values);
		}
		var sectorIds = r.IdSectors is { Count: > 0 } ? await ContentMapping.SectorIdsAsync(_sectors, price.PropertyId, r.IdSectors, ct) : [];

		price.UpdatePrices(r.Price!.Value, rate, nature, r.IsOnlinePurchaseEnabled!.Value, r.IsPricePerServiceEnabled!.Value, sectorIds.Count > 0);
		price.SetServices(serviceIds);
		price.SetSectors(sectorIds);
		price.ReplacePeriods((r.ValidityPeriods ?? []).OfType<ValidityPeriodPanelDto>().OrderBy(p => p.DateFrom).Select(p => new AutomaticPricePeriodData(
			Day(p.DateFrom), Day(p.DateTo), p.DaysOfWeek is { Count: 7 } ? [] : Weekdays(p.DaysOfWeek),
			(p.TimeSlots ?? []).OfType<TimeRangePanelDto>().Select(t => (ParseTime(t.StartTime)!.Value, ParseTime(t.EndTime)!.Value)).ToList())));
	}

	private async Task<AutomaticPriceGeneralDto> GeneralDtoAsync(AutomaticPrice p, CancellationToken ct)
	{
		var icons = p.IconId is { } iconId ? await _repository.FindIconRefsAsync([iconId], ct) : new Dictionary<int, ServiceIconRef>();
		var urls = await _media.UrlsAsync([p.IconAssetId], ct);
		var dto = new AutomaticPriceGeneralDto(p.PublicId, SupportedLanguages.Code(p.DefaultLanguage),
			Texts(p.DefaultLanguage, p.Name, p.Description, p.Translations.Select(t => (t.Language, t.Name, t.Description))), IconName(p.IconId, icons), null, "");
		return dto with { ImageUrl = p.IconAssetId is { } a ? urls.UrlOf(a) : null, Version = VersionTag.FromHash(dto) };
	}

	private async Task<AutomaticPriceValidityDto> ValidityDtoAsync(AutomaticPrice p, CancellationToken ct)
	{
		var services = await _repository.FindServiceRefsAsync(p.Services.Select(s => s.SaleItemId).ToList(), ct);
		IReadOnlyList<Guid> Of(ServiceSaleKind kind) => services.Values.Where(s => s.Kind == kind).Select(s => s.PublicId).Order().ToList();
		var sectors = p.IsSectorRestricted
			? (await _sectors.FindRefsAsync(p.Sectors.Select(x => x.SectorId).ToList(), ct)).OrderBy(x => x.SortOrder).ThenBy(x => x.Id).Select(x => x.PublicId).ToList()
			: [];
		var dto = new AutomaticPriceValidityDto(
			p.Price, p.VatNature is null ? p.VatRate : null, p.IsPurchasable,
			p.Periods.OrderBy(x => x.StartsOn).ThenBy(x => x.EndsOn).ThenBy(x => x.Id).Select(x => new ValidityPeriodPanelDto(
				UtcDay(x.StartsOn), UtcDay(x.EndsOn), Iso(x.Weekdays).Select(d => (int?)d).ToList(),
				x.TimeRanges.OrderBy(t => t.From).ThenBy(t => t.To).Select(t => (TimeRangePanelDto?)new TimeRangePanelDto(Time(t.From), Time(t.To))).ToList()))
				.ToList(),
			Of(ServiceSaleKind.Bar), Of(ServiceSaleKind.Normal), Of(ServiceSaleKind.Hourly), p.AppliesPerService, sectors, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	private async Task<AutomaticPrice> LoadAsync(string? id, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		return await _repository.FindAutomaticAsync(propertyId, ParseId(id, CatalogErrors.AutomaticPriceNotFound), ct)
			?? throw DomainException.NotFound(CatalogErrors.AutomaticPriceNotFound);
	}

	private async Task<IReadOnlyList<AutomaticPrice>> LoadAllAsync(long propertyId, IReadOnlyList<Guid> ids, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _repository.FindAutomaticManyAsync(propertyId, distinct, ct)).ToDictionary(p => p.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.AutomaticPriceNotFound)).ToList();
	}

	private Task RecordAsync(string actionCode, AutomaticPrice price, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.AutomaticPrice, price.PublicId,
			new Dictionary<string, object?> { ["name"] = price.Name, ["price"] = price.Price }, ct);
}
