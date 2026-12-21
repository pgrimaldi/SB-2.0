using BuildingBlocks.Application.Validation;
using Module.Booking.Application.Abstractions;
using Module.Booking.Application.Dtos;
using Module.Booking.Application.Validators;
using Module.Booking.Domain;
using Module.Booking.Domain.Entities;
using Module.Booking.Domain.Enums;
using Module.Booking.Domain.ValueObjects;
using Shared.Contracts.Audit;
using Shared.Contracts.Booking;
using Shared.Contracts.Catalog;
using Shared.Contracts.Errors;
using Shared.Contracts.Identity;
using Shared.Contracts.Notification;
using Shared.Contracts.Payment;
using Shared.Localization;
using Shared.Security;

namespace Module.Booking.Application.Services;

/// <summary>Scadenza della richiesta da confermare: la prima fra 48 ore, le 23:00 della vigilia e, per il giorno stesso, un'ora.</summary>
public static class OnlineExpiry
{
	public static DateTime ConfirmationExpiresAt(DateTime nowUtc, DateOnly firstDay)
	{
		var today = DateOnly.FromDateTime(ItalianTime.FromUtc(nowUtc));
		if (firstDay <= today)
			return nowUtc.AddHours(1);
		var eve = ItalianTime.ToUtc(firstDay.AddDays(-1).ToDateTime(new TimeOnly(23, 0)));
		var expires = nowUtc.AddHours(48) < eve ? nowUtc.AddHours(48) : eve;
		// richiesta fatta dopo le 23:00 della vigilia: come per il giorno stesso
		return expires <= nowUtc ? nowUtc.AddHours(1) : expires;
	}
}

/// <summary>
/// Prenotazione dal sito dello stabilimento (anche da cliente registrato), conferma o rifiuto del gestore, pagamento
/// online e scadenze. Valgono le regole online di Catalog: periodi, postazioni, mezza giornata, stagionali, giorno stesso,
/// orizzonte, limiti di soggiorno (nel preventivo online), massimo di postazioni per prenotazione, più quelle di Booking:
/// solo contatti registrati, massimo di postazioni al giorno per cliente (riconosciuto da email e telefono o dall'account),
/// blacklist, riserve occupate, limiti dei servizi.
/// </summary>
public sealed class OnlineBookingService : IOnlineBookingPayments
{
	public const int PaymentHoldMinutes = 5;
	public const int PaymentStartedMinutes = 10;
	private static readonly IReadOnlySet<string> OnlinePaid = OnlinePaymentMethods.PaidOnline;

	private readonly IReservationRepository _reservations;
	private readonly ReservationWriter _writer;
	private readonly ReservationNumbers _numbers;
	private readonly IBookingCatalog _catalog;
	private readonly ICustomerDirectory _customers;
	private readonly SpotDirectory _spots;
	private readonly BookingScope _scope;
	private readonly BookingAudit _audit;
	private readonly IHumanVerification _human;
	private readonly IRequestContext _request;
	private readonly BookingMessages _messages;
	private readonly IReservationPayments _payments;
	private readonly CustomerViews _views;
	private readonly OnlineReservationValidator _validator;
	private readonly IDiscountRedemption _redemptions;
	private readonly IOnlineCardPayments _cards;
	private readonly IOnlinePrepaidCards _prepaidCards;
	private readonly IRequestLanguage _language;
	private readonly ServiceWriter _tables;

	public OnlineBookingService(
		IReservationRepository reservations, ReservationWriter writer, ReservationNumbers numbers, IBookingCatalog catalog, ICustomerDirectory customers,
		SpotDirectory spots, BookingScope scope, BookingAudit audit, IHumanVerification human, IRequestContext request, BookingMessages messages,
		IReservationPayments payments, CustomerViews views, OnlineReservationValidator validator, IDiscountRedemption redemptions,
		IOnlineCardPayments cards, IOnlinePrepaidCards prepaidCards, IRequestLanguage language, ServiceWriter tables)
	{
		_tables = tables;
		_cards = cards;
		_prepaidCards = prepaidCards;
		_language = language;
		_redemptions = redemptions;
		_reservations = reservations;
		_writer = writer;
		_numbers = numbers;
		_catalog = catalog;
		_customers = customers;
		_spots = spots;
		_scope = scope;
		_audit = audit;
		_human = human;
		_request = request;
		_messages = messages;
		_payments = payments;
		_views = views;
		_validator = validator;
	}

