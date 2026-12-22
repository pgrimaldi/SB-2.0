using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Module.Notification.Infrastructure.Outbound;
using Shared.Contracts.Notification;

namespace Module.Notification.Infrastructure.ExternalApi;

/// <summary>Sezione <c>Notification:Smtp</c>; la password arriva dal secret manager.</summary>
public sealed class SmtpOptions
{
	public const string Section = "Notification:Smtp";

	/// <summary>Vuoto = nessun invio: l'email finisce solo nel log (sviluppo).</summary>
	public string? Host { get; set; }
	public int Port { get; set; } = 587;
	public bool EnableSsl { get; set; } = true;
	public string? Username { get; set; }
	public string? Password { get; set; }
	public string FromAddress { get; set; } = "noreply@summerbooking.it";
	public string FromName { get; set; } = "Summer Booking";
}

/// <summary>
/// Invio minimo delle email di servizio, con testi fissi in italiano e inglese: l'italiano va solo a chi ha scelto
/// l'italiano, ogni altra lingua riceve l'inglese, che capisce più gente. Sarà sostituito dal motore di template di
/// Notification (PROMEMORIA-85-5).
/// </summary>
public sealed class SmtpTransactionalEmailSender : ITransactionalEmailSender
{
	private readonly SmtpOptions _options;
	private readonly OutboundGuard _guard;
	private readonly ILogger<SmtpTransactionalEmailSender> _logger;

	public SmtpTransactionalEmailSender(IOptions<SmtpOptions> options, OutboundGuard guard, ILogger<SmtpTransactionalEmailSender> logger)
	{
		_options = options.Value;
		_guard = guard;
		_logger = logger;
	}

	public async Task SendAsync(TransactionalEmail email, CancellationToken ct = default)
	{
		var (subject, body) = Render(email);

		if (!_guard.Allows(email.ToEmail))
		{
			// Mai il corpo nel log: contiene codici e link monouso.
			_logger.LogWarning("Email {Kind} soppressa (Notification:Outbound:Mode={Mode})", email.Kind, _guard.Mode);
			return;
		}

		if (string.IsNullOrEmpty(_options.Host))
		{
			// Mai il corpo nel log: contiene codici e link monouso.
			_logger.LogWarning("SMTP non configurato: email {Kind} a {To} non inviata", email.Kind, email.ToEmail);
			return;
		}

		using var message = new MailMessage(new MailAddress(_options.FromAddress, _options.FromName), new MailAddress(email.ToEmail))
		{
			Subject = subject,
			Body = body,
			IsBodyHtml = false,
		};
		using var client = new SmtpClient(_options.Host, _options.Port) { EnableSsl = _options.EnableSsl };
		if (!string.IsNullOrEmpty(_options.Username))
			client.Credentials = new NetworkCredential(_options.Username, _options.Password);

		await client.SendMailAsync(message, ct);
		_logger.LogInformation("Email {Kind} inviata a {To}", email.Kind, email.ToEmail);
	}

	public async Task<bool> TrySendAsync(TransactionalEmail email, CancellationToken ct = default)
	{
		try
		{
			await SendAsync(email, ct);
			return true;
		}
		catch (Exception ex) when (ex is not OperationCanceledException)
		{
			// Mai il corpo nel log: solo tipo, destinatario e l'errore del server di posta.
			_logger.LogError(ex, "Email {Kind} a {To} non inviata", email.Kind, email.ToEmail);
			return false;
		}
	}

	// Un nome può arrivare da chi si registra con l'email di un altro: un segnaposto non deve poter aggiungere righe o
	// paragrafi al testo ufficiale. I link generati dal sistema sono più lunghi dei testi e hanno un tetto proprio.
	private const int MaxPlaceholderLength = 120;
	private const int MaxUrlPlaceholderLength = 2048;

