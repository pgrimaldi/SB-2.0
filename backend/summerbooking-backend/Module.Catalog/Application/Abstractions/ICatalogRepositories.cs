using Module.Catalog.Domain.Entities;

namespace Module.Catalog.Application.Abstractions;

public interface IUnitOfWork
{
	Task SaveChangesAsync(CancellationToken ct = default);

	/// <summary>
	/// Salva; se viola il vincolo unico indicato restituisce false e le modifiche restano tracciate, così il chiamante
	/// può correggerle e riprovare. Da non usare dentro una transazione esplicita: l'errore la renderebbe inutilizzabile.
	/// </summary>
	Task<bool> TrySaveChangesAsync(string uniqueConstraint, CancellationToken ct = default);

	Task<ICatalogTransaction> BeginTransactionAsync(CancellationToken ct = default);

	/// <summary>Dimentica le entità lette: la lettura successiva riprende i dati dal database.</summary>
	void ClearTracking();
}

/// <summary>Transazione esplicita: serve quando un controllo e la scrittura devono stare sotto lo stesso lock.</summary>
public interface ICatalogTransaction : IAsyncDisposable
{
	Task CommitAsync(CancellationToken ct = default);
}

public interface IPropertyRepository
{
	/// <summary>Id interno dello stabilimento attivo con quel public_id, oppure null.</summary>
	Task<long?> FindIdAsync(Guid publicId, CancellationToken ct = default);

	/// <summary>Nome, città e titolare degli stabilimenti (anche nel cestino), per public_id.</summary>
	Task<IReadOnlyList<Shared.Contracts.Catalog.PropertyCard>> ListCardsAsync(IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
}

/// <summary>Filtro della lista del magazzino, già validato; lo stabilimento viene dal token.</summary>
public sealed record InventoryItemFilter(long PropertyId, string? Search, string SortBy, bool Descending);

/// <summary>Listino che usa un articolo: impedisce di eliminarlo.</summary>
public sealed record InventoryItemUsage(string PriceListName, string? AgreementPartnerName);

public interface IInventoryItemRepository
{
	Task<(IReadOnlyList<InventoryItem> Items, int Total)> ListAsync(InventoryItemFilter filter, int page, int pageSize, CancellationToken ct = default);

	Task<IReadOnlyList<InventoryItem>> ListAllAsync(long propertyId, CancellationToken ct = default);

	/// <summary>Tutti gli articoli dello stabilimento con <paramref name="search"/> nel nome (null = tutti), in ordine naturale di nome e poi id.</summary>
	Task<IReadOnlyList<InventoryItem>> SearchAllAsync(long propertyId, string? search, CancellationToken ct = default);

	Task<InventoryItem?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default);

	/// <summary>Blocca la riga dell'articolo fino alla fine della transazione (SELECT … FOR UPDATE).</summary>
	Task LockAsync(long propertyId, Guid publicId, CancellationToken ct = default);

	/// <summary>Nomi degli articoli non eliminati dello stabilimento.</summary>
	Task<IReadOnlyList<string>> ListNamesAsync(long propertyId, CancellationToken ct = default);

	Task<IReadOnlyList<InventoryItem>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);

	/// <summary>Nome già usato da un altro articolo dello stabilimento, senza distinguere maiuscole e minuscole.</summary>
	Task<bool> NameExistsAsync(long propertyId, string name, long? exceptId, CancellationToken ct = default);

	/// <summary>Pacchetti e articoli aggiuntivi (anche delle convenzioni) che includono l'articolo.</summary>
	Task<IReadOnlyList<InventoryItemUsage>> ListUsagesAsync(long inventoryItemId, CancellationToken ct = default);

	void Add(InventoryItem item);

	void Remove(InventoryItem item);
}

public interface ISeasonRepository
{
	/// <summary>Stagione dello stabilimento con i suoi periodi (tracciata, per le modifiche).</summary>
	Task<PricingSeason?> FindAsync(long propertyId, CancellationToken ct = default);

	void Add(PricingSeason season);

	/// <summary>Blocca la riga dello stabilimento fino alla fine della transazione: le scritture sulla stagione passano una alla volta.</summary>
	Task LockPropertyAsync(long propertyId, CancellationToken ct = default);

	/// <summary>
	/// Listini con prezzi per il periodo: quelli dello stabilimento solo per le righe di un settore (le righe «tutte le
	/// file» non contano), quelli delle convenzioni per tutte le righe.
	/// </summary>
	Task<IReadOnlyList<string>> ListPeriodUsagesAsync(long propertyId, short groupKey, CancellationToken ct = default);

	/// <summary>Servizi non eliminati, con i prezzi per periodo attivi, che hanno prezzi o fasce orarie per il periodo.</summary>
	Task<IReadOnlyList<string>> ListServicesUsingPeriodAsync(long propertyId, short groupKey, CancellationToken ct = default);

	/// <summary>Chiavi dei periodi della stagione che hanno solo righe eliminate.</summary>
	Task<IReadOnlySet<short>> ListDeletedPeriodKeysAsync(long propertyId, CancellationToken ct = default);

	/// <summary>Elimina le righe «tutte le file» dei listini dello stabilimento per il periodo, con i loro prezzi intermedi.</summary>
	Task RemoveAllRowsPricesAsync(long propertyId, short groupKey, CancellationToken ct = default);
}

/// <summary>Quante configurazioni usano un settore: impediscono di eliminarlo.</summary>
/// <param name="PriceLists">Listini non eliminati con il settore nei prezzi (ognuno una volta) più le righe di prezzo per settore delle convenzioni.</param>
/// <param name="Services">Servizi (bar, normali, orari) limitati al settore.</param>
/// <param name="AutomaticPrices">Prezzi automatici limitati al settore.</param>
public sealed record SectorUsage(int MapSpots, int PriceLists, int StayLimits, int Discounts, int Services, int AutomaticPrices)
{
	public bool Any => MapSpots + PriceLists + StayLimits + Discounts + Services + AutomaticPrices > 0;
}

/// <summary>Pagina della tabella dei settori; senza ordinamento per nome vale l'ordine dei settori.</summary>
public sealed record SectorPageFilter(long PropertyId, string? Search, bool SortByName, bool Descending, int Page, int PageSize);

public interface ISectorRepository
{
	Task<IReadOnlyList<MapSector>> ListAsync(long propertyId, CancellationToken ct = default);

	Task<(IReadOnlyList<MapSector> Sectors, int Total)> ListPageAsync(SectorPageFilter filter, CancellationToken ct = default);

	Task<MapSector?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default);

	Task<IReadOnlyList<MapSector>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);

	/// <summary>Nomi dei settori non eliminati dello stabilimento.</summary>
	Task<IReadOnlyList<string>> ListNamesAsync(long propertyId, CancellationToken ct = default);

	Task<bool> NameExistsAsync(long propertyId, string name, long? exceptId, CancellationToken ct = default);

	Task<short> NextSortOrderAsync(long propertyId, CancellationToken ct = default);

	Task<SectorUsage> CountUsagesAsync(long sectorId, CancellationToken ct = default);

	/// <summary>Settori con questi id interni, anche quelli eliminati.</summary>
	Task<IReadOnlyList<SectorRef>> FindRefsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default);

	void Add(MapSector sector);

	void Remove(MapSector sector);
}

/// <summary>Settore visto da chi lo cita: id interno e pubblico, ordine e se è eliminato.</summary>
public sealed record SectorRef(long Id, Guid PublicId, short SortOrder, bool IsDeleted);
