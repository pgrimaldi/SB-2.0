using Microsoft.Extensions.DependencyInjection;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Booking;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Contracts.Payment;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Pagamenti online delle prenotazioni fatte dal sito, per Booking (<see cref="IOnlineCardPayments"/>), e le chiamate
/// pubbliche della pagina di pagamento (stato, «Paga», commissione prima di pagare).
/// <list type="bullet">
/// <item>Pagamento o acconto: PaymentIntent incassato subito; l'esito arriva dal webhook.</item>
/// <item>Prenotazione da confermare: importo bloccato alla richiesta, incassato alla conferma, liberato al rifiuto o alla scadenza.</item>
/// <item>Carta a garanzia: carta salvata e blocco 2 giorni prima dell'inizio (subito se mancano meno di 2 giorni).</item>
/// </list>
/// Garanzia e carte salvate passano sempre dal conto di Summer Booking, che gira l'importo allo stabilimento: così la
/// carta salvata vale per tutti gli stabilimenti.
/// </summary>
public sealed class OnlineCheckoutService : IOnlineCardPayments
{
	public const string Provider = "stripe";

	private readonly OnlineSupport _support;
	private readonly IOnlinePaymentRepository _online;
	private readonly IStripeGateway _stripe;
	private readonly ChargeOutcomes _outcomes;
	private readonly SavedCardService _cards;
	private readonly IPropertyDirectory _properties;
	private readonly IServiceProvider _services;
	private readonly IDateTimeProvider _clock;

	public OnlineCheckoutService(
		OnlineSupport support, IOnlinePaymentRepository online, ChargeOutcomes outcomes, SavedCardService cards, IPropertyDirectory properties,
		IServiceProvider services, IDateTimeProvider clock)
	{
		_support = support;
		_online = online;
		_stripe = support.Stripe;
		_outcomes = outcomes;
		_cards = cards;
		_properties = properties;
		_services = services;
		_clock = clock;
	}

	public async Task<bool> IsAvailableAsync(Guid propertyId, CancellationToken ct = default)
		=> await _support.AccountAsync(propertyId, ct) is { ChargesEnabled: true };

