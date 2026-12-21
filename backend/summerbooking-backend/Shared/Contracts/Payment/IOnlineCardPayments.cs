namespace Shared.Contracts.Payment;

/// <summary>Perché il cliente paga online una prenotazione (codici di <see cref="OnlineCheckoutPurposes"/>).</summary>
public static class OnlineCheckoutPurposes
{
	/// <summary>Tutto l'importo, incassato subito.</summary>
	public const string Pay = "pay";

	/// <summary>Acconto, incassato subito.</summary>
	public const string Deposit = "deposit";

	/// <summary>Prenotazione da confermare: importo bloccato sulla carta, incassato quando il gestore conferma.</summary>
	public const string Hold = "hold";

	/// <summary>Carta a garanzia («Paga in struttura» con carta): carta salvata, importo bloccato poco prima dell'arrivo.</summary>
	public const string Guarantee = "guarantee";

	/// <summary>
	/// Solo la carta per la caparra dei tavoli (nessun altro importo da pagare online): carta salvata, caparra bloccata
	/// qualche giorno prima del tavolo.
	/// </summary>
	public const string TableDeposit = "table_deposit";
}

/// <summary>
/// Caparra di un tavolo prenotato online: si blocca sulla carta salvata qualche giorno prima del tavolo e si libera a fine
/// giornata se il gestore non la trattiene.
/// </summary>
/// <param name="TableLineId">Riga del tavolo nella prenotazione.</param>
public sealed record OnlineTableDeposit(Guid TableLineId, DateOnly Date, TimeOnly SlotStart, decimal Amount, string TableName);

/// <summary>Che cosa apre il front con Stripe.js (codici di <see cref="OnlineCheckout.IntentKind"/>).</summary>
public static class OnlineIntentKinds
{
	/// <summary>Pagamento o blocco dell'importo: <c>stripe.confirmPayment</c>.</summary>
	public const string Payment = "payment";

	/// <summary>Solo salvataggio della carta: <c>stripe.confirmSetup</c>.</summary>
	public const string Setup = "setup";
}

/// <summary>Da dove arriva la prenotazione, per la commissione di Summer Booking (codici di <see cref="OnlineChannels"/>).</summary>
public static class OnlineChannels
{
	/// <summary>Sito di Summer Booking (anche l'app).</summary>
	public const string Site = "site";

	/// <summary>Riquadro (iframe) sul sito dello stabilimento.</summary>
	public const string Iframe = "iframe";

	public static readonly IReadOnlySet<string> All = new HashSet<string> { Site, Iframe };
}

/// <summary>Pagamento online di una prenotazione fatta dal sito.</summary>
/// <param name="Amount">Importo della prenotazione da pagare (totale o acconto), senza la commissione di Summer Booking.</param>
/// <param name="ExpiresAt">Oltre questo momento il pagamento non vale più (le postazioni si liberano).</param>
/// <param name="Language">Lingua della pagina di pagamento (codice di due lettere).</param>
/// <param name="Purpose">Codice di <see cref="OnlineCheckoutPurposes"/>.</param>
/// <param name="Channel">Codice di <see cref="OnlineChannels"/>, come lo dichiara il front (la pagina del riquadro manda <c>iframe</c>).</param>
/// <param name="ServicesOnly">Prenotazione di soli servizi (canali della commissione dei servizi).</param>
/// <param name="CustomerAccountId">Account del cliente registrato: può usare o salvare una carta.</param>
/// <param name="SavedCardId">Carta salvata scelta dal cliente registrato.</param>
/// <param name="SaveCard">Il cliente registrato vuole salvare la carta.</param>
/// <param name="TableDeposits">
/// Caparre dei tavoli: la carta usata per il pagamento (o salvata apposta con <see cref="OnlineCheckoutPurposes.TableDeposit"/>)
/// resta per bloccarle.
/// </param>
public sealed record OnlineCheckoutRequest(
	Guid PropertyId, Guid ReservationId, string BookingNumber, decimal Amount, string Currency, DateTime? ExpiresAt,
	string? CustomerEmail, string Language, string Purpose = OnlineCheckoutPurposes.Pay, string Channel = OnlineChannels.Site,
	bool ServicesOnly = false, Guid? CustomerId = null, string? CustomerName = null, Guid? CustomerAccountId = null, string? SavedCardId = null,
	bool SaveCard = false, DateOnly? StayFrom = null, DateOnly? StayTo = null, string? SpotLabels = null, IReadOnlyList<OnlineTableDeposit>? TableDeposits = null);

/// <summary>
/// Pagamento aperto sul circuito. Il front usa <c>ClientSecret</c> con il Payment Element di Stripe (sul conto
/// <c>StripeAccount</c> quando non è null) oppure porta il cliente su <c>RedirectUrl</c> (link di pagamento).
/// </summary>
/// <param name="SessionId">Id del pagamento per le chiamate successive (avvio, stato).</param>
/// <param name="IntentKind"><c>payment</c> (pagamento o blocco) oppure <c>setup</c> (solo salvataggio della carta).</param>
/// <param name="Commission">Commissione di Summer Booking pagata dal cliente in aggiunta all'importo.</param>
/// <param name="Total">Importo più commissione: quanto paga il cliente.</param>
/// <param name="Methods">Metodi online offerti (codici <c>card</c>, <c>apple_pay</c>, <c>google_pay</c>, <c>paypal</c>, <c>klarna</c>, <c>satispay</c>).</param>
public sealed record OnlineCheckout(
	string Provider, string SessionId, string? RedirectUrl, string? ClientSecret, DateTime? ExpiresAt, string IntentKind = OnlineIntentKinds.Payment,
	decimal Commission = 0, decimal Total = 0, string? StripeAccount = null, IReadOnlyList<string>? Methods = null);

/// <summary>
/// Pagamenti online delle prenotazioni (Stripe): lo implementa Payment, lo chiama Booking. L'esito arriva a Booking con
/// <c>IOnlineBookingPayments</c>.
/// </summary>
public interface IOnlineCardPayments
{
	/// <summary>Lo stabilimento ha un conto Stripe collegato che può incassare.</summary>
	Task<bool> IsAvailableAsync(Guid propertyId, CancellationToken ct = default);

	/// <summary>Apre il pagamento subito dopo la prenotazione; null = pagamento online non attivo per lo stabilimento.</summary>
	Task<OnlineCheckout?> StartCheckoutAsync(OnlineCheckoutRequest request, CancellationToken ct = default);

	/// <summary>
	/// Richiesta di pagamento dopo la conferma del gestore, per chi non aveva bloccato l'importo: un link di pagamento da
	/// mandare al cliente; null = non attivo.
	/// </summary>
	Task<OnlineCheckout?> RequestPaymentAsync(OnlineCheckoutRequest request, CancellationToken ct = default);

	/// <summary>
	/// Conferma del gestore di una prenotazione con l'importo bloccato alla richiesta: lo incassa. Null se non c'era nessun
	/// blocco da incassare.
	/// </summary>
	Task<decimal?> CaptureAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);

	/// <summary>
	/// La prenotazione è stata annullata, rifiutata o è scaduta: si chiudono i pagamenti aperti, si liberano gli importi
	/// bloccati e si annullano i link di pagamento in attesa.
	/// </summary>
	Task CancelCheckoutAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default);
}