	private async Task<OnlineBookingRules> RulesAsync(string slug, CancellationToken ct)
	{
		var rules = await _catalog.FindOnlineRulesBySlugAsync(slug, ct) ?? throw DomainException.NotFound(BookingErrors.PropertyNotFound);
		if (!rules.IsOnlineBookable)
			throw DomainException.Unprocessable(BookingErrors.OnlineUnavailable);
		_scope.UseProperty(rules.PropertyId);
		return rules;
	}

	/// <summary>Postazioni libere online: prenotabili, non riservate alle convenzioni, senza prenotazioni né riserve.</summary>
	public async Task<OnlineAvailabilityDto> AvailabilityAsync(string slug, DateOnly from, DateOnly to, string? dayPart, CancellationToken ct = default)
	{
		if (to < from || to.DayNumber - from.DayNumber >= BookingRules.MaxDays)
			throw DomainException.Unprocessable(ValidationErrorCodes.OutOfRange, new Dictionary<string, object?> { ["maxDays"] = BookingRules.MaxDays });
		await RulesAsync(slug, ct);
		var period = SpotKinds.ParsePeriod(dayPart);
		var spots = (await _spots.AllAsync(ct)).Values
			.Where(s => s.IsBookable && !s.IsAgreementOnly && !s.IsArea && SpotKinds.IsExclusive(SpotKinds.ResourceTypeOf(s.SpotType))).ToList();
		var busy = (await _reservations.ListOccupiedAsync(_scope.PropertyId, spots.Select(s => s.Id).ToList(), from, to, ct))
			.Where(o => SpotKinds.Overlaps(o.Period, period)).Select(o => o.SpotId).ToHashSet();
		return new OnlineAvailabilityDto(from, to, spots.Where(s => !busy.Contains(s.Id)).Select(s => s.Id).ToList());
	}

	/// <summary>
	/// Servizi tavoli prenotabili online in un giorno: per ogni fascia quante persone si possono ancora prenotare (il tavolo
	/// più grande libero, o i posti rimasti), senza dire chi ha prenotato.
	/// </summary>
	public async Task<OnlineTablesDto> TablesAsync(string slug, DateOnly date, CancellationToken ct = default)
	{
		await RulesAsync(slug, ct);
		var propertyId = _scope.PropertyId;
		var services = (await _tables.TablesAsync(propertyId, ct)).Values.Where(s => s.IsOnlineBookable).OrderBy(s => s.Name).ToList();
		var lines = services.Count == 0 ? [] : await _reservations.ListTableLinesAsync(propertyId, services.Select(s => s.Id).ToList(), date, date, 0, ct);
		var weekday = (int)date.DayOfWeek is 0 ? 7 : (int)date.DayOfWeek;
		return new OnlineTablesDto(date, services.Select(service =>
		{
			var slots = service.Availabilities.Where(a => date >= a.From && date <= a.To).SelectMany(a => a.Slots)
				.Where(s => s.Weekday is null || s.Weekday == weekday).OrderBy(s => s.From).ToList();
			return new OnlineTableServiceDto(service.Id, service.Name, service.MinSeatsPerBooking, service.MaxSeatsPerBooking, service.DepositMode,
				DepositOf(service, 1) > 0 ? service.DepositValue : null, slots.Select(slot =>
				{
					var booked = lines.Where(l => l.TableServiceId == service.Id && l.SlotStart == slot.From).ToList();
					int maxCovers;
					if (service.MaxBookingsPerSlot is { } perSlot && booked.Count >= perSlot)
						maxCovers = 0;
					else if (service.CapacityMode == TableServiceCodes.CapacitySeats)
						maxCovers = Math.Max(0, (service.TotalSeats ?? 0) - booked.Sum(b => b.Covers));
					else
						maxCovers = service.TableTypes.Where(t => t.Count > booked.SelectMany(b => b.TableSeats).Count(s => s == t.Seats))
							.Select(t => (int)t.Seats).DefaultIfEmpty(0).Max();
					if (service.MaxSeatsPerBooking is { } most)
						maxCovers = Math.Min(maxCovers, most);
					return new OnlineTableSlotDto(slot.From, slot.To, maxCovers);
				}).ToList());
		}).ToList());
	}