	/// <summary>Valore su una sola riga: via i caratteri di controllo e i separatori di riga, spazi compressi, lunghezza limitata.</summary>
	private static string Placeholder(string key, string value)
	{
		var max = key.EndsWith("Url", StringComparison.Ordinal) ? MaxUrlPlaceholderLength : MaxPlaceholderLength;
		var text = new System.Text.StringBuilder(Math.Min(value.Length, max));
		var pendingSpace = false;
		foreach (var c in value)
		{
			if (char.IsControl(c) || char.IsWhiteSpace(c) || char.GetUnicodeCategory(c) is System.Globalization.UnicodeCategory.LineSeparator
				or System.Globalization.UnicodeCategory.ParagraphSeparator or System.Globalization.UnicodeCategory.Format)
			{
				pendingSpace = text.Length > 0;
				continue;
			}
			if (pendingSpace)
			{
				text.Append(' ');
				pendingSpace = false;
			}
			text.Append(c);
			if (text.Length >= max)
				break;
		}
		return text.Length > max ? text.ToString(0, max) : text.ToString();
	}

	private static (string Subject, string Body) Render(TransactionalEmail email)
	{
		var en = email.Language != "it";
		string V(string key) => email.Values.TryGetValue(key, out var value) ? Placeholder(key, value) : string.Empty;
		string Pay(string label) => V("paymentUrl") is { Length: > 0 } url ? label + url : string.Empty;
		// Saluto senza nome quando l'account non ne ha uno, invece di «Ciao ,».
		string Hello(string word) => V("firstName") is { Length: > 0 } name ? $"{word} {name}," : $"{word},";
		// link di pagamento che, scaduto, annulla la prenotazione
		string Cancels(bool english) => V("cancelsReservation") != "true" ? string.Empty
			: english ? "\n\nIf you do not pay in time, the booking will be cancelled." : "\n\nSe non paghi in tempo, la prenotazione sarà annullata.";

		// ultimo giorno di validità di uno sconto, se ne ha uno
		string Until(bool english) => V("expiresAt") is not { Length: > 0 } day ? string.Empty
			: english ? $", for bookings with days up to {day}" : $", per prenotazioni con i giorni fino al {day}";

		return email.Kind switch
		{
			TransactionalEmailKind.PasswordReset => en
				? ("Reset your password", $"To choose a new password open this link within {V("minutes")} minutes:\n\n{V("resetUrl")}\n\nIf you did not ask for it, ignore this email.")
				: ("Reimposta la password", $"Per scegliere una nuova password apri questo link entro {V("minutes")} minuti:\n\n{V("resetUrl")}\n\nSe non l'hai chiesto tu, ignora questa email."),
			TransactionalEmailKind.SecondFactorCode => en
				? ("Your access code", $"Your access code is {V("code")}. It expires in {V("minutes")} minutes.")
				: ("Il tuo codice di accesso", $"Il tuo codice di accesso è {V("code")}. Scade tra {V("minutes")} minuti."),
			TransactionalEmailKind.EmailVerification => en
				? ("Confirm your email", $"Hi {V("firstName")},\n\nto confirm that this address is yours open this link within {V("hours")} hours:\n\n{V("verifyUrl")}\n\nUntil then the bookings made at the beach clubs with this email do not appear in your account. If you did not create a Summer Booking account, ignore this email.")
				: ("Conferma la tua email", $"Ciao {V("firstName")},\n\nper confermare che questo indirizzo è tuo apri questo link entro {V("hours")} ore:\n\n{V("verifyUrl")}\n\nFino ad allora le prenotazioni fatte negli stabilimenti con questa email non compaiono nel tuo account. Se non hai creato un account Summer Booking, ignora questa email."),
			TransactionalEmailKind.LoginMethodLinked => en
				? ($"Sign-in with {V("provider")} linked", $"Hi {V("firstName")},\n\nsign-in with {V("provider")} has been linked to your Summer Booking account. If it was not you, change your password and contact us.")
				: ($"Accesso con {V("provider")} collegato", $"Ciao {V("firstName")},\n\nal tuo account Summer Booking è stato collegato l'accesso con {V("provider")}. Se non sei stato tu, cambia la password e scrivici."),
			TransactionalEmailKind.Welcome => en
				? ("Welcome to Summer Booking", $"Hi {V("firstName")},\n\nyour Summer Booking account is ready.")
				: ("Benvenuto su Summer Booking", $"Ciao {V("firstName")},\n\nil tuo account Summer Booking è pronto."),
			TransactionalEmailKind.BookingConfirmed => en
				? ($"Booking confirmed - {V("propertyName")}", $"Your booking {V("bookingNumber")} at {V("propertyName")} ({V("dates")}) is confirmed.\n\nBooking code: {V("reservationCode")}\nTotal: {V("amount")} EUR{Pay("\n\nPay here: ")}")
				: ($"Prenotazione confermata - {V("propertyName")}", $"La tua prenotazione {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}) è confermata.\n\nCodice prenotazione: {V("reservationCode")}\nTotale: {V("amount")} EUR{Pay("\n\nPaga qui: ")}"),
			TransactionalEmailKind.BookingRequestReceived => en
				? ($"Booking request received - {V("propertyName")}", $"We have received your request {V("bookingNumber")} at {V("propertyName")} ({V("dates")}). The beach club will confirm it by {V("expiresAt")}.\n\nBooking code: {V("reservationCode")}")
				: ($"Richiesta di prenotazione ricevuta - {V("propertyName")}", $"Abbiamo ricevuto la tua richiesta {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}). Lo stabilimento la confermerà entro {V("expiresAt")}.\n\nCodice prenotazione: {V("reservationCode")}"),
			TransactionalEmailKind.BookingRejected => en
				? ($"Booking request declined - {V("propertyName")}", $"{V("propertyName")} could not accept your request {V("bookingNumber")} ({V("dates")}).")
				: ($"Richiesta di prenotazione non accettata - {V("propertyName")}", $"{V("propertyName")} non ha potuto accettare la tua richiesta {V("bookingNumber")} ({V("dates")})."),
			TransactionalEmailKind.BookingExpired => en
				? ($"Booking request expired - {V("propertyName")}", $"Your request {V("bookingNumber")} at {V("propertyName")} ({V("dates")}) was not confirmed in time and has expired.")
				: ($"Richiesta di prenotazione scaduta - {V("propertyName")}", $"La tua richiesta {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}) non è stata confermata in tempo ed è scaduta."),
			TransactionalEmailKind.BookingCancelled => en
				? ($"Booking cancelled - {V("propertyName")}", $"Your booking {V("bookingNumber")} at {V("propertyName")} ({V("dates")}) has been cancelled. Refund: {V("amount")} EUR.")
				: ($"Prenotazione annullata - {V("propertyName")}", $"La tua prenotazione {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}) è stata annullata. Rimborso: {V("amount")} EUR."),
			TransactionalEmailKind.BookingPaymentRefunded => en
				? ($"Payment refunded - {V("propertyName")}", $"Your payment for {V("bookingNumber")} at {V("propertyName")} arrived when the spot was no longer available: we refund {V("amount")} EUR in full.")
				: ($"Pagamento rimborsato - {V("propertyName")}", $"Il tuo pagamento per {V("bookingNumber")} presso {V("propertyName")} è arrivato quando la postazione non era più libera: ti rimborsiamo {V("amount")} EUR per intero."),
			TransactionalEmailKind.EmailChangeCode => en
				? ("Confirm your new email address", $"{Hello("Hi")}\n\nto use this address for your Summer Booking account enter the code {V("code")}. It is valid for {V("minutes")} minutes.\n\nIf you did not ask for it, ignore this email: the address of the account does not change.")
				: ("Conferma il nuovo indirizzo email", $"{Hello("Ciao")}\n\nper usare questo indirizzo nel tuo account Summer Booking inserisci il codice {V("code")}. Vale {V("minutes")} minuti.\n\nSe non l'hai chiesto tu, ignora questa email: l'indirizzo dell'account non cambia."),
			TransactionalEmailKind.EmailChanged => en
				? ("The email of your account has changed", $"{Hello("Hi")}\n\non {V("changedAt")} (Italian time) the email of your Summer Booking account was changed to {V("newEmailMasked")}. From now on the messages of the account go there and this address no longer works to sign in.\n\nIf it was not you, contact Summer Booking support right away.")
				: ("L'email del tuo account è cambiata", $"{Hello("Ciao")}\n\nil {V("changedAt")} (ora italiana) l'email del tuo account Summer Booking è stata cambiata in {V("newEmailMasked")}. Da ora i messaggi dell'account arrivano lì e questo indirizzo non serve più per accedere.\n\nSe non sei stato tu, scrivi subito all'assistenza di Summer Booking."),
			TransactionalEmailKind.TwoFactorDisabled => en
				? ("Two-step verification turned off", $"{Hello("Hi")}\n\non {V("changedAt")} (Italian time) two-step verification was turned off for your Summer Booking account.\n\nIf it was not you, choose a new password with \"Forgot password?\" on the sign-in page and contact Summer Booking support.")
				: ("Verifica in due passaggi spenta", $"{Hello("Ciao")}\n\nil {V("changedAt")} (ora italiana) è stata spenta la verifica in due passaggi del tuo account Summer Booking.\n\nSe non sei stato tu, scegli una nuova password con «Password dimenticata?» nella pagina di accesso e scrivi all'assistenza di Summer Booking."),
			TransactionalEmailKind.PasswordChanged => en
				? ("Your password has been changed", $"{Hello("Hi")}\n\non {V("changedAt")} (Italian time) the password of your Summer Booking account was changed and the other open sessions were closed.\n\nIf it was not you, choose a new password with \"Forgot password?\" on the sign-in page and contact Summer Booking support.")
				: ("La password è stata cambiata", $"{Hello("Ciao")}\n\nil {V("changedAt")} (ora italiana) la password del tuo account Summer Booking è stata cambiata e le altre sessioni aperte sono state chiuse.\n\nSe non sei stato tu, scegli una nuova password con «Password dimenticata?» nella pagina di accesso e scrivi all'assistenza di Summer Booking."),
			TransactionalEmailKind.PrepaidCard => en
				? ($"Your prepaid card - {V("propertyName")}", $"{Hello("Hi")}\n\nhere is your prepaid card of {V("propertyName")}.\n\nCard number: {V("cardNumber")}\nCredit: {V("amount")} EUR\n\nShow the number at the beach club, or use it online together with this email address.")
				: ($"La tua tessera prepagata - {V("propertyName")}", $"{Hello("Ciao")}\n\necco la tua tessera prepagata di {V("propertyName")}.\n\nNumero della tessera: {V("cardNumber")}\nCredito: {V("amount")} EUR\n\nMostra il numero allo stabilimento, oppure usalo online insieme a questo indirizzo email."),
			TransactionalEmailKind.PaymentLink => en
				? ($"Payment request - {V("propertyName")}", $"{Hello("Hi")}\n\n{V("propertyName")} asks you to pay {V("amount")} EUR for the booking {V("bookingNumber")} ({V("dates")}).\n\nPay by {V("expiresAt")} (Italian time) here: {V("paymentUrl")}{Cancels(true)}")
				: ($"Richiesta di pagamento - {V("propertyName")}", $"{Hello("Ciao")}\n\n{V("propertyName")} ti chiede di pagare {V("amount")} EUR per la prenotazione {V("bookingNumber")} ({V("dates")}).\n\nPaga entro le {V("expiresAt")} (ora italiana) qui: {V("paymentUrl")}{Cancels(false)}"),
			TransactionalEmailKind.PaymentLinkReminder => en
				? ($"Reminder: payment request - {V("propertyName")}", $"{Hello("Hi")}\n\nthe payment of {V("amount")} EUR for the booking {V("bookingNumber")} at {V("propertyName")} expires at {V("expiresAt")} (Italian time).\n\nPay here: {V("paymentUrl")}{Cancels(true)}")
				: ($"Promemoria: richiesta di pagamento - {V("propertyName")}", $"{Hello("Ciao")}\n\nil pagamento di {V("amount")} EUR per la prenotazione {V("bookingNumber")} presso {V("propertyName")} scade alle {V("expiresAt")} (ora italiana).\n\nPaga qui: {V("paymentUrl")}{Cancels(false)}"),
			TransactionalEmailKind.PaymentLinkExpired => en
				? ($"Payment request expired - {V("propertyName")}", $"{Hello("Hi")}\n\nthe payment request of {V("amount")} EUR for the booking {V("bookingNumber")} at {V("propertyName")} has expired." + (V("cancelsReservation") == "true" ? " The booking has been cancelled." : " For information contact the beach club."))
				: ($"Richiesta di pagamento scaduta - {V("propertyName")}", $"{Hello("Ciao")}\n\nla richiesta di pagamento di {V("amount")} EUR per la prenotazione {V("bookingNumber")} presso {V("propertyName")} è scaduta." + (V("cancelsReservation") == "true" ? " La prenotazione è stata annullata." : " Per informazioni contatta lo stabilimento.")),
			TransactionalEmailKind.GuaranteeCardDeclined => en
				? ($"Guarantee card declined - {V("propertyName")}", $"{Hello("Hi")}\n\nyour bank declined the guarantee of {V("amount")} EUR for the booking {V("bookingNumber")} at {V("propertyName")} ({V("dates")}). Nothing has been charged.\n\nGive another card by {V("expiresAt")} (Italian time) here, otherwise the booking will be cancelled: {V("paymentUrl")}")
				: ($"Carta a garanzia rifiutata - {V("propertyName")}", $"{Hello("Ciao")}\n\nla tua banca ha rifiutato la garanzia di {V("amount")} EUR per la prenotazione {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}). Non ti è stato addebitato niente.\n\nDai un'altra carta entro le {V("expiresAt")} (ora italiana) qui, altrimenti la prenotazione sarà annullata: {V("paymentUrl")}"),
			TransactionalEmailKind.CancellationVoucher => en
				? ($"Your voucher - {V("propertyName")}", $"{Hello("Hi")}\n\nyour booking {V("bookingNumber")} at {V("propertyName")} ({V("dates")}) has been cancelled. Instead of a refund the beach club gives you a voucher of {V("amount")} EUR.\n\nVoucher code: {V("code")}\n\nYou can use it once, at the beach club or online, for bookings with days up to {V("expiresAt")}.")
				: ($"Il tuo voucher - {V("propertyName")}", $"{Hello("Ciao")}\n\nla tua prenotazione {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}) è stata annullata. Al posto del rimborso lo stabilimento ti dà un voucher di {V("amount")} EUR.\n\nCodice del voucher: {V("code")}\n\nPuoi usarlo una volta, allo stabilimento o online, per prenotazioni con i giorni fino al {V("expiresAt")}."),
			TransactionalEmailKind.CancellationDiscountCode => en
				? ($"Your discount code - {V("propertyName")}", $"{Hello("Hi")}\n\nyour booking {V("bookingNumber")} at {V("propertyName")} ({V("dates")}) has been cancelled. Instead of a refund the beach club gives you a discount of {V("discountValue")}.\n\nDiscount code: {V("code")}\n\nYou can use it at the beach club or online{Until(true)}.")
				: ($"Il tuo codice sconto - {V("propertyName")}", $"{Hello("Ciao")}\n\nla tua prenotazione {V("bookingNumber")} presso {V("propertyName")} ({V("dates")}) è stata annullata. Al posto del rimborso lo stabilimento ti dà uno sconto di {V("discountValue")}.\n\nCodice sconto: {V("code")}\n\nPuoi usarlo allo stabilimento o online{Until(false)}."),
			_ => throw new ArgumentOutOfRangeException(nameof(email), email.Kind, null),
		};
	}
}
