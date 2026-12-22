using Shared.Contracts;

namespace Module.Booking.Domain.Entities;

/// <summary>
/// Uno spostamento fatto con «Sposta»: giorni spostati, postazione di partenza e di arrivo con i nomi del momento. È lo
/// storico: resta anche se la prenotazione cambia dopo.
/// </summary>
public sealed class ReservationMove : IAuditable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long ReservationId { get; private set; }
	public Guid PropertyId { get; private set; }
	public DateOnly FromDate { get; private set; }
	public DateOnly ToDate { get; private set; }
	public Guid FromSpotId { get; private set; }
	public string? FromSpotLabel { get; private set; }
	public string? FromSectorName { get; private set; }
	public Guid ToSpotId { get; private set; }
	public string? ToSpotLabel { get; private set; }
	public string? ToSectorName { get; private set; }
	public DateTime MovedAt { get; private set; }
	public Guid? MovedByUserId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }

	public Reservation Reservation { get; private set; } = null!;

	private ReservationMove() { }

	/// <param name="from">Riga di partenza (com'era prima dello spostamento).</param>
	/// <param name="to">Riga di arrivo.</param>
	public static ReservationMove Record(Reservation reservation, BookingLine from, BookingLine to, DateOnly fromDate, DateOnly toDate, DateTime now, Guid? userId)
	{
		if (toDate < fromDate)
			throw new ArgumentOutOfRangeException(nameof(toDate));
		return new ReservationMove
		{
			PublicId = Guid.CreateVersion7(),
			Reservation = reservation,
			PropertyId = reservation.PropertyId,
			FromDate = fromDate,
			ToDate = toDate,
			FromSpotId = from.SpotId ?? throw new ArgumentException("Riga senza postazione.", nameof(from)),
			FromSpotLabel = from.SpotLabelSnapshot,
			FromSectorName = from.SectorLabelSnapshot,
			ToSpotId = to.SpotId ?? throw new ArgumentException("Riga senza postazione.", nameof(to)),
			ToSpotLabel = to.SpotLabelSnapshot,
			ToSectorName = to.SectorLabelSnapshot,
			MovedAt = now,
			MovedByUserId = userId,
		};
	}
}
