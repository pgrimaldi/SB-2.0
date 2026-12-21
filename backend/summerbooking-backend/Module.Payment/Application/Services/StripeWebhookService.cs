using Microsoft.Extensions.Logging;
using Module.Payment.Application.Abstractions;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Events;
using Shared.Contracts.Payment;
using Shared.Infrastructure;
using Shared.Security;

namespace Module.Payment.Application.Services;

/// <summary>
/// Eventi di Stripe. La ricezione verifica la firma, registra l'evento una volta sola e risponde subito; l'elaborazione la
/// fa il job, rileggendo l'oggetto da Stripe (l'evento dice solo che qualcosa è cambiato), con nuovi tentativi in caso di
/// errore. Il ritorno del browser dalla pagina di pagamento non conferma niente da solo.
/// </summary>
public sealed class StripeWebhookService
{
	private static readonly string[] ManagerRoles = [RoleCodes.SuperAdmin, RoleCodes.Admin, RoleCodes.Manager];

	private readonly IOnlinePaymentRepository _online;
	private readonly IStripeGateway _stripe;
	private readonly ChargeOutcomes _outcomes;
	private readonly OnlineRefunds _refunds;
	private readonly ReservationPayments _payments;
	private readonly StripeConnectService _accounts;
	private readonly PaymentAudit _audit;
	private readonly IIntegrationEventPublisher _events;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<StripeWebhookService> _logger;

	public StripeWebhookService(
		IOnlinePaymentRepository online, IStripeGateway stripe, ChargeOutcomes outcomes, OnlineRefunds refunds, ReservationPayments payments,
		StripeConnectService accounts, PaymentAudit audit, IIntegrationEventPublisher events, IDateTimeProvider clock, ILogger<StripeWebhookService> logger)
	{
		_online = online;
		_stripe = stripe;
		_outcomes = outcomes;
		_refunds = refunds;
		_payments = payments;
		_accounts = accounts;
		_audit = audit;
		_events = events;
		_clock = clock;
		_logger = logger;
	}

	/// <summary>Registra l'evento; falso se la firma non è valida (risposta 400). Un evento già arrivato vale come registrato.</summary>
	public async Task<bool> ReceiveAsync(string body, string? signature, CancellationToken ct = default)
	{
		if (_stripe.VerifyEvent(body, signature) is not { } envelope)
			return false;
		await _online.TryAddEventAsync(WebhookEvent.Receive(envelope.Id, envelope.Type, envelope.Account, envelope.Json, _clock.UtcNow), ct);
		return true;
	}

	/// <summary>Elabora un evento registrato.</summary>
	public async Task ProcessAsync(long eventId, CancellationToken ct = default)
	{
		var stored = await _online.FindEventAsync(eventId, ct);
		if (stored is null || stored.ProcessingStatus is WebhookProcessingStatus.Processed or WebhookProcessingStatus.Ignored)
			return;
		var envelope = Parse(stored);
		var (externalId, eventType) = (stored.ExternalEventId, stored.EventType);
		try
		{
			var (handled, propertyId) = await HandleAsync(stored.EventType, stored.AccountId, envelope.ObjectId, ct);
			_online.DiscardChanges();
			stored = await _online.FindEventAsync(eventId, ct);
			stored!.Processed(propertyId, handled, _clock.UtcNow);
			await _online.SaveChangesAsync(ct);
		}
		catch (Exception ex) when (ex is not OperationCanceledException)
		{
			_logger.LogWarning(ex, "Evento Stripe {Event} ({Type}) non elaborato", externalId, eventType);
			_online.DiscardChanges();
			stored = await _online.FindEventAsync(eventId, ct);
			stored!.Failed(ex.Message, _clock.UtcNow);
			await _online.SaveChangesAsync(ct);
		}
	}