	/// <summary>Caparra di un tavolo per <paramref name="covers"/> persone: importo fisso, a persona o per tavolo.</summary>
	private static decimal DepositOf(BookableTableService service, int covers) => service.DepositMode switch
	{
		TableServiceCodes.DepositPerPerson when service.DepositValue is { } v => v * covers,
		TableServiceCodes.DepositTotal when service.DepositType == TableServiceCodes.DepositAmount && service.DepositValue is { } v => v,
		_ => 0m,
	};

	public async Task<OnlineReservationResultDto> CreateAsync(string slug, OnlineReservationRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var rules = await RulesAsync(slug, ct);
		var accountId = _scope.IsCustomer ? _scope.UserId : null;
		// La verifica anti-robot vale anche per i clienti registrati: un account consumer si crea da solo in pochi secondi,
		// quindi non prova che dall'altra parte ci sia una persona e non basta a fermare chi occupa la spiaggia con uno script.
		if (!await _human.VerifyAsync(request.HumanToken, _request.ClientIp, ct))
			throw DomainException.Forbidden(BookingErrors.HumanVerificationFailed);
		if (rules.MaxSpotsPerBooking is { } maxSpots && request.Spots.Count > maxSpots)
			throw DomainException.Unprocessable(BookingErrors.OnlineSpotsLimit, new Dictionary<string, object?> { ["max"] = maxSpots });
		if (!rules.PaymentMethods.Contains(request.PaymentMethod) || (OnlinePaid.Contains(request.PaymentMethod) && rules.IsOnlinePaymentBlocked))
			throw DomainException.Unprocessable(BookingErrors.OnlinePaymentMethodNotAllowed, new Dictionary<string, object?> { ["methods"] = rules.PaymentMethods });

		var c = request.Customer;
		var hasContacts = !string.IsNullOrWhiteSpace(c.Email) && !string.IsNullOrWhiteSpace(c.Phone);
		if ((rules.MaxBookingsPerDay is not null || rules.ContactsOnly) && !hasContacts)
			throw DomainException.Unprocessable(BookingErrors.OnlineContactsRequired);
		if (rules.ContactsOnly && !await _customers.IsRegisteredContactAsync(rules.PropertyId, c.Email!, c.Phone!, ct))
			throw DomainException.Forbidden(BookingErrors.OnlineContactsOnly);
		if (await _customers.IsBlacklistedAsync(rules.PropertyId, c.Email, c.Phone, ct))
			throw DomainException.Forbidden(BookingErrors.OnlineNotAllowed);

		// tavoli: solo i servizi prenotabili online; con la caparra serve una carta, che resta per bloccarla
		var tableDeposit = 0m;
		if (request.Tables is { Count: > 0 } tables)
		{
			var services = await _tables.TablesAsync(rules.PropertyId, ct);
			foreach (var t in tables)
			{
				if (!services.TryGetValue(t.TableServiceId, out var service))
					throw DomainException.NotFound(BookingErrors.TableServiceNotFound);
				if (!service.IsOnlineBookable)
					throw DomainException.Unprocessable(BookingErrors.TableServiceNotOnline, new Dictionary<string, object?> { ["tableServiceId"] = t.TableServiceId });
				tableDeposit += DepositOf(service, t.Covers);
			}
		}
		if (tableDeposit > 0 && request.PaymentMethod == OnlinePaymentMethods.PayAtPropertyPrepaid)
			throw DomainException.Unprocessable(BookingErrors.TableDepositNeedsCard);

		var all = await _spots.AllAsync(ct);
		foreach (var s in request.Spots)
			if (all.TryGetValue(s.SpotId, out var spot) && spot.IsAgreementOnly)
				throw DomainException.Unprocessable(BookingErrors.SpotNotOnline, new Dictionary<string, object?> { ["spotId"] = s.SpotId, ["label"] = spot.Label });

		var contact = new CustomerContact(c.FullName, c.Email, c.PhoneCountryCode, c.Phone);
		var customerId = accountId is { } account
			? await _customers.FindOrCreateForAccountAsync(rules.PropertyId, account, contact, ct)
			: hasContacts || !string.IsNullOrWhiteSpace(c.Email) || !string.IsNullOrWhiteSpace(c.Phone)
				? await _customers.FindOrCreateAsync(rules.PropertyId, contact, ct)
				: await _customers.CreateAsync(rules.PropertyId, contact, ct);

		// massimo di postazioni al giorno per cliente, solo online. Chi prenota senza account ha ogni volta una scheda nuova,
		// quindi lo stesso cliente si riconosce anche dall'email o dal telefono scritti; il cliente registrato anche dall'account
		var contactEmail = OnlineContactKeys.Email(c.Email);
		var contactPhone = OnlineContactKeys.Phone(c.Phone);
		if (rules.MaxBookingsPerDay is { } max)
		{
			var counts = await _reservations.CountOnlineSpotsPerDayAsync(
				rules.PropertyId, customerId, accountId, contactEmail, contactPhone, request.From, request.To, ct);
			for (var day = request.From; day <= request.To; day = day.AddDays(1))
				if (counts.GetValueOrDefault(day) + request.Spots.Count > max)
					throw DomainException.Unprocessable(BookingErrors.OnlineDailyLimit, new Dictionary<string, object?> { ["max"] = max, ["day"] = day });
		}

		var now = _scope.UtcNow;
		var payOnline = OnlinePaid.Contains(request.PaymentMethod);
		// «Paga in struttura» con la carta: la carta resta a garanzia (salvata subito, importo bloccato poco prima dell'arrivo)
		var guarantee = request.PaymentMethod == OnlinePaymentMethods.PayAtProperty;
		var prepaid = request.PaymentMethod == OnlinePaymentMethods.PayAtPropertyPrepaid;
		if ((payOnline || guarantee || tableDeposit > 0) && !await _cards.IsAvailableAsync(rules.PropertyId, ct))
			throw DomainException.Unprocessable(BookingErrors.OnlinePaymentMethodNotAllowed, new Dictionary<string, object?> { ["methods"] = rules.PaymentMethods });
		DateTime? confirmBy = rules.RequiresManualConfirmation ? OnlineExpiry.ConfirmationExpiresAt(now, request.From) : null;
		// la carta si usa subito anche con la conferma del gestore: l'importo resta bloccato e si incassa alla conferma
		DateTime? payBy = payOnline || guarantee || prepaid || tableDeposit > 0 ? now.AddMinutes(PaymentHoldMinutes) : null;
		var reservation = Reservation.CreateOnline(rules.PropertyId, await _numbers.NextNumberAsync(rules.PropertyId, ct), await _numbers.NewCodeAsync(ct),
			customerId, accountId, request.Seasonal, "EUR", confirmBy, payBy, payOnline, contactEmail, contactPhone);
		reservation.SetNote(request.Note, null, accountId, now);

		var save = new SaveReservationRequest(
			null, request.From, request.To, request.DayPart, request.Seasonal,
			request.Spots.Select(s => new ReservationSpotInput(s.SpotId, null, null, s.PriceListId, null, null, null, null, null, s.Additionals)).ToList(),
			request.DiscountCode, null, null, null, null, null, null, false, request.Services ?? [],
			request.Tables?.Select(t => new TableInput(t.TableServiceId, t.Date, t.SlotStart, t.Covers, null)).ToList(), false);
		var plan = await _writer.ApplyAsync(reservation, save, new WriteOptions(Online: true, Hold: confirmBy is not null || payBy is not null, HoldUntil: payBy ?? confirmBy), ct);
		_reservations.Add(reservation);
		await _writer.SaveAsync([(reservation, plan)], ct);

		await _audit.RecordAsync(AuditActionCodes.Booking.ReservationCreated, reservation, new Dictionary<string, object?>
		{
			["channel"] = "online", ["from"] = reservation.StayFrom, ["to"] = reservation.StayTo, ["total"] = reservation.Total,
			["paymentMethod"] = request.PaymentMethod, ["confirmationExpiresAt"] = confirmBy,
		}, ct: ct);
		await _audit.ActivityAsync(confirmBy is not null ? BookingActivityKinds.OnlineAwaitingConfirmation : BookingActivityKinds.OnlineReservationCreated,
			reservation, new Dictionary<string, object?> { ["confirmationExpiresAt"] = confirmBy }, ct);
		// con un pagamento da fare l'email parte quando arriva l'esito
		if (payBy is null)
			await _messages.SendAsync(confirmBy is not null ? TransactionalEmailKind.BookingRequestReceived : TransactionalEmailKind.BookingConfirmed,
				reservation, rules.PropertyName, ct: ct);

		var amount = request.PaymentMethod == OnlinePaymentMethods.DepositHalf ? decimal.Round(reservation.Total * rules.DepositPercent / 100m, 2, MidpointRounding.AwayFromZero) : reservation.Total;
		OnlineCheckout? checkout = null;
		var deposits = reservation.TableLines.Where(t => t.DeletedAt is null && t.DepositDue > 0)
			.Select(t => new OnlineTableDeposit(t.PublicId, t.ServiceDate, t.SlotStart, t.DepositDue, t.TableServiceNameSnapshot)).ToList();
		if (prepaid)
		{
			await PayWithPrepaidCardAsync(reservation, request.PrepaidCard!, ct);
			payBy = null;
		}
		else if (payBy is not null && amount > 0 && (payOnline || guarantee))
		{
			var purpose = guarantee ? OnlineCheckoutPurposes.Guarantee
				: confirmBy is not null ? OnlineCheckoutPurposes.Hold
				: request.PaymentMethod == OnlinePaymentMethods.DepositHalf ? OnlineCheckoutPurposes.Deposit
				: OnlineCheckoutPurposes.Pay;
			checkout = await _cards.StartCheckoutAsync(Checkout(reservation, guarantee ? reservation.Total : amount, payBy, c.Email) with
			{
				Purpose = purpose,
				Channel = request.Channel == OnlineChannels.Iframe ? OnlineChannels.Iframe : OnlineChannels.Site,
				CustomerName = c.FullName,
				CustomerAccountId = accountId,
				SaveCard = request.SaveCard,
				SavedCardId = request.SavedCardId,
				TableDeposits = deposits,
			}, ct);
		}
		else if (deposits.Count > 0)
		{
			// niente da pagare adesso: si salva solo la carta per le caparre
			checkout = await _cards.StartCheckoutAsync(Checkout(reservation, deposits.Sum(d => d.Amount), payBy, c.Email) with
			{
				Purpose = OnlineCheckoutPurposes.TableDeposit,
				Channel = request.Channel == OnlineChannels.Iframe ? OnlineChannels.Iframe : OnlineChannels.Site,
				CustomerName = c.FullName,
				CustomerAccountId = accountId,
				SaveCard = request.SaveCard,
				SavedCardId = request.SavedCardId,
				TableDeposits = deposits,
			}, ct);
		}
		else if (payBy is not null)
		{
			// niente da pagare (sconto del 100%): la prenotazione vale subito
			reservation.PaymentReceived();
			await _reservations.SaveChangesAsync(ct);
			await NotifyPaidAsync(reservation, ct);
			payBy = null;
		}
		var payNow = payBy is null ? 0 : guarantee ? reservation.Total : payOnline ? amount : 0;
		return new OnlineReservationResultDto(await _views.ToDtoAsync(reservation, rules, ct),
			new OnlinePaymentDto(payBy is not null, payNow, payBy, checkout?.Provider, checkout?.RedirectUrl,
				checkout?.ClientSecret, checkout?.SessionId, checkout?.IntentKind, checkout?.Commission ?? 0, checkout?.Total ?? 0, checkout?.StripeAccount,
				checkout?.Methods, deposits.Sum(d => d.Amount)));
	}

