namespace Module.Booking.Application.Dtos;

/// <summary>Il cliente della prenotazione online: nome sempre; email e telefono obbligatori con il limite giornaliero.</summary>
public sealed record OnlineCustomerInput(string FullName, string? Email, string? PhoneCountryCode, string? Phone);

/// <summary>Una postazione scelta online, con il suo pacchetto.</summary>
public sealed record OnlineSpotInput(Guid SpotId, Guid PriceListId, IReadOnlyList<AdditionalInput>? Additionals);

/// <summary>Un tavolo scelto online: il tavolo lo assegna il sistema.</summary>
/// <param name="SlotStart">Inizio di una fascia del servizio tavoli quel giorno.</param>
public sealed record OnlineTableInput(Guid TableServiceId, DateOnly Date, TimeOnly SlotStart, short Covers);

/// <summary>Tessera prepagata dello stabilimento usata per pagare: numero ed email del titolare.</summary>
public sealed record OnlinePrepaidCardInput(string Number, string Email);

/// <summary>Prenotazione dal sito dello stabilimento (anche da cliente registrato).</summary>
/// <param name="PaymentMethod">pay_now, pay_at_property, pay_at_property_no_card, deposit_half, pay_at_property_prepaid: fra quelli dello stabilimento.</param>
/// <param name="HumanToken">Verifica anti-robot, obbligatoria senza accesso.</param>
/// <param name="Channel">site (anche l'app, predefinito) o iframe (riquadro sul sito dello stabilimento).</param>
/// <param name="SaveCard">Cliente registrato: salva la carta usata per i prossimi pagamenti.</param>
/// <param name="SavedCardId">Cliente registrato: paga con una carta salvata (id da <c>GET /api/payment/me/cards</c>).</param>
/// <param name="PrepaidCard">Con pay_at_property_prepaid: tessera con cui pagare tutto subito.</param>
/// <param name="Tables">Tavoli (servizi tavoli prenotabili online); con la caparra serve la carta.</param>
public sealed record OnlineReservationRequest(
	OnlineCustomerInput Customer, DateOnly From, DateOnly To, string? DayPart, bool Seasonal, IReadOnlyList<OnlineSpotInput> Spots,
	IReadOnlyList<ServiceInput>? Services, string? DiscountCode, string PaymentMethod, string? Note, string? HumanToken, string? Channel = null,
	bool SaveCard = false, string? SavedCardId = null, OnlinePrepaidCardInput? PrepaidCard = null, IReadOnlyList<OnlineTableInput>? Tables = null);

/// <summary>Stato del pagamento online richiesto.</summary>
/// <param name="HoldUntil">Le postazioni sono tenute fino a quest'ora; poi la prenotazione si annulla da sola.</param>
/// <param name="Provider">Circuito del pagamento aperto; null = pagamento con carta non attivo.</param>
/// <param name="RedirectUrl">Pagina di pagamento su cui portare il cliente.</param>
/// <param name="ClientSecret">Per il Payment Element di Stripe (<c>stripe.confirmPayment</c> o, con <c>setup</c>, <c>stripe.confirmSetup</c>).</param>
/// <param name="SessionId">Id del pagamento per <c>GET /api/payment/public/checkouts/{id}</c> e <c>…/started</c>.</param>
/// <param name="IntentKind">payment (pagamento o blocco dell'importo) o setup (solo salvataggio della carta a garanzia).</param>
/// <param name="Commission">Commissione di Summer Booking, in aggiunta all'importo.</param>
/// <param name="Total">Quanto paga il cliente: importo più commissione.</param>
/// <param name="StripeAccount">Conto su cui aprire Stripe.js (pagamenti diretti); null = conto di Summer Booking.</param>
/// <param name="Methods">Metodi online offerti (card, apple_pay, google_pay, paypal, klarna, satispay).</param>
/// <param name="TableDeposit">Caparre dei tavoli, bloccate sulla carta qualche giorno prima (non si pagano adesso).</param>
public sealed record OnlinePaymentDto(
	bool Required, decimal Amount, DateTime? HoldUntil, string? Provider = null, string? RedirectUrl = null, string? ClientSecret = null,
	string? SessionId = null, string? IntentKind = null, decimal Commission = 0, decimal Total = 0, string? StripeAccount = null,
	IReadOnlyList<string>? Methods = null, decimal TableDeposit = 0);

/// <summary>Una fascia di un servizio tavoli vista dal sito.</summary>
/// <param name="MaxCovers">Persone che si possono ancora prenotare in un colpo solo; 0 = fascia piena.</param>
public sealed record OnlineTableSlotDto(TimeOnly From, TimeOnly To, int MaxCovers);

/// <summary>Servizio tavoli prenotabile online in un giorno, con la caparra e le fasce.</summary>
/// <param name="DepositMode">none, total (per tavolo), per_person.</param>
public sealed record OnlineTableServiceDto(
	Guid Id, string Name, short? MinCovers, short? MaxCovers, string DepositMode, decimal? DepositValue, IReadOnlyList<OnlineTableSlotDto> Slots);

public sealed record OnlineTablesDto(DateOnly Date, IReadOnlyList<OnlineTableServiceDto> Services);

/// <summary>Una postazione della prenotazione vista dal cliente.</summary>
public sealed record CustomerLineDto(Guid LineId, string? SpotLabel, string? SpotType, DateOnly From, DateOnly To, string DayPart, string? PackageName);

/// <summary>Prenotazione vista dal cliente (sito e area cliente).</summary>
/// <param name="Status">pending, confirmed, cancelled.</param>
/// <param name="ConfirmationState">not_required, pending, confirmed, rejected, expired.</param>
/// <param name="CancellationDeadline">Fino a quando il cliente può annullare; null = annullamento non permesso.</param>
public sealed record CustomerReservationDto(
	Guid Id, Guid PropertyId, string PropertyName, string BookingNumber, string ReservationCode, string Status, string ConfirmationState,
	string? CancellationReason, DateOnly? From, DateOnly? To, IReadOnlyList<CustomerLineDto> Lines, IReadOnlyList<ReservationServiceDto> Services,
	decimal Total, decimal Paid, decimal BalanceDue, DateTime? ConfirmationExpiresAt, DateTime? PaymentHoldUntil, DateTime? CancellationDeadline,
	bool CanShare, DateTime CreatedAt);

public sealed record OnlineReservationResultDto(CustomerReservationDto Reservation, OnlinePaymentDto Payment);

/// <summary>Postazioni prenotabili online in un intervallo (sito dello stabilimento).</summary>
public sealed record OnlineAvailabilityDto(DateOnly From, DateOnly To, IReadOnlyList<Guid> FreeSpotIds);

/// <summary>Esito dell'annullamento del cliente: rimborso dovuto e trattenuta.</summary>
/// <param name="RefundDue">Pagato meno la trattenuta; il rimborso sulla carta lo fa Payment (con Stripe).</param>
/// <param name="Refunded">Rimborso già registrato (incassi al banco).</param>
/// <param name="RefundPendingOnline">Parte da rimborsare sulla carta (la fa il circuito dei pagamenti online).</param>
public sealed record CustomerCancellationDto(
	CustomerReservationDto Reservation, decimal Paid, short PenaltyPercent, decimal Penalty, decimal RefundDue, decimal Refunded, decimal RefundPendingOnline);
