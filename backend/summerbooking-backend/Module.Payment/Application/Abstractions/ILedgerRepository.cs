using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Application.Abstractions;

/// <summary>Movimenti di cassa delle prenotazioni e delle tessere.</summary>
public interface ILedgerRepository
{
	Task<IReadOnlyList<LedgerEntry>> ListByReservationAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	Task<LedgerEntry?> FindAsync(Guid propertyId, Guid entryId, CancellationToken ct = default);

	Task<LedgerEntry?> FindByIdAsync(long id, CancellationToken ct = default);

	Task<IReadOnlyList<LedgerEntry>> FindManyAsync(Guid propertyId, IReadOnlyCollection<Guid> entryIds, CancellationToken ct = default);

	void Add(LedgerEntry entry);

	/// <summary>Lo storno del movimento, se è già stato annullato.</summary>
	Task<LedgerEntry?> FindReversalAsync(long entryId, CancellationToken ct = default);

	/// <summary>Movimenti dello stabilimento la cui chiave comincia con <paramref name="keyPrefix"/>.</summary>
	Task<IReadOnlyList<LedgerEntry>> ListByKeyPrefixAsync(Guid propertyId, string keyPrefix, CancellationToken ct = default);

	/// <summary>
	/// La versione in vigore di un movimento modificato più volte: segue le sostituzioni fino all'ultima. Il movimento
	/// stesso se non è mai stato modificato.
	/// </summary>
	Task<LedgerEntry> CurrentVersionAsync(LedgerEntry entry, CancellationToken ct = default);

	/// <summary>Una pagina di «Transazioni» con il totale delle righe.</summary>
	Task<(IReadOnlyList<LedgerEntry> Rows, int Total)> ListTableAsync(TransactionFilter filter, int page, int pageSize, CancellationToken ct = default);

	/// <summary>Totali di «Transazioni» con gli stessi filtri: per metodo e per tipo, importi con il segno.</summary>
	Task<IReadOnlyList<TransactionTotalRow>> TotalsAsync(TransactionFilter filter, CancellationToken ct = default);

	Task SaveChangesAsync(CancellationToken ct = default);

	/// <summary>
	/// Salva i movimenti aggiunti; false, senza salvare niente, se un'operazione contemporanea ha già scritto lo stesso
	/// storno, la stessa sostituzione o un rimborso con la stessa chiave.
	/// </summary>
	Task<bool> TrySaveChangesAsync(CancellationToken ct = default);

	Task<IAsyncDisposable> BeginTransactionAsync(CancellationToken ct = default);

	Task CommitAsync(CancellationToken ct = default);
}

/// <summary>
/// Filtri di «Transazioni». Le righe annullate o modificate e i loro storni non ci sono mai; nemmeno gli spostamenti di
/// «Dividi conto», che non muovono denaro.
/// </summary>
/// <param name="Types">Tipi di movimento; vuoto = tutti.</param>
/// <param name="Modes">Metodi; <see cref="IncludeNoMode"/> per i movimenti senza metodo.</param>
/// <param name="Online">true = solo pagamenti online, false = solo gli altri, null = tutti.</param>
/// <param name="From">Primo istante (UTC) compreso; null = senza limite.</param>
/// <param name="To">Primo istante (UTC) escluso; null = senza limite.</param>
/// <param name="OnlyWithMode">Solo i movimenti con un metodo (regola dell'utente «user1»).</param>
/// <param name="CustomerIds">Clienti trovati dalla ricerca, oltre al testo su numero, postazioni e nome copiati.</param>
public sealed record TransactionFilter(
	Guid PropertyId, IReadOnlyCollection<LedgerEntryType> Types, IReadOnlyCollection<PaymentMode> Modes, bool IncludeNoMode, bool? Online,
	IReadOnlyCollection<Guid> Operators, DateTime? From, DateTime? To, bool OnlyWithMode, string? Search, IReadOnlyCollection<Guid> CustomerIds,
	string? SortField, bool Descending);

/// <summary>Somma con il segno dei movimenti di un tipo con un metodo.</summary>
public sealed record TransactionTotalRow(LedgerEntryType Type, PaymentMode? Mode, LedgerDirection Direction, decimal Amount);