	/// <summary>
	/// Tessera prepagata: il credito si scala subito e la prenotazione vale come pagata; se la tessera non va (numero ed
	/// email sbagliati, credito insufficiente) la prenotazione si annulla e le postazioni si liberano.
	/// </summary>
	private async Task PayWithPrepaidCardAsync(Reservation reservation, OnlinePrepaidCardInput card, CancellationToken ct)
	{
		try
		{
			await _prepaidCards.PayAsync(new OnlinePrepaidPayment(reservation.PropertyId, reservation.PublicId, card.Number, card.Email, reservation.Total,
				reservation.StayFrom, reservation.StayTo, PaymentLabels.Of(reservation)), ct);
		}
		catch (DomainException)
		{
			await CancelCoreAsync(reservation, CancellationReason.PaymentFailed, null, ct);
			throw;
		}
		await PaymentSucceededAsync(reservation.PropertyId, reservation.PublicId, reservation.Total, ct);
	}

	// ----- Conferma del gestore -----

	public async Task<ReservationDto> ConfirmAsync(Guid id, ReservationService reservations, CancellationToken ct = default)
	{
		var reservation = await LoadPendingAsync(id, ct);
		var now = _scope.UtcNow;
		reservation.ConfirmOnline(_scope.UserId, now);
		foreach (var c in await _reservations.ListAllConsumptionsAsync(reservation, ct))
			if (c.State == ConsumptionState.Held)
				c.Reactivate();
		await _reservations.SaveChangesAsync(ct);
		// importo bloccato alla richiesta: si incassa adesso; senza blocco si chiede al cliente (link nell'email di conferma)
		var captured = await _cards.CaptureAsync(reservation.PropertyId, reservation.PublicId, ct);
		OnlineCheckout? checkout = null;
		if (captured is null && reservation.PayNow && reservation.BalanceDue > 0)
			checkout = await _cards.RequestPaymentAsync(Checkout(reservation, reservation.BalanceDue, null, await EmailOfAsync(reservation, ct)), ct);
		await _audit.RecordAsync(AuditActionCodes.Booking.OnlineConfirmed, reservation,
			new Dictionary<string, object?> { ["paymentRequested"] = checkout is not null, ["captured"] = captured }, ct: ct);
		await _messages.SendAsync(TransactionalEmailKind.BookingConfirmed, reservation, await PropertyNameAsync(reservation, ct),
			paymentUrl: checkout?.RedirectUrl, ct: ct);
		return await reservations.ToDtoAsync(reservation, [], ct);
	}