	private static StripeEventEnvelope Parse(WebhookEvent stored)
	{
		// l'evento è già stato verificato alla ricezione: qui serve solo l'id dell'oggetto
		using var doc = System.Text.Json.JsonDocument.Parse(stored.Payload);
		var id = doc.RootElement.TryGetProperty("data", out var data) && data.TryGetProperty("object", out var obj) && obj.TryGetProperty("id", out var oid)
			? oid.GetString()
			: null;
		return new StripeEventEnvelope(stored.ExternalEventId, stored.EventType, stored.AccountId, id, stored.Payload);
	}

	private async Task<(bool Handled, Guid? PropertyId)> HandleAsync(string type, string? account, string? objectId, CancellationToken ct)
	{
		if (objectId is null)
			return (false, null);
		switch (type)
		{
			case StripeEvents.PaymentIntentSucceeded:
			case StripeEvents.PaymentIntentAmountCapturableUpdated:
			case StripeEvents.PaymentIntentPaymentFailed:
			case StripeEvents.PaymentIntentCanceled:
			case StripeEvents.PaymentIntentProcessing:
			{
				if (await _online.FindChargeByIntentAsync(objectId, ct) is not { } charge)
					return (false, null);
				await _outcomes.ApplyAsync(charge, await _stripe.GetIntentAsync(objectId, OnlineSupport.AccountFor(charge), ct), ct);
				return (true, charge.PropertyId);
			}
			case StripeEvents.SetupIntentSucceeded:
			{
				if (await _online.FindChargeBySetupAsync(objectId, ct) is not { } charge)
					return (false, null);
				await _outcomes.ApplySetupAsync(charge, await _stripe.GetSetupAsync(objectId, ct), ct);
				return (true, charge.PropertyId);
			}
			case StripeEvents.ChargeRefunded:
			case StripeEvents.ChargeRefundUpdated:
			case StripeEvents.RefundUpdated:
			case StripeEvents.RefundFailed:
				return await RefundsAsync(type, account, objectId, ct);
			case StripeEvents.ChargeDisputeCreated:
			case StripeEvents.ChargeDisputeClosed:
				return await DisputeAsync(type, account, objectId, ct);
			case StripeEvents.AccountUpdated:
				return (true, await _accounts.RefreshAsync(objectId, ct));
			case StripeEvents.AccountApplicationDeauthorized:
				return account is null ? (false, null) : (true, await _accounts.DeauthorizedAsync(account, ct));
			default:
				return (false, null);
		}
	}

	/// <summary>Rimborsi: esito di quelli fatti da noi, importazione di quelli fatti dalla dashboard di Stripe.</summary>
	private async Task<(bool, Guid?)> RefundsAsync(string type, string? account, string objectId, CancellationToken ct)
	{
		if (type == StripeEvents.ChargeRefunded)
		{
			if (await _online.FindChargeByStripeChargeAsync(objectId, ct) is not { StripePaymentIntentId: { } intentId } charge)
				return (false, null);
			foreach (var r in await _stripe.ListRefundsAsync(intentId, OnlineSupport.AccountFor(charge), ct))
				await SettleRefundAsync(charge, r, ct);
			await PublishTotalsAsync(charge, ct);
			return (true, charge.PropertyId);
		}
		var result = await _stripe.GetRefundAsync(objectId, account, ct);
		if (result.PaymentIntentId is null || await _online.FindChargeByIntentAsync(result.PaymentIntentId, ct) is not { } owner)
			return (false, null);
		await SettleRefundAsync(owner, result, ct);
		await PublishTotalsAsync(owner, ct);
		return (true, owner.PropertyId);
	}

	/// <summary>Totali aggiornati di ogni prenotazione del pagamento (tutte quelle di un pagamento di gruppo).</summary>
	private async Task PublishTotalsAsync(Charge charge, CancellationToken ct)
	{
		foreach (var reservationId in await _refunds.ReservationsOfAsync(charge, ct))
			await _payments.PublishTotalsAsync(charge.PropertyId, reservationId, ct);
	}

