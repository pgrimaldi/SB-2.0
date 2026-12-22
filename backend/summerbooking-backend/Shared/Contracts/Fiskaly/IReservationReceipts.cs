namespace Shared.Contracts.Fiskaly;

/// <summary>Esito dell'annullo degli scontrini di una prenotazione.</summary>
/// <param name="Voided">Scontrini annullati.</param>
/// <param name="Pending">Scontrini che restano da annullare (servizio non attivo o non raggiungibile).</param>
public sealed record ReceiptVoidResult(int Voided, int Pending, bool Available);

/// <summary>Uno scontrino fiscale elettronico emesso per una prenotazione.</summary>
/// <param name="IsCancelled">Annullato, o con l'annullo in corso.</param>
public sealed record IssuedReceipt(Guid Id, Guid ReservationId, DateTime IssuedAt, decimal Amount, bool IsCancelled);

/// <summary>Scontrini delle prenotazioni: lo implementa Fiskaly, lo chiama Booking («Annullare gli scontrini?», dettaglio).</summary>
public interface IReservationReceipts
{
	/// <summary>Annulla tutti gli scontrini emessi per la prenotazione.</summary>
	Task<ReceiptVoidResult> VoidAllAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	/// <summary>
	/// Gli scontrini fiscali davvero emessi per le prenotazioni, anche se poi annullati (o in annullo); non quelli la cui
	/// emissione è fallita o è ancora in corso, né i documenti non fiscali.
	/// </summary>
	Task<IReadOnlyList<IssuedReceipt>> ListIssuedAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default);
}
