using Module.Notification.Application.Abstractions;
using Module.Notification.Domain.Enums;
using Shared.Contracts.Notification;

namespace Module.Notification.Application.Services;

/// <summary>
/// Consenso marketing dei clienti per gli altri moduli (dettaglio della prenotazione): il contatto con la stessa scheda
/// cliente e, se non c'è, quello con la stessa email. Le email dei contatti sono salvate in minuscolo e senza spazi.
/// </summary>
public sealed class MarketingConsents : IMarketingConsents
{
	private readonly IMarketingContactRepository _contacts;

	public MarketingConsents(IMarketingContactRepository contacts) => _contacts = contacts;

	public async Task<IReadOnlyDictionary<Guid, string>> FindAsync(
		Guid propertyId, IReadOnlyCollection<MarketingConsentQuery> customers, CancellationToken ct = default)
	{
		static string? Key(string? email) => string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
		var rows = await _contacts.ListConsentsAsync(propertyId, customers.Select(c => c.CustomerId).Distinct().ToList(),
			customers.Select(c => Key(c.Email)).Where(e => e is not null).Select(e => e!).Distinct().ToList(), ct);
		var byCustomer = rows.Where(r => r.CustomerPublicId is not null).GroupBy(r => r.CustomerPublicId!.Value).ToDictionary(g => g.Key, g => g.First());
		var byEmail = rows.GroupBy(r => r.Email).ToDictionary(g => g.Key, g => g.First());
		var result = new Dictionary<Guid, string>();
		foreach (var customer in customers)
		{
			var row = byCustomer.GetValueOrDefault(customer.CustomerId) ?? (Key(customer.Email) is { } key ? byEmail.GetValueOrDefault(key) : null);
			if (row is not null)
				result[customer.CustomerId] = Code(row.Status);
		}
		return result;
	}

	private static string Code(MarketingConsentStatus status) => status switch
	{
		MarketingConsentStatus.Granted => MarketingConsentCodes.Granted,
		MarketingConsentStatus.Withdrawn => MarketingConsentCodes.Withdrawn,
		_ => MarketingConsentCodes.Unknown,
	};
}
