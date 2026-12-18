using Shared.Contracts;

namespace Module.Booking.Domain.Entities;

/// <summary>
/// Extra di una prenotazione: una voce aggiunta dal gestore che aumenta il dovuto (non è un incasso), con la sua
/// aliquota IVA. Il totale degli extra non eliminati sta in <see cref="Reservation.ExtrasTotal"/>.
/// </summary>
public sealed class BookingExtra : IAuditable, ISoftDeletable
{
	public const int DescriptionMaxLength = 200;
	public const int NoteMaxLength = 500;
	public const decimal DefaultVatRate = 22m;

	/// <summary>Aliquote IVA che il gestore può scegliere.</summary>
	public static readonly IReadOnlyList<decimal> VatRates = [22m, 10m, 4m, 0m];

	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long ReservationId { get; private set; }
	public Guid PropertyId { get; private set; }
	public string Description { get; private set; } = null!;
	public decimal Amount { get; private set; }
	public decimal VatRate { get; private set; }
	public DateOnly ExtraDate { get; private set; }
	public string? Note { get; private set; }
	/// <summary>Movimento di Payment registrato quando l'extra è stato segnato pagato alla creazione.</summary>
	public Guid? PaymentEntryId { get; private set; }
	public Guid? CreatedByUserId { get; private set; }
	public Guid? UpdatedByUserId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	public Reservation Reservation { get; private set; } = null!;

	private BookingExtra() { }

	public static BookingExtra Create(
		Reservation reservation, string description, decimal amount, decimal vatRate, DateOnly date, string? note, Guid? userId)
	{
		var extra = new BookingExtra
		{
			PublicId = Guid.CreateVersion7(),
			Reservation = reservation,
			PropertyId = reservation.PropertyId,
			CreatedByUserId = userId,
		};
		extra.Update(description, amount, vatRate, date, note, userId);
		return extra;
	}

	public void Update(string description, decimal amount, decimal vatRate, DateOnly date, string? note, Guid? userId)
	{
		ArgumentException.ThrowIfNullOrWhiteSpace(description);
		if (amount <= 0)
			throw new ArgumentOutOfRangeException(nameof(amount));
		if (!VatRates.Contains(vatRate))
			throw new ArgumentOutOfRangeException(nameof(vatRate));
		Description = description.Trim();
		Amount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero);
		VatRate = vatRate;
		ExtraDate = date;
		Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
		UpdatedByUserId = userId;
	}

	public void MarkPaid(Guid entryId) => PaymentEntryId = entryId;
}
