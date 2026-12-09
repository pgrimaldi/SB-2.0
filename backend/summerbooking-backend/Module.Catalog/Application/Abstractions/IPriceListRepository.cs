using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Localization;

namespace Module.Catalog.Application.Abstractions;

public sealed record PriceListFilter(long PropertyId, PriceListKind? Kind, string? Search, bool Descending);

/// <summary>Riga di una tabella del Listino: nome nella lingua richiesta, o il nome principale.</summary>
public sealed record PriceListRow(Guid PublicId, string Name);

/// <summary>Area della mappa (<c>map_spots</c> con <c>is_area</c>).</summary>
public sealed record MapAreaRef(long Id, Guid PublicId, string Label, bool IsDeleted);

/// <summary>Articolo del magazzino, anche eliminato.</summary>
public sealed record InventoryRef(long Id, Guid PublicId, string Name, InventoryArticle? Article, int TotalQuantity, bool IsDeleted);

/// <summary>Chiavi dei periodi della stagione: <paramref name="Live"/> con almeno una riga non eliminata, <paramref name="Deleted"/> con solo righe eliminate.</summary>
public sealed record PeriodKeyStates(IReadOnlySet<short> Live, IReadOnlySet<short> Deleted);

public interface IPriceListRepository
{
	Task<(IReadOnlyList<PriceList> Items, int Total)> ListAsync(PriceListFilter filter, int page, int pageSize, CancellationToken ct = default);
	Task<IReadOnlyList<PriceList>> ListAllAsync(long propertyId, PriceListKind? kind, CancellationToken ct = default);
	/// <summary>Listini completi (composizione, prezzi, festivi, traduzioni), tracciati.</summary>
	Task<IReadOnlyList<PriceList>> ListFullAsync(long propertyId, CancellationToken ct = default);
	Task<PriceList?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task<IReadOnlyList<PriceList>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyDictionary<Guid, long>> FindIdsAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, PriceListKind? kind, CancellationToken ct = default);
	Task<IReadOnlyDictionary<long, Guid>> FindPublicIdsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default);
	Task<bool> NameExistsAsync(long propertyId, PriceListKind kind, string name, long? exceptId, CancellationToken ct = default);
	/// <summary>Altri listini dello stesso tipo segnati come predefiniti, tracciati.</summary>
	Task<IReadOnlyList<PriceList>> ListDefaultsAsync(long propertyId, PriceListKind kind, long exceptId, CancellationToken ct = default);
	/// <summary>Articoli aggiuntivi legati al pacchetto, con la loro composizione.</summary>
	Task<IReadOnlyList<PriceList>> ListLinkedAdditionalsAsync(long packageId, CancellationToken ct = default);
	void Add(PriceList priceList);
	void Remove(PriceList priceList);

	Task<(IReadOnlyList<PriceListRow> Rows, int Total)> ListPageAsync(
		long propertyId, PriceListKind kind, AppLanguage language, string? search, bool descending, int page, int pageSize, CancellationToken ct = default);
	/// <summary>Tutti i listini di un tipo, con il nome nella lingua richiesta, in ordine naturale.</summary>
	Task<IReadOnlyList<PriceListRow>> ListNamesAsync(long propertyId, PriceListKind kind, AppLanguage language, CancellationToken ct = default);
	/// <summary>Nomi già usati in ogni lingua dai listini di un tipo, per i nomi delle copie.</summary>
	Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListNamesByLanguageAsync(long propertyId, PriceListKind kind, CancellationToken ct = default);
	/// <summary>Blocca la riga del listino fino alla fine della transazione.</summary>
	Task LockAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task<PeriodKeyStates> ListPeriodKeyStatesAsync(long propertyId, CancellationToken ct = default);
	Task<IReadOnlyList<SectorRef>> ListSectorRefsAsync(long propertyId, CancellationToken ct = default);
	Task<IReadOnlyList<MapAreaRef>> ListAreasAsync(long propertyId, bool withDeleted, CancellationToken ct = default);
	Task<IReadOnlyList<InventoryRef>> ListInventoryRefsAsync(long propertyId, bool withDeleted, CancellationToken ct = default);

	Task<IReadOnlyList<ReducedSeason>> ListReducedSeasonsAsync(long propertyId, CancellationToken ct = default);
	Task<ReducedSeason?> FindReducedSeasonAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task<int> CountReducedPricesAsync(long reducedSeasonId, CancellationToken ct = default);
	/// <summary>Elimina i prezzi della voce in tutti i pacchetti.</summary>
	Task RemoveReducedPricesAsync(long reducedSeasonId, CancellationToken ct = default);
	/// <summary>Toglie la voce da tutti i pacchetti che la usano.</summary>
	Task RemoveReducedSeasonLinksAsync(long reducedSeasonId, CancellationToken ct = default);
	void AddReducedSeason(ReducedSeason season);
	void RemoveReducedSeason(ReducedSeason season);

	Task<IReadOnlyList<CalculationMethod>> ListCalculationMethodsAsync(CancellationToken ct = default);
	Task<IReadOnlyDictionary<Guid, long>> FindInventoryIdsAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<IReadOnlyDictionary<long, Guid>> FindInventoryPublicIdsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default);
}
