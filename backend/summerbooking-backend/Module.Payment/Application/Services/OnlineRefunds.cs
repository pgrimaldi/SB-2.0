using Module.Payment.Application.Abstractions;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Events;
using Shared.Contracts.Payment;
using Shared.Infrastructure;
using Shared.Security;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Rimborsi sulla carta (Stripe). L'uscita nel registro si scrive subito, quando il rimborso parte; se il circuito lo
/// rifiuta l'uscita si storna, il rimborso resta «non riuscito» e il gestore riceve l'avviso per restituire a mano. Di
/// norma la commissione di Summer Booking non torna al cliente; allo stabilimento si riprende la sua parte.
/// Un pagamento di gruppo (link unico per più prenotazioni) si rimborsa per prenotazione, ognuna al massimo della sua quota.
/// Non pubblica i totali della prenotazione: lo fa chi chiama, dopo tutti i movimenti.
/// </summary>
public sealed class OnlineRefunds
{
	private static readonly string[] ManagerRoles = [RoleCodes.SuperAdmin, RoleCodes.Admin, RoleCodes.Manager];

	private readonly IOnlinePaymentRepository _online;
	private readonly ILedgerRepository _ledger;
	private readonly IStripeGateway _stripe;
	private readonly PaymentAudit _audit;
	private readonly IIntegrationEventPublisher _events;
	private readonly IDateTimeProvider _clock;

	public OnlineRefunds(
		IOnlinePaymentRepository online, ILedgerRepository ledger, IStripeGateway stripe, PaymentAudit audit, IIntegrationEventPublisher events,
		IDateTimeProvider clock)
	{
		_online = online;
		_ledger = ledger;
		_stripe = stripe;
		_audit = audit;
		_events = events;
		_clock = clock;
	}

	public Task<Charge?> FindChargeAsync(long id, CancellationToken ct) => _online.FindChargeByIdAsync(id, ct);

	/// <summary>
	/// Rimborsa al massimo <paramref name="amount"/> della parte dello stabilimento sui pagamenti online della prenotazione,
	/// dal più recente. Restituisce quanto è partito sulla carta e quanto resta da restituire a mano (pagamenti senza
	/// pagamento Stripe, come quelli del vecchio gestionale).
	/// </summary>
	public async Task<(decimal Refunded, decimal Manual)> RefundReservationAsync(
		Guid propertyId, Guid reservationId, decimal amount, RefundReason reason, Guid? userId, CancellationToken ct)
	{
		decimal refunded = 0, left = amount;
		foreach (var charge in await _online.ListChargesByReservationAsync(propertyId, reservationId, ct))
		{
			if (left <= 0)
				break;
			var share = Math.Min(left, await RefundableForAsync(charge, reservationId, ct));
			if (share <= 0 || charge.StripePaymentIntentId is null)
				continue;
			if (await RefundAsync(charge, share, false, reason, userId, ct, reservationId) is { Status: not RefundStatus.Failed })
				refunded += share;
			left -= share;
		}
		return (refunded, Math.Max(0, amount - refunded));
	}

