using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Contracts.Errors;
using Shared.Contracts.Events;
using Shared.Contracts.Payment;
using Shared.Infrastructure;
using Shared.Security;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Carta a garanzia e «Richiedi pagamento». Il blocco parte 2 giorni prima dell'inizio, senza il cliente presente (dura
/// 4 giorni e 18 ore con Visa, 7 con gli altri circuiti); se la banca lo rifiuta il cliente riceve un link per dare
/// un'altra carta entro 24 ore, poi la prenotazione si annulla. Il gestore trattiene tutto l'importo quando vuole, fino al
/// giorno dopo la fine; poi il blocco si libera. Dopo la scadenza del blocco «Richiedi pagamento» addebita la carta
/// salvata; se la banca chiede la conferma del cliente parte un link di pagamento.
/// </summary>
public sealed class GuaranteeService
{
	private static readonly string[] ManagerRoles = [RoleCodes.SuperAdmin, RoleCodes.Admin, RoleCodes.Manager];

	private readonly IOnlinePaymentRepository _online;
	private readonly IStripeGateway _stripe;
	private readonly ChargeOutcomes _outcomes;
	private readonly PaymentLinkService _links;
	private readonly IReservationSummaries _reservations;
	private readonly PaymentScope _scope;
	private readonly PaymentAudit _audit;
	private readonly IIntegrationEventPublisher _events;
	private readonly IDateTimeProvider _clock;
	private readonly OnlineRefunds _refunds;

	public GuaranteeService(
		IOnlinePaymentRepository online, IStripeGateway stripe, ChargeOutcomes outcomes, PaymentLinkService links, IReservationSummaries reservations,
		PaymentScope scope, PaymentAudit audit, IIntegrationEventPublisher events, IDateTimeProvider clock, OnlineRefunds refunds)
	{
		_refunds = refunds;
		_online = online;
		_stripe = stripe;
		_outcomes = outcomes;
		_links = links;
		_reservations = reservations;
		_scope = scope;
		_audit = audit;
		_events = events;
		_clock = clock;
	}

	/// <summary>
	/// Pagamenti online di una prenotazione, per il dettaglio (la commissione non si mostra al gestore). Un link di gruppo
	/// mostra solo la quota di questa prenotazione.
	/// </summary>
	public async Task<IReadOnlyList<OnlineChargeDto>> ListAsync(Guid reservationId, CancellationToken ct = default)
	{
		var result = new List<OnlineChargeDto>();
		foreach (var c in await _online.ListChargesByReservationAsync(_scope.PropertyId, reservationId, ct))
		{
			if (c.Status == ChargeStatus.Pending && c.StripePaymentIntentId is null && c.StripeSetupIntentId is null)
				continue;
			decimal amount = c.Amount, refunded = Math.Min(c.Amount, c.RefundedAmount);
			if (await _refunds.GroupLinkAsync(c, ct) is { } link)
			{
				amount = link.Allocations.FirstOrDefault(a => a.ReservationPublicId == reservationId)?.Amount ?? 0;
				refunded = c.Status is ChargeStatus.Succeeded or ChargeStatus.PartiallyRefunded or ChargeStatus.Refunded
					? Math.Max(0, amount - await _refunds.RefundableForAsync(c, reservationId, ct))
					: 0;
			}
			result.Add(new OnlineChargeDto(c.PublicId, Codes.Of(c.PaymentType), Codes.Of(c.Status), amount, refunded,
				c.PaymentMethodType, c.HoldAt, c.CaptureBefore, c.ReleaseAt, c.CapturedAt, c.CreatedAt, c.FailureCode));
		}
		return result;
	}

	// ----- Job -----

	/// <summary>Blocca l'importo sulle carte a garanzia salvate il cui momento è arrivato.</summary>
	public async Task<int> PlaceHoldsAsync(DateTime now, CancellationToken ct = default)
	{
		var due = await _online.ListHoldsDueAsync(now, 50, ct);
		foreach (var charge in due)
			await HoldAsync(charge, ct);
		return due.Count;
	}

	private async Task HoldAsync(Charge charge, CancellationToken ct)
	{
		try
		{
			var intent = await _stripe.CreateIntentAsync(OffSession(charge, manualCapture: true, $"hold:{charge.PublicId:N}"), ct);
			charge.RestartHold(intent.Id);
			await _online.SaveChangesAsync(ct);
			await _outcomes.ApplyAsync(charge, intent, ct);
		}
		catch (StripeGatewayException ex) when (!ex.IsUnavailable)
		{
			await DeclinedAsync(charge, ex.Code, ct);
		}
	}

