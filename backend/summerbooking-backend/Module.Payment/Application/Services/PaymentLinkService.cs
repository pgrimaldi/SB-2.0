using System.Globalization;
using BuildingBlocks.Application.Validation;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Contracts.Events;
using Shared.Contracts.Notification;
using Shared.Contracts.Payment;
using Shared.Dtos;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Link di pagamento («Richieste di pagamento»). Il link porta alla nostra pagina di pagamento, che apre il pagamento su
/// Stripe al momento: la scadenza la decidiamo noi. Un link nuovo annulla quello aperto della stessa prenotazione; un
/// incasso in cassa lo annulla; alla scadenza il cliente riceve un'email, il gestore l'avviso e, se l'aveva chiesto, la
/// prenotazione si annulla. Pagato dopo la scadenza (il cliente era già sulla pagina): vale se le postazioni sono
/// libere, altrimenti rimborso totale. Un link di gruppo paga più prenotazioni insieme, ognuna con la sua quota.
/// </summary>
public sealed class PaymentLinkService : IGroupPaymentLinks
{
	private static readonly string[] ManagerRoles = [RoleCodes.SuperAdmin, RoleCodes.Admin, RoleCodes.Manager];
	private static readonly CultureInfo It = CultureInfo.GetCultureInfo("it-IT");

	private readonly OnlineSupport _support;
	private readonly IOnlinePaymentRepository _online;
	private readonly IStripeGateway _stripe;
	private readonly IReservationSummaries _reservations;
	private readonly IPropertyDirectory _properties;
	private readonly ITransactionalEmailSender _email;
	private readonly PaymentScope _scope;
	private readonly PaymentAudit _audit;
	private readonly IIntegrationEventPublisher _events;
	private readonly IServiceProvider _services;
	private readonly StripeOptions _options;
	private readonly CreatePaymentLinkValidator _createValidator;
	private readonly PaymentLinkQueryValidator _queryValidator;

	public PaymentLinkService(
		OnlineSupport support, IOnlinePaymentRepository online, IReservationSummaries reservations, IPropertyDirectory properties,
		ITransactionalEmailSender email, PaymentScope scope, PaymentAudit audit, IIntegrationEventPublisher events, IServiceProvider services,
		IOptions<StripeOptions> options, CreatePaymentLinkValidator createValidator, PaymentLinkQueryValidator queryValidator)
	{
		_support = support;
		_online = online;
		_stripe = support.Stripe;
		_reservations = reservations;
		_properties = properties;
		_email = email;
		_scope = scope;
		_audit = audit;
		_events = events;
		_services = services;
		_options = options.Value;
		_createValidator = createValidator;
		_queryValidator = queryValidator;
	}

	// ----- Gestionale -----

	public async Task<PaymentLinkDto> CreateAsync(Guid reservationId, CreatePaymentLinkRequest request, CancellationToken ct = default)
	{
		_createValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		await _support.RequireAccountAsync(propertyId, ct);
		var reservation = await ActiveReservationAsync(propertyId, reservationId, ct);
		if (request.Amount > reservation.BalanceDue)
			throw DomainException.Unprocessable(PaymentErrors.PaymentLinkOverBalance, new Dictionary<string, object?> { ["balance"] = reservation.BalanceDue });
		var expiresAt = ExpiryOf(request.ExpiresAt);
		var email = string.IsNullOrWhiteSpace(request.Email) ? reservation.CustomerEmail : request.Email.Trim();
		if (request.SendEmail && string.IsNullOrWhiteSpace(email))
			throw DomainException.Unprocessable(PaymentErrors.PaymentLinkWithoutEmail);

		var origin = request.AtBookingCreation ? PaymentRequestOrigin.BookingCreation : PaymentRequestOrigin.BookingDetail;
		var link = await OpenAsync(reservation, request.Amount, PaymentRequestPurpose.Payment, origin,
			request.CancelReservationOnExpiry, expiresAt, email, request.Language ?? reservation.Language, _scope.UserId, ct);
		if (request.AtBookingCreation)
			await _services.GetRequiredService<IOnlineBookingPayments>().PaymentLinkCreatedWithBookingAsync(propertyId, reservationId, ct);
		if (request.SendEmail)
			await SendAsync(link, TransactionalEmailKind.PaymentLink, ct);
		await AuditAsync(AuditActionCodes.Payment.PaymentLinkCreated, link, new Dictionary<string, object?>
		{
			["amount"] = link.Amount, ["expiresAt"] = link.ExpiresAt, ["cancelReservationOnExpiry"] = link.CancelReservationOnExpiry,
			["sent"] = request.SendEmail, ["atBookingCreation"] = request.AtBookingCreation,
		}, ct);
		return Dto(link);
	}

