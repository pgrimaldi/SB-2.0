using Microsoft.EntityFrameworkCore;
using Module.Booking.Domain.Entities;
using Module.Booking.Domain.Enums;
using Shared.Contracts.Booking;

namespace Module.Booking.Infrastructure.Repositories;

/// <summary>
/// Prenotazioni e riserve di una postazione della mappa, lette dalle righe e non dai consumi: le prenotazioni nel cestino
/// hanno i consumi liberati, ma un ripristino le riporterebbe sulla postazione, quindi contano anche loro.
/// </summary>
public sealed class MapSpotBookings : IMapSpotBookings
{
	private readonly DbContext _db;

	public MapSpotBookings(DbContext db) => _db = db;

	public async Task<bool> HasFutureAsync(Guid propertyId, Guid spotId, DateOnly fromDay, CancellationToken ct = default)
		=> await Lines(propertyId, spotId, fromDay).AnyAsync(ct) || await Holds(propertyId, spotId, fromDay).AnyAsync(ct);

	public async Task<AreaPeakUsage?> PeakFutureAreaUsageAsync(Guid propertyId, Guid spotId, DateOnly fromDay, CancellationToken ct = default)
	{
		var stays = await Lines(propertyId, spotId, fromDay)
			.Select(l => new Stay(l.StartDate, l.EndDate, l.BookingPeriod, l.Quantity))
			.ToListAsync(ct);
		stays.AddRange(await Holds(propertyId, spotId, fromDay)
			.Select(h => new Stay(h.StartDate, h.EndDate, h.BookingPeriod, 1))
			.ToListAsync(ct));

		// posti per giorno: [giornata intera, mattina, pomeriggio]
		var days = new SortedDictionary<DateOnly, int[]>();
		foreach (var stay in stays)
			for (var day = stay.From > fromDay ? stay.From : fromDay; day <= stay.To; day = day.AddDays(1))
			{
				if (!days.TryGetValue(day, out var seats))
					days[day] = seats = new int[3];
				seats[stay.Period switch { DayPeriod.Morning => 1, DayPeriod.Afternoon => 2, _ => 0 }] += stay.Seats;
			}

		// La giornata intera occupa mattina e pomeriggio; mattina e pomeriggio di prenotazioni diverse non si sommano fra
		// loro, come nel controllo della prenotazione di mezza giornata. Il primo giorno con il picco vince.
		AreaPeakUsage? peak = null;
		foreach (var (day, seats) in days)
		{
			var used = seats[0] + Math.Max(seats[1], seats[2]);
			if (used > 0 && (peak is null || used > peak.Seats))
				peak = new AreaPeakUsage(day, used);
		}
		return peak;
	}

	/// <summary>
	/// Righe non eliminate della postazione che finiscono dal giorno indicato in poi: prenotazioni vive non annullate e
	/// prenotazioni nel cestino che il ripristino riporterebbe attive. Le cancellate dal vecchio gestionale (senza
	/// annullamento) non si ripristinano e non contano.
	/// </summary>
	private IQueryable<BookingLine> Lines(Guid propertyId, Guid spotId, DateOnly fromDay)
		=> _db.BookingLines.IgnoreQueryFilters().AsNoTracking()
			.Where(l => l.PropertyId == propertyId && l.DeletedAt == null && l.EndDate >= fromDay
				&& ((!l.IsArea && l.ResourceId == spotId) || (l.IsArea && l.AreaResourceId == spotId))
				&& ((l.Reservation.DeletedAt == null && l.Reservation.Status != ReservationStatus.Cancelled)
					|| (l.Reservation.DeletedAt != null && l.Reservation.CancelledAt != null
						&& l.Reservation.PreTrashStatus != ReservationStatus.Cancelled)));

	/// <summary>Riserve manuali attive della postazione che finiscono dal giorno indicato in poi.</summary>
	private IQueryable<SpotHold> Holds(Guid propertyId, Guid spotId, DateOnly fromDay)
		=> _db.SpotHolds.AsNoTracking()
			.Where(h => h.PropertyId == propertyId && h.ResourceId == spotId && h.HoldStatus == HoldStatus.Active
				&& h.HoldKind == HoldKind.Operational && h.EndDate >= fromDay);

	private sealed record Stay(DateOnly From, DateOnly To, DayPeriod Period, int Seats);
}
