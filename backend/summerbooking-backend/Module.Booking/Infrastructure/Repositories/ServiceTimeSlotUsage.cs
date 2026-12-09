using Microsoft.EntityFrameworkCore;
using Module.Booking.Domain.Enums;
using Shared.Contracts.Booking;

namespace Module.Booking.Infrastructure.Repositories;

/// <summary>Uso delle durate dei servizi orari letto dalle fasce prenotate.</summary>
public sealed class ServiceTimeSlotUsage : IServiceTimeSlotUsage
{
	private readonly DbContext _db;

	public ServiceTimeSlotUsage(DbContext db) => _db = db;

	public async Task<IReadOnlyDictionary<Guid, int>> CountFutureBookingsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> timeSlotIds, DateOnly fromDay, CancellationToken ct = default)
	{
		if (timeSlotIds.Count == 0)
			return new Dictionary<Guid, int>();
		return await _db.BookingServiceTimeSlots.AsNoTracking()
			.Where(s => s.PropertyId == propertyId && s.TimeSlotId != null && timeSlotIds.Contains(s.TimeSlotId.Value) && s.ServiceDate >= fromDay
				&& s.Reservation.Status != ReservationStatus.Cancelled)
			.GroupBy(s => s.TimeSlotId!.Value)
			.Select(g => new { Id = g.Key, Count = g.Select(s => s.ReservationId).Distinct().Count() })
			.ToDictionaryAsync(g => g.Id, g => g.Count, ct);
	}
}