	public async Task<ReservationDto> RejectAsync(Guid id, ReservationService reservations, CancellationToken ct = default)
	{
		var reservation = await LoadPendingAsync(id, ct);
		await CancelCoreAsync(reservation, CancellationReason.Rejected, _scope.UserId, ct);
		// rifiuto: si restituisce tutto quello che è stato incassato (di solito nulla, la carta si addebita dopo la conferma)
		var refund = reservation.Paid > 0 ? await _payments.RefundAsync(reservation.PropertyId, reservation.PublicId, reservation.Paid, PaymentLabels.Of(reservation), ct) : null;
		await _audit.RecordAsync(AuditActionCodes.Booking.OnlineRejected, reservation, new Dictionary<string, object?>
		{
			["refunded"] = refund?.Refunded ?? 0, ["refundPendingOnline"] = refund?.PendingOnline ?? 0,
		}, ct: ct);
		await _messages.SendAsync(TransactionalEmailKind.BookingRejected, reservation, await PropertyNameAsync(reservation, ct), ct: ct);
		return await reservations.ToDtoAsync(reservation, [], ct);
	}

	private async Task<Reservation> LoadPendingAsync(Guid id, CancellationToken ct)
	{
		var reservation = await _reservations.GetAsync(_scope.PropertyId, id, false, ct) ?? throw DomainException.NotFound(BookingErrors.ReservationNotFound);
		if (!reservation.AwaitsConfirmation)
			throw DomainException.Conflict(BookingErrors.NotAwaitingConfirmation);
		return reservation;
	}

