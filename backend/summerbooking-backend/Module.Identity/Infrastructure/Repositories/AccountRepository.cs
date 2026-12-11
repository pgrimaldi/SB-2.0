using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Identity.Application.Abstractions;
using Module.Identity.Application.Dtos;
using Module.Identity.Domain.Entities;
using Module.Identity.Domain.Enums;
using Shared.Security;

namespace Module.Identity.Infrastructure.Repositories;

public sealed class AccountRepository : IAccountRepository
{
	private readonly DbContext _db;

	public AccountRepository(DbContext db) => _db = db;

	private IQueryable<Account> Accounts => _db.Accounts.Include(a => a.Role);

	public Task<Account?> GetByIdAsync(long id, CancellationToken ct = default)
		=> Accounts.FirstOrDefaultAsync(a => a.Id == id, ct);

	public Task<Account?> GetByPublicIdAsync(Guid publicId, CancellationToken ct = default)
		=> Accounts.FirstOrDefaultAsync(a => a.PublicId == publicId, ct);

	public Task<AccountAccessState?> GetAccessStateAsync(Guid publicId, CancellationToken ct = default)
		=> _db.Accounts.AsNoTracking()
			.Where(a => a.PublicId == publicId)
			.Select(a => new AccountAccessState(a.Role.Code, a.PropertyId, a.AccessTokensRevokedAt))
			.FirstOrDefaultAsync(ct);

	public Task<Account?> FindForLoginAsync(string identifier, CancellationToken ct = default)
	{
		// lower() su entrambi i lati: email è citext, ma il confronto con un parametro text sarebbe case-sensitive.
		var value = identifier.Trim().ToLower();
		return Accounts
			.Where(a => a.Email.ToLower() == value || (a.Username != null && a.Username.ToLower() == value))
			.OrderByDescending(a => a.LastLoginAt.HasValue)
			.ThenByDescending(a => a.LastLoginAt)
			.ThenByDescending(a => a.Id)
			.FirstOrDefaultAsync(ct);
	}

	public Task<Account?> FindByEmailAsync(string email, CancellationToken ct = default)
	{
		var value = email.Trim().ToLower();
		return Accounts
			.Where(a => a.Email.ToLower() == value)
			.OrderByDescending(a => a.LastLoginAt.HasValue)
			.ThenByDescending(a => a.LastLoginAt)
			.ThenByDescending(a => a.Id)
			.FirstOrDefaultAsync(ct);
	}

	public Task<Account?> FindByProviderAsync(LoginMethod provider, string subject, CancellationToken ct = default) => provider switch
	{
		LoginMethod.Google => Accounts.FirstOrDefaultAsync(a => a.GoogleId == subject, ct),
		LoginMethod.Facebook => Accounts.FirstOrDefaultAsync(a => a.FacebookId == subject, ct),
		LoginMethod.Apple => Accounts.FirstOrDefaultAsync(a => a.AppleSubject == subject, ct),
		_ => Task.FromResult<Account?>(null),
	};

	public Task<bool> EmailExistsAsync(string email, long? excludeId = null, CancellationToken ct = default)
	{
		var value = email.Trim().ToLower();
		return _db.Accounts.AnyAsync(a => a.Email.ToLower() == value && a.Id != excludeId, ct);
	}

	public Task<bool> UsernameExistsAsync(string username, long? excludeId = null, CancellationToken ct = default)
	{
		var value = username.Trim().ToLower();
		return _db.Accounts.AnyAsync(a => a.Username != null && a.Username.ToLower() == value && a.Id != excludeId, ct);
	}

	public async Task<IReadOnlyList<Account>> ListByPropertyAsync(Guid propertyId, CancellationToken ct = default)
		=> await Accounts
			.Where(a => a.PropertyId == propertyId)
			.OrderBy(a => a.Role.SortOrder).ThenBy(a => a.Email)
			.ToListAsync(ct);

	public async Task<(IReadOnlyList<Account> Accounts, int Total)> ListPageAsync(StaffPageFilter filter, CancellationToken ct = default)
	{
		var accounts = Accounts.AsNoTracking().Where(a => a.PropertyId == filter.PropertyId);
		if (filter.Search is { } search)
		{
			var pattern = LikePattern.Contains(search);
			accounts = accounts.Where(a => EF.Functions.ILike(a.Email, pattern) || (a.Phone != null && EF.Functions.ILike(a.Phone, pattern)));
		}

		var total = await accounts.CountAsync(ct);
		// A parità di valore, email crescente.
		var sorted = (filter.SortField, filter.Descending) switch
		{
			(StaffSortFields.Email, false) => accounts.OrderBy(a => a.Email),
			(StaffSortFields.Email, true) => accounts.OrderByDescending(a => a.Email),
			(StaffSortFields.Phone, false) => accounts.OrderBy(a => a.Phone).ThenBy(a => a.Email),
			(StaffSortFields.Phone, true) => accounts.OrderByDescending(a => a.Phone).ThenBy(a => a.Email),
			(StaffSortFields.Role, true) => accounts.OrderByDescending(a => a.Role.SortOrder).ThenBy(a => a.Email),
			_ => accounts.OrderBy(a => a.Role.SortOrder).ThenBy(a => a.Email),
		};
		var page = await sorted.ThenBy(a => a.Id).Skip((filter.Page - 1) * filter.PageSize).Take(filter.PageSize).ToListAsync(ct);
		return (page, total);
	}

	public Task LockAsync(Guid propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.Accounts.Where(x => x.PropertyId == propertyId && x.PublicId == publicId).Select(x => x.Id).ForUpdate().ToListAsync(ct);

	// SQL a mano: EF non ha i lock consultivi. Un indice unico sull'email al posto del lock non si può creare finché i
	// dati hanno email ripetute fra più account.
	public Task LockEmailAsync(string email, CancellationToken ct = default)
		=> _db.Database.ExecuteSqlInterpolatedAsync(
			$"SELECT pg_advisory_xact_lock(hashtextextended('identity.access_users.email:' || lower({email.Trim()}), 0))", ct);

	public Task<Account?> GetInPropertyAsync(Guid propertyId, Guid publicId, CancellationToken ct = default)
		=> Accounts.FirstOrDefaultAsync(a => a.PropertyId == propertyId && a.PublicId == publicId, ct);

	public Task<Account?> FindOwnerAsync(Guid propertyId, CancellationToken ct = default)
		=> Accounts
			.Where(a => a.PropertyId == propertyId && a.Role.Code == RoleCodes.SuperAdmin)
			.OrderBy(a => a.CreatedAt)
			.FirstOrDefaultAsync(ct);

	public void Add(Account account) => _db.Accounts.Add(account);

	public void Remove(Account account) => _db.Accounts.Remove(account);
}
