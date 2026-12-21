namespace Module.Payment.Application.Dtos;

// ----- Collegamento a Stripe -----

/// <summary>Valore <c>state</c> da mettere nell'indirizzo di collegamento a Stripe: vale 10 minuti, una volta sola.</summary>
public sealed record StripeConnectStateDto(string State, DateTime ExpiresAt);

/// <summary>Ritorno da Stripe: il codice OAuth e lo <c>state</c> avuto da <c>stripe-connect-state</c>.</summary>
public sealed record ConnectStripeRequest(string Code, string State);

// ----- Pagamento dal sito -----

/// <summary>Commissione di Summer Booking su un importo, prima di pagare.</summary>
/// <param name="Total">Quanto paga il cliente: importo più commissione.</param>
public sealed record CommissionPreviewDto(decimal Amount, decimal Commission, decimal Total);

/// <summary>Stato di un pagamento online, per la pagina di ritorno.</summary>
/// <param name="Status"><c>pending</c>, <c>authorized</c>, <c>card_saved</c>, <c>succeeded</c>, <c>failed</c>, <c>canceled</c>, <c>refunded</c>, <c>partially_refunded</c>.</param>
/// <param name="FailureCode">Motivo del rifiuto della banca (codici Stripe), se c'è.</param>
public sealed record CheckoutStatusDto(Guid Id, string Status, Guid? ReservationId, decimal Amount, decimal Commission, decimal Total, string? FailureCode);

// ----- Link di pagamento -----

/// <summary>Campi ordinabili e filtrabili di «Richieste di pagamento».</summary>
public static class PaymentLinkTableFields
{
	public const string CreatedAt = "createdAt";
	public const string Amount = "amount";
	public const string Status = "status";
	public const string ExpiresAt = "expiresAt";
	public const string PaidAt = "paidAt";
	public const string BookingNumber = "bookingNumber";
	public const string CustomerName = "customerName";

	/// <summary>Filtro: primo giorno di creazione compreso (<c>yyyy-MM-dd</c>).</summary>
	public const string DateFrom = "dateFrom";

	/// <summary>Filtro: ultimo giorno di creazione compreso.</summary>
	public const string DateTo = "dateTo";

	public static readonly string[] Sortable = [CreatedAt, Amount, Status, ExpiresAt, PaidAt, BookingNumber, CustomerName];
	public static readonly string[] Filters = [Status, DateFrom, DateTo];
}

/// <summary>Nuovo link di pagamento per una prenotazione.</summary>
/// <param name="Amount">Importo richiesto: non oltre il residuo; meno del residuo = acconto.</param>
/// <param name="ExpiresAt">Scadenza; predefinita fra 24 ore, al massimo fra 60 giorni.</param>
/// <param name="CancelReservationOnExpiry">Alla scadenza senza pagamento la prenotazione si annulla.</param>
/// <param name="SendEmail">Manda subito l'email al cliente (altrimenti il gestore copia l'indirizzo, es. per WhatsApp).</param>
/// <param name="Email">Indirizzo a cui mandarlo; predefinito l'email del cliente.</param>
/// <param name="AtBookingCreation">Link mandato insieme alla prenotazione appena creata (filtro «Online» della pagina Prenotazioni).</param>
public sealed record CreatePaymentLinkRequest(
	decimal Amount, DateTime? ExpiresAt, bool CancelReservationOnExpiry, bool SendEmail, string? Email, string? Language,
	bool AtBookingCreation = false);

