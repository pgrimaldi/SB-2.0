using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Identity.Application.Abstractions;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;

namespace Module.Identity.Infrastructure.Repositories;

public sealed class RoleRepository : IRoleRepository
{
	private readonly DbContext _db;

	public RoleRepository(DbContext db) => _db = db;

	public Task<Role?> GetByCodeAsync(string code, CancellationToken ct = default)
		=> _db.Roles.FirstOrDefaultAsync(r => r.Code == code, ct);

	public async Task<IReadOnlyList<Role>> ListAssignableAsync(CancellationToken ct = default)
		=> await _db.Roles.Where(r => r.IsAssignableViaPanel && r.IsStaff).OrderBy(r => r.SortOrder).ToListAsync(ct);
}

public sealed class RefreshTokenRepository : IRefreshTokenRepository
{
	private readonly DbContext _db;

	public RefreshTokenRepository(DbContext db) => _db = db;

	public Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken ct = default)
		=> _db.RefreshTokens.Include(t => t.User).ThenInclude(u => u.Role).FirstOrDefaultAsync(t => t.TokenHash == tokenHash, ct);

	public async Task<IReadOnlyList<RefreshToken>> ListActiveByUserAsync(long userId, DateTime now, CancellationToken ct = default)
		=> await _db.RefreshTokens
			.Where(t => t.UserId == userId && t.ConsumedAt == null && t.RevokedAt == null && t.ExpiresAt > now)
			.ToListAsync(ct);

	public async Task<IReadOnlyList<RefreshToken>> ListActiveByFamilyAsync(Guid familyId, CancellationToken ct = default)
		=> await _db.RefreshTokens.Where(t => t.FamilyId == familyId && t.ConsumedAt == null && t.RevokedAt == null).ToListAsync(ct);

	public void Add(RefreshToken token) => _db.RefreshTokens.Add(token);
}

public sealed class AuthChallengeRepository : IAuthChallengeRepository
{
	private readonly DbContext _db;

	public AuthChallengeRepository(DbContext db) => _db = db;

	public async Task<IReadOnlyList<AuthChallenge>> ListOpenAsync(long userId, AuthChallengePurpose purpose, CancellationToken ct = default)
		=> await _db.AuthChallenges
			.Where(c => c.UserId == userId && c.Purpose == purpose && c.ConsumedAt == null && c.InvalidatedAt == null)
			.OrderByDescending(c => c.Id)
			.ToListAsync(ct);

	public Task<AuthChallenge?> FindBySecretHashAsync(AuthChallengePurpose purpose, string secretHash, CancellationToken ct = default)
		=> _db.AuthChallenges.FirstOrDefaultAsync(c => c.SecretHash == secretHash && c.Purpose == purpose, ct);

	public Task<AuthChallenge?> GetForUpdateAsync(long id, long userId, AuthChallengePurpose purpose, CancellationToken ct = default)
		=> _db.AuthChallenges.Where(c => c.Id == id && c.UserId == userId && c.Purpose == purpose).ForUpdate().FirstOrDefaultAsync(ct);

	public void Add(AuthChallenge challenge) => _db.AuthChallenges.Add(challenge);
}

public sealed class PropertySecuritySettingsRepository : IPropertySecuritySettingsRepository
{
	private readonly DbContext _db;

	public PropertySecuritySettingsRepository(DbContext db) => _db = db;

	public Task<PropertySecuritySettings?> GetAsync(Guid propertyId, CancellationToken ct = default)
		=> _db.PropertySecuritySettings.FirstOrDefaultAsync(s => s.PropertyId == propertyId, ct);

	public void Add(PropertySecuritySettings settings) => _db.PropertySecuritySettings.Add(settings);
}

/// <summary>
/// Salvataggio del modulo. Ogni account modificato esce dalla cache dello stato d'accesso prima e dopo il salvataggio e, dentro
/// una transazione, anche dopo il commit: altrimenti una richiesta concorrente potrebbe rimettere in cache i valori vecchi.
/// </summary>
public sealed class UnitOfWork : IUnitOfWork
{
	private readonly DbContext _db;
	private readonly IAccountAccessStateCache _accessCache;
	private readonly HashSet<Guid> _changedAccounts = [];

	public UnitOfWork(DbContext db, IAccountAccessStateCache accessCache)
	{
		_db = db;
		_accessCache = accessCache;
	}

	public async Task SaveChangesAsync(CancellationToken ct = default)
	{
		foreach (var entry in _db.ChangeTracker.Entries<Account>())
			if (entry.State is EntityState.Modified or EntityState.Deleted)
				_changedAccounts.Add(entry.Entity.PublicId);

		InvalidateChanged();
		await _db.SaveChangesAsync(ct);
		InvalidateChanged();
		if (_db.Database.CurrentTransaction is null)
			_changedAccounts.Clear();
	}

	public async Task<IIdentityTransaction> BeginTransactionAsync(CancellationToken ct = default)
		=> new Transaction(await _db.Database.BeginTransactionAsync(ct), this);

	private void InvalidateChanged()
	{
		foreach (var id in _changedAccounts)
			_accessCache.Invalidate(id);
	}

	private sealed class Transaction : IIdentityTransaction
	{
		private readonly Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction _inner;
		private readonly UnitOfWork _owner;

		public Transaction(Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction inner, UnitOfWork owner)
		{
			_inner = inner;
			_owner = owner;
		}

		public async Task CommitAsync(CancellationToken ct = default)
		{
			await _inner.CommitAsync(ct);
			_owner.InvalidateChanged();
			_owner._changedAccounts.Clear();
		}

		public ValueTask DisposeAsync() => _inner.DisposeAsync();
	}
}
