namespace Shared.Contracts.Booking;

/// <summary>
/// Se l'utente della richiesta può vedere una prenotazione: chi ha le postazioni limitate (affiliato) vede solo quelle
/// delle sue postazioni. Lo implementa Booking, che conosce postazioni e assegnazioni; lo chiede chi mostra dati legati a
/// una prenotazione (Payment per i movimenti).
/// </summary>
public interface IReservationVisibility
{
	/// <summary>False anche se la prenotazione non esiste nello stabilimento, ma solo per chi ha le postazioni limitate.</summary>
	Task<bool> CanSeeAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);
}
