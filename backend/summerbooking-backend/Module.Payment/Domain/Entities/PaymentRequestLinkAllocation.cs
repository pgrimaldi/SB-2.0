namespace Module.Payment.Domain.Entities;

/// <summary>
/// Quota di una prenotazione in un link di pagamento di gruppo: il cliente paga tutto con un link solo e, a pagamento
/// riuscito, ogni prenotazione riceve il suo incasso. Segue il ciclo di vita del link (owned type di
/// <see cref="PaymentRequestLink"/>).
/// </summary>
public sealed class PaymentRequestLinkAllocation
{
	public long Id { get; private set; }
	public long LinkId { get; private set; }
	public Guid ReservationPublicId { get; private set; }
	public decimal Amount { get; private set; }
	public string? BookingNumberSnapshot { get; private set; }
	public string? SpotLabelsSnapshot { get; private set; }

	/// <summary>Cliente a cui va l'incasso: chi paga, se il gestore l'ha indicato, altrimenti il cliente della prenotazione.</summary>
	public Guid? CustomerPublicId { get; private set; }

	public string? CustomerNameSnapshot { get; private set; }
	public DateOnly? StayFrom { get; private set; }
	public DateOnly? StayTo { get; private set; }
	public DateTime CreatedAt { get; private set; }

	private PaymentRequestLinkAllocation() { }

	internal static PaymentRequestLinkAllocation Create(PaymentRequestShare share, DateTime now) => new()
	{
		ReservationPublicId = share.ReservationId,
		Amount = share.Amount,
		BookingNumberSnapshot = share.Labels.BookingNumber,
		SpotLabelsSnapshot = PaymentRequestLink.Clip(share.Labels.SpotLabels, PaymentRequestLink.SpotLabelsMaxLength),
		CustomerPublicId = share.CustomerId,
		CustomerNameSnapshot = share.Labels.CustomerName,
		StayFrom = share.StayFrom,
		StayTo = share.StayTo,
		CreatedAt = now,
	};

	/// <summary>Numero, postazioni e cliente della prenotazione, per l'incasso e i rimborsi.</summary>
	public EntryLabels Labels => new(BookingNumberSnapshot, SpotLabelsSnapshot, CustomerNameSnapshot);
}

/// <summary>Quota di una prenotazione in un nuovo link di gruppo.</summary>
public sealed record PaymentRequestShare(
	Guid ReservationId, decimal Amount, Guid? CustomerId, EntryLabels Labels, DateOnly? StayFrom, DateOnly? StayTo);