	public async Task<OnlineCheckout?> StartCheckoutAsync(OnlineCheckoutRequest request, CancellationToken ct = default)
	{
		if (await _support.AccountAsync(request.PropertyId, ct) is not { } account || request.Amount <= 0)
			return null;
		if (request.Purpose == OnlineCheckoutPurposes.TableDeposit)
			return await StartTableDepositsAsync(request, account, ct);
		var type = request.Purpose switch
		{
			OnlineCheckoutPurposes.Deposit => OnlinePaymentType.AdvanceBalance,
			OnlineCheckoutPurposes.Hold => OnlinePaymentType.ConfirmationHold,
			OnlineCheckoutPurposes.Guarantee => OnlinePaymentType.PayAtProperty,
			_ => OnlinePaymentType.PayNow,
		};
		var holdsOnly = type is OnlinePaymentType.ConfirmationHold or OnlinePaymentType.PayAtProperty;
		var deposits = request.TableDeposits ?? [];
		var methods = await _support.MethodsAsync(request.PropertyId, ct);
		// blocchi e garanzia solo con la carta: gli altri metodi non bloccano l'importo; con le caparre dei tavoli la carta
		// del pagamento resta per bloccarle
		var types = OnlineSupport.StripeTypes(methods, holdsOnly || deposits.Count > 0);
		if (types.Count == 0)
			return null;
		var quote = await _support.QuoteAsync(account, OnlineSupport.Channel(request.Channel == OnlineChannels.Iframe, request.ServicesOnly), request.Amount, ct);
		var property = (await _properties.FindManyAsync([request.PropertyId], ct)).GetValueOrDefault(request.PropertyId);
		var now = _clock.UtcNow;

		DateTime? holdAt = null, releaseAt = null;
		if (type == OnlinePaymentType.PayAtProperty && request.StayFrom is { } from && request.StayTo is { } to)
		{
			holdAt = GuaranteeHoldAt(from);
			releaseAt = GuaranteeReleaseAt(to);
		}
		var savedCardFlow = type == OnlinePaymentType.PayAtProperty || deposits.Count > 0 || request.SavedCardId is not null
			|| (request.SaveCard && request.CustomerAccountId is not null);
		var routing = savedCardFlow ? ChargeRouting.Destination : quote.Routing;

		var charge = Charge.Open(new ChargeOpening(
			request.PropertyId, account.Id, account.StripeAccountId, request.ReservationId, request.ServicesOnly ? TransactionSubject.ServiceReservation : TransactionSubject.Reservation,
			type, quote.Channel, routing, quote.Amount, quote.Commission, type == OnlinePaymentType.AdvanceBalance, request.Currency, request.CustomerId,
			request.CustomerAccountId, null, now, holdAt, releaseAt, new EntryLabels(request.BookingNumber, request.SpotLabels, request.CustomerName),
			request.CustomerEmail, property?.Name, property?.City, request.StayFrom, request.StayTo, request.Language));
		_online.Add(charge);
		await AddTableDepositsAsync(request, account, property, ct);
		await _online.SaveChangesAsync(ct);

		try
		{
			string? customerId = null;
			if (savedCardFlow)
				customerId = request.CustomerAccountId is { } accountId
					? await _cards.EnsureCustomerAsync(accountId, request.CustomerEmail, request.CustomerName, ct)
					: await _stripe.CreateCustomerAsync(request.CustomerEmail, request.CustomerName,
						new Dictionary<string, string> { ["charge_id"] = charge.PublicId.ToString() }, $"customer:{charge.PublicId:N}", ct);
			if (request.SavedCardId is { } savedCard && (customerId is null || !await _cards.OwnsAsync(customerId, savedCard, ct)))
				throw DomainException.NotFound(PaymentErrors.SavedCardNotFound);

			string clientSecret, kind;
			if (type == OnlinePaymentType.PayAtProperty && holdAt > now)
			{
				// garanzia lontana dall'inizio: oggi si salva solo la carta (anche una già salvata va confermata dal cliente),
				// il blocco lo fa il job
				var setup = await _stripe.CreateSetupAsync(customerId!, OnlineSupport.Metadata(charge), $"setup:{charge.PublicId:N}", ct);
				charge.AttachSetup(setup.Id, customerId!);
				(clientSecret, kind) = (setup.ClientSecret!, OnlineIntentKinds.Setup);
			}
			else
			{
				var intent = await _stripe.CreateIntentAsync(new StripeIntentRequest(
					OnlineSupport.Cents(quote.Total), request.Currency, account.StripeAccountId, routing == ChargeRouting.Direct,
					OnlineSupport.Cents(quote.Commission), holdsOnly, types, customerId, request.SavedCardId, false,
					savedCardFlow && request.SavedCardId is null, OnlineSupport.Description(charge), request.CustomerEmail, OnlineSupport.Metadata(charge),
					$"charge:{charge.PublicId:N}"), ct);
				charge.AttachIntent(intent.Id, intent.Status, customerId);
				(clientSecret, kind) = (intent.ClientSecret!, OnlineIntentKinds.Payment);
			}
			await _online.SaveChangesAsync(ct);
			return new OnlineCheckout(Provider, charge.PublicId.ToString(), null, clientSecret, request.ExpiresAt, kind, quote.Commission, quote.Total,
				routing == ChargeRouting.Direct ? account.StripeAccountId : null, methods);
		}
		catch (StripeGatewayException ex)
		{
			charge.Fail(ex.Code, "error");
			await _online.SaveChangesAsync(ct);
			throw OnlineSupport.ToDomain(ex);
		}
	}

