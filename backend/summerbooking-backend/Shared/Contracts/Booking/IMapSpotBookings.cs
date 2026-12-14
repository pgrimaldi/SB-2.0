namespace Shared.Contracts.Booking;

/// <summary>
/// Quanto le prenotazioni usano una postazione della mappa: lo chiede Catalog prima di cambiare il tipo di una
/// postazione o di abbassare i posti di un'area. Lo implementa Booking.
/// </summary>
public interface IMapSpotBookings
{
	/// <summary>
	/// Vero se la postazione (public_id) ha prenotazioni dal giorno <paramref name="fromDay"/> in poi: righe non
	/// eliminate di prenotazioni non annullate, comprese quelle nel cestino (un ripristino le riporterebbe sulla
	/// postazione), e riserve manuali attive.
	/// </summary>
	Task<bool> HasFutureAsync(Guid propertyId, Guid spotId, DateOnly fromDay, CancellationToken ct = default);

	/// <summary>
	/// Il giorno, dal giorno <paramref name="fromDay"/> in poi, in cui l'area (public_id della postazione) ha più posti
	/// prenotati, con quel numero di posti; <c>null</c> se non ce n'è nessuno. Stesse prenotazioni di
	/// <see cref="HasFutureAsync"/>; mattina e pomeriggio dello stesso giorno contano come nel controllo della prenotazione.
	/// </summary>
	Task<AreaPeakUsage?> PeakFutureAreaUsageAsync(Guid propertyId, Guid spotId, DateOnly fromDay, CancellationToken ct = default);
}

public sealed record AreaPeakUsage(DateOnly Day, int Seats);
