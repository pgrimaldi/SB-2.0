using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Infrastructure.Repositories;

public sealed class DueReminderRepository : IDueReminderRepository
{
	private readonly DbContext _db;

	public DueReminderRepository(DbContext db) => _db = db;

	public async Task<(IReadOnlyList<DueReminder> Rows, int Total)> ListTableAsync(
		DueReminderFilter filter, int page, int pageSize, CancellationToken ct = default)
	{
		var query = Filtered(filter);
		var total = await query.CountAsync(ct);
		var d = filter.Descending;
		IOrderedQueryable<DueReminder> sorted = filter.SortField switch
		{
			ReminderTableFields.Amount => d ? query.OrderByDescending(r => r.Amount) : query.OrderBy(r => r.Amount),
			ReminderTableFields.CounterpartyName => d
				? query.OrderByDescending(r => EF.Functions.Collate(r.CounterpartyName, NaturalSort.Collation))
				: query.OrderBy(r => EF.Functions.Collate(r.CounterpartyName, NaturalSort.Collation)),
			ReminderTableFields.Status => d ? query.OrderByDescending(r => r.Status) : query.OrderBy(r => r.Status),
			ReminderTableFields.Kind => d ? query.OrderByDescending(r => r.Kind) : query.OrderBy(r => r.Kind),
			ReminderTableFields.DueDate => d ? query.OrderByDescending(r => r.DueDate) : query.OrderBy(r => r.DueDate),
			// predefinito: prima quelli da pagare, per scadenza
			_ => query.OrderBy(r => r.Status).ThenBy(r => r.DueDate),
		};
		var rows = await sorted.ThenBy(r => r.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
		return (rows, total);
	}

	public async Task<IReadOnlyList<DueReminderTotalRow>> TotalsAsync(DueReminderFilter filter, CancellationToken ct = default)
		=> await Filtered(filter)
			.GroupBy(r => new { r.Kind, r.Status })
			.Select(g => new DueReminderTotalRow(g.Key.Kind, g.Key.Status, g.Sum(r => r.Amount)))
			.ToListAsync(ct);

	private IQueryable<DueReminder> Filtered(DueReminderFilter f)
	{
		var query = _db.DueReminders.AsNoTracking().Where(r => r.PropertyId == f.PropertyId);
		if (f.Statuses.Count > 0)
			query = query.Where(r => f.Statuses.Contains(r.Status));
		if (f.Kinds.Count > 0)
			query = query.Where(r => f.Kinds.Contains(r.Kind));
		if (f.DueFrom is { } from)
			query = query.Where(r => r.DueDate >= from);
		if (f.DueTo is { } to)
			query = query.Where(r => r.DueDate <= to);
		if (f.Search is { } search)
		{
			var pattern = LikePattern.Contains(search);
			query = query.Where(r => EF.Functions.ILike(r.CounterpartyName, pattern, LikePattern.EscapeChar)
				|| (r.Description != null && EF.Functions.ILike(r.Description, pattern, LikePattern.EscapeChar)));
		}
		return query;
	}

	public Task<DueReminder?> FindAsync(Guid propertyId, Guid id, CancellationToken ct = default)
		=> _db.DueReminders.FirstOrDefaultAsync(r => r.PropertyId == propertyId && r.PublicId == id, ct);

	public async Task<IReadOnlyList<DueReminder>> FindManyAsync(Guid propertyId, IReadOnlyCollection<Guid> ids, CancellationToken ct = default)
		=> await _db.DueReminders.Where(r => r.PropertyId == propertyId && ids.Contains(r.PublicId)).ToListAsync(ct);

	public async Task<IReadOnlyList<DueReminder>> ListDueSoonAsync(DateOnly dueUntil, int max, CancellationToken ct = default)
		=> await _db.DueReminders
			.Where(r => r.Status == DueReminderStatus.Unpaid && r.DueSoonNotifiedAt == null && r.DueDate <= dueUntil)
			.OrderBy(r => r.Id).Take(max).ToListAsync(ct);

	public async Task<IReadOnlyList<DueReminder>> ListOverdueAsync(
		DateOnly today, short maxNotifications, DateTime notNotifiedSince, int max, CancellationToken ct = default)
		=> await _db.DueReminders
			.Where(r => r.Status == DueReminderStatus.Unpaid && r.DueDate < today && r.OverdueNotifications < maxNotifications
				&& (r.LastOverdueNotifiedAt == null || r.LastOverdueNotifiedAt < notNotifiedSince))
			.OrderBy(r => r.Id).Take(max).ToListAsync(ct);

	public void Add(DueReminder reminder) => _db.DueReminders.Add(reminder);

	public void Remove(DueReminder reminder) => _db.DueReminders.Remove(reminder);

	public Task SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);
}

