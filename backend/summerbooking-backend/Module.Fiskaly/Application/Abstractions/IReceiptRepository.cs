using Module.Fiskaly.Domain.Enums;

namespace Module.Fiskaly.Application.Abstractions;

/// <summary>Uno scontrino di una prenotazione, con quello che serve a dire se è stato emesso.</summary>
public sealed record ReservationReceiptRow(
	Guid PublicId, Guid ReservationId, ReceiptRecordState State, DateTime? SignedAt, decimal TotalAmount, DateTime? CancelledAt);

public interface IReceiptRepository
{
	/// <summary>Gli scontrini fiscali dello stabilimento per le prenotazioni indicate, negli stati dati.</summary>
	Task<IReadOnlyList<ReservationReceiptRow>> ListFiscalByReservationsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> reservationIds, IReadOnlyCollection<ReceiptRecordState> states, CancellationToken ct = default);
}
