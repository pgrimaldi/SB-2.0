using Module.Booking.Application.Abstractions;
using Shared.Contracts.Booking;

namespace Module.Booking.Application.Services;

/// <summary>
/// Visibilità di una prenotazione per gli altri moduli, con la stessa regola delle pagine di Booking. Per chi non ha
/// postazioni limitate non serve leggere la prenotazione.
/// </summary>
public sealed class ReservationVisibility : IReservationVisibility
{
	private readonly IReservationRepository _reservations;
	private readonly SpotDirectory _spots;

	public ReservationVisibility(IReservationRepository reservations, SpotDirectory spots)
	{
		_reservations = reservations;
		_spots = spots;
	}

	public async Task<bool> CanSeeAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (!await _spots.IsRestrictedAsync(ct))
			return true;
		var reservation = await _reservations.GetAsync(propertyId, reservationId, includeTrashed: true, ct);
		return reservation is not null && await _spots.CanSeeAsync(reservation, ct);
	}
}