/// <summary>Un link di pagamento.</summary>
/// <param name="ReservationId">Prenotazione del link; per un link di gruppo, quella di chi paga.</param>
/// <param name="Status"><c>pending</c>, <c>paid</c>, <c>expired</c>, <c>canceled</c>, <c>failed</c>.</param>
/// <param name="Url">Indirizzo da mandare al cliente.</param>
/// <param name="GroupName">Nome del gruppo di prenotazioni per un link di gruppo; null per il link di una prenotazione.</param>
/// <param name="Shares">Quote delle prenotazioni di un link di gruppo; vuoto per il link di una prenotazione.</param>
public sealed record PaymentLinkDto(
	Guid Id, Guid? ReservationId, string? BookingNumber, string? CustomerName, string? SpotLabels, decimal Amount, string Status, bool IsDeposit,
	bool CancelReservationOnExpiry, DateTime? ExpiresAt, DateTime? PaidAt, DateTime? CanceledAt, DateTime CreatedAt, DateTime? LastSentAt,
	string? RecipientEmail, string Url, string? GroupName, IReadOnlyList<PaymentLinkShareDto> Shares);

/// <summary>Quota di una prenotazione in un link di gruppo.</summary>
public sealed record PaymentLinkShareDto(Guid ReservationId, string? BookingNumber, decimal Amount);

/// <summary>Totali di «Richieste di pagamento» per stato.</summary>
public sealed record PaymentLinkTotalDto(string Status, int Count, decimal Amount);

public sealed record PaymentLinkPageDto(int Total, IReadOnlyList<PaymentLinkDto> Rows, IReadOnlyList<PaymentLinkTotalDto> Totals);

/// <summary>Esito di «Invia di nuovo».</summary>
public sealed record ResendPaymentLinkRequest(string? Email);

/// <summary>Pagina pubblica del link (<c>/pay/{id}</c>).</summary>
/// <param name="Purpose"><c>payment</c> o <c>guarantee</c> (solo blocco della carta).</param>
/// <param name="Total">Quanto paga il cliente: importo più commissione.</param>
/// <param name="GroupName">Nome del gruppo per un link di gruppo; null per il link di una prenotazione.</param>
/// <param name="Shares">Prenotazioni pagate con un link di gruppo e la quota di ciascuna; vuoto per il link di una prenotazione.</param>
public sealed record PublicPaymentLinkDto(
	Guid Id, string PropertyName, string? BookingNumber, DateOnly? StayFrom, DateOnly? StayTo, decimal Amount, decimal Commission, decimal Total,
	string Currency, string Status, string Purpose, DateTime? ExpiresAt, IReadOnlyList<string> Methods, string? GroupName,
	IReadOnlyList<PublicPaymentLinkShareDto> Shares);

/// <summary>Quota di una prenotazione sulla pagina pubblica di un link di gruppo.</summary>
public sealed record PublicPaymentLinkShareDto(string? BookingNumber, decimal Amount);

/// <summary>Pagamento aperto per il Payment Element di Stripe.</summary>
/// <param name="StripeAccount">Conto su cui aprire Stripe.js (pagamenti diretti); null = conto di Summer Booking.</param>
/// <param name="IntentKind"><c>payment</c> o <c>setup</c>.</param>
public sealed record PublicCheckoutDto(
	Guid SessionId, string ClientSecret, string IntentKind, string? StripeAccount, string? PublishableKey, decimal Amount, decimal Commission,
	decimal Total, IReadOnlyList<string> Methods);

// ----- Rimborsi, garanzia e «Richiedi pagamento» -----

/// <summary>Rimborso di un incasso da «Transazioni».</summary>
/// <param name="Amount">Importo da restituire; predefinito tutto il rimborsabile.</param>
/// <param name="Mode">
/// Solo per gli incassi online il cui rimborso sulla carta non è riuscito: restituzione fatta a mano (<c>cash</c> o
/// <c>bank_transfer</c>); niente passa da Stripe.
/// </param>
public sealed record RefundEntryRequest(decimal? Amount, string? Mode, string? Note);

/// <summary>Esito di un rimborso.</summary>
/// <param name="Status"><c>pending</c> (partito sulla carta, esito dal circuito) o <c>recorded</c> (uscita registrata).</param>
public sealed record RefundResultDto(Guid EntryId, decimal Amount, string Status);