	/// <summary>
	/// Rimborso di un pagamento: <paramref name="amount"/> va al cliente. Con <paramref name="refundsCommission"/> torna
	/// anche la commissione (pagamento arrivato tardi con la postazione già presa); allo stabilimento si toglie solo la sua
	/// parte. L'uscita va su <paramref name="reservationId"/> (predefinita la prenotazione del pagamento): per un pagamento
	/// di gruppo è la prenotazione della quota rimborsata.
	/// </summary>
	public async Task<Domain.Entities.Refund?> RefundAsync(
		Charge charge, decimal amount, bool refundsCommission, RefundReason reason, Guid? userId, CancellationToken ct, Guid? reservationId = null,
		EntryLabels? labels = null)
	{
		if (amount <= 0 || charge.StripePaymentIntentId is null)
			return null;
		var now = _clock.UtcNow;
		var target = await TargetAsync(charge, reservationId ?? charge.ReservationPublicId, ct);
		var storePart = refundsCommission ? Math.Min(amount, charge.RefundableAmount) : amount;
		var refund = Domain.Entities.Refund.Request(charge, amount, reason, refundsCommission, userId, now);
		_online.Add(refund);
		LedgerEntry? entry = null;
		if (target.ReservationId is { } targetReservation && storePart > 0)
		{
			entry = LedgerEntry.RefundOf(charge.PropertyId, targetReservation, storePart, OnlineSupport.ModeOf(charge.PaymentMethodType),
				SourceOf(charge), target.CustomerId, userId, now, $"refund:{refund.PublicId:N}", labels ?? target.Labels, charge.Id);
			_ledger.Add(entry);
		}
		charge.AddRefunded(amount);
		await _online.SaveChangesAsync(ct);
		if (entry is not null)
		{
			refund.UseLedgerEntry(entry.Id);
			await _online.SaveChangesAsync(ct);
		}

		try
		{
			var result = await _stripe.RefundAsync(charge.StripePaymentIntentId, OnlineSupport.AccountFor(charge), OnlineSupport.Cents(amount),
				charge.Routing == ChargeRouting.Destination, refundsCommission, new Dictionary<string, string>
				{
					["refund_id"] = refund.PublicId.ToString(), ["charge_id"] = charge.PublicId.ToString(),
				}, $"refund:{refund.PublicId:N}", ct);
			var status = StatusOf(result.Status);
			refund.Accepted(result.Id, status);
			await _online.SaveChangesAsync(ct);
			if (status == RefundStatus.Failed)
				await FailAsync(refund, charge, result.FailureReason, ct);
		}
		catch (StripeGatewayException ex)
		{
			await FailAsync(refund, charge, ex.Code ?? ex.Message, ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Payment.EntryRefunded, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment, charge.PublicId,
			new Dictionary<string, object?>
			{
				["reservationId"] = target.ReservationId, ["amount"] = storePart, ["refundId"] = refund.PublicId,
				["status"] = Codes.Of(refund.Status), ["reason"] = Codes.Of(reason),
			}, charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, ct: ct);
		return refund;
	}

	/// <summary>
	/// Rimborso rifiutato dal circuito: l'uscita si storna (i soldi non sono usciti), il pagamento torna rimborsabile e il
	/// gestore riceve l'avviso.
	/// </summary>
	public async Task FailAsync(Domain.Entities.Refund refund, Charge charge, string? reason, CancellationToken ct)
	{
		if (!refund.Settle(RefundStatus.Failed, reason))
			return;
		charge.AddRefunded(-refund.Amount);
		// le uscite del rimborso hanno la sua chiave: una sola, o una per prenotazione su un pagamento di gruppo
		var entries = (await _ledger.ListByKeyPrefixAsync(charge.PropertyId, $"refund:{refund.PublicId:N}", ct)).ToList();
		if (refund.LedgerEntryId is { } entryId && entries.All(e => e.Id != entryId) && await _ledger.FindByIdAsync(entryId, ct) is { } linked)
			entries.Add(linked);
		foreach (var entry in entries)
			if (await _ledger.FindReversalAsync(entry.Id, ct) is null)
				_ledger.Add(LedgerEntry.ReversalOf(entry, null, _clock.UtcNow));
		await _online.SaveChangesAsync(ct);
		await _audit.RecordAsync(AuditActionCodes.Payment.OnlineRefundFailed, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment,
			charge.PublicId, new Dictionary<string, object?> { ["refundId"] = refund.PublicId, ["amount"] = refund.Amount, ["reason"] = reason },
			charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, ct: ct);
		await _events.PublishAsync(new PaymentActivity(Guid.CreateVersion7(), _clock.UtcNow, charge.PropertyId, PaymentActivityKinds.RefundFailed,
			charge.ReservationPublicId, ManagerRoles, new Dictionary<string, object?>
			{
				["amount"] = refund.Amount, ["bookingNumber"] = charge.BookingNumberSnapshot, ["customerName"] = charge.CustomerNameSnapshot,
			}), ct);
		await _online.SaveChangesAsync(ct);
	}

	/// <summary>Esito di un rimborso arrivato dal circuito (webhook).</summary>
	public async Task SettleAsync(Domain.Entities.Refund refund, Charge charge, StripeRefund result, CancellationToken ct)
	{
		var status = StatusOf(result.Status);
		if (status == RefundStatus.Failed || status == RefundStatus.Canceled)
		{
			await FailAsync(refund, charge, result.FailureReason ?? result.Status, ct);
			return;
		}
		if (refund.Settle(status, null))
			await _online.SaveChangesAsync(ct);
	}

	/// <summary>
	/// Rimborso fatto dalla dashboard di Stripe: si registra come se l'avesse fatto il gestore. Su un pagamento di gruppo
	/// Stripe non sa di quale prenotazione: va alle quote in ordine, ognuna fino a quanto le resta da rimborsare.
	/// </summary>
	public async Task ImportAsync(Charge charge, StripeRefund result, CancellationToken ct)
	{
		var amount = OnlineSupport.Euros(result.Cents);
		var now = _clock.UtcNow;
		var refund = Domain.Entities.Refund.External(charge, result.Id, amount, StatusOf(result.Status), now);
		_online.Add(refund);
		var storePart = Math.Min(amount, charge.RefundableAmount);
		var mode = OnlineSupport.ModeOf(charge.PaymentMethodType);
		var entries = new List<LedgerEntry>();
		if (await GroupLinkAsync(charge, ct) is { } link)
		{
			var left = storePart;
			foreach (var allocation in link.Allocations.OrderBy(a => a.Id))
			{
				if (left <= 0)
					break;
				var share = Math.Min(left, await RefundableForAsync(charge, allocation.ReservationPublicId, ct));
				if (share <= 0)
					continue;
				entries.Add(LedgerEntry.RefundOf(charge.PropertyId, allocation.ReservationPublicId, share, mode, SourceOf(charge), allocation.CustomerPublicId,
					null, now, $"refund:{refund.PublicId:N}:{allocation.ReservationPublicId:N}", allocation.Labels, charge.Id));
				left -= share;
			}
		}
		else if (charge.ReservationPublicId is { } reservationId && storePart > 0)
			entries.Add(LedgerEntry.RefundOf(charge.PropertyId, reservationId, storePart, mode, SourceOf(charge),
				charge.CustomerPublicId, null, now, $"refund:{refund.PublicId:N}", LabelsOf(charge), charge.Id));
		foreach (var entry in entries)
			_ledger.Add(entry);
		charge.AddRefunded(amount);
		if (!await _online.TrySaveChangesAsync(ct))
			return;
		if (entries.Count > 0)
		{
			refund.UseLedgerEntry(entries[0].Id);
			await _online.SaveChangesAsync(ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Payment.ExternalRefundImported, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment,
			charge.PublicId, new Dictionary<string, object?> { ["amount"] = amount, ["stripeRefundId"] = result.Id },
			charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, ct: ct);
	}

	/// <summary>
	/// Quanto si può ancora rimborsare sulla carta di un pagamento per una prenotazione. Per un pagamento di gruppo è la
	/// quota della prenotazione: i suoi incassi collegati al pagamento meno le uscite collegate allo stesso pagamento.
	/// </summary>
	public async Task<decimal> RefundableForAsync(Charge charge, Guid reservationId, CancellationToken ct)
	{
		if (await GroupLinkAsync(charge, ct) is null)
			return charge.RefundableAmount;
		var entries = await _ledger.ListByReservationAsync(charge.PropertyId, reservationId, ct);
		var hidden = ReservationPayments.HiddenIds(entries);
		var share = entries.Where(e => e.SourceRefId == charge.Id && !e.IsReversal && !hidden.Contains(e.Id)).Sum(e => e.SignedAmount);
		return Math.Max(0, Math.Min(share, charge.RefundableAmount));
	}

	/// <summary>Prenotazioni di cui un pagamento ha scritto gli incassi: le quote di un pagamento di gruppo, altrimenti la sua.</summary>
	public async Task<IReadOnlyList<Guid>> ReservationsOfAsync(Charge charge, CancellationToken ct)
	{
		if (await GroupLinkAsync(charge, ct) is { } link)
			return link.Allocations.OrderBy(a => a.Id).Select(a => a.ReservationPublicId).ToList();
		return charge.ReservationPublicId is { } reservationId ? [reservationId] : [];
	}

	/// <summary>Link di gruppo da cui è nato il pagamento; null per gli altri pagamenti.</summary>
	public async Task<PaymentRequestLink?> GroupLinkAsync(Charge charge, CancellationToken ct)
		=> charge.RequestLinkId is { } linkId && await _online.FindLinkByIdAsync(linkId, ct) is { IsGroup: true } link ? link : null;

	/// <summary>Prenotazione, cliente e voci dell'uscita: quelli della quota su un pagamento di gruppo, altrimenti del pagamento.</summary>
	private async Task<(Guid? ReservationId, Guid? CustomerId, EntryLabels Labels)> TargetAsync(Charge charge, Guid? reservationId, CancellationToken ct)
	{
		if (reservationId is { } id && await GroupLinkAsync(charge, ct) is { } link
			&& link.Allocations.FirstOrDefault(a => a.ReservationPublicId == id) is { } allocation)
			return (id, allocation.CustomerPublicId, allocation.Labels);
		return (reservationId, charge.CustomerPublicId, LabelsOf(charge));
	}

	public static RefundStatus StatusOf(string stripeStatus) => stripeStatus switch
	{
		StripeStatuses.Succeeded => RefundStatus.Succeeded,
		StripeStatuses.Failed => RefundStatus.Failed,
		StripeStatuses.Canceled => RefundStatus.Canceled,
		_ => RefundStatus.Pending,
	};

	public static LedgerSource SourceOf(Charge charge)
		=> charge.PaymentType == OnlinePaymentType.PaymentLink ? LedgerSource.PaymentLink : LedgerSource.OnlineGateway;

	public static EntryLabels LabelsOf(Charge charge) => new(charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, charge.CustomerNameSnapshot);
}
