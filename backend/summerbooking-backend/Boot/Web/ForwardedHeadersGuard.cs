using System.Net;

namespace Boot.Web;

/// <summary>
/// Reti del proxy da cui si accetta X-Forwarded-For (<c>Hosting:TrustedProxyNetworks</c>, notazione CIDR). Con la fiducia
/// accesa l'elenco è obbligatorio: senza, chiunque raggiunga l'host direttamente sceglierebbe l'IP con cui viene contato.
/// </summary>
public static class ForwardedHeadersGuard
{
	public const string Section = "Hosting:TrustedProxyNetworks";

	public static IReadOnlyList<IPNetwork> TrustedNetworks(IConfiguration configuration)
	{
		var values = configuration.GetSection(Section).Get<string[]>() ?? [];
		var networks = new List<IPNetwork>();
		foreach (var value in values.Where(v => !string.IsNullOrWhiteSpace(v)))
		{
			if (!IPNetwork.TryParse(value.Trim(), out var network))
				throw new InvalidOperationException($"{Section}: '{value}' non è una rete in notazione CIDR.");
			networks.Add(network);
		}
		return networks.Count > 0
			? networks
			: throw new InvalidOperationException($"Hosting:TrustForwardedHeaders=true richiede {Section} (le reti del proxy).");
	}
}