	/// <summary>
	/// Solo le caparre dei tavoli, senza altro da pagare: si salva la carta (sul primo pagamento della caparra) e le altre
	/// caparre la ricevono quando arriva.
	/// </summary>
	private async Task<OnlineCheckout?> StartTableDepositsAsync(OnlineCheckoutRequest request, ConnectedAccount account, CancellationToken ct)
	{
		var methods = await _support.MethodsAsync(request.PropertyId, ct);
		if (OnlineSupport.StripeTypes(methods, true).Count == 0 || request.TableDeposits is not { Count: > 0 })
			return null;
		var property = (await _properties.FindManyAsync([request.PropertyId], ct)).GetValueOrDefault(request.PropertyId);
		var charges = await AddTableDepositsAsync(request, account, property, ct);
		await _online.SaveChangesAsync(ct);
		var first = charges[0];
		try
		{
			var customerId = request.CustomerAccountId is { } accountId
				? await _cards.EnsureCustomerAsync(accountId, request.CustomerEmail, request.CustomerName, ct)
				: await _stripe.CreateCustomerAsync(request.CustomerEmail, request.CustomerName,
					new Dictionary<string, string> { ["charge_id"] = first.PublicId.ToString() }, $"customer:{first.PublicId:N}", ct);
			var setup = await _stripe.CreateSetupAsync(customerId, OnlineSupport.Metadata(first), $"setup:{first.PublicId:N}", ct);
			first.AttachSetup(setup.Id, customerId);
			await _online.SaveChangesAsync(ct);
			return new OnlineCheckout(Provider, first.PublicId.ToString(), null, setup.ClientSecret!, request.ExpiresAt, OnlineIntentKinds.Setup, 0, 0, null,
				methods.Where(OnlineSupport.CardMethods.Contains).ToList());
		}
		catch (StripeGatewayException ex)
		{
			foreach (var charge in charges)
				charge.Fail(ex.Code, "error");
			await _online.SaveChangesAsync(ct);
			throw OnlineSupport.ToDomain(ex);
		}
	}

	/// <summary>
	/// Un pagamento in attesa della carta per ogni caparra dei tavoli: commissione del canale «link», blocco 3 giorni prima
	/// del tavolo, liberata a fine giornata.
	/// </summary>
	private async Task<List<Charge>> AddTableDepositsAsync(OnlineCheckoutRequest request, ConnectedAccount account, PropertyCard? property, CancellationToken ct)
	{
		var charges = new List<Charge>();
		foreach (var deposit in request.TableDeposits ?? [])
		{
			var quote = await _support.QuoteAsync(account, CommissionChannel.PaymentLink, deposit.Amount, ct);
			var charge = Charge.Open(new ChargeOpening(
				request.PropertyId, account.Id, account.StripeAccountId, request.ReservationId, TransactionSubject.Reservation, OnlinePaymentType.TableDeposit,
				CommissionChannel.PaymentLink, ChargeRouting.Destination, quote.Amount, quote.Commission, false, request.Currency, request.CustomerId,
				request.CustomerAccountId, null, _clock.UtcNow, TableDepositHoldAt(deposit.Date, deposit.SlotStart), TableDepositReleaseAt(deposit.Date),
				new EntryLabels(request.BookingNumber, deposit.TableName, request.CustomerName), request.CustomerEmail, property?.Name, property?.City,
				deposit.Date, deposit.Date, request.Language));
			_online.Add(charge);
			charges.Add(charge);
		}
		return charges;
	}

	public async Task<OnlineCheckout?> RequestPaymentAsync(OnlineCheckoutRequest request, CancellationToken ct = default)
	{
		if (await _support.AccountAsync(request.PropertyId, ct) is null)
			return null;
		var link = await _services.GetRequiredService<PaymentLinkService>().CreateForBookingAsync(request, ct);
		return new OnlineCheckout(Provider, link.Id.ToString(), link.Url, null, link.ExpiresAt);
	}