public sealed class WalletRepository : IWalletRepository
{
	private readonly DbContext _db;

	public WalletRepository(DbContext db) => _db = db;

	private IQueryable<WalletAccount> Cards => _db.WalletAccounts.Where(w => w.WalletKind == WalletKind.PrepaidCard);

	public async Task<(IReadOnlyList<WalletAccount> Rows, int Total)> ListTableAsync(WalletFilter f, int page, int pageSize, CancellationToken ct = default)
	{
		var query = Cards.AsNoTracking().Where(w => w.PropertyId == f.PropertyId && w.Status == WalletStatus.Active);
		if (f.WithCredit is { } withCredit)
			query = withCredit ? query.Where(w => w.Balance > 0) : query.Where(w => w.Balance <= 0);
		if (f.Search is { } search)
		{
			var pattern = LikePattern.Contains(search);
			var customers = f.CustomerIds;
			query = query.Where(w => (w.CardNumber != null && EF.Functions.ILike(w.CardNumber, pattern, LikePattern.EscapeChar))
				|| customers.Contains(w.CustomerId));
		}
		var total = await query.CountAsync(ct);
		var d = f.Descending;
		IOrderedQueryable<WalletAccount> sorted = f.SortField switch
		{
			PrepaidCardTableFields.CardNumber => d ? query.OrderByDescending(w => w.CardNumber) : query.OrderBy(w => w.CardNumber),
			PrepaidCardTableFields.Balance => d ? query.OrderByDescending(w => w.Balance) : query.OrderBy(w => w.Balance),
			PrepaidCardTableFields.LastMovementAt => d
				? query.OrderBy(w => w.LastMovementAt == null).ThenByDescending(w => w.LastMovementAt)
				: query.OrderBy(w => w.LastMovementAt == null).ThenBy(w => w.LastMovementAt),
			PrepaidCardTableFields.OpenedAt => d ? query.OrderByDescending(w => w.OpenedAt) : query.OrderBy(w => w.OpenedAt),
			_ => query.OrderByDescending(w => w.OpenedAt),
		};
		var rows = await sorted.ThenBy(w => w.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
		return (rows, total);
	}

	public Task<WalletAccount?> FindAsync(Guid propertyId, Guid id, CancellationToken ct = default)
		=> Cards.FirstOrDefaultAsync(w => w.PropertyId == propertyId && w.PublicId == id, ct);

	public Task<WalletAccount?> FindForUpdateAsync(Guid propertyId, Guid id, CancellationToken ct = default)
		=> Cards.Where(w => w.PropertyId == propertyId && w.PublicId == id).ForUpdate().FirstOrDefaultAsync(ct);

	public Task<WalletAccount?> FindByCustomerForUpdateAsync(Guid propertyId, Guid customerId, CancellationToken ct = default)
		=> Cards.Where(w => w.PropertyId == propertyId && w.CustomerId == customerId && w.Status == WalletStatus.Active).ForUpdate().FirstOrDefaultAsync(ct);

	public Task<WalletAccount?> FindByNumberForUpdateAsync(Guid propertyId, string cardNumber, CancellationToken ct = default)
		=> Cards.Where(w => w.PropertyId == propertyId && w.CardNumber == cardNumber && w.Status == WalletStatus.Active).ForUpdate().FirstOrDefaultAsync(ct);

	public Task<WalletAccount?> FindByCustomerAsync(Guid propertyId, Guid customerId, CancellationToken ct = default)
		=> Cards.FirstOrDefaultAsync(w => w.PropertyId == propertyId && w.CustomerId == customerId && w.Status == WalletStatus.Active, ct);

	public async Task<IReadOnlyList<WalletAccount>> ListByCustomersAsync(IReadOnlyCollection<Guid> customerIds, CancellationToken ct = default)
		=> await Cards.AsNoTracking().Where(w => customerIds.Contains(w.CustomerId) && w.Status == WalletStatus.Active)
			.OrderBy(w => w.OpenedAt).ToListAsync(ct);

	public Task<bool> CardNumberExistsAsync(Guid propertyId, string cardNumber, CancellationToken ct = default)
		=> _db.WalletAccounts.IgnoreQueryFilters().AnyAsync(w => w.PropertyId == propertyId && w.CardNumber == cardNumber, ct);

	public async Task<IReadOnlyList<WalletTransaction>> ListMovementsAsync(long walletId, int max, CancellationToken ct = default)
		=> await _db.WalletTransactions.AsNoTracking()
			.Include(t => t.Items)
			.Where(t => t.WalletId == walletId)
			.OrderByDescending(t => t.OccurredAt).ThenByDescending(t => t.Id)
			.Take(max)
			.ToListAsync(ct);

	public Task<WalletTransaction?> FindMovementAsync(long walletId, Guid movementId, CancellationToken ct = default)
		=> _db.WalletTransactions.Include(t => t.Items).FirstOrDefaultAsync(t => t.WalletId == walletId && t.PublicId == movementId, ct);

	public Task<bool> IsReversedAsync(long movementId, CancellationToken ct = default)
		=> _db.WalletTransactions.AnyAsync(t => t.ReversesTransactionId == movementId, ct);

	public Task<WalletTransaction?> FindResaleMovementAsync(long walletId, Guid offerId, WalletMovementType type, CancellationToken ct = default)
		=> _db.WalletTransactions.FirstOrDefaultAsync(t => t.WalletId == walletId && t.ResaleOfferRef == offerId && t.MovementType == type, ct);

	public void Add(WalletAccount wallet) => _db.WalletAccounts.Add(wallet);

	public void Remove(WalletAccount wallet) => _db.WalletAccounts.Remove(wallet);

	public void AddMovement(WalletTransaction movement) => _db.WalletTransactions.Add(movement);

	public void AddLedgerEntry(LedgerEntry entry) => _db.LedgerEntries.Add(entry);

	public Task SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);

	public async Task<IAsyncDisposable> BeginTransactionAsync(CancellationToken ct = default) => await _db.Database.BeginTransactionAsync(ct);

	public Task CommitAsync(CancellationToken ct = default) => _db.Database.CommitTransactionAsync(ct);
}

public sealed class PaymentSettingsRepository : IPaymentSettingsRepository
{
	private readonly DbContext _db;

	public PaymentSettingsRepository(DbContext db) => _db = db;

	public Task<PaymentSettings?> FindSettingsAsync(Guid propertyId, CancellationToken ct = default)
		=> _db.PaymentSettings.FirstOrDefaultAsync(s => s.PropertyId == propertyId, ct);

	public Task<GatewayCommissionSetting?> FindCommissionAsync(Guid propertyId, CancellationToken ct = default)
		=> _db.GatewayCommissionSettings.FirstOrDefaultAsync(s => s.PropertyId == propertyId, ct);

	public void Add(PaymentSettings settings) => _db.PaymentSettings.Add(settings);

	public void Add(GatewayCommissionSetting commission) => _db.GatewayCommissionSettings.Add(commission);

	public Task SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);
}
