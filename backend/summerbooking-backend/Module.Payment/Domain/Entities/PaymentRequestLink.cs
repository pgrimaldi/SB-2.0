using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Link di pagamento mandato al cliente per una prenotazione. Porta alla pagina di pagamento di Summer Booking
/// (<c>/pay/{PublicId}</c>), che apre il pagamento al momento: la scadenza è la nostra. Un link di gruppo paga più
/// prenotazioni insieme: le quote dicono quanto va a ciascuna, <see cref="ReservationPublicId"/> resta la prenotazione di
/// chi paga.
/// </summary>
public sealed class PaymentRequestLink : IAuditable, ISoftDeletable
{
	public const int SpotLabelsMaxLength = 500;
	public const int GroupNameMaxLength = 160;

	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public Guid PropertyId { get; private set; }
	public Guid? ReservationPublicId { get; private set; }
	public PaymentRequestStatus Status { get; private set; }
	public PaymentRequestOrigin Origin { get; private set; }
	public PaymentRequestPurpose Purpose { get; private set; }
	public decimal Amount { get; private set; }
	public string Currency { get; private set; } = null!;
	public bool CancelReservationOnExpiry { get; private set; }

	/// <summary>Vale come acconto: chiede meno del residuo.</summary>
	public bool IsDeposit { get; private set; }

	public string? StripePaymentLinkId { get; private set; }
	public long? ChargeId { get; private set; }
	public Charge? Charge { get; private set; }
	public DateTime? ExpiresAt { get; private set; }
	public DateTime? PaidAt { get; private set; }
	public DateTime? CanceledAt { get; private set; }
	public DateTime? ReminderSentAt { get; private set; }
	public DateTime? LastSentAt { get; private set; }
	public Guid? CustomerPublicId { get; private set; }
	public string? RecipientEmail { get; private set; }
	public string? Language { get; private set; }
	public string? BookingNumberSnapshot { get; private set; }
	public string? SpotLabelsSnapshot { get; private set; }
	public string? CustomerNameSnapshot { get; private set; }
	public DateOnly? StayFrom { get; private set; }
	public DateOnly? StayTo { get; private set; }
	public Guid? CreatedByUserId { get; private set; }

	/// <summary>Gruppo di prenotazioni pagato con il link (public_id di Booking); null per il link di una prenotazione.</summary>
	public Guid? GroupPublicId { get; private set; }

	public string? GroupNameSnapshot { get; private set; }

	/// <summary>Quote delle prenotazioni di un link di gruppo; vuoto per il link di una prenotazione.</summary>
	public ICollection<PaymentRequestLinkAllocation> Allocations { get; private set; } = new List<PaymentRequestLinkAllocation>();

	/// <summary>Versione della riga (<c>xmin</c>): pagamento, scadenza e gestore possono arrivare insieme.</summary>
	public uint Version { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private PaymentRequestLink() { }

	public bool IsPending => Status == PaymentRequestStatus.Pending;

	public bool IsGroup => GroupPublicId is not null;

	public static PaymentRequestLink Create(PaymentRequestOpening o) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = o.PropertyId,
		ReservationPublicId = o.ReservationId,
		Status = PaymentRequestStatus.Pending,
		Origin = o.Origin,
		Purpose = o.Purpose,
		Amount = o.Amount,
		Currency = "EUR",
		CancelReservationOnExpiry = o.CancelReservationOnExpiry,
		IsDeposit = o.IsDeposit,
		ExpiresAt = o.ExpiresAt,
		CustomerPublicId = o.CustomerId,
		RecipientEmail = o.RecipientEmail,
		Language = o.Language,
		BookingNumberSnapshot = o.Labels.BookingNumber,
		SpotLabelsSnapshot = o.Labels.SpotLabels,
		CustomerNameSnapshot = o.Labels.CustomerName,
		StayFrom = o.StayFrom,
		StayTo = o.StayTo,
		CreatedByUserId = o.UserId,
	};

	/// <summary>
	/// Link di gruppo: l'importo è la somma delle quote e la scadenza non annulla le prenotazioni (sono già confermate,
	/// e una sola non pagata non deve far perdere le altre).
	/// </summary>
	public static PaymentRequestLink CreateGroup(PaymentRequestOpening o, Guid groupId, string groupName, IReadOnlyList<PaymentRequestShare> shares, DateTime now)
	{
		if (shares.Count == 0)
			throw new ArgumentException("Un link di gruppo ha almeno una quota.", nameof(shares));
		var link = Create(o with { Amount = shares.Sum(s => s.Amount), CancelReservationOnExpiry = false });
		link.SpotLabelsSnapshot = Clip(link.SpotLabelsSnapshot, SpotLabelsMaxLength);
		link.GroupPublicId = groupId;
		link.GroupNameSnapshot = Clip(groupName, GroupNameMaxLength);
		foreach (var share in shares)
			link.Allocations.Add(PaymentRequestLinkAllocation.Create(share, now));
		return link;
	}

	internal static string? Clip(string? text, int max) => text is { Length: var n } && n > max ? text[..max] : text;

	public void UseCharge(long chargeId) => ChargeId = chargeId;

	public void Sent(DateTime now) => LastSentAt = now;

	public void Reminded(DateTime now) => ReminderSentAt = now;

	/// <summary>Pagato (anche dopo la scadenza o l'annullo, se il cliente era già sulla pagina).</summary>
	public bool MarkPaid(DateTime now)
	{
		if (Status == PaymentRequestStatus.Paid)
			return false;
		Status = PaymentRequestStatus.Paid;
		PaidAt = now;
		return true;
	}

	public bool Cancel(DateTime now)
	{
		if (Status != PaymentRequestStatus.Pending)
			return false;
		Status = PaymentRequestStatus.Canceled;
		CanceledAt = now;
		return true;
	}

	public bool Expire()
	{
		if (Status != PaymentRequestStatus.Pending)
			return false;
		Status = PaymentRequestStatus.Expired;
		return true;
	}

	/// <summary>Tolto dall'elenco del gestore: un link aperto prima si annulla.</summary>
	public void Hide(DateTime now)
	{
		Cancel(now);
		DeletedAt ??= now;
	}
}

/// <summary>Dati di un nuovo link di pagamento.</summary>
public sealed record PaymentRequestOpening(
	Guid PropertyId, Guid ReservationId, PaymentRequestOrigin Origin, PaymentRequestPurpose Purpose, decimal Amount, bool IsDeposit,
	bool CancelReservationOnExpiry, DateTime ExpiresAt, Guid? CustomerId, string? RecipientEmail, string? Language, EntryLabels Labels,
	DateOnly? StayFrom, DateOnly? StayTo, Guid? UserId);
