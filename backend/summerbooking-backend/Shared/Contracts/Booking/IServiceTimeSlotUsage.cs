namespace Shared.Contracts.Booking;

/// <summary>
/// Prenotazioni che usano le durate dei servizi orari: lo chiede Catalog prima di eliminare una durata. Lo implementa
/// Booking.
/// </summary>
public interface IServiceTimeSlotUsage
{
	/// <summary>
	/// Per ogni durata (public_id) usata dal giorno <paramref name="fromDay"/> in poi, il numero di prenotazioni non annullate
	/// che la usano; le durate non usate non compaiono.
	/// </summary>
	Task<IReadOnlyDictionary<Guid, int>> CountFutureBookingsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> timeSlotIds, DateOnly fromDay, CancellationToken ct = default);
}
