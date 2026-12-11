namespace Module.Catalog.Infrastructure.Infras;

/// <summary>Soglia e finestra del freno ai codici sconto (sezione <c>Catalog:DiscountCodeThrottle</c>); senza configurazione valgono i predefiniti.</summary>
public sealed class DiscountCodeThrottleOptions
{
	public const string Section = "Catalog:DiscountCodeThrottle";

	/// <summary>Codici inesistenti ammessi per IP nella finestra; al raggiungimento i preventivi con codice si bloccano.</summary>
	public int MaxFailures { get; set; } = 10;

	/// <summary>Durata della finestra, che parte dal primo codice sbagliato.</summary>
	public int WindowMinutes { get; set; } = 15;
}
