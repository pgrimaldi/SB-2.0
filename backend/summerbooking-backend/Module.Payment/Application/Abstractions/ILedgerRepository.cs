using Module.Payment.Domain.Entities;

namespace Module.Payment.Application.Abstractions;

/// <summary>Movimenti di cassa delle prenotazioni.</summary>
public interface ILedgerRepository
{
	Task<IReadOnlyList<LedgerEntry>> ListByReservationAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	Task<LedgerEntry?> FindAsync(Guid propertyId, Guid entryId, CancellationToken ct = default);

	void Add(LedgerEntry entry);

	/// <summary>Lo storno del movimento, se è già stato annullato.</summary>
	Task<LedgerEntry?> FindReversalAsync(long entryId, CancellationToken ct = default);

	Task SaveChangesAsync(CancellationToken ct = default);

	/// <summary>
	/// Salva i movimenti aggiunti; false, senza salvare niente, se un'operazione contemporanea ha già scritto lo stesso
	/// storno o un rimborso con la stessa chiave.
	/// </summary>
	Task<bool> TrySaveChangesAsync(CancellationToken ct = default);
}
