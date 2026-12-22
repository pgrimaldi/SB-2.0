using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;

namespace Module.Catalog.Application.Abstractions;

public sealed record DiscountFilter(long PropertyId, string? Search, string? SortBy, bool Descending);

public sealed record DiscountPageFilter(long PropertyId, string? Search, string SortField, bool Descending, int Page, int PageSize);

/// <summary>Riga della tabella degli sconti: nome (o codice), primo e ultimo giorno dei periodi.</summary>
public sealed record DiscountRow(Guid PublicId, string Name, DateOnly? ValidFrom, DateOnly? ValidTo, DiscountType Type, decimal Value);

public interface IDiscountRepository
{
	Task<(IReadOnlyList<Discount> Items, int Total)> ListAsync(DiscountFilter filter, int page, int pageSize, CancellationToken ct = default);
	/// <summary>Con periodi, file/settori e fasce orarie.</summary>
	Task<Discount?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	/// <summary>Con periodi, file/settori e fasce orarie.</summary>
	Task<IReadOnlyList<Discount>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default);
	Task<(IReadOnlyList<DiscountRow> Rows, int Total)> ListPageAsync(DiscountPageFilter filter, CancellationToken ct = default);
	/// <summary>
	/// Blocca la riga dello stabilimento fino alla fine della transazione: le scritture che scelgono un codice passano una
	/// alla volta. Va preso prima del lock della riga dello sconto.
	/// </summary>
	Task LockPropertyAsync(long propertyId, CancellationToken ct = default);
	/// <summary>Blocca la riga dello sconto fino alla fine della transazione.</summary>
	Task LockAsync(long propertyId, Guid publicId, CancellationToken ct = default);
	Task<(IReadOnlyList<string> Codes, IReadOnlyList<string> Names)> ListCodesAndNamesAsync(long propertyId, CancellationToken ct = default);
	Task<bool> CodeExistsAsync(long propertyId, string code, long? exceptId, CancellationToken ct = default);
	/// <summary>Sconti con il codice e attivi, con i periodi, per nome (o codice) in ordine naturale e poi per id.</summary>
	Task<IReadOnlyList<Discount>> ListActiveWithCodeByNameAsync(long propertyId, CancellationToken ct = default);
	/// <summary>Id e codice degli sconti con il codice e attivi, per codice in ordine naturale e poi per id.</summary>
	Task<IReadOnlyList<(Guid PublicId, string Code)>> ListActiveCodesAsync(long propertyId, CancellationToken ct = default);
	/// <summary>Voucher dati al posto del rimborso per la prenotazione, non eliminati.</summary>
	Task<IReadOnlyList<Discount>> ListIssuedForReservationAsync(long propertyId, Guid reservationId, CancellationToken ct = default);
	void Add(Discount discount);
	void Remove(Discount discount);

	/// <summary>Un utilizzo in più, solo se sotto il massimo: un solo UPDATE, sicuro anche con prenotazioni contemporanee.</summary>
	Task<bool> TryRedeemAsync(long propertyId, Guid publicId, CancellationToken ct = default);

	Task ReleaseAsync(long propertyId, Guid publicId, CancellationToken ct = default);
}
