using Module.Fiskaly.Application.Abstractions;
using Module.Fiskaly.Domain.Enums;
using Shared.Contracts.Fiskaly;

namespace Module.Fiskaly.Application.Services;

/// <summary>
/// Scontrini delle prenotazioni per Booking. L'elenco degli scontrini emessi legge quelli salvati. L'annullo non è ancora
/// attivo (il modulo Fiskaly non ha ancora i suoi servizi): risponde che non c'è nulla di annullato e che il servizio non è
/// disponibile, così Booking registra la richiesta come da fare.
/// Da fare: cercare gli scontrini emessi per la prenotazione e annullarli sulla cassa dello stabilimento.
/// </summary>
public sealed class ReservationReceipts : IReservationReceipts
{
	/// <summary>Scontrini emessi: completati, annullati o con l'annullo in corso (o fallito, da ripetere).</summary>
	private static readonly ReceiptRecordState[] Issued =
	[
		ReceiptRecordState.Completed, ReceiptRecordState.CancellationIntentionCreated, ReceiptRecordState.CancellationTransactionFailed,
		ReceiptRecordState.Cancelled,
	];

	private readonly IReceiptRepository _receipts;

	public ReservationReceipts(IReceiptRepository receipts) => _receipts = receipts;

	public Task<ReceiptVoidResult> VoidAllAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
		=> Task.FromResult(new ReceiptVoidResult(0, 0, false));

	public async Task<IReadOnlyList<IssuedReceipt>> ListIssuedAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default)
		=> (await _receipts.ListFiscalByReservationsAsync(propertyId, reservationIds, Issued, ct))
			.Where(r => r.SignedAt is not null)
			.Select(r => new IssuedReceipt(r.PublicId, r.ReservationId, r.SignedAt!.Value, r.TotalAmount,
				r.CancelledAt is not null || r.State != ReceiptRecordState.Completed))
			.ToList();
}