	/// <summary>
	/// La banca ha rifiutato il blocco: il cliente riceve un link per dare un'altra carta entro 24 ore (scaduto, la
	/// prenotazione si annulla), il gestore l'avviso.
	/// </summary>
	private async Task DeclinedAsync(Charge charge, string? code, CancellationToken ct)
	{
		if (!charge.Fail(code ?? StripeValues.DeclinedCode, StripeStatuses.RequiresPaymentMethod) || !await _online.TrySaveChangesAsync(ct))
			return;
		PaymentRequestLink? link = null;
		try
		{
			link = await _links.CreateAutomaticAsync(charge, PaymentRequestPurpose.Guarantee, ct);
		}
		catch (DomainException)
		{
			// prenotazione già annullata: niente da chiedere al cliente
		}
		await _audit.RecordAsync(AuditActionCodes.Payment.GuaranteeHoldFailed, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment,
			charge.PublicId, new Dictionary<string, object?> { ["reservationId"] = charge.ReservationPublicId, ["reason"] = code, ["linkId"] = link?.PublicId },
			charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, ct: ct);
		if (link is not null)
			await _events.PublishAsync(new PaymentActivity(Guid.CreateVersion7(), _clock.UtcNow, charge.PropertyId, PaymentActivityKinds.GuaranteeDeclined,
				charge.ReservationPublicId, ManagerRoles, new Dictionary<string, object?>
				{
					["amount"] = charge.Amount, ["bookingNumber"] = charge.BookingNumberSnapshot, ["customerName"] = charge.CustomerNameSnapshot,
					["expiresAt"] = link.ExpiresAt,
				}), ct);
		await _online.SaveChangesAsync(ct);
	}

	/// <summary>Libera le garanzie non trattenute dopo il giorno successivo alla fine.</summary>
	public async Task<int> ReleaseDueAsync(DateTime now, CancellationToken ct = default)
	{
		var due = await _online.ListReleasesDueAsync(now, 50, ct);
		foreach (var charge in due)
			await _outcomes.ReleaseAsync(charge, ct);
		return due.Count;
	}

	/// <summary>Blocchi scaduti per Stripe: si rilegge lo stato (Stripe li annulla da solo).</summary>
	public async Task<int> RefreshExpiredAsync(DateTime now, CancellationToken ct = default)
	{
		var expired = await _online.ListExpiredAuthorizationsAsync(now, 50, ct);
		foreach (var charge in expired)
		{
			try
			{
				await _outcomes.RefreshAsync(charge, ct);
			}
			catch (StripeGatewayException)
			{
				// si riprova al giro dopo
			}
		}
		return expired.Count;
	}

	// ----- «Richiedi pagamento» -----

	/// <summary>
	/// Trattiene la garanzia su più prenotazioni: incassa l'importo bloccato, oppure addebita la carta salvata se il blocco
	/// non c'è (scaduto o non ancora fatto); se la banca chiede la conferma del cliente gli manda un link di pagamento.
	/// </summary>
	public async Task<IReadOnlyList<RequestPaymentResultDto>> RequestPaymentsAsync(RequestPaymentsRequest request, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		var results = new List<RequestPaymentResultDto>();
		foreach (var reservationId in request.ReservationIds.Distinct())
			results.Add(await RequestPaymentAsync(propertyId, reservationId, ct));
		return results;
	}

	private async Task<RequestPaymentResultDto> RequestPaymentAsync(Guid propertyId, Guid reservationId, CancellationToken ct)
	{
		var reservation = await _reservations.FindAsync(propertyId, reservationId, ct) ?? throw DomainException.NotFound(PaymentErrors.ReservationNotFound);
		var guarantee = (await _online.ListChargesByReservationAsync(propertyId, reservationId, ct))
			.FirstOrDefault(c => c.PaymentType == OnlinePaymentType.PayAtProperty && c.StripePaymentMethodId is not null
				&& c.Status is ChargeStatus.Authorized or ChargeStatus.CardSaved or ChargeStatus.Canceled or ChargeStatus.Failed);
		if (guarantee is null || !reservation.IsActive)
			return new RequestPaymentResultDto(reservationId, "not_available", 0, null, null);
		return await CollectAsync(propertyId, reservationId, guarantee, ct);
	}

	/// <summary>
	/// Il gestore trattiene le caparre dei tavoli di una prenotazione (tutte o quelle indicate), sempre per intero: incassa
	/// la caparra bloccata, oppure addebita la carta salvata se il blocco non c'è ancora. Una caparra già liberata a fine
	/// giornata non si trattiene più.
	/// </summary>
	public async Task<IReadOnlyList<RequestPaymentResultDto>> RetainTableDepositsAsync(
		Guid reservationId, RetainTableDepositsRequest request, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		var reservation = await _reservations.FindAsync(propertyId, reservationId, ct) ?? throw DomainException.NotFound(PaymentErrors.ReservationNotFound);
		var wanted = request.ChargeIds?.ToHashSet();
		var deposits = (await _online.ListChargesByReservationAsync(propertyId, reservationId, ct))
			.Where(c => c.PaymentType == OnlinePaymentType.TableDeposit && (wanted is null || wanted.Contains(c.PublicId))).ToList();
		if (wanted is not null && deposits.Count != wanted.Count)
			throw DomainException.NotFound(PaymentErrors.CheckoutNotFound);
		var results = new List<RequestPaymentResultDto>();
		foreach (var deposit in deposits)
			results.Add(reservation.IsActive && deposit.StripePaymentMethodId is not null && deposit.Status is ChargeStatus.Authorized or ChargeStatus.CardSaved
				? await CollectAsync(propertyId, reservationId, deposit, ct)
				: new RequestPaymentResultDto(reservationId, "not_available", 0, null, null));
		return results;
	}

