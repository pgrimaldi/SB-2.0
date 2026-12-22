using Microsoft.EntityFrameworkCore;
using Module.Notification.Application.Abstractions;

namespace Module.Notification.Infrastructure.Repositories;

public sealed class MarketingContactRepository : IMarketingContactRepository
{
	private readonly DbContext _db;

	public MarketingContactRepository(DbContext db) => _db = db;

	public async Task<IReadOnlyList<MarketingConsentRow>> ListConsentsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> customerIds, IReadOnlyCollection<string> emails, CancellationToken ct = default)
	{
		if (customerIds.Count == 0 && emails.Count == 0)
			return [];
		var ids = customerIds.ToArray();
		var addresses = emails.ToArray();
		return await _db.MarketingContacts.AsNoTracking()
			.Where(c => c.PropertyId == propertyId
				&& ((c.CustomerPublicId != null && ids.Contains(c.CustomerPublicId.Value)) || addresses.Contains(c.Email)))
			.Select(c => new MarketingConsentRow(c.CustomerPublicId, c.Email, c.ConsentStatus))
			.ToListAsync(ct);
	}
}
