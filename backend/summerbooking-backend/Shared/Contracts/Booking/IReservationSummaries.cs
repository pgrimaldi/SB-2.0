namespace Shared.Contracts.Booking;

/// <summary>Dati di una prenotazione che servono a Payment per i link di pagamento e per «Richiedi pagamento».</summary>
/// <param name="IsActive">Né annullata né nel cestino.</param>
/// <param name="ServicesOnly">Prenotazione di soli servizi, senza postazioni.</param>
/// <param name="Language">Lingua del cliente (codice di due lettere), se nota.</param>
public sealed record ReservationSummary(
	Guid Id, Guid PropertyId, string BookingNumber, Guid? CustomerId, string? CustomerName, string? CustomerEmail, string? Language,
	DateOnly? StayFrom, DateOnly? StayTo, decimal Total, decimal Paid, decimal BalanceDue, string Currency, bool IsActive, bool ServicesOnly,
	string? SpotLabels);

/// <summary>Lettura delle prenotazioni per gli altri moduli: lo implementa Booking.</summary>
public interface IReservationSummaries
{
	/// <summary>Null se la prenotazione non esiste nello stabilimento.</summary>
	Task<ReservationSummary?> FindAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	/// <summary>Più prenotazioni insieme; quelle che non esistono mancano.</summary>
	Task<IReadOnlyList<ReservationSummary>> FindManyAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default);
}
