namespace Module.Catalog.Application.Abstractions;

/// <summary>
/// Freno ai codici sconto provati a caso dal sito pubblico: conta i codici inesistenti per indirizzo IP e, superata la
/// soglia, blocca i preventivi con codice fino alla fine della finestra.
/// </summary>
public interface IDiscountCodeThrottle
{
	bool IsLocked(string clientIp);
	void RegisterFailure(string clientIp);
}
