using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Module.Payment.Application.Abstractions;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Infrastructure;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Applica lo stato di un pagamento letto da Stripe (dal webhook, dalla pagina di ritorno o dalla risposta a una nostra
/// chiamata): incasso nel registro, link pagato, esito a Booking. Lo stesso esito può arrivare più volte: ogni passaggio
/// vale una volta sola (stato del pagamento e chiave dell'incasso).
/// </summary>
public sealed class ChargeOutcomes
{
	private readonly IOnlinePaymentRepository _online;
	private readonly ILedgerRepository _ledger;
	private readonly IStripeGateway _stripe;
	private readonly IServiceProvider _services;
	private readonly ReservationPayments _payments;
	private readonly OnlineRefunds _refunds;
	private readonly PaymentAudit _audit;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<ChargeOutcomes> _logger;

	public ChargeOutcomes(
		IOnlinePaymentRepository online, ILedgerRepository ledger, IStripeGateway stripe, IServiceProvider services, ReservationPayments payments,
		OnlineRefunds refunds, PaymentAudit audit, IDateTimeProvider clock, ILogger<ChargeOutcomes> logger)
	{
		_online = online;
		_ledger = ledger;
		_stripe = stripe;
		_services = services;
		_payments = payments;
		_refunds = refunds;
		_audit = audit;
		_clock = clock;
		_logger = logger;
	}

	// Booking chiama Payment per aprire i pagamenti e Payment richiama Booking con l'esito: si risolve al momento, non nel
	// costruttore, per non avere un giro di dipendenze.
	private IOnlineBookingPayments Booking => _services.GetRequiredService<IOnlineBookingPayments>();

	/// <summary>Rilegge il pagamento da Stripe e ne applica lo stato.</summary>
	public async Task RefreshAsync(Charge charge, CancellationToken ct)
	{
		if (charge.StripePaymentIntentId is { } intentId)
			await ApplyAsync(charge, await _stripe.GetIntentAsync(intentId, OnlineSupport.AccountFor(charge), ct), ct);
		else if (charge.StripeSetupIntentId is { } setupId)
			await ApplySetupAsync(charge, await _stripe.GetSetupAsync(setupId, ct), ct);
	}

	public async Task ApplyAsync(Charge charge, StripeIntent intent, CancellationToken ct)
	{
		// un pagamento della garanzia sostituito da un nuovo blocco non conta più
		if (charge.StripePaymentIntentId is { } current && current != intent.Id)
			return;
		if (intent.Succeeded)
			await SucceededAsync(charge, intent, ct);
		else if (intent.RequiresCapture)
			await AuthorizedAsync(charge, intent, ct);
		else if (intent.Canceled)
		{
			if (charge.Cancel(_clock.UtcNow, intent.Status) && await _online.TrySaveChangesAsync(ct))
				await AuditAsync(AuditActionCodes.Payment.OnlinePaymentReleased, charge, new Dictionary<string, object?> { ["amount"] = charge.Amount }, ct);
		}
		else
		{
			charge.Observe(intent.Status, intent.FailureCode);
			await _online.TrySaveChangesAsync(ct);
		}
	}

	private async Task SucceededAsync(Charge charge, StripeIntent intent, CancellationToken ct)
	{
		var now = _clock.UtcNow;
		if (!charge.Succeed(OnlineSupport.Euros(intent.AmountReceived), intent.ChargeId, intent.MethodType, intent.PaymentMethodId, intent.Status, now))
		{
			await _online.TrySaveChangesAsync(ct);
			return;
		}
		var link = charge.RequestLinkId is { } linkId ? await _online.FindLinkByIdAsync(linkId, ct) : null;
		link?.MarkPaid(now);
		var mode = OnlineSupport.ModeOf(charge.PaymentMethodType);
		if (link is { IsGroup: true } && charge.Amount > 0)
		{
			// link di gruppo: un incasso per prenotazione, ognuno con la sua quota e la sua chiave
			foreach (var allocation in link.Allocations.OrderBy(a => a.Id))
				_ledger.Add(LedgerEntry.OnlineIncome(
					charge.PropertyId, allocation.ReservationPublicId, allocation.Amount, mode, OnlineRefunds.SourceOf(charge), charge.IsDeposit, charge.Id,
					$"charge:{charge.PublicId:N}:{allocation.ReservationPublicId:N}", allocation.CustomerPublicId, now, allocation.StayFrom, allocation.StayTo,
					allocation.Labels));
		}
		else if (charge.ReservationPublicId is { } reservationId && charge.Amount > 0)
			_ledger.Add(LedgerEntry.OnlineIncome(
				charge.PropertyId, reservationId, charge.Amount, mode, OnlineRefunds.SourceOf(charge),
				charge.IsDeposit, charge.Id, $"charge:{charge.PublicId:N}", charge.CustomerPublicId, now, charge.StayFrom, charge.StayTo,
				OnlineRefunds.LabelsOf(charge)));
		if (!await _online.TrySaveChangesAsync(ct))
			return;   // un'altra elaborazione dello stesso pagamento è arrivata prima
		await AuditAsync(AuditActionCodes.Payment.OnlinePaymentReceived, charge, new Dictionary<string, object?>
		{
			["amount"] = charge.Amount, ["method"] = charge.PaymentMethodType, ["type"] = Codes.Of(charge.PaymentType), ["linkId"] = link?.PublicId,
		}, ct);
		await ShareCardWithTableDepositsAsync(charge, ct);
		if (link is { IsGroup: true })
		{
			await GroupSucceededAsync(charge, link, ct);
			return;
		}
		if (charge.ReservationPublicId is not { } reservation)
			return;
		await _payments.PublishTotalsAsync(charge.PropertyId, reservation, ct);

		// il cliente ha pagato una prenotazione dal sito o con un link: Booking conferma, anche se il pagamento arriva tardi
		if (charge.PaymentType is OnlinePaymentType.PayNow or OnlinePaymentType.AdvanceBalance or OnlinePaymentType.PaymentLink)
		{
			var outcome = await Booking.PaymentSucceededAsync(charge.PropertyId, reservation, charge.Amount, ct);
			if (outcome.RefundInFull)
			{
				// postazioni prese nel frattempo o prenotazione annullata: tutto torna al cliente, costi di servizio compresi
				await _refunds.RefundAsync(charge, charge.PaidAmount, true, RefundReason.BookingCanceled, null, ct);
				await _payments.PublishTotalsAsync(charge.PropertyId, reservation, ct);
			}
		}
	}

	/// <summary>
	/// Link di gruppo pagato: i totali di ogni prenotazione vanno a Booking. Una prenotazione annullata nel frattempo (il
	/// cliente era già sulla pagina) riceve indietro la sua quota; le altre restano pagate.
	/// </summary>
	private async Task GroupSucceededAsync(Charge charge, PaymentRequestLink link, CancellationToken ct)
	{
		foreach (var allocation in link.Allocations.OrderBy(a => a.Id))
		{
			await _payments.PublishTotalsAsync(charge.PropertyId, allocation.ReservationPublicId, ct);
			var outcome = await Booking.PaymentSucceededAsync(charge.PropertyId, allocation.ReservationPublicId, allocation.Amount, ct);
			if (!outcome.RefundInFull)
				continue;
			await _refunds.RefundAsync(charge, allocation.Amount, false, RefundReason.BookingCanceled, null, ct, allocation.ReservationPublicId, allocation.Labels);
			await _payments.PublishTotalsAsync(charge.PropertyId, allocation.ReservationPublicId, ct);
		}
	}

	private async Task AuthorizedAsync(Charge charge, StripeIntent intent, CancellationToken ct)
	{
		var wasAwaitingCustomer = charge.Status == ChargeStatus.Pending;
		if (!charge.Authorize(OnlineSupport.Euros(intent.AmountCapturable), intent.CaptureBefore, intent.MethodType, intent.PaymentMethodId, intent.Status))
		{
			await _online.TrySaveChangesAsync(ct);
			return;
		}
		if (charge.RequestLinkId is { } linkId && await _online.FindLinkByIdAsync(linkId, ct) is { } link)
			link.MarkPaid(_clock.UtcNow);
		if (!await _online.TrySaveChangesAsync(ct))
			return;
		await AuditAsync(AuditActionCodes.Payment.OnlinePaymentReceived, charge, new Dictionary<string, object?>
		{
			["amount"] = charge.Amount, ["held"] = true, ["captureBefore"] = intent.CaptureBefore, ["type"] = Codes.Of(charge.PaymentType),
		}, ct);
		await ShareCardWithTableDepositsAsync(charge, ct);
		// blocco fatto dal cliente sul sito (richiesta da confermare, garanzia a meno di 2 giorni): la prenotazione vale
		if (wasAwaitingCustomer && charge.ReservationPublicId is { } reservation && charge.RequestLinkId is null)
		{
			var outcome = await Booking.PaymentSucceededAsync(charge.PropertyId, reservation, 0, ct);
			if (!outcome.Confirmed)
				await ReleaseAsync(charge, ct);
		}
	}

	/// <summary>Carta a garanzia salvata: il blocco partirà a suo tempo; una carta che scade prima del blocco non vale.</summary>
	public async Task ApplySetupAsync(Charge charge, StripeSetup setup, CancellationToken ct)
	{
		if (setup.Status != StripeStatuses.Succeeded || setup.PaymentMethodId is null || charge.Status != ChargeStatus.Pending)
			return;
		var card = await _stripe.GetCardAsync(setup.PaymentMethodId, ct);
		var holdDay = charge.HoldAt ?? _clock.UtcNow;
		var expires = card is null ? DateTime.MaxValue : new DateTime(card.ExpYear, card.ExpMonth, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(1);
		if (expires <= holdDay)
		{
			if (charge.Fail("card_expires_before_hold", setup.Status) && await _online.TrySaveChangesAsync(ct) && charge.ReservationPublicId is { } r)
				await Booking.PaymentFailedAsync(charge.PropertyId, r, ct);
			return;
		}
		if (!charge.CardSaved(setup.PaymentMethodId) || !await _online.TrySaveChangesAsync(ct))
			return;
		await ShareCardWithTableDepositsAsync(charge, ct);
		if (charge.ReservationPublicId is { } reservation && charge.RequestLinkId is null)
		{
			var outcome = await Booking.PaymentSucceededAsync(charge.PropertyId, reservation, 0, ct);
			if (!outcome.Confirmed && charge.Cancel(_clock.UtcNow, StripeStatuses.Canceled))
				await _online.SaveChangesAsync(ct);
		}
	}

	/// <summary>
	/// La carta usata dal cliente (pagamento, blocco o carta salvata) vale anche per le caparre dei tavoli della stessa
	/// prenotazione ancora senza carta.
	/// </summary>
	private async Task ShareCardWithTableDepositsAsync(Charge source, CancellationToken ct)
	{
		if (source.ReservationPublicId is not { } reservationId || source.StripeCustomerId is not { } customerId
			|| source.StripePaymentMethodId is not { } methodId || (source.PaymentMethodType is { } type && type != StripeMethodTypes.Card))
			return;
		var shared = false;
		foreach (var deposit in await _online.ListChargesByReservationAsync(source.PropertyId, reservationId, ct))
			if (deposit.Id != source.Id && deposit.PaymentType == OnlinePaymentType.TableDeposit)
				shared |= deposit.UseCard(customerId, methodId);
		if (shared)
			await _online.TrySaveChangesAsync(ct);
	}

	/// <summary>Libera un importo bloccato o chiude un pagamento aperto.</summary>
	public async Task ReleaseAsync(Charge charge, CancellationToken ct)
	{
		if (charge.StripePaymentIntentId is { } intentId && charge.Status is ChargeStatus.Pending or ChargeStatus.Authorized)
		{
			try
			{
				await ApplyAsync(charge, await _stripe.CancelIntentAsync(intentId, OnlineSupport.AccountFor(charge), ct), ct);
				return;
			}
			catch (StripeGatewayException ex) when (!ex.IsUnavailable)
			{
				// già pagato o già chiuso su Stripe: vale lo stato che si legge da lì
				_logger.LogWarning("Pagamento {Charge} non annullabile su Stripe: {Code}", charge.PublicId, ex.Code);
				await RefreshAsync(charge, ct);
				return;
			}
		}
		if (charge.Cancel(_clock.UtcNow, charge.StripeStatus ?? StripeStatuses.Canceled) && await _online.TrySaveChangesAsync(ct))
			await AuditAsync(AuditActionCodes.Payment.OnlinePaymentReleased, charge, new Dictionary<string, object?> { ["amount"] = charge.Amount }, ct);
	}

	private Task AuditAsync(string action, Charge charge, IReadOnlyDictionary<string, object?> metadata, CancellationToken ct)
		=> _audit.RecordAsync(action, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment, charge.PublicId,
			new Dictionary<string, object?>(metadata) { ["reservationId"] = charge.ReservationPublicId },
			charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, ct: ct);
}
