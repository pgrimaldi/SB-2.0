namespace Module.Payment.Application.Services;

/// <summary>
/// Chiavi e indirizzi di Stripe (sezione <c>Payment:Stripe</c>). Le chiavi non stanno nel repository: arrivano dai segreti
/// dell'ambiente. Senza <see cref="SecretKey"/> i pagamenti online non sono attivi.
/// </summary>
public sealed class StripeOptions
{
	public const string Section = "Payment:Stripe";

	/// <summary>Chiave segreta della piattaforma (<c>sk_…</c>).</summary>
	public string? SecretKey { get; set; }

	/// <summary>Chiave pubblicabile (<c>pk_…</c>), restituita al front con i pagamenti.</summary>
	public string? PublishableKey { get; set; }

	/// <summary>Id dell'applicazione Connect (<c>ca_…</c>), per scollegare i conti.</summary>
	public string? ClientId { get; set; }

	/// <summary>Segreto dell'endpoint webhook degli eventi della piattaforma (<c>whsec_…</c>).</summary>
	public string? WebhookSecret { get; set; }

	/// <summary>Segreto dell'endpoint webhook degli eventi dei conti collegati.</summary>
	public string? ConnectWebhookSecret { get; set; }

	/// <summary>
	/// Indirizzo della pagina di pagamento dei link, con <c>{id}</c> al posto dell'id del link
	/// (es. <c>https://www.summerbooking.it/pay/{id}</c>).
	/// </summary>
	public string PayPageUrl { get; set; } = "https://www.summerbooking.it/pay/{id}";
}

/// <summary>Tempi dei pagamenti online (sezione <c>Payment:Online</c>, insieme ai metodi offerti).</summary>
public static class OnlineTiming
{
	/// <summary>Carta a garanzia: l'importo si blocca 2 giorni prima dell'inizio.</summary>
	public static readonly TimeSpan GuaranteeHoldBefore = TimeSpan.FromDays(2);

	/// <summary>Caparra dei tavoli: si blocca 3 giorni prima del tavolo.</summary>
	public static readonly TimeSpan TableDepositHoldBefore = TimeSpan.FromDays(3);

	/// <summary>Carta rifiutata al blocco: tempo per darne un'altra prima dell'annullo.</summary>
	public static readonly TimeSpan DeclinedCardGrace = TimeSpan.FromHours(24);

	/// <summary>Scadenza predefinita e massima di un link di pagamento.</summary>
	public static readonly TimeSpan LinkDefaultLifetime = TimeSpan.FromHours(24);
	public static readonly TimeSpan LinkMaxLifetime = TimeSpan.FromDays(60);

	/// <summary>Promemoria al cliente prima della scadenza del link.</summary>
	public static readonly TimeSpan LinkReminderBefore = TimeSpan.FromHours(12);
}