	// ----- Pagamento online (lo chiama Payment) -----

	public async Task PaymentStartedAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (await _reservations.GetAsync(propertyId, reservationId, false, ct) is not { AwaitsPayment: true } reservation)
			return;
		var until = _scope.UtcNow.AddMinutes(PaymentStartedMinutes);
		reservation.ExtendPaymentHold(until);
		foreach (var c in await _reservations.ListAllConsumptionsAsync(reservation, ct))
			if (c.State == ConsumptionState.Held)
				c.Hold(until);
		await _reservations.SaveChangesAsync(ct);
	}

	public async Task<OnlinePaymentOutcome> PaymentSucceededAsync(Guid propertyId, Guid reservationId, decimal amount, CancellationToken ct = default)
	{
		var reservation = await _reservations.GetAsync(propertyId, reservationId, false, ct);
		if (reservation is null)
			return new OnlinePaymentOutcome(false, true);
		var consumptions = await _reservations.ListAllConsumptionsAsync(reservation, ct);
		if (reservation.AwaitsPayment)
		{
			reservation.PaymentReceived();
			foreach (var c in consumptions.Where(c => c.State == ConsumptionState.Held))
				if (reservation.AwaitsConfirmation)
					c.Hold(reservation.ConfirmationExpiresAt);
				else
					c.Reactivate();
			await _reservations.SaveChangesAsync(ct);
			await NotifyPaidAsync(reservation, ct);
			return new OnlinePaymentOutcome(true, false);
		}
		// arrivato tardi: se le postazioni sono ancora libere si conferma, altrimenti rimborso totale ed email
		if (reservation.Status == ReservationStatus.Cancelled && reservation.CancellationReason == CancellationReason.PaymentFailed)
		{
			try
			{
				foreach (var c in consumptions.Where(c => c.State == ConsumptionState.Released))
					c.Reactivate();
				reservation.ReviveAfterLatePayment();
				await _reservations.SaveChangesAsync(ct);
				await NotifyPaidAsync(reservation, ct);
				return new OnlinePaymentOutcome(true, false);
			}
			catch (DomainException ex) when (ex.Code == BookingErrors.SpotUnavailable)
			{
				_reservations.DiscardChanges();
				var fresh = await _reservations.GetAsync(propertyId, reservationId, false, ct);
				if (fresh is not null)
					await _messages.SendAsync(TransactionalEmailKind.BookingPaymentRefunded, fresh, await PropertyNameAsync(fresh, ct), amount, ct: ct);
				return new OnlinePaymentOutcome(false, true);
			}
		}
		return new OnlinePaymentOutcome(reservation.IsActive, !reservation.IsActive);
	}

	public async Task PaymentLinkExpiredAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (await _reservations.GetAsync(propertyId, reservationId, false, ct) is not { IsActive: true } reservation)
			return;
		// come un pagamento non arrivato: se il cliente paga dopo e le postazioni sono libere, la prenotazione torna valida
		await CancelCoreAsync(reservation, CancellationReason.PaymentFailed, null, ct);
		await _audit.RecordAsync(AuditActionCodes.Booking.OnlinePaymentExpired, reservation.PropertyId, AuditActionCodes.Booking.Targets.Reservation,
			reservation.PublicId, new Dictionary<string, object?> { ["automatic"] = true, ["paymentLink"] = true }, reservation.BookingNumber, ct: ct);
	}

	public async Task PaymentLinkCreatedWithBookingAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (await _reservations.GetAsync(propertyId, reservationId, false, ct) is not { CreatedWithPaymentLink: false } reservation)
			return;
		reservation.MarkCreatedWithPaymentLink();
		await _reservations.SaveChangesAsync(ct);
	}

	public async Task PaymentFailedAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
	{
		if (await _reservations.GetAsync(propertyId, reservationId, false, ct) is not { AwaitsPayment: true } reservation)
			return;
		await CancelCoreAsync(reservation, CancellationReason.PaymentFailed, null, ct);
	}

	private async Task NotifyPaidAsync(Reservation reservation, CancellationToken ct)
	{
		var kind = reservation.AwaitsConfirmation ? TransactionalEmailKind.BookingRequestReceived : TransactionalEmailKind.BookingConfirmed;
		await _messages.SendAsync(kind, reservation, await PropertyNameAsync(reservation, ct), ct: ct);
	}

	// ----- Scadenze (job) -----

	/// <summary>Richieste non confermate in tempo e pagamenti mai arrivati: annullate, postazioni libere, messaggio al cliente.</summary>
	public async Task<int> ExpireAsync(DateTime nowUtc, CancellationToken ct = default)
	{
		var expired = await _reservations.ListOnlineExpiredAsync(nowUtc, 200, ct);
		foreach (var reservation in expired)
		{
			var payment = reservation.PaymentHoldUntil is { } hold && hold < nowUtc;
			await CancelCoreAsync(reservation, payment ? CancellationReason.PaymentFailed : CancellationReason.ConfirmationExpired, null, ct);
			await _audit.RecordAsync(payment ? AuditActionCodes.Booking.OnlinePaymentExpired : AuditActionCodes.Booking.OnlineExpired, reservation.PropertyId,
				AuditActionCodes.Booking.Targets.Reservation, reservation.PublicId, new Dictionary<string, object?> { ["automatic"] = true },
				reservation.BookingNumber, ct: ct);
			if (!payment)
				await _messages.SendAsync(TransactionalEmailKind.BookingExpired, reservation, await PropertyNameAsync(reservation, ct), ct: ct);
		}
		return expired.Count;
	}

	/// <summary>
	/// Annullamento senza cestino: postazioni e servizi liberi; Payment chiude i pagamenti aperti, libera gli importi bloccati
	/// e annulla i link. Con il pagamento non arrivato il pagamento resta aperto: se il cliente paga tardi vale lo stesso.
	/// </summary>
	public async Task CancelCoreAsync(Reservation reservation, CancellationReason reason, Guid? userId, CancellationToken ct)
	{
		foreach (var c in await _reservations.ListAllConsumptionsAsync(reservation, ct))
			if (c.State != ConsumptionState.Released)
				c.Release();
		reservation.Cancel(reason, userId, _scope.UtcNow);
		await _reservations.SaveChangesAsync(ct);
		if (reservation.Discounts.Select(d => d.DiscountId).FirstOrDefault(d => d is not null) is { } discount)
			await _redemptions.ReleaseAsync(reservation.PropertyId, discount, ct);
		if (reason != CancellationReason.PaymentFailed)
			await _cards.CancelCheckoutAsync(reservation.PropertyId, reservation.PublicId, ct);
	}

	private OnlineCheckoutRequest Checkout(Reservation reservation, decimal amount, DateTime? expiresAt, string? email)
	{
		var labels = PaymentLabels.Of(reservation);
		return new(reservation.PropertyId, reservation.PublicId, reservation.BookingNumber, amount, reservation.Currency, expiresAt, email,
			SupportedLanguages.Code(_language.Language), ServicesOnly: !reservation.Lines.Any(l => l.DeletedAt is null), CustomerId: reservation.CustomerId,
			CustomerName: reservation.CustomerNameSnapshot, StayFrom: reservation.StayFrom, StayTo: reservation.StayTo, SpotLabels: labels.SpotLabel);
	}

	private async Task<string?> EmailOfAsync(Reservation reservation, CancellationToken ct)
		=> reservation.CustomerId is { } id ? (await _customers.ListAsync(reservation.PropertyId, [id], ct)).FirstOrDefault()?.Email : null;

	private async Task<string> PropertyNameAsync(Reservation reservation, CancellationToken ct)
		=> (await _catalog.FindOnlineRulesAsync(reservation.PropertyId, ct))?.PropertyName ?? "";
}
