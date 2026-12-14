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
using Shared.Security;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Impostazioni › Listino: tabelle, pannelli, eliminazioni e duplicazioni di pacchetti e articoli aggiuntivi. Ogni salvataggio di
/// modifica controlla la versione sotto il lock della riga del listino.
/// </summary>
public sealed class PriceListPanelsService
{
	private readonly IPriceListRepository _repository;
	private readonly IServiceCatalogRepository _services;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly VatPolicy _vat;
	private readonly IRequestLanguage _language;
	private readonly PackageTableQueryValidator _packageTable;
	private readonly AdditionalItemTableQueryValidator _additionalTable;
	private readonly PackageIdsRequestValidator _packageIds;
	private readonly AdditionalItemIdsRequestValidator _additionalIds;
	private readonly SavePackageRequestValidator _packageValidator;
	private readonly SaveAdditionalItemRequestValidator _additionalValidator;

	public PriceListPanelsService(
		IPriceListRepository repository, IServiceCatalogRepository services, IUnitOfWork unitOfWork, CurrentProperty property, ICurrentUser user,
		CatalogAudit audit, VatPolicy vat, IRequestLanguage language, PackageTableQueryValidator packageTable, AdditionalItemTableQueryValidator additionalTable,
		PackageIdsRequestValidator packageIds, AdditionalItemIdsRequestValidator additionalIds, SavePackageRequestValidator packageValidator,
		SaveAdditionalItemRequestValidator additionalValidator)
	{
		_repository = repository;
		_services = services;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_vat = vat;
		_language = language;
		_packageTable = packageTable;
		_additionalTable = additionalTable;
		_packageIds = packageIds;
		_additionalIds = additionalIds;
		_packageValidator = packageValidator;
		_additionalValidator = additionalValidator;
	}

	// ---------- tabelle e tendine ----------

