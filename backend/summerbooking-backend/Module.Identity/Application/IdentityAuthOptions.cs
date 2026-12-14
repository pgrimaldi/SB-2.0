namespace Module.Identity.Application;

/// <summary>
/// Parametri di autenticazione, sezione <c>Auth</c> della configurazione: mai costanti nel codice.
/// </summary>
public sealed class IdentityAuthOptions
{
	public const string Section = "Auth";

	public int AccessTokenMinutes { get; set; } = 10080;
	public int RefreshTokenDays { get; set; } = 30;
	public int RefreshTokenRememberMeDays { get; set; } = 90;
	public int ExternalTokenMinutes { get; set; } = 60;
	/// <summary>Durata del token emesso da <c>auth/signinApi</c> (OfSale, Transactions).</summary>
	public int SignedPartnerTokenHours { get; set; } = 24;
	/// <summary>Durata del token TeamSystem.</summary>
	public int TeamSystemTokenDays { get; set; } = 7;
	public int OtpChallengeMinutes { get; set; } = 10;
	public int OtpDigits { get; set; } = 6;
	public short OtpMaxAttempts { get; set; } = 5;
	/// <summary>Finestra su cui si contano le sfide del secondo fattore e i codici errati di un account.</summary>
	public int OtpWindowMinutes { get; set; } = 60;
	/// <summary>Sfide del secondo fattore ammesse nella finestra, oltre le quali l'account è bloccato per l'OTP.</summary>
	public int OtpMaxChallengesPerWindow { get; set; } = 10;
	/// <summary>Codici errati ammessi nella finestra, sommando tutte le sfide dell'account.</summary>
	public int OtpMaxFailuresPerWindow { get; set; } = 10;
	public int OtpLockoutMinutes { get; set; } = 30;
	public int PasswordResetMinutes { get; set; } = 60;
	/// <summary>Validità del link di verifica dell'email.</summary>
	public int EmailVerificationHours { get; set; } = 48;
	/// <summary>Link di verifica che un account può farsi inviare nella finestra <see cref="EmailVerificationWindowMinutes"/>.</summary>
	public int EmailVerificationMaxPerWindow { get; set; } = 5;
	public int EmailVerificationWindowMinutes { get; set; } = 60;
	/// <summary>
	/// Codici per il cambio dell'email che un account può farsi mandare nella finestra <see cref="EmailChangeWindowMinutes"/>:
	/// il codice va a un indirizzo scelto da chi lo chiede, che non deve poterlo riempire di email.
	/// </summary>
	public int EmailChangeMaxPerWindow { get; set; } = 5;
	public int EmailChangeWindowMinutes { get; set; } = 60;
	/// <summary>Richieste di reset password ammesse per email nella finestra <see cref="LockoutMinutes"/>.</summary>
	public int LockoutThreshold { get; set; } = 5;
	public int LockoutMinutes { get; set; } = 15;
	/// <summary>
	/// Password errate ammesse senza attesa per la coppia utente+IP; dopo, ogni tentativo impone un'attesa che raddoppia
	/// fino a <see cref="LoginDelayMaxSeconds"/>. Il conteggio riparte quando non ci sono errori per <see cref="LoginWindowMinutes"/>.
	/// Gli stessi valori regolano, su un contatore separato per account, la password attuale chiesta dall'area personale.
	/// </summary>
	public int LoginFreeAttempts { get; set; } = 5;
	public int LoginWindowMinutes { get; set; } = 15;
	public int LoginDelayBaseSeconds { get; set; } = 2;
	public int LoginDelayMaxSeconds { get; set; } = 300;
	/// <summary>
	/// Tetto per utente da qualunque IP, contro i tentativi distribuiti: molto più alto di quello per IP e con un'attesa
	/// massima breve, così chi attacca da fuori non tiene il titolare fuori dal gestionale.
	/// </summary>
	public int LoginUserFreeAttempts { get; set; } = 50;
	public int LoginUserWindowMinutes { get; set; } = 60;
	public int LoginUserDelayMaxSeconds { get; set; } = 60;
	/// <summary>Fallimenti consecutivi di un client partner nella finestra, oltre i quali il client è sospeso.</summary>
	public int PartnerFailureThreshold { get; set; } = 10;
	public int PartnerFailureWindowMinutes { get; set; } = 15;
	public int PartnerLockoutMinutes { get; set; } = 15;
	/// <summary>
	/// Per quanto si riusa lo stato dell'account (ruolo, stabilimento, revoca) letto per validare un access token. Le modifiche
	/// fatte da questa istanza lo aggiornano subito; il valore copre le altre istanze.
	/// </summary>
	public int AccessTokenCheckSeconds { get; set; } = 30;
	public int ImpersonationTicketSeconds { get; set; } = 60;
	public int ImpersonationSessionMinutes { get; set; } = 60;
	/// <summary>
	/// Tolleranza sul timestamp (Unix in millisecondi) della firma HMAC dei partner, contro il replay.
	/// 0 disattiva il controllo.
	/// </summary>
	public int PartnerSignatureToleranceSeconds { get; set; } = 300;
	/// <summary>Versione corrente del testo di privacy e termini accettato alla registrazione.</summary>
	public string TermsVersion { get; set; } = "2026-01";
	/// <summary>Origini ammesse su refresh e logout (controllo dell'header Origin, oltre a SameSite=Strict) e per CORS.</summary>
	public List<string> AllowedOrigins { get; set; } = [];
	/// <summary>Indirizzo base di ciascun frontend (<c>hub</c>, <c>customer</c>, <c>admin</c>) per i link nelle email.</summary>
	public Dictionary<string, string> FrontendUrls { get; set; } = new();
}
