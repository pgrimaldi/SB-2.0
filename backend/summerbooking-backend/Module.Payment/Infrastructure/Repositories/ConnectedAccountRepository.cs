using Microsoft.EntityFrameworkCore;
using Module.Payment.Application.Abstractions;

namespace Module.Payment.Infrastructure.Repositories;

public sealed class ConnectedAccountRepository : IConnectedAccountRepository
{
	private readonly DbContext _db;

	public ConnectedAccountRepository(DbContext db) => _db = db;

	public Task<string?> FindActiveAccountIdAsync(Guid propertyId, CancellationToken ct = default)
		=> _db.ConnectedAccounts.AsNoTracking()
			.Where(a => a.PropertyId == propertyId && a.RevokedAt == null)
			.Select(a => a.StripeAccountId)
			.FirstOrDefaultAsync(ct);
}
