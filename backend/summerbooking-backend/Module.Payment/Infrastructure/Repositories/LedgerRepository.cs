using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Payment.Application.Abstractions;
using Module.Payment.Domain.Entities;

namespace Module.Payment.Infrastructure.Repositories;

public sealed class LedgerRepository : ILedgerRepository
{
	private readonly DbContext _db;

	public LedgerRepository(DbContext db) => _db = db;

	public async Task<IReadOnlyList<LedgerEntry>> ListByReservationAsync(Guid propertyId, Guid reservationId, CancellationToken ct = default)
		=> await _db.LedgerEntries
			.Where(e => e.PropertyId == propertyId && e.ReservationPublicId == reservationId)
			.OrderBy(e => e.OccurredAt).ThenBy(e => e.Id)
			.ToListAsync(ct);

	public Task<LedgerEntry?> FindAsync(Guid propertyId, Guid entryId, CancellationToken ct = default)
		=> _db.LedgerEntries.FirstOrDefaultAsync(e => e.PropertyId == propertyId && e.PublicId == entryId, ct);

	public void Add(LedgerEntry entry) => _db.LedgerEntries.Add(entry);

	public Task<LedgerEntry?> FindReversalAsync(long entryId, CancellationToken ct = default)
		=> _db.LedgerEntries.FirstOrDefaultAsync(e => e.ReversedEntryId == entryId, ct);

	public Task SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);

	private static readonly HashSet<string> DuplicateConstraints =
		["uq_payment_ledger_entries_reversed_entry", "uq_payment_ledger_entries_idempotency_key"];

	public async Task<bool> TrySaveChangesAsync(CancellationToken ct = default)
	{
		try
		{
			await _db.SaveChangesAsync(ct);
			return true;
		}
		catch (DbUpdateException ex) when (DbErrors.ViolatedConstraint(ex) is { } name && DuplicateConstraints.Contains(name))
		{
			// i movimenti non salvati non devono finire nel salvataggio successivo
			foreach (var entry in _db.ChangeTracker.Entries<LedgerEntry>().Where(e => e.State == EntityState.Added).ToList())
				entry.State = EntityState.Detached;
			return false;
		}
	}
}