	public async Task<decimal?> CaptureAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		var charge = (await _online.ListChargesByReservationAsync(propertyId, reservationId, ct))
			.FirstOrDefault(c => c.PaymentType == OnlinePaymentType.ConfirmationHold && c.Status == ChargeStatus.Authorized);
		if (charge?.StripePaymentIntentId is not { } intentId)
			return null;
		try
		{
			var intent = await _stripe.CaptureAsync(intentId, OnlineSupport.AccountFor(charge), null, $"capture:{charge.PublicId:N}", ct);
			await _outcomes.ApplyAsync(charge, intent, ct);
		}
		catch (StripeGatewayException ex) when (!ex.IsUnavailable)
		{
			// blocco scaduto o rifiutato: si legge lo stato e il cliente riceverà un link
			await _outcomes.RefreshAsync(charge, ct);
		}
		return charge.Status == ChargeStatus.Succeeded ? charge.Amount : null;
	}

	public async Task CancelCheckoutAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		foreach (var charge in await _online.ListChargesByReservationAsync(propertyId, reservationId, ct))
			if (charge.Status is ChargeStatus.Pending or ChargeStatus.Authorized or ChargeStatus.CardSaved)
				await _outcomes.ReleaseAsync(charge, ct);
		await _support.CancelLinksAsync(propertyId, reservationId, _clock.UtcNow, ct);
	}

	// ----- Pagina di pagamento (pubblica) -----

	/// <summary>Stato del pagamento per la pagina di ritorno: se è ancora aperto si rilegge da Stripe (il ritorno del browser non conferma niente da solo).</summary>
	public async Task<CheckoutStatusDto> StatusAsync(Guid sessionId, CancellationToken ct = default)
	{
		var charge = await _online.FindChargeAsync(sessionId, ct) ?? throw DomainException.NotFound(PaymentErrors.CheckoutNotFound);
		if (charge.Status == ChargeStatus.Pending && _stripe.IsConfigured)
		{
			try
			{
				await _outcomes.RefreshAsync(charge, ct);
			}
			catch (StripeGatewayException)
			{
				// Stripe non risponde: vale lo stato salvato, arriverà il webhook
			}
		}
		return Status(charge);
	}

	/// <summary>Il cliente ha premuto «Paga»: le postazioni restano tenute fino a 10 minuti.</summary>
	public async Task StartedAsync(Guid sessionId, CancellationToken ct = default)
	{
		var charge = await _online.FindChargeAsync(sessionId, ct) ?? throw DomainException.NotFound(PaymentErrors.CheckoutNotFound);
		if (charge.Status == ChargeStatus.Pending && charge.ReservationPublicId is { } reservation && charge.RequestLinkId is null)
			await _services.GetRequiredService<IOnlineBookingPayments>().PaymentStartedAsync(charge.PropertyId, reservation, ct);
	}

	/// <summary>Commissione di Summer Booking su un importo, da mostrare prima di pagare.</summary>
	public async Task<CommissionPreviewDto> PreviewAsync(Guid propertyId, string? channel, bool servicesOnly, decimal amount, CancellationToken ct = default)
	{
		if (amount <= 0 || decimal.Round(amount, 2) != amount)
			throw DomainException.Unprocessable(PaymentErrors.InvalidAmount);
		var commission = await _support.CommissionAsync(propertyId, OnlineSupport.Channel(channel == OnlineChannels.Iframe, servicesOnly), amount, ct);
		return new CommissionPreviewDto(amount, commission, amount + commission);
	}

	public static CheckoutStatusDto Status(Charge charge)
		=> new(charge.PublicId, Codes.Of(charge.Status), charge.ReservationPublicId, charge.Amount, charge.ApplicationFeeAmount, charge.Total, charge.FailureCode);

	/// <summary>Garanzia: blocco 2 giorni prima dell'inizio, alle 9 italiane.</summary>
	public static DateTime GuaranteeHoldAt(DateOnly stayFrom)
		=> ItalianTime.ToUtc(stayFrom.AddDays(-(int)OnlineTiming.GuaranteeHoldBefore.TotalDays).ToDateTime(new TimeOnly(9, 0)));

	/// <summary>Garanzia: si può trattenere fino a tutto il giorno dopo la fine, poi si libera.</summary>
	public static DateTime GuaranteeReleaseAt(DateOnly stayTo) => ItalianTime.ToUtc(stayTo.AddDays(2).ToDateTime(TimeOnly.MinValue));

	/// <summary>Caparra del tavolo: bloccata 3 giorni prima dell'inizio della fascia.</summary>
	public static DateTime TableDepositHoldAt(DateOnly date, TimeOnly slotStart)
		=> ItalianTime.ToUtc(date.AddDays(-(int)OnlineTiming.TableDepositHoldBefore.TotalDays).ToDateTime(slotStart));

	/// <summary>Caparra del tavolo: si può trattenere fino a fine giornata, poi si libera.</summary>
	public static DateTime TableDepositReleaseAt(DateOnly date) => ItalianTime.ToUtc(date.AddDays(1).ToDateTime(TimeOnly.MinValue));
}
