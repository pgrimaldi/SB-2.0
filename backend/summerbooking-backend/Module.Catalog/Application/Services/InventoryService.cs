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

namespace Module.Catalog.Application.Services;

/// <summary>Magazzino dello stabilimento (Impostazioni › Magazzino e pagina Magazzino).</summary>
public sealed class InventoryService
{
	private readonly IInventoryItemRepository _items;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly InventoryItemListQueryValidator _listValidator;
	private readonly SaveInventoryItemRequestValidator _saveValidator;
	private readonly BulkIdsRequestValidator _bulkValidator;
	private readonly InventoryTableQueryValidator _tableValidator;
	private readonly WarehouseTableQueryValidator _warehouseValidator;
	private readonly AddWarehouseItemRequestValidator _addValidator;
	private readonly DeleteWarehouseItemsRequestValidator _deleteValidator;
	private readonly DuplicateWarehouseItemsRequestValidator _duplicateValidator;
	private readonly IInventoryCommitments _commitments;
	private readonly IDateTimeProvider _clock;

	/// <summary>Tentativi di una duplicazione quando un altro salvataggio prende lo stesso nome nel frattempo.</summary>
	private const int CopyAttempts = 3;
	private const string NameConstraint = "uq_catalog_inventory_items_property_name";

	public InventoryService(
		IInventoryItemRepository items, IUnitOfWork unitOfWork, CurrentProperty property, ICurrentUser user, CatalogAudit audit,
		InventoryItemListQueryValidator listValidator, SaveInventoryItemRequestValidator saveValidator, BulkIdsRequestValidator bulkValidator,
		InventoryTableQueryValidator tableValidator, WarehouseTableQueryValidator warehouseValidator, AddWarehouseItemRequestValidator addValidator,
		DeleteWarehouseItemsRequestValidator deleteValidator, DuplicateWarehouseItemsRequestValidator duplicateValidator,
		IInventoryCommitments commitments, IDateTimeProvider clock)
	{
		_items = items;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_listValidator = listValidator;
		_saveValidator = saveValidator;
		_bulkValidator = bulkValidator;
		_tableValidator = tableValidator;
		_warehouseValidator = warehouseValidator;
		_addValidator = addValidator;
		_deleteValidator = deleteValidator;
		_duplicateValidator = duplicateValidator;
		_commitments = commitments;
		_clock = clock;
	}

	public static IReadOnlyList<InventoryArticleDto> Articles()
		=> Enum.GetValues<InventoryArticle>()
			.Select(a => new InventoryArticleDto(Codes.Of(a), InventoryArticles.IsMapPlaceable(a), IsMapArea(a)))
			.ToList();

	/// <summary>
	/// Articolo che sulla mappa è un'area: lo decide il tipo di postazione con lo stesso codice, così l'elenco e la mappa
	/// non possono divergere.
	/// </summary>
	private static bool IsMapArea(InventoryArticle article)
		=> Codes.TryParse<SpotType>(Codes.Of(article), out var type) && MapSpot.IsAreaType(type);

	public async Task<PagedResult<InventoryItemDto>> ListAsync(InventoryItemListQuery query, CancellationToken ct = default)
	{
		_listValidator.EnsureValid(query);
		var filter = new InventoryItemFilter(
			await _property.IdAsync(ct), string.IsNullOrWhiteSpace(query.Search) ? null : query.Search.Trim(),
			query.SortBy ?? InventorySortFields.Name, query.SortDir == SortDirections.Desc);
		var (items, total) = await _items.ListAsync(filter, query.Page, query.PageSize, ct);
		return new PagedResult<InventoryItemDto>(total, query.Page, query.PageSize, items.Select(InventoryItemDto.FromEntity).ToList());
	}

