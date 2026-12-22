namespace Shared.Contracts.Notification;

/// <summary>Un cliente di cui leggere il consenso: la scheda cliente e, se il contatto non la conosce, la sua email.</summary>
public sealed record MarketingConsentQuery(Guid CustomerId, string? Email);

/// <summary>Codici dello stato del consenso marketing nei contratti fra moduli.</summary>
public static class MarketingConsentCodes
{
	public const string Unknown = "unknown";
	public const string Granted = "granted";
	public const string Withdrawn = "withdrawn";
}

/// <summary>Consenso alle comunicazioni marketing dei contatti dello stabilimento: lo implementa Notification.</summary>
public interface IMarketingConsents
{
	/// <summary>
	/// Lo stato del consenso (<see cref="MarketingConsentCodes"/>) per ogni cliente che è fra i contatti dello stabilimento,
	/// cercato per scheda cliente e, in mancanza, per email. I clienti che non sono fra i contatti mancano.
	/// </summary>
	Task<IReadOnlyDictionary<Guid, string>> FindAsync(Guid propertyId, IReadOnlyCollection<MarketingConsentQuery> customers, CancellationToken ct = default);
}