	private async Task SettleRefundAsync(Charge charge, StripeRefund result, CancellationToken ct)
	{
		var known = await _online.FindRefundByStripeIdAsync(result.Id, ct)
			?? (result.Metadata.TryGetValue("refund_id", out var id) && Guid.TryParse(id, out var publicId) ? await _online.FindRefundAsync(publicId, ct) : null);
		if (known is not null)
			await _refunds.SettleAsync(known, charge, result, ct);
		else if (OnlineRefunds.StatusOf(result.Status) is RefundStatus.Succeeded or RefundStatus.Pending)
			await _refunds.ImportAsync(charge, result, ct);
	}

	/// <summary>
	/// Contestazione del cliente con la sua banca: a carico dello stabilimento, costo della contestazione compreso. Sui
	/// pagamenti passati da Summer Booking l'importo si riprende dallo stabilimento e torna se la contestazione è vinta; se
	/// il recupero non riesce, avviso al systemadmin (registro della piattaforma) per il recupero a mano.
	/// </summary>
	private async Task<(bool, Guid?)> DisputeAsync(string type, string? account, string objectId, CancellationToken ct)
	{
		var dispute = await _stripe.GetDisputeAsync(objectId, account, ct);
		var charge = dispute.PaymentIntentId is { } intentId ? await _online.FindChargeByIntentAsync(intentId, ct)
			: dispute.ChargeId is { } chargeId ? await _online.FindChargeByStripeChargeAsync(chargeId, ct) : null;
		if (charge is null)
			return (false, null);
		var metadata = new Dictionary<string, object?>
		{
			["disputeId"] = dispute.Id, ["status"] = dispute.Status, ["amount"] = OnlineSupport.Euros(dispute.Cents),
			["fee"] = OnlineSupport.Euros(dispute.FeeCents), ["reservationId"] = charge.ReservationPublicId,
		};
		if (type == StripeEvents.ChargeDisputeCreated)
		{
			await _audit.RecordAsync(AuditActionCodes.Payment.DisputeOpened, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment, charge.PublicId,
				metadata, charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, AuditCategory.Platform, ct);
			await _events.PublishAsync(new PaymentActivity(Guid.CreateVersion7(), _clock.UtcNow, charge.PropertyId, PaymentActivityKinds.DisputeOpened,
				charge.ReservationPublicId, ManagerRoles, new Dictionary<string, object?>
				{
					["amount"] = OnlineSupport.Euros(dispute.Cents), ["bookingNumber"] = charge.BookingNumberSnapshot, ["customerName"] = charge.CustomerNameSnapshot,
				}), ct);
			await _online.SaveChangesAsync(ct);
			if (charge.Routing == ChargeRouting.Destination && charge.StripeChargeId is { } stripeCharge)
				await RecoverAsync(charge, () => _stripe.ReverseTransferAsync(stripeCharge, dispute.Cents + dispute.FeeCents, $"dispute:{dispute.Id}", ct), metadata, ct);
			return (true, charge.PropertyId);
		}

		await _audit.RecordAsync(AuditActionCodes.Payment.DisputeClosed, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment, charge.PublicId,
			metadata, charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, AuditCategory.Platform, ct);
		// vinta: Stripe restituisce l'importo a Summer Booking, che lo rigira allo stabilimento
		if (dispute.Status == StripeStatuses.DisputeWon && charge.Routing == ChargeRouting.Destination && charge.StripeAccountIdSnapshot is { } destination)
			await RecoverAsync(charge, () => _stripe.TransferAsync(destination, dispute.Cents, charge.StripeChargeId, $"dispute-won:{dispute.Id}", ct), metadata, ct);
		return (true, charge.PropertyId);
	}

	private async Task RecoverAsync(Charge charge, Func<Task> move, Dictionary<string, object?> metadata, CancellationToken ct)
	{
		try
		{
			await move();
		}
		catch (StripeGatewayException ex) when (!ex.IsUnavailable)
		{
			metadata["error"] = ex.Code ?? ex.Message;
			await _audit.RecordAsync(AuditActionCodes.Payment.DisputeRecoveryFailed, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment,
				charge.PublicId, metadata, charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, AuditCategory.Platform, ct);
		}
	}
}
