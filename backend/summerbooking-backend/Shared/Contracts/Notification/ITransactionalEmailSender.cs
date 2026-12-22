namespace Shared.Contracts.Notification;

public enum TransactionalEmailKind
{
	PasswordReset = 0,
	SecondFactorCode = 1,
	Welcome = 2,
	/// <summary>Prenotazione online confermata (anche quella che non chiede conferma), con il codice prenotazione.</summary>
	BookingConfirmed = 3,
	/// <summary>Richiesta online ricevuta: lo stabilimento deve confermarla entro la scadenza.</summary>
	BookingRequestReceived = 4,
	/// <summary>Richiesta online rifiutata dallo stabilimento.</summary>
	BookingRejected = 5,
	/// <summary>Richiesta online scaduta senza conferma.</summary>
	BookingExpired = 6,
	/// <summary>Prenotazione annullata dal cliente, con il rimborso.</summary>
	BookingCancelled = 7,
	/// <summary>Pagamento arrivato quando la postazione era già stata presa: rimborso totale.</summary>
	BookingPaymentRefunded = 8,
	/// <summary>Link per confermare che l'indirizzo dell'account appartiene a chi l'ha registrato.</summary>
	EmailVerification = 9,
	/// <summary>A un account esistente è stato collegato l'accesso con Google, Apple o Facebook.</summary>
	LoginMethodLinked = 10,
	/// <summary>Codice mandato al nuovo indirizzo per confermare il cambio dell'email dell'account.</summary>
	EmailChangeCode = 11,
	/// <summary>Avviso al vecchio indirizzo: l'email dell'account è cambiata (il nuovo indirizzo arriva mascherato).</summary>
	EmailChanged = 12,
	/// <summary>Avviso: la verifica in due passaggi dell'account è stata spenta.</summary>
	TwoFactorDisabled = 13,
	/// <summary>Avviso: la password dell'account è stata cambiata e le altre sessioni sono state chiuse.</summary>
	PasswordChanged = 14,

	/// <summary>Tessera prepagata mandata al cliente dal gestionale: numero, stabilimento e credito.</summary>
	PrepaidCard = 15,

	/// <summary>Link di pagamento mandato dal gestore: stabilimento, prenotazione, importo, scadenza e indirizzo per pagare.</summary>
	PaymentLink = 16,

	/// <summary>Promemoria del link di pagamento ancora da pagare, poco prima della scadenza.</summary>
	PaymentLinkReminder = 17,

	/// <summary>Link di pagamento scaduto; se il gestore l'aveva chiesto, la prenotazione è annullata.</summary>
	PaymentLinkExpired = 18,

	/// <summary>
	/// La banca ha rifiutato il blocco della carta a garanzia: indirizzo per dare un'altra carta entro la scadenza, poi la
	/// prenotazione si annulla.
	/// </summary>
	GuaranteeCardDeclined = 19,

	/// <summary>Prenotazione eliminata dal gestore con un voucher al posto del rimborso: codice, importo e validità.</summary>
	CancellationVoucher = 20,

	/// <summary>
	/// Prenotazione eliminata dal gestore con uno sconto esistente al posto del rimborso: codice, valore dello sconto e, se c'è,
	/// l'ultimo giorno di validità.
	/// </summary>
	CancellationDiscountCode = 21,
}

/// <summary>Nomi dei segnaposto dei modelli di email, condivisi fra chi invia e i modelli.</summary>
public static class EmailPlaceholders
{
	public const string FirstName = "firstName";
	public const string Code = "code";
	public const string Minutes = "minutes";
	public const string Hours = "hours";
	public const string ResetUrl = "resetUrl";
	public const string VerifyUrl = "verifyUrl";
	/// <summary>Nome del provider social (Google, Apple, Facebook).</summary>
	public const string Provider = "provider";
	public const string LoginUrl = "loginUrl";
	public const string PropertyName = "propertyName";
	public const string BookingNumber = "bookingNumber";
	public const string ReservationCode = "reservationCode";
	public const string Dates = "dates";
	public const string Amount = "amount";
	public const string ExpiresAt = "expiresAt";
	public const string PaymentUrl = "paymentUrl";
	/// <summary>Nuovo indirizzo dell'account, già mascherato da chi invia.</summary>
	public const string NewEmailMasked = "newEmailMasked";
	/// <summary>Data e ora del cambio, già formattate da chi invia.</summary>
	public const string ChangedAt = "changedAt";

	/// <summary>Numero della tessera prepagata.</summary>
	public const string CardNumber = "cardNumber";

	/// <summary>Valore di uno sconto già formattato da chi invia (per esempio «10%» o «15,00 EUR»).</summary>
	public const string DiscountValue = "discountValue";

	/// <summary>«true» se con la scadenza del link la prenotazione si annulla.</summary>
	public const string CancelsReservation = "cancelsReservation";
}

/// <summary>
/// Email di servizio. <see cref="Values"/> sono i segnaposto del modello (<see cref="EmailPlaceholders"/>);
/// <see cref="Language"/> è il codice di una lingua gestita (<c>Shared.Localization.SupportedLanguages</c>).
/// </summary>
public sealed record TransactionalEmail(
	TransactionalEmailKind Kind,
	string ToEmail,
	string Language,
	IReadOnlyDictionary<string, string> Values);

/// <summary>Invio di email di servizio, implementato da Module.Notification.</summary>
public interface ITransactionalEmailSender
{
	/// <summary>
	/// Invio di un messaggio senza il quale l'operazione non ha senso (un codice da digitare, un link da aprire): un errore
	/// arriva a chi chiama.
	/// </summary>
	Task SendAsync(TransactionalEmail email, CancellationToken ct = default);

	/// <summary>
	/// Invio di un avviso che parte dopo un salvataggio già fatto: un errore finisce nel log, senza il corpo, e non cambia la
	/// risposta già decisa.
	/// </summary>
	/// <returns>False se l'invio non è riuscito.</returns>
	Task<bool> TrySendAsync(TransactionalEmail email, CancellationToken ct = default);
}