	/// <summary>Incassa il blocco della carta salvata o, se non c'è, addebita la carta senza il cliente presente.</summary>
	private async Task<RequestPaymentResultDto> CollectAsync(Guid propertyId, Guid reservationId, Charge guarantee, CancellationToken ct)
	{

		if (guarantee.Status == ChargeStatus.Authorized && guarantee.StripePaymentIntentId is { } intentId)
		{
			try
			{
				var captured = await _stripe.CaptureAsync(intentId, OnlineSupport.AccountFor(guarantee), null, $"capture:{guarantee.PublicId:N}", ct);
				await _outcomes.ApplyAsync(guarantee, captured, ct);
				if (guarantee.Status == ChargeStatus.Succeeded)
					return await DoneAsync(guarantee, "captured", null, ct);
			}
			catch (StripeGatewayException ex) when (!ex.IsUnavailable)
			{
				// blocco scaduto nel frattempo: si addebita la carta salvata
				await _outcomes.RefreshAsync(guarantee, ct);
			}
		}

		// addebito della carta salvata senza il cliente presente: un pagamento nuovo, per tutto l'importo della garanzia
		var account = await _online.FindActiveAccountAsync(propertyId, ct) ?? throw DomainException.Unprocessable(PaymentErrors.OnlineUnavailable);
		var charge = Charge.Open(new ChargeOpening(
			propertyId, account.Id, account.StripeAccountId, reservationId, guarantee.SubjectKind, OnlinePaymentType.OffSessionCharge, guarantee.Channel,
			ChargeRouting.Destination, guarantee.Amount, guarantee.ApplicationFeeAmount, false, guarantee.Currency, guarantee.CustomerPublicId,
			guarantee.CustomerAccountId, null, _clock.UtcNow, null, null, OnlineRefunds.LabelsOf(guarantee), guarantee.CustomerEmailSnapshot,
			guarantee.PropertyNameSnapshot, guarantee.PropertyCitySnapshot, guarantee.StayFrom, guarantee.StayTo, guarantee.Language));
		_online.Add(charge);
		await _online.SaveChangesAsync(ct);
		try
		{
			var intent = await _stripe.CreateIntentAsync(OffSession(charge, false, $"charge:{charge.PublicId:N}", guarantee), ct);
			charge.AttachIntent(intent.Id, intent.Status, guarantee.StripeCustomerId);
			await _online.SaveChangesAsync(ct);
			await _outcomes.ApplyAsync(charge, intent, ct);
			return await DoneAsync(charge, "charged", null, ct);
		}
		catch (StripeGatewayException ex) when (!ex.IsUnavailable)
		{
			charge.Fail(ex.Code, StripeStatuses.RequiresPaymentMethod);
			await _online.SaveChangesAsync(ct);
			if (!ex.RequiresAuthentication)
				return new RequestPaymentResultDto(reservationId, "failed", charge.Amount, null, ex.Code);
			var link = await _links.CreateAutomaticAsync(charge, PaymentRequestPurpose.Payment, ct);
			return await DoneAsync(charge, "link_sent", link.PublicId, ct);
		}
		catch (StripeGatewayException ex)
		{
			throw OnlineSupport.ToDomain(ex);
		}
	}

	private async Task<RequestPaymentResultDto> DoneAsync(Charge charge, string outcome, Guid? linkId, CancellationToken ct)
	{
		await _audit.RecordAsync(AuditActionCodes.Payment.PaymentRequested, charge.PropertyId, AuditActionCodes.Payment.Targets.OnlinePayment,
			charge.PublicId, new Dictionary<string, object?>
			{
				["reservationId"] = charge.ReservationPublicId, ["amount"] = charge.Amount, ["outcome"] = outcome, ["linkId"] = linkId,
			}, charge.BookingNumberSnapshot, charge.SpotLabelsSnapshot, ct: ct);
		return new RequestPaymentResultDto(charge.ReservationPublicId!.Value, outcome, charge.Amount, linkId, null);
	}

	private static StripeIntentRequest OffSession(Charge charge, bool manualCapture, string idempotencyKey, Charge? cardFrom = null)
	{
		var source = cardFrom ?? charge;
		return new StripeIntentRequest(
			OnlineSupport.Cents(charge.Total), charge.Currency, charge.StripeAccountIdSnapshot!, false, OnlineSupport.Cents(charge.ApplicationFeeAmount),
			manualCapture, [StripeMethodTypes.Card], source.StripeCustomerId, source.StripePaymentMethodId, true, false, OnlineSupport.Description(charge),
			charge.CustomerEmailSnapshot, OnlineSupport.Metadata(charge), idempotencyKey);
	}
}
