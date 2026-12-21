using Shared.Contracts.Events;

namespace Shared.Contracts.Payment;

/// <summary>Totali dei movimenti di una prenotazione: <c>Paid</c> = entrate meno uscite (rimborsi), acconti compresi.</summary>
/// <param name="PrevalentMode">Metodo con l'importo maggiore (codici di <c>PaymentModeCodes</c>); null senza movimenti con un metodo.</param>
public sealed record ReservationPaymentTotals(Guid ReservationId, decimal Paid, decimal Deposit, string? PrevalentMode);

/// <summary>Un incasso registrato dal gestionale per una prenotazione.</summary>
/// <param name="Mode">cash, credit_card, bank_transfer, other; null se il gestore non lo indica.</param>
/// <param name="IsDeposit">Acconto invece di saldo.</param>
/// <param name="Labels">Numero, postazioni e cliente della prenotazione per la voce del registro e per «Transazioni».</param>
/// <param name="Date">Giorno dell'incasso scelto dal gestore; null = adesso.</param>
/// <param name="Note">Nota libera del movimento.</param>
public sealed record ReservationPaymentInput(
	Guid PropertyId, Guid ReservationId, decimal Amount, string? Mode, bool IsDeposit, Guid? CustomerId, DateOnly? StayFrom, DateOnly? StayTo,
	ReservationAuditLabels? Labels = null, DateOnly? Date = null, string? Note = null);

/// <summary>
/// Numero, postazioni e cliente di una prenotazione, come li mostrano il registro (colonne «ID prenotazione» e
/// «Postazione») e «Transazioni».
/// </summary>
public sealed record ReservationAuditLabels(string? BookingNumber, string? SpotLabel, string? CustomerName = null);

/// <summary>Esito di un rimborso dei movimenti di una prenotazione.</summary>
/// <param name="Refunded">Totale registrato come uscita.</param>
/// <param name="PendingOnline">Parte pagata online con carta, il cui rimborso sul circuito non è ancora automatico.</param>
/// <param name="PendingManual">
/// Parte incassata senza un metodo noto («incassi precedenti» del vecchio gestionale) senza il metodo del rimborso: non è
/// registrata, il gestore la restituisce e la registra a mano scegliendo il metodo.
/// </param>
public sealed record ReservationRefundResult(decimal Refunded, decimal PendingOnline, decimal PendingManual = 0);

/// <summary>
/// Incassi delle prenotazioni per Booking: lo implementa Payment. Ogni operazione salva e pubblica
/// <see cref="ReservationPaymentsChanged"/> con i totali aggiornati.
/// </summary>
public interface IReservationPayments
{
	/// <summary>Registra un incasso; restituisce l'id del movimento.</summary>
	Task<Guid> RecordAsync(ReservationPaymentInput input, CancellationToken ct = default);

	/// <summary>Annulla un movimento (incasso registrato per errore o spunta «Pagato» tolta).</summary>
	Task VoidAsync(Guid propertyId, Guid entryId, ReservationAuditLabels? labels, CancellationToken ct = default);

	/// <summary>
	/// Rimborsa tutto l'incassato: un'uscita per ogni metodo, con lo stesso metodo e importo. La parte senza un metodo noto
	/// esce con <paramref name="unknownMethodRefundMode"/> (codice di <see cref="PaymentModeCodes.Manual"/>, scelto dal
	/// gestore); senza, resta da restituire a mano.
	/// </summary>
	Task<ReservationRefundResult> RefundAllAsync(
		Guid propertyId, Guid reservationId, ReservationAuditLabels? labels, CancellationToken ct = default, string? unknownMethodRefundMode = null);

	/// <summary>
	/// Rimborsa al massimo <paramref name="amount"/> dell'incassato (annullamento del cliente con trattenuta, rifiuto del
	/// gestore): prima la parte pagata online, poi gli altri metodi.
	/// </summary>
	Task<ReservationRefundResult> RefundAsync(Guid propertyId, Guid reservationId, decimal amount, ReservationAuditLabels? labels, CancellationToken ct = default);

	/// <summary>
	/// Sposta <paramref name="amount"/> dell'incassato di una prenotazione su un'altra («Dividi conto»), ripartito in
	/// proporzione fra metodi e fra acconto e saldo. Non tocca la cassa del giorno. Il registro mostra la prenotazione di
	/// destinazione; quella d'origine va nei metadati.
	/// </summary>
	Task TransferAsync(Guid propertyId, Guid fromReservationId, Guid toReservationId, decimal amount,
		ReservationAuditLabels? fromLabels, ReservationAuditLabels? toLabels, CancellationToken ct = default);

	Task<ReservationPaymentTotals> GetTotalsAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	/// <summary>
	/// Elimina tutti i movimenti di una prenotazione eliminata senza rimborso, quando il gestore lo sceglie: spariscono da
	/// «Transazioni» e restano solo nel registro. Nessun denaro si muove, nemmeno per i pagamenti online.
	/// </summary>
	/// <returns>Quanti movimenti sono stati eliminati.</returns>
	Task<int> DeleteAllAsync(Guid propertyId, Guid reservationId, ReservationAuditLabels? labels, CancellationToken ct = default);
}

/// <summary>I movimenti di una prenotazione sono cambiati: Booking aggiorna pagato, acconto e residuo.</summary>
public sealed record ReservationPaymentsChanged(
	Guid EventId, DateTime OccurredAt, Guid PropertyId, Guid ReservationId, decimal Paid, decimal Deposit, string? PrevalentMode) : IIntegrationEvent;