	/// <summary>Tabella di Impostazioni › Magazzino.</summary>
	public async Task<TablePage<InventoryItemRowDto>> TableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_tableValidator.EnsureValid(query);
		var sortBy = string.IsNullOrEmpty(query.SortField) ? InventorySortFields.Name : query.SortField;
		var filter = new InventoryItemFilter(propertyId, query.SearchText, sortBy, query.Descending);
		var (items, total) = await _items.ListAsync(filter, query.Page, query.PageSize, ct);
		return new TablePage<InventoryItemRowDto>(total,
			items.Select(i => new InventoryItemRowDto(i.PublicId, i.Name, i.TotalQuantity, i.LowStockThreshold)).ToList());
	}

	/// <summary>
	/// Tabella della pagina Magazzino: per ogni articolo i pezzi disponibili oggi, nell'ora dello stabilimento. I
	/// disponibili vengono da Booking, quindi ordinamento e pagine si fanno qui su tutti gli articoli, che sono pochi.
	/// </summary>
	public async Task<TablePage<WarehouseRowDto>> WarehouseTableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_warehouseValidator.EnsureValid(query);
		var items = await _items.SearchAllAsync(propertyId, query.SearchText, ct);
		var committed = await _commitments.ListDayQuantitiesAsync(_property.PublicId, items.Select(i => i.PublicId).ToList(),
			DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow)), ct);
		// la posizione nell'elenco è l'ordine naturale del nome e poi l'id: vale per il nome e per le parità
		var rows = items.Select((i, position) => (Position: position, Row: new WarehouseRowDto(
			i.PublicId, i.Name, i.TotalQuantity, i.TotalQuantity - committed.GetValueOrDefault(i.PublicId), i.LowStockThreshold,
			i.LowStockAlertEnabled))).ToList();
		var sortField = string.IsNullOrEmpty(query.SortField) ? WarehouseSortFields.Name : query.SortField;
		// senza soglia sempre in fondo, in tutte e due le direzioni
		var sorted = (sortField, query.Descending) switch
		{
			(WarehouseSortFields.TotalQuantity, false) => rows.OrderBy(r => r.Row.TotalQuantity),
			(WarehouseSortFields.TotalQuantity, true) => rows.OrderByDescending(r => r.Row.TotalQuantity),
			(WarehouseSortFields.AvailableQuantity, false) => rows.OrderBy(r => r.Row.AvailableQuantity),
			(WarehouseSortFields.AvailableQuantity, true) => rows.OrderByDescending(r => r.Row.AvailableQuantity),
			(WarehouseSortFields.LowStockThreshold, false) => rows.OrderBy(r => r.Row.LowStockThreshold is null).ThenBy(r => r.Row.LowStockThreshold),
			(WarehouseSortFields.LowStockThreshold, true) => rows.OrderBy(r => r.Row.LowStockThreshold is null).ThenByDescending(r => r.Row.LowStockThreshold),
			(_, true) => rows.OrderByDescending(r => r.Position),
			_ => rows.OrderBy(r => r.Position),
		};
		var skip = (long)(query.Page - 1) * query.PageSize;
		IReadOnlyList<WarehouseRowDto> page = skip >= rows.Count
			? []
			: sorted.ThenBy(r => r.Position).Skip((int)skip).Take(query.PageSize).Select(r => r.Row).ToList();
		return new TablePage<WarehouseRowDto>(rows.Count, page);
	}

	/// <summary>Tendina degli articoli, in ordine naturale di nome.</summary>
	public async Task<IReadOnlyList<ComboboxItem>> ComboboxAsync(CancellationToken ct = default)
		=> (await _items.ListAllAsync(await _property.IdAsync(ct), ct)).Select(i => new ComboboxItem(i.PublicId, i.Name)).ToList();

	/// <summary>
	/// Aggiunge pezzi a un articolo. La riga resta bloccata dalla lettura al salvataggio: due aggiunte contemporanee
	/// contano tutte e due e le regole sulla nuova quantità valgono su quella vera.
	/// </summary>
	public async Task AddStockAsync(AddWarehouseItemRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_addValidator.EnsureValid(request);
		var id = request.IdArticle!.Value;
		var quantity = request.TotalQuantity!.Value;

		InventoryItem item;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _items.LockAsync(propertyId, id, ct);
			item = await _items.FindAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.InventoryItemNotFound);
			var total = (long)item.TotalQuantity + quantity;
			if (total > int.MaxValue)
				throw DomainException.Unprocessable(CatalogErrors.InventoryQuantityOutOfRange,
					new Dictionary<string, object?> { ["max"] = int.MaxValue - item.TotalQuantity });
			if (request.LowStockThreshold > total)
				throw DomainException.Unprocessable(CatalogErrors.InventoryThresholdAboveQuantity,
					new Dictionary<string, object?> { ["max"] = total });

			item.AddStock(quantity, request.LowStockThreshold, request.LowStockAlertEnabled);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.InventoryItemUpdated, item, ct);
	}

	/// <summary>
	/// Salvataggio del popup «Modifica articolo» con il controllo di versione. Abbassare la quantità sotto quella
	/// impegnata da prenotazioni future chiede conferma (<paramref name="force"/>).
	/// </summary>
	public async Task<InventoryItemDto> EditAsync(
		Guid id, SaveInventoryItemRequest request, string expectedVersion, bool force, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_saveValidator.EnsureValid(request);
		var item = await _items.FindAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.InventoryItemNotFound);
		VersionTag.EnsureMatches(VersionTag.FromRowVersion(item.Version), expectedVersion);
		await EnsureNameFreeAsync(propertyId, request.Name, item.Id, ct);
		if (!force && request.TotalQuantity < item.TotalQuantity
			&& (await CommitmentsAsync([item], ct)).FirstOrDefault(c => c.MaxDailyQuantity > request.TotalQuantity) is { } booked)
			throw BookedError(item, booked);

		item.Update(ToData(request));
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.InventoryItemUpdated, item, ct);
		return InventoryItemDto.FromEntity(item);
	}

	/// <summary>
	/// Elimina tutti gli articoli o nessuno: prima che esistano tutti, poi che nessuno sia nei listini, poi (senza
	/// <c>Force</c>) che nessuno sia impegnato da prenotazioni future. L'errore è quello del primo articolo nell'ordine
	/// della richiesta.
	/// </summary>
	public async Task DeleteAllAsync(DeleteWarehouseItemsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_deleteValidator.EnsureValid(request);
		var items = await LoadAllAsync(propertyId, request.IdItems!, ct);

		foreach (var item in items)
			if (await InUseErrorAsync(item, ct) is { } inUse)
				throw inUse;
		if (!request.Force)
		{
			var commitments = (await CommitmentsAsync(items, ct)).ToDictionary(c => c.ItemId);
			if (items.FirstOrDefault(i => commitments.ContainsKey(i.PublicId)) is { } booked)
				throw BookedError(booked, commitments[booked.PublicId]);
		}

		foreach (var item in items)
			_items.Remove(item);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var item in items)
			await RecordAsync(AuditActionCodes.Catalog.InventoryItemDeleted, item, ct);
	}

	/// <summary>
	/// Duplica tutti gli articoli o nessuno. Il nome delle copie lo sceglie il backend; se nel frattempo un altro
	/// salvataggio prende uno di quei nomi, si ricalcolano e si riprova.
	/// </summary>
	public async Task DuplicateAllAsync(DuplicateWarehouseItemsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_duplicateValidator.EnsureValid(request);
		var sources = await LoadAllAsync(propertyId, request.IdItems!, ct);

		for (var attempt = 1; ; attempt++)
		{
			var taken = CopyNames.Taken(await _items.ListNamesAsync(propertyId, ct));
			var copies = sources.Select(s => s.CopyAs(CopyNames.Next(s.Name, InventoryItem.NameMaxLength, taken), _user.UserId)).ToList();
			foreach (var copy in copies)
				_items.Add(copy);
			if (await _unitOfWork.TrySaveChangesAsync(NameConstraint, ct))
			{
				foreach (var copy in copies)
					await RecordAsync(AuditActionCodes.Catalog.InventoryItemCreated, copy, ct);
				return;
			}
			foreach (var copy in copies)
				_items.Remove(copy);
			if (attempt == CopyAttempts)
				throw DomainException.Conflict(CatalogErrors.InventoryNameTaken);
		}
	}

	public async Task<IReadOnlyList<InventoryItemLookupDto>> LookupAsync(CancellationToken ct = default)
		=> (await _items.ListAllAsync(await _property.IdAsync(ct), ct))
			.Select(i => new InventoryItemLookupDto(i.PublicId, i.Name, i.ArticleCode is { } a ? Codes.Of(a) : null))
			.ToList();

	public async Task<InventoryItemDto> GetAsync(Guid id, CancellationToken ct = default)
		=> InventoryItemDto.FromEntity(await LoadAsync(id, ct));

	public async Task<InventoryItemDto> CreateAsync(SaveInventoryItemRequest request, CancellationToken ct = default)
	{
		_saveValidator.EnsureValid(request);
		var propertyId = await _property.IdAsync(ct);
		await EnsureNameFreeAsync(propertyId, request.Name, null, ct);

		var item = InventoryItem.Create(propertyId, ToData(request), _user.UserId);
		_items.Add(item);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.InventoryItemCreated, item, ct);
		return InventoryItemDto.FromEntity(item);
	}

	public async Task<InventoryItemDto> UpdateAsync(Guid id, SaveInventoryItemRequest request, CancellationToken ct = default)
	{
		_saveValidator.EnsureValid(request);
		var item = await LoadAsync(id, ct);
		await EnsureNameFreeAsync(item.PropertyId, request.Name, item.Id, ct);

		item.Update(ToData(request));
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.InventoryItemUpdated, item, ct);
		return InventoryItemDto.FromEntity(item);
	}

	public async Task DeleteAsync(Guid id, CancellationToken ct = default)
	{
		var item = await LoadAsync(id, ct);
		if (await InUseErrorAsync(item, ct) is { } inUse)
			throw inUse;

		_items.Remove(item);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.InventoryItemDeleted, item, ct);
	}

	/// <summary>Elimina gli articoli eliminabili; quelli usati nei listini o inesistenti tornano tra i falliti.</summary>
	public async Task<BulkResult> DeleteManyAsync(BulkIdsRequest request, CancellationToken ct = default)
	{
		_bulkValidator.EnsureValid(request);
		var ids = request.Ids.Distinct().ToList();
		var found = (await _items.FindManyAsync(await _property.IdAsync(ct), ids, ct)).ToDictionary(i => i.PublicId);

		var deleted = new List<InventoryItem>();
		var failed = new List<BulkFailure>();
		foreach (var id in ids)
		{
			if (!found.TryGetValue(id, out var item))
				failed.Add(new BulkFailure(id, CatalogErrors.InventoryItemNotFound));
			else if (await InUseErrorAsync(item, ct) is { } inUse)
				failed.Add(new BulkFailure(id, inUse.Code, inUse.Args));
			else
			{
				_items.Remove(item);
				deleted.Add(item);
			}
		}

		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var item in deleted)
			await RecordAsync(AuditActionCodes.Catalog.InventoryItemDeleted, item, ct);
		return new BulkResult(deleted.Select(i => i.PublicId).ToList(), failed);
	}

	/// <summary>Articoli dello stabilimento nell'ordine della richiesta, senza ripetuti; 404 se ne manca anche uno.</summary>
	private async Task<IReadOnlyList<InventoryItem>> LoadAllAsync(long propertyId, IReadOnlyList<Guid> ids, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _items.FindManyAsync(propertyId, distinct, ct)).ToDictionary(i => i.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.InventoryItemNotFound)).ToList();
	}

	/// <summary>Impegni da oggi in poi, con il giorno nell'ora dello stabilimento.</summary>
	private Task<IReadOnlyList<InventoryCommitment>> CommitmentsAsync(IReadOnlyCollection<InventoryItem> items, CancellationToken ct)
		=> _commitments.ListFutureAsync(_property.PublicId, items.Select(i => i.PublicId).ToList(),
			DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow)), ct);

	private static DomainException BookedError(InventoryItem item, InventoryCommitment commitment)
		=> DomainException.Conflict(CatalogErrors.InventoryItemBooked, new Dictionary<string, object?>
		{
			["articleName"] = item.Name,
			["bookings"] = commitment.Bookings,
			["committed"] = commitment.MaxDailyQuantity,
		});

	private async Task<InventoryItem> LoadAsync(Guid id, CancellationToken ct)
		=> await _items.FindAsync(await _property.IdAsync(ct), id, ct) ?? throw DomainException.NotFound(CatalogErrors.InventoryItemNotFound);

	private async Task EnsureNameFreeAsync(long propertyId, string name, long? exceptId, CancellationToken ct)
	{
		if (await _items.NameExistsAsync(propertyId, name.Trim(), exceptId, ct))
			throw DomainException.Conflict(CatalogErrors.InventoryNameTaken);
	}

	private async Task<DomainException?> InUseErrorAsync(InventoryItem item, CancellationToken ct)
	{
		var usages = await _items.ListUsagesAsync(item.Id, ct);
		if (usages.Count == 0)
			return null;
		return DomainException.Conflict(CatalogErrors.InventoryItemInUse, new Dictionary<string, object?>
		{
			["articleName"] = item.Name,
			["priceLists"] = usages.Where(u => u.AgreementPartnerName is null).Select(u => u.PriceListName).Distinct().ToList(),
			["agreementPriceLists"] = usages.Where(u => u.AgreementPartnerName is not null)
				.Select(u => $"{u.AgreementPartnerName} – {u.PriceListName}").Distinct().ToList(),
		});
	}

	private Task RecordAsync(string actionCode, InventoryItem item, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.InventoryItem, item.PublicId,
			new Dictionary<string, object?> { ["name"] = item.Name }, ct);

	private static InventoryItemData ToData(SaveInventoryItemRequest r) => new(
		r.ArticleCode is null ? null : Codes.TryParse<InventoryArticle>(r.ArticleCode, out var a) ? a : null,
		r.Name, r.TotalQuantity, r.LowStockThreshold, r.LowStockAlertEnabled);
}