/// <summary>Pagamenti online di una prenotazione, per il dettaglio e per «Richiedi pagamento».</summary>
/// <param name="Type"><c>pay_now</c>, <c>advance_balance</c>, <c>pay_at_property</c> (garanzia), <c>payment_link</c>, <c>off_session_charge</c>, <c>confirmation_hold</c>.</param>
/// <param name="Amount">Parte dello stabilimento (la commissione non si mostra al gestore).</param>
/// <param name="Method">Metodo usato (<c>card</c>, <c>paypal</c>…).</param>
public sealed record OnlineChargeDto(
	Guid Id, string Type, string Status, decimal Amount, decimal Refunded, string? Method, DateTime? HoldAt, DateTime? CaptureBefore,
	DateTime? ReleaseAt, DateTime? CapturedAt, DateTime CreatedAt, string? FailureCode);

/// <summary>Caparre dei tavoli da trattenere: gli id dei pagamenti (da <c>online-payments</c>); null = tutte.</summary>
public sealed record RetainTableDepositsRequest(IReadOnlyList<Guid>? ChargeIds);

/// <summary>«Richiedi pagamento» su una o più prenotazioni con la carta a garanzia.</summary>
public sealed record RequestPaymentsRequest(IReadOnlyList<Guid> ReservationIds);

/// <summary>Esito per prenotazione.</summary>
/// <param name="Outcome">
/// <c>captured</c> (incassato l'importo bloccato), <c>charged</c> (addebitata la carta salvata), <c>link_sent</c> (la banca
/// chiede la conferma del cliente: mandato un link di pagamento), <c>not_available</c> (nessuna carta a garanzia),
/// <c>failed</c> (carta rifiutata).
/// </param>
public sealed record RequestPaymentResultDto(Guid ReservationId, string Outcome, decimal Amount, Guid? LinkId, string? FailureCode);

// ----- Carte salvate del cliente -----

public sealed record SavedCardDto(string Id, string? Brand, string? Last4, int ExpMonth, int ExpYear);

// ----- Riepilogo delle commissioni (systemadmin) -----

/// <summary>Campi ordinabili e filtrabili del riepilogo delle commissioni.</summary>
public static class CommissionTableFields
{
	public const string PaidAt = "paidAt";
	public const string Amount = "amount";
	public const string Total = "total";
	public const string Commission = "commission";
	public const string StayFrom = "stayFrom";
	public const string Channel = "channel";
	public const string PropertyName = "propertyName";
	public const string CustomerName = "customerName";

	/// <summary>Filtri: stabilimenti (id), giorni del pagamento (<c>yyyy-MM-dd</c>), intervallo del totale.</summary>
	public const string PropertyId = "propertyId";
	public const string DateFrom = "dateFrom";
	public const string DateTo = "dateTo";
	public const string TotalMin = "totalMin";
	public const string TotalMax = "totalMax";

	public static readonly string[] Sortable = [PaidAt, Amount, Total, Commission, StayFrom, Channel, PropertyName, CustomerName];
	public static readonly string[] Filters = [PropertyId, Channel, DateFrom, DateTo, TotalMin, TotalMax];
}

/// <summary>Una riga per pagamento online riuscito.</summary>
/// <param name="Amount">Totale senza commissione (parte dello stabilimento).</param>
/// <param name="Total">Totale pagato dal cliente, commissione compresa.</param>
/// <param name="Channel"><c>beach_site</c>, <c>beach_iframe</c>, <c>services_site</c>, <c>services_iframe</c>, <c>payment_link</c>.</param>
public sealed record CommissionRowDto(
	Guid Id, string? CustomerName, DateTime? PaidAt, DateOnly? StayFrom, DateOnly? StayTo, decimal Amount, decimal Total, decimal Commission,
	Guid PropertyId, string? PropertyName, string? PropertyCity, string Channel, string? BookingNumber, decimal Refunded);

public sealed record CommissionTotalsDto(int Count, decimal Amount, decimal Total, decimal Commission);

public sealed record CommissionPageDto(int Total, IReadOnlyList<CommissionRowDto> Rows, CommissionTotalsDto Totals);