	/// <summary>Link per il cliente che deve pagare dopo la conferma del gestore: lo manda Booking nell'email di conferma.</summary>
	public async Task<PaymentLinkDto> CreateForBookingAsync(OnlineCheckoutRequest request, CancellationToken ct = default)
	{
		var reservation = await ActiveReservationAsync(request.PropertyId, request.ReservationId, ct);
		var amount = Math.Min(request.Amount, reservation.BalanceDue);
		var link = await OpenAsync(reservation, amount, PaymentRequestPurpose.Payment, PaymentRequestOrigin.BookingCreation, false,
			_scope.UtcNow + OnlineTiming.LinkDefaultLifetime, request.CustomerEmail ?? reservation.CustomerEmail, request.Language, null, ct);
		await AuditAsync(AuditActionCodes.Payment.PaymentLinkCreated, link, new Dictionary<string, object?> { ["amount"] = link.Amount, ["automatic"] = true }, ct);
		return Dto(link);
	}

	/// <summary>
	/// Link mandato in automatico: la banca chiede la conferma del cliente per «Richiedi pagamento», oppure ha rifiutato il
	/// blocco della carta a garanzia (il cliente ha 24 ore per darne un'altra, poi la prenotazione si annulla).
	/// </summary>
	public async Task<PaymentRequestLink> CreateAutomaticAsync(Charge charge, PaymentRequestPurpose purpose, CancellationToken ct)
	{
		var reservation = await ActiveReservationAsync(charge.PropertyId, charge.ReservationPublicId!.Value, ct);
		var guarantee = purpose == PaymentRequestPurpose.Guarantee;
		var amount = guarantee ? charge.Amount : Math.Min(charge.Amount, reservation.BalanceDue);
		var link = await OpenAsync(reservation, amount, purpose, PaymentRequestOrigin.BookingDetail, guarantee,
			_scope.UtcNow + (guarantee ? OnlineTiming.DeclinedCardGrace : OnlineTiming.LinkDefaultLifetime),
			charge.CustomerEmailSnapshot ?? reservation.CustomerEmail, charge.Language ?? reservation.Language, _scope.UserId, ct);
		if (link.RecipientEmail is not null)
			await SendAsync(link, guarantee ? TransactionalEmailKind.GuaranteeCardDeclined : TransactionalEmailKind.PaymentLink, ct);
		await AuditAsync(AuditActionCodes.Payment.PaymentLinkCreated, link, new Dictionary<string, object?>
		{
			["amount"] = link.Amount, ["automatic"] = true, ["purpose"] = Codes.Of(purpose), ["chargeId"] = charge.PublicId,
		}, ct);
		return link;
	}

