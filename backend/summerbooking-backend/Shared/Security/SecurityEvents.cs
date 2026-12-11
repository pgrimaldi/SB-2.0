namespace Shared.Security;

/// <summary>
/// Eventi di sicurezza scritti nel log con un'etichetta fissa: gli allarmi dell'infrastruttura contano le righe che la
/// contengono. Cambiare un'etichetta vuol dire cambiare anche il filtro corrispondente nei template.
/// </summary>
public static class SecurityEvents
{
	/// <summary>Modello del messaggio: etichetta e dettaglio (mai email, token o altri dati dell'account).</summary>
	public const string LogTemplate = "{SecurityEvent} {SecurityDetail}";

	/// <summary>Un limite di richieste per indirizzo IP ha risposto 429.</summary>
	public const string RateLimited = "security_event:rate_limited";

	/// <summary>Troppe prenotazioni online dallo stesso indirizzo IP sullo stesso stabilimento.</summary>
	public const string OnlineBookingLimited = "security_event:online_booking_limited";

	/// <summary>Login o codice di accesso bloccati dopo troppi tentativi sbagliati.</summary>
	public const string AccountBlocked = "security_event:account_blocked";

	/// <summary>Troppe richieste di email (password dimenticata, link di verifica, codici di accesso).</summary>
	public const string EmailFlood = "security_event:email_flood";

	/// <summary>Client partner bloccato dopo troppi token rifiutati.</summary>
	public const string PartnerBlocked = "security_event:partner_blocked";

	/// <summary>Un amministratore della piattaforma entra come titolare di uno stabilimento.</summary>
	public const string ImpersonationStarted = "security_event:impersonation_started";
}
