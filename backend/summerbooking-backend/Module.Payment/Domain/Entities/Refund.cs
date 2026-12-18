using Module.Payment.Domain.Enums;
using Shared.Contracts;

namespace Module.Payment.Domain.Entities;

/// <summary>
/// Un rimborso Stripe su un pagamento online, anche parziale. L'uscita nel registro si scrive quando il rimborso parte e
/// si storna se il circuito lo rifiuta.
/// </summary>
public sealed class Refund : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long ChargeId { get; private set; }
	public Charge? Charge { get; private set; }
	public Guid PropertyId { get; private set; }
	public Guid? ReservationPublicId { get; private set; }
	public RefundStatus Status { get; private set; }
	public RefundReason Reason { get; private set; }

	/// <summary>Importo restituito al cliente (con la commissione, quando si restituisce anche quella).</summary>
	public decimal Amount { get; private set; }

	public decimal OriginalAmount { get; private set; }
	public string Currency { get; private set; } = null!;
	public string? StripeRefundId { get; private set; }
	public string? FailureReason { get; private set; }
	public Guid? RequestedByUserId { get; private set; }

	/// <summary>Uscita del registro scritta per questo rimborso.</summary>
	public long? LedgerEntryId { get; private set; }

	/// <summary>Anche la commissione torna al cliente (solo pagamento arrivato tardi con la postazione già presa).</summary>
	public bool RefundsCommission { get; private set; }

	/// <summary>Fatto dalla dashboard di Stripe e arrivato con il webhook.</summary>
	public bool IsExternal { get; private set; }

	public DateTime OccurredAt { get; private set; }

	/// <summary>Versione della riga (<c>xmin</c>).</summary>
	public uint Version { get; private set; }

	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private Refund() { }

	public static Refund Request(Charge charge, decimal amount, RefundReason reason, bool refundsCommission, Guid? userId, DateTime now) => new()
	{
		PublicId = Guid.CreateVersion7(),
		ChargeId = charge.Id,
		PropertyId = charge.PropertyId,
		ReservationPublicId = charge.ReservationPublicId,
		Status = RefundStatus.Pending,
		Reason = reason,
		Amount = amount,
		OriginalAmount = charge.PaidAmount,
		Currency = charge.Currency,
		RefundsCommission = refundsCommission,
		RequestedByUserId = userId,
		OccurredAt = now,
	};

	public static Refund External(Charge charge, string stripeRefundId, decimal amount, RefundStatus status, DateTime now)
	{
		var refund = Request(charge, amount, RefundReason.Other, false, null, now);
		refund.StripeRefundId = stripeRefundId;
		refund.Status = status;
		refund.IsExternal = true;
		return refund;
	}

	public void UseLedgerEntry(long entryId) => LedgerEntryId = entryId;

	public void Accepted(string stripeRefundId, RefundStatus status)
	{
		StripeRefundId = stripeRefundId;
		if (Status == RefundStatus.Pending)
			Status = status;
	}

	/// <summary>Esito definitivo; falso se era già quello.</summary>
	public bool Settle(RefundStatus status, string? failureReason)
	{
		if (Status == status)
			return false;
		Status = status;
		FailureReason = failureReason;
		return true;
	}
}