	public async Task<TablePage<PackageRowDto>> PackagesTableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_packageTable.EnsureValid(query);
		var (rows, total) = await _repository.ListPageAsync(propertyId, PriceListKind.Package, _language.Language, query.SearchText, query.Descending,
			query.Page, query.PageSize, ct);
		return new TablePage<PackageRowDto>(total, rows.Select(r => new PackageRowDto(r.PublicId, r.Name)).ToList());
	}

	public async Task<TablePage<AdditionalItemRowDto>> AdditionalItemsTableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_additionalTable.EnsureValid(query);
		var (rows, total) = await _repository.ListPageAsync(propertyId, PriceListKind.Additional, _language.Language, query.SearchText, query.Descending,
			query.Page, query.PageSize, ct);
		return new TablePage<AdditionalItemRowDto>(total, rows.Select(r => new AdditionalItemRowDto(r.PublicId, r.Name)).ToList());
	}

	public async Task<IReadOnlyList<ComboboxItem>> PackageComboboxAsync(CancellationToken ct = default)
		=> (await _repository.ListNamesAsync(await _property.IdAsync(ct), PriceListKind.Package, _language.Language, ct))
			.Select(r => new ComboboxItem(r.PublicId, r.Name)).ToList();

	public async Task<IReadOnlyList<ComboboxItem>> AreaComboboxAsync(CancellationToken ct = default)
		=> (await _repository.ListAreasAsync(await _property.IdAsync(ct), false, ct)).Select(a => new ComboboxItem(a.PublicId, a.Label)).ToList();

	/// <summary>Tutti gli articoli dell'elenco fisso, con gli articoli del magazzino di ognuno.</summary>
	public async Task<IReadOnlyList<PackageArticleDto>> PackageArticlesAsync(CancellationToken ct = default)
	{
		var items = await _repository.ListInventoryRefsAsync(await _property.IdAsync(ct), false, ct);
		return Enum.GetValues<InventoryArticle>().Select(a => new PackageArticleDto(Codes.Of(a), items.Where(i => i.Article == a)
			.Select(i => new PackageArticleItemDto(i.PublicId, i.Name, i.TotalQuantity)).ToList())).ToList();
	}

	// ---------- eliminazioni e duplicazioni ----------

	/// <summary>
	/// Elimina tutti i pacchetti o nessuno. Un articolo aggiuntivo legato solo a pacchetti della lista resterebbe valido per tutti:
	/// 409 sul primo pacchetto che lo blocca.
	/// </summary>
	public async Task DeletePackagesAsync(PackageIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_packageIds.EnsureValid(request);
		var packages = await LoadAllAsync(propertyId, request.IdPackages!, PriceListKind.Package, ct);
		var ids = packages.Select(p => p.Id).ToHashSet();
		var additionals = new Dictionary<long, PriceList>();
		foreach (var package in packages)
			foreach (var a in await _repository.ListLinkedAdditionalsAsync(package.Id, ct))
				additionals.TryAdd(a.Id, a);
		var orphans = additionals.Values.Where(a => a.Kind == PriceListKind.Additional
			&& a.Items.Where(i => i.ItemKind == PackageItemKind.LinkedPackage).All(i => i.LinkedPriceListId is { } l && ids.Contains(l))).ToList();
		foreach (var package in packages)
		{
			var blocked = orphans.Where(a => a.Items.Any(i => i.ItemKind == PackageItemKind.LinkedPackage && i.LinkedPriceListId == package.Id)).ToList();
			if (blocked.Count > 0)
				throw DomainException.Conflict(CatalogErrors.PriceListInUse, new Dictionary<string, object?>
				{
					["priceListName"] = NameOf(package),
					["additionalItems"] = (await NamesAsync(blocked, ct)),
				});
		}

		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			foreach (var package in packages)
			{
				foreach (var additional in additionals.Values.Where(a => a.Items.Any(i => i.ItemKind == PackageItemKind.LinkedPackage && i.LinkedPriceListId == package.Id)))
					additional.ReplaceItems(additional.Items.Where(i => !(i.ItemKind == PackageItemKind.LinkedPackage && i.LinkedPriceListId == package.Id))
						.Select(i => new PriceListItemData(i.ItemKind, i.InventoryItemId, i.IncludedSaleItemId, i.LinkedPriceListId, i.Quantity)).ToList());
				_repository.Remove(package);
			}
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		foreach (var package in packages)
			await RecordAsync(AuditActionCodes.Catalog.PriceListDeleted, package, ct);
	}

	public async Task DeleteAdditionalItemsAsync(AdditionalItemIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_additionalIds.EnsureValid(request);
		var items = await LoadAllAsync(propertyId, request.IdAdditionalItems!, PriceListKind.Additional, ct);
		foreach (var item in items)
			_repository.Remove(item);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var item in items)
			await RecordAsync(AuditActionCodes.Catalog.PriceListDeleted, item, ct);
	}

	public async Task DuplicatePackagesAsync(PackageIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_packageIds.EnsureValid(request);
		await DuplicateAsync(propertyId, await LoadAllAsync(propertyId, request.IdPackages!, PriceListKind.Package, ct), PriceListKind.Package, ct);
	}

	public async Task DuplicateAdditionalItemsAsync(AdditionalItemIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_additionalIds.EnsureValid(request);
		await DuplicateAsync(propertyId, await LoadAllAsync(propertyId, request.IdAdditionalItems!, PriceListKind.Additional, ct), PriceListKind.Additional, ct);
	}

	/// <summary>Copie di tutti i listini o di nessuno: prima i controlli su ogni listino, nell'ordine della richiesta.</summary>
	private async Task DuplicateAsync(long propertyId, IReadOnlyList<PriceList> sources, PriceListKind kind, CancellationToken ct)
	{
		var context = await ContextAsync(propertyId, ct);
		var areas = (await _repository.ListAreasAsync(propertyId, true, ct)).ToDictionary(a => a.Id);
		foreach (var source in sources)
			await EnsureCopyableAsync(source, context, areas, ct);

		var names = new ServicePanelSupport.CopyNameSets(await _repository.ListNamesByLanguageAsync(propertyId, kind, ct), PriceList.NameMaxLength);
		var services = await _services.FindPublicIdsAsync(sources.SelectMany(s => s.Items).Where(i => i.IncludedSaleItemId is not null)
			.Select(i => i.IncludedSaleItemId!.Value).Distinct().ToList(), ct);
		var live = services.Keys.ToHashSet();
		var copies = sources.Select(s => s.CopyAs(names.Next(s.DefaultLanguage, s.Name),
			s.Translations.ToDictionary(t => t.Language, t => names.Next(t.Language, t.Name)), _user.UserId, live)).ToList();
		foreach (var copy in copies)
		{
			if (copy.Kind == PriceListKind.Additional)
				DropHiddenDeletedSectors(copy, context);
			_repository.Add(copy);
		}
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var copy in copies)
			await RecordAsync(AuditActionCodes.Catalog.PriceListDuplicated, copy, ct);
	}

	private async Task EnsureCopyableAsync(PriceList p, PanelContext c, IReadOnlyDictionary<long, MapAreaRef> areas, CancellationToken ct)
	{
		var name = new Dictionary<string, object?> { ["priceListName"] = NameOf(p) };
		try
		{
			await _vat.ResolveAsync(p.PropertyId, p.VatRate, p.VatNature is { } n ? Codes.Of(n) : null, ct);
		}
		catch (DomainException e) when (e.Code == CatalogErrors.VatRateNotAllowed)
		{
			throw DomainException.Unprocessable(CatalogErrors.PriceListDuplicateVatRateNotAllowed,
				new Dictionary<string, object?>(name) { ["rates"] = e.Args?.GetValueOrDefault("rates") });
		}
		if (p.PeriodPrices.Any(x => x.TariffPeriodGroup is { } k && c.Periods.Deleted.Contains(k)))
			throw DomainException.Unprocessable(CatalogErrors.PriceListDuplicatePeriodNotFound, name);
		if (p.Areas.Any(a => !areas.TryGetValue(a.SpotId, out var area) || area.IsDeleted))
			throw DomainException.Unprocessable(CatalogErrors.PriceListDuplicateAreaNotFound, name);
		// Di un articolo aggiuntivo file abilitate e prezzi ridotti non si vedono nel pannello: quelli di file eliminate non
		// bloccano la copia, che li lascia fuori (DropHiddenDeletedSectors).
		IEnumerable<long> hidden = p.Kind == PriceListKind.Additional
			? []
			: p.EnabledSectors.Select(s => s.SectorId).Concat(p.ReducedPrices.Select(x => x.SectorId));
		if (hidden.Concat(p.SectorPrices.Select(s => s.SectorId))
				.Concat(p.PeriodPrices.Where(x => x.SectorId is not null).Select(x => x.SectorId!.Value))
				.Any(id => !c.IsLive(id)))
			throw DomainException.Unprocessable(CatalogErrors.PriceListDuplicateSectorNotFound, name);
	}

	/// <summary>
	/// Toglie da un articolo aggiuntivo file abilitate e prezzi ridotti di file eliminate: il pannello non li mostra, quindi
	/// l'utente non potrebbe toglierli da sé.
	/// </summary>
	private static void DropHiddenDeletedSectors(PriceList p, PanelContext c)
	{
		p.SetEnabledSectors(p.EnabledSectors.Select(s => s.SectorId).Where(c.IsLive).ToList());
		p.SetReducedPrices(p.ReducedPrices.Where(x => c.IsLive(x.SectorId))
			.ToDictionary(x => (x.ReducedSeasonId, x.SectorId), x => (x.Price, x.HalfDayPrice)));
	}

	// ---------- pacchetti ----------

	public async Task<PackageDto> GetPackageAsync(string? idPackage, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		var package = await LoadAsync(propertyId, ServicePanelSupport.ParseId(idPackage, CatalogErrors.PriceListNotFound), PriceListKind.Package, ct);
		return await PackageDtoAsync(package, await ContextAsync(propertyId, ct), ct);
	}

	public async Task CreatePackageAsync(SavePackageRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_packageValidator.EnsureValid(request);
		var package = PriceList.Create(propertyId, PriceListKind.Package, _user.UserId);
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			var context = await ContextAsync(propertyId, ct);
			await ApplyPackageAsync(package, request, context, true, ct);
			await _unitOfWork.SaveChangesAsync(ct);
			await ResetOtherDefaultsAsync(package, ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.PriceListCreated, package, ct);
	}

	/// <returns>La nuova versione.</returns>
	public async Task<string> UpdatePackageAsync(SavePackageRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_packageValidator.EnsureValid(request);
		var id = ServicePanelSupport.ParseId(request.IdPackage, CatalogErrors.PriceListNotFound);
		PriceList package;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockAsync(propertyId, id, ct);
			package = await LoadAsync(propertyId, id, PriceListKind.Package, ct);
			var context = await ContextAsync(propertyId, ct);
			// prima della versione, che cambia con la prima fila quando ci sono prezzi intermedi: così risponde il codice che dice cosa è cambiato
			EnsureFirstSector(request, context, false);
			VersionTag.EnsureMatches((await PackageDtoAsync(package, context, ct)).Version, expectedVersion);
			await ApplyPackageAsync(package, request, context, false, ct);
			await _unitOfWork.SaveChangesAsync(ct);
			await ResetOtherDefaultsAsync(package, ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.PriceListUpdated, package, ct);
		_unitOfWork.ClearTracking();
		return (await GetPackageAsync(id.ToString(), ct)).Version;
	}

	private async Task ApplyPackageAsync(PriceList p, SavePackageRequest r, PanelContext c, bool isNew, CancellationToken ct)
	{
		EnsureFirstSector(r, c, isNew);
		var (rate, nature) = await VatAsync(p, r.VatRate, ct);
		var methodId = await MethodIdAsync(r.CalculationMethod, ct);
		var restricted = r.IsSectorRestricted ?? false;
		var sectors = restricted ? EnabledSectors(r.IdSectors, c) : [];
		var areas = await AreasAsync(p.PropertyId, r.IdSectorAreas, ct);
		var inventory = (await _repository.ListInventoryRefsAsync(p.PropertyId, false, ct)).ToDictionary(i => i.PublicId, i => i.Id);
		// un articolo può avere più righe (articolo e articolo d'area): la quantità del pannello va sulla prima, le altre restano
		var items = new List<PriceListItemData>();
		var existing = p.Items.Where(i => i.InventoryItemId is not null && i.ItemKind is PackageItemKind.InventoryItem or PackageItemKind.AreaItem)
			.OrderBy(i => i.Id).GroupBy(i => i.InventoryItemId!.Value).ToDictionary(g => g.Key, g => g.ToList());
		foreach (var item in (r.Items ?? []).OfType<PackageItemDto>())
		{
			var inventoryId = inventory.TryGetValue(item.IdInventoryItem!.Value, out var iid) ? iid : throw DomainException.NotFound(CatalogErrors.InventoryItemNotFound);
			var quantity = (short)item.Quantity!.Value;
			if (existing.TryGetValue(inventoryId, out var rows))
				items.AddRange(rows.Select((x, i) => new PriceListItemData(x.ItemKind, inventoryId, null, null, i == 0 ? quantity : x.Quantity)));
			else
				items.Add(new PriceListItemData(p.IsAreaPackage ? PackageItemKind.AreaItem : PackageItemKind.InventoryItem, inventoryId, null, null, quantity));
		}
		items.AddRange(p.Items.Where(i => i.ItemKind == PackageItemKind.IncludedService)
			.Select(i => new PriceListItemData(i.ItemKind, i.InventoryItemId, i.IncludedSaleItemId, i.LinkedPriceListId, i.Quantity)));

		var language = SupportedLanguages.ParseOrDefault(r.DefaultLanguage);
		var names = (r.Translations ?? []).OfType<PackageTranslationDto>().Where(t => !string.IsNullOrWhiteSpace(t.PackageName))
			.ToDictionary(t => SupportedLanguages.ParseOrDefault(t.Language), t => t.PackageName!.Trim());

		p.Update(new PriceListData(names[language], Small(r.MaxPeopleQuantity), Small(r.MaxAdditionalItemQuantity), methodId,
			Parse<MonthlySetting>(r.MonthlySetting), Parse<WeekendSetting>(r.WeekendSetting), Channel(r.IsOnlineEnabled, r.IsOnlineOnly), p.IsAreaPackage,
			r.IsCumulative ?? false, r.IsPublicHolidaysIncluded ?? false, rate, nature, restricted, false));
		p.SetPanelData(language, r.IsOnlineEnabled ?? false, r.IncludedServices, r.IsIntermediatePricesIncluded ?? false);
		p.SetDefaults(r.IsDefault ?? false, r.IsDefaultOnline ?? false);
		p.SetTranslations(names.Where(n => n.Key != language).ToDictionary(n => n.Key, n => n.Value));
		p.ReplaceItems(items);
		p.SetEnabledSectors(sectors);
		p.SetAreas(areas);
		if (isNew)
			_repository.Add(p);
		await ApplyReducedAsync(p, r.ReducedSeasonalPrices, c, ct);
		ApplyPricing(p, r, c);
	}

	/// <summary>
	/// Prezzi stagionali ridotti: ogni elemento riusa la voce dello stabilimento con le stesse date e lo stesso nome (prima quella
	/// già legata), altrimenti ne crea una. Solo gli elementi nuovi o con le date cambiate non possono avere giorni in comune con gli altri.
	/// </summary>
	private async Task ApplyReducedAsync(PriceList p, IReadOnlyList<ReducedSeasonalPriceDto?>? request, PanelContext c, CancellationToken ct)
	{
		var elements = (request ?? []).OfType<ReducedSeasonalPriceDto>().Select(e => (
			From: PricingPanelRules.Day(e.StartsOn!.Value), To: PricingPanelRules.Day(e.EndsOn!.Value), Name: e.ReducedSeasonalPriceName!.Trim(),
			Prices: (e.SectorPrices ?? []).OfType<PanelSectorPriceDto>().ToList())).ToList();
		var seasons = await _repository.ListReducedSeasonsAsync(p.PropertyId, ct);
		var linked = p.ReducedSeasonLinks.Select(l => l.ReducedSeasonId).ToHashSet();
		var linkedDates = seasons.Where(s => linked.Contains(s.Id)).Select(s => (s.StartsOn, s.EndsOn)).ToHashSet();
		for (var i = 0; i < elements.Count; i++)
		{
			if (linkedDates.Contains((elements[i].From, elements[i].To)))
				continue;
			for (var j = 0; j < elements.Count; j++)
				if (j != i && elements[i].From <= elements[j].To && elements[j].From <= elements[i].To)
					throw new ValidationFailedException([new FieldError($"reducedSeasonalPrices[{i}].startsOn", ValidationErrorCodes.Invalid)]);
		}

		var chosen = new List<ReducedSeason>();
		var created = new List<ReducedSeason>();
		foreach (var e in elements)
		{
			var season = seasons.Where(s => s.StartsOn == e.From && s.EndsOn == e.To && string.Equals(s.Name.Trim(), e.Name, StringComparison.OrdinalIgnoreCase))
				.OrderBy(s => linked.Contains(s.Id) ? 0 : 1).ThenBy(s => s.Id).FirstOrDefault()
				?? created.FirstOrDefault(s => s.StartsOn == e.From && s.EndsOn == e.To && string.Equals(s.Name, e.Name, StringComparison.OrdinalIgnoreCase));
			if (season is null)
			{
				season = ReducedSeason.Create(p.PropertyId, e.Name, e.From, e.To);
				_repository.AddReducedSeason(season);
				created.Add(season);
			}
			if (chosen.Contains(season))
				throw new ValidationFailedException([new FieldError("reducedSeasonalPrices", ValidationErrorCodes.Invalid)]);
			chosen.Add(season);
		}
		if (created.Count > 0 || p.Id == 0)
			await _unitOfWork.SaveChangesAsync(ct);
		foreach (var season in created)
			await _audit.RecordAsync(AuditActionCodes.Catalog.ReducedSeasonCreated, AuditActionCodes.Catalog.Targets.ReducedSeason, season.PublicId,
				new Dictionary<string, object?> { ["name"] = season.Name, ["startsOn"] = season.StartsOn, ["endsOn"] = season.EndsOn }, ct);

		p.SetReducedSeasons(chosen.Select(s => s.Id).ToList());
		var prices = new Dictionary<(long, long), (decimal?, decimal?)>();
		for (var i = 0; i < elements.Count; i++)
			foreach (var row in elements[i].Prices)
				if (c.LiveId(row.IdSector!.Value) is { } sectorId)
					prices[(chosen[i].Id, sectorId)] = (Money(row.SeasonalPrice), Money(row.SeasonalHalfDayPrice));
		p.SetReducedPrices(prices);
	}

	private async Task<PackageDto> PackageDtoAsync(PriceList p, PanelContext c, CancellationToken ct)
	{
		var inventory = (await _repository.ListInventoryRefsAsync(p.PropertyId, true, ct)).ToDictionary(i => i.Id, i => i.PublicId);
		var areas = (await _repository.ListAreasAsync(p.PropertyId, true, ct)).ToDictionary(a => a.Id, a => a.PublicId);
		var seasons = (await _repository.ListReducedSeasonsAsync(p.PropertyId, ct)).ToDictionary(s => s.Id);
		var pricing = await PricingAsync(p, c, ct);
		var dto = new PackageDto(
			p.PublicId, SupportedLanguages.Code(p.DefaultLanguage), Translations(p), p.MaxAdditionalItems, p.MaxPeople,
			p.Items.Where(i => i.ItemKind is PackageItemKind.InventoryItem or PackageItemKind.AreaItem && i.InventoryItemId is { } iid && inventory.ContainsKey(iid))
				.OrderBy(i => i.Id).GroupBy(i => i.InventoryItemId!.Value).Select(g => g.First())
				.OrderBy(i => inventory[i.InventoryItemId!.Value]).Select(i => new PackageItemDto(inventory[i.InventoryItemId!.Value], i.Quantity)).ToList(),
			p.IncludedServices,
			p.Areas.Where(a => areas.ContainsKey(a.SpotId)).Select(a => areas[a.SpotId]).Order().ToList(),
			p.IsSectorRestricted, p.IsSectorRestricted ? c.Order(p.EnabledSectors.Select(s => s.SectorId)).Select(c.PublicId).ToList() : [],
			p.IsDefault, p.IsDefaultOnline, p.IsOnlineEnabled, p.SalesChannel == SalesChannel.OnlineOnly,
			p.ReducedSeasonLinks.Where(l => seasons.ContainsKey(l.ReducedSeasonId)).Select(l => seasons[l.ReducedSeasonId])
				.OrderBy(s => s.StartsOn).ThenBy(s => s.EndsOn).ThenBy(s => s.Name).Select(s => new ReducedSeasonalPriceDto(
					Utc(s.StartsOn), Utc(s.EndsOn), s.Name,
					c.Order(p.ReducedPrices.Where(x => x.ReducedSeasonId == s.Id && c.IsLive(x.SectorId)).Select(x => x.SectorId))
						.Select(sid => p.ReducedPrices.First(x => x.ReducedSeasonId == s.Id && x.SectorId == sid))
						.Select(x => (PanelSectorPriceDto?)new PanelSectorPriceDto(c.PublicId(x.SectorId), x.HalfDayPrice, x.Price)).ToList())).ToList(),
			pricing.SectorPrices, pricing.PeriodPrices, p.VatRate, pricing.Method, p.IsCumulative, Code(p.MonthlySetting), Code(p.WeekendSetting),
			p.AllowsPublicHolidays, pricing.Holidays, p.IsIntermediatePricesIncluded, pricing.Intermediate, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	// ---------- articoli aggiuntivi ----------

	public async Task<AdditionalItemDto> GetAdditionalItemAsync(string? idAdditionalItem, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		var item = await LoadAsync(propertyId, ServicePanelSupport.ParseId(idAdditionalItem, CatalogErrors.PriceListNotFound), PriceListKind.Additional, ct);
		return await AdditionalDtoAsync(item, await ContextAsync(propertyId, ct), ct);
	}

	public async Task CreateAdditionalItemAsync(SaveAdditionalItemRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_additionalValidator.EnsureValid(request);
		var item = PriceList.Create(propertyId, PriceListKind.Additional, _user.UserId);
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await ApplyAdditionalAsync(item, request, await ContextAsync(propertyId, ct), true, ct);
			_repository.Add(item);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.PriceListCreated, item, ct);
	}

	/// <returns>La nuova versione.</returns>
	public async Task<string> UpdateAdditionalItemAsync(SaveAdditionalItemRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_additionalValidator.EnsureValid(request);
		var id = ServicePanelSupport.ParseId(request.IdAdditionalItem, CatalogErrors.PriceListNotFound);
		PriceList item;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockAsync(propertyId, id, ct);
			item = await LoadAsync(propertyId, id, PriceListKind.Additional, ct);
			var context = await ContextAsync(propertyId, ct);
			// prima della versione, che cambia con la prima fila quando ci sono prezzi intermedi: così risponde il codice che dice cosa è cambiato
			EnsureFirstSector(request, context, false);
			VersionTag.EnsureMatches((await AdditionalDtoAsync(item, context, ct)).Version, expectedVersion);
			await ApplyAdditionalAsync(item, request, context, false, ct);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.PriceListUpdated, item, ct);
		_unitOfWork.ClearTracking();
		return (await GetAdditionalItemAsync(id.ToString(), ct)).Version;
	}

	/// <summary>Nome, traduzioni, quantità e dati che il pannello non mostra restano com'erano; un articolo diverso dà il suo nome.</summary>
	private async Task ApplyAdditionalAsync(PriceList p, SaveAdditionalItemRequest r, PanelContext c, bool isNew, CancellationToken ct)
	{
		EnsureFirstSector(r, c, isNew);
		var (rate, nature) = await VatAsync(p, r.VatRate, ct);
		var methodId = await MethodIdAsync(r.CalculationMethod, ct);
		var inventory = (await _repository.ListInventoryRefsAsync(p.PropertyId, false, ct)).ToDictionary(i => i.PublicId);
		var article = inventory.GetValueOrDefault(r.IdArticle!.Value) ?? throw DomainException.NotFound(CatalogErrors.InventoryItemNotFound);
		var packageIds = r.IdPackages ?? [];
		var packages = await _repository.FindIdsAsync(p.PropertyId, packageIds, PriceListKind.Package, ct);
		if (packages.Count != packageIds.Count)
			throw DomainException.NotFound(CatalogErrors.PackageNotFound);

		var current = p.Items.Where(i => i.ItemKind is PackageItemKind.InventoryItem or PackageItemKind.AreaItem && i.InventoryItemId is not null)
			.OrderBy(i => i.Id).ToList();
		var sameArticle = current.FirstOrDefault()?.InventoryItemId == article.Id;
		var items = sameArticle
			? current.Select(i => new PriceListItemData(i.ItemKind, i.InventoryItemId, null, null, i.Quantity)).ToList()
			: [new PriceListItemData(PackageItemKind.InventoryItem, article.Id, null, null, 1)];
		var links = p.Items.Where(i => i.ItemKind == PackageItemKind.LinkedPackage && i.LinkedPriceListId is not null)
			.GroupBy(i => i.LinkedPriceListId!.Value).ToDictionary(g => g.Key, g => g.First().Quantity);
		items.AddRange(packageIds.Select(id => new PriceListItemData(PackageItemKind.LinkedPackage, null, null, packages[id],
			links.GetValueOrDefault(packages[id], (short)100))));
		items.AddRange(p.Items.Where(i => i.ItemKind == PackageItemKind.IncludedService)
			.Select(i => new PriceListItemData(i.ItemKind, i.InventoryItemId, i.IncludedSaleItemId, i.LinkedPriceListId, i.Quantity)));

		var name = isNew || !sameArticle ? article.Name : p.Name;
		p.Update(new PriceListData(name, p.MaxPeople, null, methodId, Parse<MonthlySetting>(r.MonthlySetting), Parse<WeekendSetting>(r.WeekendSetting),
			Channel(r.IsOnlineEnabled, r.IsOnlineOnly), false, r.IsCumulative ?? false, r.IsPublicHolidaysIncluded ?? false, rate, nature,
			p.IsSectorRestricted, r.IsMapAssignable ?? false));
		p.SetPanelData(isNew || !sameArticle ? SupportedLanguages.Default : p.DefaultLanguage, r.IsOnlineEnabled ?? false, null,
			r.IsIntermediatePricesIncluded ?? false);
		if (!isNew && !sameArticle)
			p.SetTranslations(new Dictionary<AppLanguage, string>());
		p.ReplaceItems(items);
		DropHiddenDeletedSectors(p, c);
		ApplyPricing(p, r, c);
	}

	private async Task<AdditionalItemDto> AdditionalDtoAsync(PriceList p, PanelContext c, CancellationToken ct)
	{
		var inventory = (await _repository.ListInventoryRefsAsync(p.PropertyId, true, ct)).ToDictionary(i => i.Id, i => i.PublicId);
		var packages = await _repository.FindPublicIdsAsync(p.Items.Where(i => i.LinkedPriceListId is not null).Select(i => i.LinkedPriceListId!.Value).ToList(), ct);
		var pricing = await PricingAsync(p, c, ct);
		var article = p.Items.Where(i => i.ItemKind is PackageItemKind.InventoryItem or PackageItemKind.AreaItem && i.InventoryItemId is { } iid && inventory.ContainsKey(iid))
			.OrderBy(i => i.Id).Select(i => (Guid?)inventory[i.InventoryItemId!.Value]).FirstOrDefault();
		var dto = new AdditionalItemDto(
			p.PublicId, article,
			p.Items.Where(i => i.ItemKind == PackageItemKind.LinkedPackage && i.LinkedPriceListId is { } l && packages.ContainsKey(l))
				.Select(i => packages[i.LinkedPriceListId!.Value]).Distinct().Order().ToList(),
			p.IsOnlineEnabled, p.SalesChannel == SalesChannel.OnlineOnly, p.IsMapAssignable, pricing.SectorPrices, pricing.PeriodPrices, p.VatRate,
			pricing.Method, p.IsCumulative, Code(p.MonthlySetting), Code(p.WeekendSetting), p.AllowsPublicHolidays, pricing.Holidays,
			p.IsIntermediatePricesIncluded, pricing.Intermediate, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	// ---------- tab Listino ----------

	private sealed record Pricing(
		IReadOnlyList<PanelSectorPriceDto> SectorPrices, IReadOnlyList<PanelPeriodPriceDto> PeriodPrices, string? Method,
		IReadOnlyList<DateTime> Holidays, IReadOnlyList<IntermediatePriceDto> Intermediate);

	private async Task<Pricing> PricingAsync(PriceList p, PanelContext c, CancellationToken ct)
	{
		var method = p.CalculationMethodId is { } mid ? (await _repository.ListCalculationMethodsAsync(ct)).FirstOrDefault(m => m.Id == mid)?.Code : null;
		var sectorPrices = c.Order(p.SectorPrices.Where(s => c.IsLive(s.SectorId) && (s.BasePrice is not null || s.HalfDayPrice is not null)).Select(s => s.SectorId))
			.Select(id => p.SectorPrices.First(s => s.SectorId == id)).Select(s => new PanelSectorPriceDto(c.PublicId(s.SectorId), s.HalfDayPrice, s.BasePrice)).ToList();
		var periodPrices = p.PeriodPrices.Where(x => x.HasRates && (x.SectorId is null || c.IsLive(x.SectorId.Value))
				&& !(x.TariffPeriodGroup is { } k && c.Periods.Deleted.Contains(k)))
			.OrderBy(x => x.SectorId is null ? -1 : c.Position(x.SectorId.Value)).ThenBy(x => x.TariffPeriodGroup)
			.Select(x => new PanelPeriodPriceDto(x.SectorId is { } s ? c.PublicId(s) : null, x.TariffPeriodGroup, x.HalfDayPrice, x.DailyPrice, x.WeekendPrice,
				x.HalfDayWeekendPrice, x.HalfDay7Price, x.Days7Price, x.HalfDay14Price, x.Days14Price, x.HalfDayMonthlyPrice, x.MonthlyPrice)).ToList();
		var holidays = p.DatePrices.Where(d => d.Kind == DatePriceKind.Holiday).Select(d => d.PriceDate).Distinct().Order().Select(Utc).ToList();
		var (first, others) = Intermediate(p, c);
		var intermediate = first.Select(x => new IntermediatePriceDto(x.Key.Period, true, x.Key.Days, x.Value))
			.Concat(others.Select(x => new IntermediatePriceDto(x.Key.Period, false, x.Key.Days, x.Value)))
			.OrderByDescending(x => x.IsFirstRow).ThenBy(x => x.IdPeriod).ThenBy(x => x.DayQuantity).ToList();
		return new Pricing(sectorPrices, periodPrices, method, holidays, intermediate);
	}

	/// <summary>
	/// Prezzi intermedi che il pannello vede: «Fila 1» dalla prima fila; «Altre file» solo se uguali in tutte le altre file che in quel
	/// periodo hanno un prezzo. Solo periodi che esistono e fino a 90 giorni.
	/// </summary>
	private static (Dictionary<(short Period, short Days), decimal> First, Dictionary<(short Period, short Days), decimal> Others) Intermediate(PriceList p, PanelContext c)
	{
		var first = new Dictionary<(short, short), decimal>();
		var others = new Dictionary<(short, short), decimal>();
		if (c.FirstSectorId is not { } firstSector)
			return (first, others);
		var rows = p.PeriodPrices.Where(x => x.SectorId is { } s && c.IsLive(s) && x.TariffPeriodGroup is { } k && c.Periods.Live.Contains(k)).ToList();
		foreach (var row in rows.Where(x => x.SectorId == firstSector))
			foreach (var stay in row.StayPriceOverrides.Where(s => s.StayDays <= PriceListStayPrice.MaxStayDays))
				first[(row.TariffPeriodGroup!.Value, stay.StayDays)] = stay.Price;
		foreach (var period in rows.Where(x => x.SectorId != firstSector && (x.HasRates || x.StayPriceOverrides.Count > 0)).GroupBy(x => x.TariffPeriodGroup!.Value))
		{
			var group = period.ToList();
			foreach (var days in group.SelectMany(x => x.StayPriceOverrides).Select(s => s.StayDays).Where(d => d <= PriceListStayPrice.MaxStayDays).Distinct())
			{
				var prices = group.Select(x => x.StayPriceOverrides.FirstOrDefault(s => s.StayDays == days)?.Price).ToList();
				if (prices.All(v => v is not null) && prices.Distinct().Count() == 1)
					others[(period.Key, days)] = prices[0]!.Value;
			}
		}
		return (first, others);
	}

	/// <summary>Scrive la tab Listino: righe di settori e periodi eliminati scartate, righe senza prezzi non salvate.</summary>
	private static void ApplyPricing(PriceList p, IPanelPricing r, PanelContext c)
	{
		var (readFirst, readOthers) = Intermediate(p, c);

		p.SetSectorPrices((r.SectorPrices ?? []).OfType<PanelSectorPriceDto>()
			.Where(x => c.LiveId(x.IdSector!.Value) is not null && (x.SeasonalPrice is not null || x.SeasonalHalfDayPrice is not null))
			.ToDictionary(x => c.LiveId(x.IdSector!.Value)!.Value, x => (Money(x.SeasonalPrice), Money(x.SeasonalHalfDayPrice))));

		var rows = new List<PeriodPriceData>();
		foreach (var x in (r.PeriodPrices ?? []).OfType<PanelPeriodPriceDto>())
		{
			long? sector = null;
			if (x.IdSector is { } sid)
			{
				if (c.LiveId(sid) is not { } live)
					continue;
				sector = live;
			}
			var key = x.IdPeriod is { } k ? (short?)k : null;
			if (key is { } kk && c.Periods.Deleted.Contains(kk))
				continue;
			rows.Add(new PeriodPriceData(sector, key, Money(x.HalfDayPrice), Money(x.HalfDayWeekendPrice), Money(x.DailyPrice), Money(x.WeekendPrice),
				Money(x.HalfDaySevenDaysPrice), Money(x.SevenDaysPrice), Money(x.HalfDayFourteenDaysPrice), Money(x.FourteenDaysPrice),
				Money(x.HalfDayMonthlyPrice), Money(x.MonthlyPrice), new Dictionary<short, decimal>()));
		}
		var withPrices = rows.Count(x => PricingPanelRules.Prices(new PanelPeriodPriceDto(null, null, x.HalfDay, x.Daily, x.Weekend, x.HalfDayWeekend, x.HalfDay7,
			x.Days7, x.HalfDay14, x.Days14, x.HalfDayMonthly, x.Monthly)).Any(v => v is not null));
		if (withPrices > SavePriceListRequestValidator.MaxPeriodRows && withPrices > p.PeriodPrices.Count(x => x.HasRates))
			throw new ValidationFailedException([new FieldError("periodPrices", ValidationErrorCodes.Invalid)]);
		p.SetPeriodRates(rows);

		if (r.IsIntermediatePricesIncluded != true)
			p.ClearIntermediatePrices();
		else if (c.FirstSectorId is { } firstSector)
		{
			var sent = (r.IntermediatePrices ?? []).OfType<IntermediatePriceDto>().Where(x => c.Periods.Live.Contains((short)x.IdPeriod!.Value)).ToList();
			var sentFirst = sent.Where(x => x.IsFirstRow == true).ToDictionary(x => ((short)x.IdPeriod!.Value, (short)x.DayQuantity!.Value), x => Money(x.Price)!.Value);
			var sentOthers = sent.Where(x => x.IsFirstRow == false).ToDictionary(x => ((short)x.IdPeriod!.Value, (short)x.DayQuantity!.Value), x => Money(x.Price)!.Value);
			var otherSectors = c.LiveSectors.Where(s => s != firstSector).ToList();

			foreach (var ((period, days), _) in readFirst.Where(x => !sentFirst.ContainsKey(x.Key)))
				p.PeriodPrices.FirstOrDefault(x => x.SectorId == firstSector && x.TariffPeriodGroup == period)?.RemoveStay(days);
			foreach (var ((period, days), price) in sentFirst)
				p.PeriodRow(firstSector, period).SetStay(days, price);

			foreach (var ((period, days), _) in readOthers.Where(x => !sentOthers.ContainsKey(x.Key)))
				foreach (var row in p.PeriodPrices.Where(x => x.SectorId is { } s && s != firstSector && x.TariffPeriodGroup == period))
					row.RemoveStay(days);
			foreach (var ((period, days), price) in sentOthers)
				foreach (var sector in otherSectors)
					p.PeriodRow(sector, period).SetStay(days, price);
		}
		p.DropDeletedPeriodRows(c.IsLive, c.Periods.Deleted);
		p.DropEmptyPeriodRows();
		if (r.IsIntermediatePricesIncluded == true && p.PeriodPrices.Any(x => x.StayPriceOverrides.Count > 0))
			p.IncludeIntermediatePrices();

		p.SetHolidays(r.IsPublicHolidaysIncluded == true ? (r.PublicHolidayDates ?? []).Select(PricingPanelRules.Day).Distinct().ToList() : []);
	}

	// ---------- supporto ----------

	/// <summary>File dello stabilimento (anche eliminate) e periodi della stagione.</summary>
	private sealed class PanelContext
	{
		private readonly Dictionary<long, SectorRef> _byId;
		private readonly Dictionary<Guid, SectorRef> _byPublicId;
		private readonly Dictionary<long, int> _position;

		public PanelContext(IReadOnlyList<SectorRef> sectors, PeriodKeyStates periods)
		{
			_byId = sectors.ToDictionary(s => s.Id);
			_byPublicId = sectors.ToDictionary(s => s.PublicId);
			_position = sectors.Select((s, i) => (s.Id, i)).ToDictionary(x => x.Id, x => x.i);
			LiveSectors = sectors.Where(s => !s.IsDeleted).Select(s => s.Id).ToList();
			Periods = periods;
		}

		public IReadOnlyList<long> LiveSectors { get; }
		public PeriodKeyStates Periods { get; }
		public long? FirstSectorId => LiveSectors.Count > 0 ? LiveSectors[0] : null;
		public Guid? FirstSectorPublicId => FirstSectorId is { } id ? _byId[id].PublicId : null;
		public bool IsLive(long id) => _byId.TryGetValue(id, out var s) && !s.IsDeleted;
		public long? LiveId(Guid publicId) => _byPublicId.TryGetValue(publicId, out var s) && !s.IsDeleted ? s.Id : null;
		public Guid PublicId(long id) => _byId.TryGetValue(id, out var s) ? s.PublicId : Guid.Empty;
		public int Position(long id) => _position.GetValueOrDefault(id, int.MaxValue);
		public IEnumerable<long> Order(IEnumerable<long> ids) => ids.Distinct().Where(_byId.ContainsKey).OrderBy(Position);
	}

	private async Task<PanelContext> ContextAsync(long propertyId, CancellationToken ct)
		=> new(await _repository.ListSectorRefsAsync(propertyId, ct), await _repository.ListPeriodKeyStatesAsync(propertyId, ct));

	/// <summary>Con i prezzi intermedi «Fila 1» deve essere ancora la prima fila.</summary>
	private static void EnsureFirstSector(IPanelPricing r, PanelContext c, bool isNew)
	{
		if (r.IsIntermediatePricesIncluded != true || isNew && r.IdFirstSector is null)
			return;
		if (r.IdFirstSector != c.FirstSectorPublicId)
			throw DomainException.Conflict(CatalogErrors.FirstSectorChanged);
	}

	private Task<(decimal? Rate, VatNature? Nature)> VatAsync(PriceList p, decimal? rate, CancellationToken ct)
		=> _vat.ResolveAsync(p.PropertyId, rate, rate is null && p.VatNature is { } n ? Codes.Of(n) : null, ct);

	private async Task<short?> MethodIdAsync(string? code, CancellationToken ct)
		=> code is null ? null : (await _repository.ListCalculationMethodsAsync(ct)).FirstOrDefault(m => m.Code == code)?.Id
			?? throw DomainException.Unprocessable(CatalogErrors.CalculationMethodNotFound);

	private static IReadOnlyList<long> EnabledSectors(IReadOnlyList<Guid>? ids, PanelContext c)
		=> (ids ?? []).Distinct().Select(id => c.LiveId(id) ?? throw DomainException.NotFound(CatalogErrors.SectorNotFound)).ToList();

	private async Task<IReadOnlyList<long>> AreasAsync(long propertyId, IReadOnlyList<Guid>? ids, CancellationToken ct)
	{
		if (ids is not { Count: > 0 })
			return [];
		var areas = (await _repository.ListAreasAsync(propertyId, false, ct)).ToDictionary(a => a.PublicId, a => a.Id);
		return ids.Distinct().Select(id => areas.TryGetValue(id, out var spot) ? spot : throw DomainException.NotFound(CatalogErrors.MapSpotNotFound)).ToList();
	}

	/// <summary>Un solo predefinito (e un solo predefinito online) per tipo di listino, nella stessa transazione.</summary>
	private async Task ResetOtherDefaultsAsync(PriceList priceList, CancellationToken ct)
	{
		if (!priceList.IsDefault && !priceList.IsDefaultOnline)
			return;
		foreach (var other in await _repository.ListDefaultsAsync(priceList.PropertyId, priceList.Kind, priceList.Id, ct))
			other.SetDefaults(other.IsDefault && !priceList.IsDefault, other.IsDefaultOnline && !priceList.IsDefaultOnline);
		await _unitOfWork.SaveChangesAsync(ct);
	}

	private async Task<PriceList> LoadAsync(long propertyId, Guid id, PriceListKind kind, CancellationToken ct)
		=> await _repository.FindAsync(propertyId, id, ct) is { } p && p.Kind == kind ? p : throw DomainException.NotFound(CatalogErrors.PriceListNotFound);

	private async Task<IReadOnlyList<PriceList>> LoadAllAsync(long propertyId, IReadOnlyList<Guid> ids, PriceListKind kind, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _repository.FindManyAsync(propertyId, distinct, ct)).Where(p => p.Kind == kind).ToDictionary(p => p.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.PriceListNotFound)).ToList();
	}

	private string NameOf(PriceList p)
		=> p.DefaultLanguage == _language.Language ? p.Name : p.Translations.FirstOrDefault(t => t.Language == _language.Language)?.Name ?? p.Name;

	private async Task<IReadOnlyList<string>> NamesAsync(IReadOnlyList<PriceList> lists, CancellationToken ct)
	{
		var full = await _repository.FindManyAsync(lists[0].PropertyId, lists.Select(l => l.PublicId).ToList(), ct);
		return full.Select(NameOf).Order(StringComparer.CurrentCultureIgnoreCase).ToList();
	}

	private static IReadOnlyList<PackageTranslationDto> Translations(PriceList p)
		=> new[] { new PackageTranslationDto(SupportedLanguages.Code(p.DefaultLanguage), p.Name) }
			.Concat(p.Translations.Where(t => t.Language != p.DefaultLanguage).OrderBy(t => t.Language)
				.Select(t => new PackageTranslationDto(SupportedLanguages.Code(t.Language), t.Name)))
			.ToList();

	private static SalesChannel Channel(bool? online, bool? onlineOnly)
		=> onlineOnly == true ? SalesChannel.OnlineOnly : online == true ? SalesChannel.ManagerAndOnline : SalesChannel.ManagerOnly;

	private static T? Parse<T>(string? code) where T : struct, Enum => code is not null && Codes.TryParse<T>(code, out var v) ? v : null;

	private static string? Code<T>(T? value) where T : struct, Enum => value is { } v ? Codes.Of(v) : null;

	private static short? Small(int? value) => value is { } v ? (short)v : null;

	private static decimal? Money(decimal? value) => value is { } v ? decimal.Round(v, 2, MidpointRounding.AwayFromZero) : null;

	private static DateTime Utc(DateOnly day) => day.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

	private Task RecordAsync(string actionCode, PriceList priceList, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.PriceList, priceList.PublicId,
			new Dictionary<string, object?> { ["name"] = priceList.Name, ["kind"] = Codes.Of(priceList.Kind) }, ct);
}