	/// <summary>
	/// Link unico per più prenotazioni di un gruppo, pagato da una persona per tutte (lo chiama Booking). Ogni quota non va
	/// oltre il residuo della sua prenotazione. Numero, cliente ed email sono quelli della prenotazione di chi paga, le
	/// postazioni sono di tutte; la scadenza non annulla nessuna prenotazione.
	/// </summary>
	public async Task<GroupPaymentLink> CreateGroupAsync(GroupPaymentLinkRequest request, CancellationToken ct = default)
	{
		var propertyId = request.PropertyId;
		if (request.Shares.Count == 0 || request.Shares.Any(s => s.Amount <= 0 || decimal.Round(s.Amount, 2) != s.Amount)
			|| request.Shares.Select(s => s.ReservationId).Distinct().Count() != request.Shares.Count)
			throw DomainException.Unprocessable(PaymentErrors.InvalidAmount);
		await _support.RequireAccountAsync(propertyId, ct);
		var ids = request.Shares.Select(s => s.ReservationId).Append(request.PayerReservationId).Distinct().ToList();
		var found = (await _reservations.FindManyAsync(propertyId, ids, ct)).ToDictionary(r => r.Id);
		foreach (var share in request.Shares)
		{
			var reservation = found.GetValueOrDefault(share.ReservationId) ?? throw DomainException.NotFound(PaymentErrors.ReservationNotFound);
			if (!reservation.IsActive)
				throw DomainException.Conflict(PaymentErrors.ReservationNotActive, new Dictionary<string, object?> { ["reservationId"] = reservation.Id });
			if (share.Amount > reservation.BalanceDue)
				throw DomainException.Unprocessable(PaymentErrors.PaymentLinkOverBalance, new Dictionary<string, object?>
				{
					["balance"] = reservation.BalanceDue, ["reservationId"] = reservation.Id,
				});
		}
		var payer = found.GetValueOrDefault(request.PayerReservationId) ?? throw DomainException.NotFound(PaymentErrors.ReservationNotFound);
		var expiresAt = ExpiryOf(request.ExpiresAt);
		var email = string.IsNullOrWhiteSpace(request.Email) ? payer.CustomerEmail : request.Email.Trim();
		if (request.SendEmail && string.IsNullOrWhiteSpace(email))
			throw DomainException.Unprocessable(PaymentErrors.PaymentLinkWithoutEmail);

		var now = _scope.UtcNow;
		// come per il link di una prenotazione: quelli ancora aperti delle stesse prenotazioni non si devono più pagare
		foreach (var id in ids)
			await _support.CancelLinksAsync(propertyId, id, now, ct);
		var members = request.Shares.Select(s => found[s.ReservationId]).ToList();
		var shares = request.Shares.Select(s =>
		{
			var r = found[s.ReservationId];
			return new PaymentRequestShare(r.Id, s.Amount, request.PayerCustomerId ?? r.CustomerId, new EntryLabels(r.BookingNumber, r.SpotLabels, r.CustomerName),
				r.StayFrom, r.StayTo);
		}).ToList();
		var spots = string.Join(", ", members
			.SelectMany(r => (r.SpotLabels ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
			.Distinct());
		var link = PaymentRequestLink.CreateGroup(new PaymentRequestOpening(
			propertyId, payer.Id, PaymentRequestOrigin.BookingDetail, PaymentRequestPurpose.Payment, shares.Sum(s => s.Amount), request.IsDeposit, false,
			expiresAt, request.PayerCustomerId ?? payer.CustomerId, email,
			SupportedLanguages.Code(SupportedLanguages.ParseOrDefault(request.Language ?? payer.Language)),
			new EntryLabels(payer.BookingNumber, spots.Length == 0 ? null : spots, payer.CustomerName),
			members.Min(r => r.StayFrom), members.Max(r => r.StayTo), _scope.UserId), request.GroupId, request.GroupName, shares, now);
		_online.Add(link);
		await _online.SaveChangesAsync(ct);
		if (request.SendEmail)
			await SendAsync(link, TransactionalEmailKind.PaymentLink, ct);
		await AuditAsync(AuditActionCodes.Payment.PaymentLinkCreated, link, new Dictionary<string, object?>
		{
			["amount"] = link.Amount, ["expiresAt"] = link.ExpiresAt, ["sent"] = request.SendEmail, ["groupId"] = request.GroupId,
			["groupName"] = link.GroupNameSnapshot,
			["shares"] = shares.Select(s => new { reservationId = s.ReservationId, bookingNumber = s.Labels.BookingNumber, amount = s.Amount }).ToList(),
		}, ct);
		return new GroupPaymentLink(link.PublicId, Url(link), link.Amount, link.ExpiresAt, link.RecipientEmail, link.LastSentAt is not null,
			SharesOf(link).Select(a => new GroupPaymentLinkShare(a.ReservationPublicId, a.Amount)).ToList());
	}

	Task<GroupPaymentLink> IGroupPaymentLinks.CreateAsync(GroupPaymentLinkRequest request, CancellationToken ct) => CreateGroupAsync(request, ct);

	public async Task<PaymentLinkPageDto> ListAsync(TableQuery query, CancellationToken ct = default)
	{
		_queryValidator.EnsureValid(query);
		var from = PaymentFieldRules.Day(query.Filters, PaymentLinkTableFields.DateFrom);
		var to = PaymentFieldRules.Day(query.Filters, PaymentLinkTableFields.DateTo);
		var filter = new PaymentLinkFilter(
			_scope.PropertyId,
			PaymentFieldRules.Values(query.Filters, PaymentLinkTableFields.Status).Select(v => Codes.TryParse<PaymentRequestStatus>(v, out var s) ? s : default).ToList(),
			from is { } f ? PaymentScope.StartOfDay(f) : null, to is { } t ? PaymentScope.StartOfDay(t.AddDays(1)) : null,
			query.SearchText, query.SortField, query.Descending);
		var (rows, total) = await _online.ListLinkTableAsync(filter, query.Page, query.PageSize, ct);
		var totals = await _online.LinkTotalsAsync(filter, ct);
		return new PaymentLinkPageDto(total, rows.Select(Dto).ToList(),
			totals.Select(t => new PaymentLinkTotalDto(Codes.Of(t.Status), t.Count, t.Amount)).ToList());
	}

	public async Task<PaymentLinkDto> ResendAsync(Guid id, ResendPaymentLinkRequest request, CancellationToken ct = default)
	{
		var link = await _online.FindLinkAsync(_scope.PropertyId, id, ct);
		if (link is null || link.DeletedAt is not null)
			throw DomainException.NotFound(PaymentErrors.PaymentLinkNotFound);
		if (!link.IsPending || link.ExpiresAt <= _scope.UtcNow)
			throw DomainException.Conflict(PaymentErrors.PaymentLinkNotPayable);
		var email = string.IsNullOrWhiteSpace(request.Email) ? link.RecipientEmail : request.Email.Trim();
		if (string.IsNullOrWhiteSpace(email))
			throw DomainException.Unprocessable(PaymentErrors.PaymentLinkWithoutEmail);
		await SendAsync(link, TransactionalEmailKind.PaymentLink, ct, email);
		await AuditAsync(AuditActionCodes.Payment.PaymentLinkResent, link, new Dictionary<string, object?> { ["email"] = Masked(email) }, ct);
		return Dto(link);
	}

	/// <summary>
	/// «Elimina» su più righe, tutte o nessuna: un link in attesa si annulla (non si può più pagare), uno pagato, scaduto o
	/// annullato sparisce dall'elenco senza toccare il pagamento.
	/// </summary>
	public async Task<BulkResult> DeleteManyAsync(IReadOnlyList<Guid> ids, CancellationToken ct = default)
	{
		var propertyId = _scope.PropertyId;
		var distinct = ids.Distinct().ToList();
		var found = (await _online.FindLinksAsync(propertyId, distinct, ct)).ToDictionary(l => l.PublicId);
		var missing = distinct.Where(id => !found.ContainsKey(id)).Select(id => new BulkFailure(id, PaymentErrors.PaymentLinkNotFound)).ToList();
		if (missing.Count > 0)
			return new BulkResult([], missing);
		var now = _scope.UtcNow;
		foreach (var link in found.Values.Where(l => l.IsPending && l.ReservationPublicId is not null))
			await _support.CancelLinksAsync(propertyId, link.ReservationPublicId!.Value, now, ct);
		foreach (var link in (await _online.FindLinksAsync(propertyId, distinct, ct)))
			link.Hide(now);
		await _online.SaveChangesAsync(ct);
		foreach (var link in found.Values)
			await AuditAsync(AuditActionCodes.Payment.PaymentLinksDeleted, link, new Dictionary<string, object?>
			{
				["status"] = Codes.Of(link.Status), ["amount"] = link.Amount,
			}, ct);
		return new BulkResult(distinct, []);
	}

	// ----- Pagina pubblica di pagamento -----

	public async Task<PublicPaymentLinkDto> GetPublicAsync(Guid id, CancellationToken ct = default)
	{
		var link = await _online.FindPublicLinkAsync(id, ct) ?? throw DomainException.NotFound(PaymentErrors.PaymentLinkNotFound);
		var property = (await _properties.FindManyAsync([link.PropertyId], ct)).GetValueOrDefault(link.PropertyId);
		var guarantee = link.Purpose == PaymentRequestPurpose.Guarantee;
		var commission = await _support.CommissionAsync(link.PropertyId, CommissionChannel.PaymentLink, link.Amount, ct);
		var methods = await _support.MethodsAsync(link.PropertyId, ct);
		return new PublicPaymentLinkDto(link.PublicId, property?.Name ?? "", link.BookingNumberSnapshot, link.StayFrom, link.StayTo, link.Amount,
			commission, link.Amount + commission, link.Currency, Codes.Of(PublicStatus(link)), Codes.Of(link.Purpose), link.ExpiresAt,
			guarantee ? methods.Where(OnlineSupport.CardMethods.Contains).ToList() : methods, link.GroupNameSnapshot,
			SharesOf(link).Select(a => new PublicPaymentLinkShareDto(a.BookingNumberSnapshot, a.Amount)).ToList());
	}

	/// <summary>Apre (o riprende) il pagamento del link per il Payment Element.</summary>
	public async Task<PublicCheckoutDto> CheckoutAsync(Guid id, CancellationToken ct = default)
	{
		var link = await _online.FindPublicLinkAsync(id, ct) ?? throw DomainException.NotFound(PaymentErrors.PaymentLinkNotFound);
		if (PublicStatus(link) != PaymentRequestStatus.Pending)
			throw DomainException.Conflict(PaymentErrors.PaymentLinkNotPayable);
		var account = await _support.RequireAccountAsync(link.PropertyId, ct);
		var guarantee = link.Purpose == PaymentRequestPurpose.Guarantee;
		var methods = await _support.MethodsAsync(link.PropertyId, ct);
		var types = OnlineSupport.StripeTypes(methods, guarantee);
		if (types.Count == 0)
			throw DomainException.Unprocessable(PaymentErrors.OnlineUnavailable);
		var quote = await _support.QuoteAsync(account, CommissionChannel.PaymentLink, link.Amount, ct);
		var routing = guarantee ? ChargeRouting.Destination : quote.Routing;

		try
		{
			// il cliente ha riaperto la pagina: si riprende il pagamento già aperto
			if (link.ChargeId is { } chargeId && await _online.FindChargeByIdAsync(chargeId, ct) is { Status: ChargeStatus.Pending, StripePaymentIntentId: { } intentId } open)
			{
				var intent = await _stripe.GetIntentAsync(intentId, OnlineSupport.AccountFor(open), ct);
				if (intent.ClientSecret is { } secret && !intent.Canceled && !intent.Succeeded)
					return new PublicCheckoutDto(open.PublicId, secret, OnlineIntentKinds.Payment, OnlineSupport.AccountFor(open), _stripe.PublishableKey,
						open.Amount, open.ApplicationFeeAmount, open.Total, methods);
			}

			var property = (await _properties.FindManyAsync([link.PropertyId], ct)).GetValueOrDefault(link.PropertyId);
			var now = _scope.UtcNow;
			var charge = Charge.Open(new ChargeOpening(
				link.PropertyId, account.Id, account.StripeAccountId, link.ReservationPublicId, TransactionSubject.Reservation,
				guarantee ? OnlinePaymentType.PayAtProperty : OnlinePaymentType.PaymentLink, CommissionChannel.PaymentLink, routing, quote.Amount,
				quote.Commission, link.IsDeposit, link.Currency, link.CustomerPublicId, null, link.Id, now, null,
				guarantee && link.StayTo is { } stayTo ? OnlineCheckoutService.GuaranteeReleaseAt(stayTo) : null,
				new EntryLabels(link.BookingNumberSnapshot, link.SpotLabelsSnapshot, link.CustomerNameSnapshot), link.RecipientEmail,
				property?.Name, property?.City, link.StayFrom, link.StayTo, link.Language));
			_online.Add(charge);
			await _online.SaveChangesAsync(ct);
			string? customerId = guarantee
				? await _stripe.CreateCustomerAsync(link.RecipientEmail, link.CustomerNameSnapshot, OnlineSupport.Metadata(charge), $"customer:{charge.PublicId:N}", ct)
				: null;
			var created = await _stripe.CreateIntentAsync(new StripeIntentRequest(
				OnlineSupport.Cents(quote.Total), link.Currency, account.StripeAccountId, routing == ChargeRouting.Direct, OnlineSupport.Cents(quote.Commission),
				guarantee, types, customerId, null, false, guarantee, OnlineSupport.Description(charge), link.RecipientEmail, OnlineSupport.Metadata(charge),
				$"charge:{charge.PublicId:N}"), ct);
			charge.AttachIntent(created.Id, created.Status, customerId);
			link.UseCharge(charge.Id);
			await _online.SaveChangesAsync(ct);
			return new PublicCheckoutDto(charge.PublicId, created.ClientSecret!, OnlineIntentKinds.Payment, OnlineSupport.AccountFor(charge), _stripe.PublishableKey,
				charge.Amount, charge.ApplicationFeeAmount, charge.Total, methods);
		}
		catch (StripeGatewayException ex)
		{
			throw OnlineSupport.ToDomain(ex);
		}
	}

	// ----- Job -----

	/// <summary>Link scaduti: pagamento chiuso, email al cliente, avviso al gestore e, se richiesto, prenotazione annullata.</summary>
	public async Task<int> ExpireAsync(DateTime now, CancellationToken ct = default)
	{
		var expired = await _online.ListExpiredLinksAsync(now, 100, ct);
		foreach (var link in expired)
		{
			if (link.ChargeId is { } chargeId && await _online.FindChargeByIdAsync(chargeId, ct) is { Status: ChargeStatus.Pending } charge)
				await _services.GetRequiredService<ChargeOutcomes>().ReleaseAsync(charge, ct);
			if (!link.Expire() || !await _online.TrySaveChangesAsync(ct))
				continue;
			var guarantee = link.Purpose == PaymentRequestPurpose.Guarantee;
			if (link.CancelReservationOnExpiry && link.ReservationPublicId is { } reservationId)
			{
				await _services.GetRequiredService<OnlineCheckoutService>().CancelCheckoutAsync(link.PropertyId, reservationId, ct);
				await _services.GetRequiredService<IOnlineBookingPayments>().PaymentLinkExpiredAsync(link.PropertyId, reservationId, ct);
			}
			if (link.RecipientEmail is not null && !guarantee)
				await SendAsync(link, TransactionalEmailKind.PaymentLinkExpired, ct);
			await _events.PublishAsync(new PaymentActivity(Guid.CreateVersion7(), now, link.PropertyId,
				guarantee ? PaymentActivityKinds.GuaranteeExpired : PaymentActivityKinds.PaymentLinkExpired, link.ReservationPublicId, ManagerRoles,
				new Dictionary<string, object?>
				{
					["amount"] = link.Amount, ["bookingNumber"] = link.BookingNumberSnapshot, ["customerName"] = link.CustomerNameSnapshot,
					["reservationCanceled"] = link.CancelReservationOnExpiry,
				}), ct);
			await _online.SaveChangesAsync(ct);
			await AuditAsync(AuditActionCodes.Payment.PaymentLinkExpired, link, new Dictionary<string, object?>
			{
				["amount"] = link.Amount, ["reservationCanceled"] = link.CancelReservationOnExpiry, ["automatic"] = true,
			}, ct);
		}
		return expired.Count;
	}

	/// <summary>Promemoria al cliente 12 ore prima della scadenza.</summary>
	public async Task<int> RemindAsync(DateTime now, CancellationToken ct = default)
	{
		var due = await _online.ListLinksToRemindAsync(now, now + OnlineTiming.LinkReminderBefore, 100, ct);
		foreach (var link in due)
		{
			link.Reminded(now);
			if (await _online.TrySaveChangesAsync(ct))
				await SendAsync(link, TransactionalEmailKind.PaymentLinkReminder, ct);
		}
		return due.Count;
	}

	// ----- Supporto -----

	/// <summary>Scadenza del link: predefinita fra 24 ore, almeno fra 5 minuti, al massimo fra 60 giorni.</summary>
	private DateTime ExpiryOf(DateTime? requested)
	{
		var now = _scope.UtcNow;
		var expiresAt = requested ?? now + OnlineTiming.LinkDefaultLifetime;
		if (expiresAt <= now.AddMinutes(5) || expiresAt > now + OnlineTiming.LinkMaxLifetime)
			throw DomainException.Unprocessable(PaymentErrors.PaymentLinkExpiryInvalid,
				new Dictionary<string, object?> { ["maxDays"] = (int)OnlineTiming.LinkMaxLifetime.TotalDays });
		return expiresAt;
	}

	private async Task<ReservationSummary> ActiveReservationAsync(Guid propertyId, Guid reservationId, CancellationToken ct)
	{
		var reservation = await _reservations.FindAsync(propertyId, reservationId, ct) ?? throw DomainException.NotFound(PaymentErrors.ReservationNotFound);
		if (!reservation.IsActive)
			throw DomainException.Conflict(PaymentErrors.ReservationNotActive);
		return reservation;
	}

	/// <summary>Nuovo link: quello ancora aperto della stessa prenotazione si annulla.</summary>
	private async Task<PaymentRequestLink> OpenAsync(
		ReservationSummary reservation, decimal amount, PaymentRequestPurpose purpose, PaymentRequestOrigin origin, bool cancelOnExpiry, DateTime expiresAt,
		string? email, string? language, Guid? userId, CancellationToken ct)
	{
		if (amount <= 0)
			throw DomainException.Unprocessable(PaymentErrors.InvalidAmount);
		await _support.CancelLinksAsync(reservation.PropertyId, reservation.Id, _scope.UtcNow, ct);
		var link = PaymentRequestLink.Create(new PaymentRequestOpening(
			reservation.PropertyId, reservation.Id, origin, purpose, amount, purpose == PaymentRequestPurpose.Payment && amount < reservation.BalanceDue,
			cancelOnExpiry, expiresAt, reservation.CustomerId, email, SupportedLanguages.Code(SupportedLanguages.ParseOrDefault(language)),
			new EntryLabels(reservation.BookingNumber, reservation.SpotLabels, reservation.CustomerName), reservation.StayFrom, reservation.StayTo, userId));
		_online.Add(link);
		await _online.SaveChangesAsync(ct);
		return link;
	}

	private async Task SendAsync(PaymentRequestLink link, TransactionalEmailKind kind, CancellationToken ct, string? to = null)
	{
		var email = to ?? link.RecipientEmail;
		if (string.IsNullOrWhiteSpace(email))
			return;
		var property = (await _properties.FindManyAsync([link.PropertyId], ct)).GetValueOrDefault(link.PropertyId);
		var values = new Dictionary<string, string>
		{
			[EmailPlaceholders.FirstName] = link.CustomerNameSnapshot ?? "",
			[EmailPlaceholders.PropertyName] = property?.Name ?? "",
			[EmailPlaceholders.BookingNumber] = link.BookingNumberSnapshot ?? "",
			[EmailPlaceholders.Amount] = link.Amount.ToString("0.00", It),
			[EmailPlaceholders.ExpiresAt] = link.ExpiresAt is { } e ? ItalianTime.FromUtc(e).ToString("dd/MM/yyyy HH:mm", It) : "",
			[EmailPlaceholders.PaymentUrl] = Url(link),
			[EmailPlaceholders.CancelsReservation] = link.CancelReservationOnExpiry ? "true" : "false",
			[EmailPlaceholders.Dates] = link.StayFrom is { } f && link.StayTo is { } t
				? f == t ? f.ToString("dd/MM/yyyy", It) : $"{f.ToString("dd/MM/yyyy", It)} - {t.ToString("dd/MM/yyyy", It)}"
				: "",
		};
		if (await _email.TrySendAsync(new TransactionalEmail(kind, email, link.Language ?? "it", values), ct))
		{
			link.Sent(_scope.UtcNow);
			await _online.TrySaveChangesAsync(ct);
		}
	}

	/// <summary>Stato visto dal cliente: un link in attesa oltre la scadenza è già scaduto, anche prima del job.</summary>
	private PaymentRequestStatus PublicStatus(PaymentRequestLink link)
		=> link.IsPending && link.ExpiresAt <= _scope.UtcNow ? PaymentRequestStatus.Expired : link.Status;

	public string Url(PaymentRequestLink link) => _options.PayPageUrl.Replace("{id}", link.PublicId.ToString());

	private PaymentLinkDto Dto(PaymentRequestLink l) => new(
		l.PublicId, l.ReservationPublicId, l.BookingNumberSnapshot, l.CustomerNameSnapshot, l.SpotLabelsSnapshot, l.Amount, Codes.Of(l.Status), l.IsDeposit,
		l.CancelReservationOnExpiry, l.ExpiresAt, l.PaidAt, l.CanceledAt, l.CreatedAt, l.LastSentAt, l.RecipientEmail, Url(l), l.GroupNameSnapshot,
		SharesOf(l).Select(a => new PaymentLinkShareDto(a.ReservationPublicId, a.BookingNumberSnapshot, a.Amount)).ToList());

	private static IEnumerable<PaymentRequestLinkAllocation> SharesOf(PaymentRequestLink link) => link.Allocations.OrderBy(a => a.Id);

	private static string Masked(string email)
	{
		var at = email.IndexOf('@');
		return at <= 1 ? "***" + email[Math.Max(0, at)..] : email[0] + "***" + email[at..];
	}

	private Task AuditAsync(string action, PaymentRequestLink link, IReadOnlyDictionary<string, object?> metadata, CancellationToken ct)
		=> _audit.RecordAsync(action, link.PropertyId, AuditActionCodes.Payment.Targets.PaymentLink, link.PublicId,
			new Dictionary<string, object?>(metadata) { ["reservationId"] = link.ReservationPublicId },
			link.BookingNumberSnapshot, link.SpotLabelsSnapshot, ct: ct);
}
