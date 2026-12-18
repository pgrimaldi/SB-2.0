using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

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

	public async Task<IReadOnlyList<LedgerEntry>> FindManyAsync(Guid propertyId, IReadOnlyCollection<Guid> entryIds, CancellationToken ct = default)
		=> await _db.LedgerEntries.Where(e => e.PropertyId == propertyId && entryIds.Contains(e.PublicId)).ToListAsync(ct);

	public Task<LedgerEntry?> FindByIdAsync(long id, CancellationToken ct = default)
		=> _db.LedgerEntries.FirstOrDefaultAsync(e => e.Id == id, ct);

	public void Add(LedgerEntry entry) => _db.LedgerEntries.Add(entry);

	public Task<LedgerEntry?> FindReversalAsync(long entryId, CancellationToken ct = default)
		=> _db.LedgerEntries.FirstOrDefaultAsync(e => e.ReversedEntryId == entryId, ct);

	public async Task<IReadOnlyList<LedgerEntry>> ListByKeyPrefixAsync(Guid propertyId, string keyPrefix, CancellationToken ct = default)
		=> await _db.LedgerEntries
			.Where(e => e.PropertyId == propertyId && e.IdempotencyKey != null && e.IdempotencyKey.StartsWith(keyPrefix))
			.OrderBy(e => e.Id)
			.ToListAsync(ct);

	public async Task<LedgerEntry> CurrentVersionAsync(LedgerEntry entry, CancellationToken ct = default)
	{
		var current = entry;
		// Le sostituzioni sono una catena: ogni modifica sostituisce la versione precedente, una volta sola.
		while (await _db.LedgerEntries.FirstOrDefaultAsync(e => e.ReplacesEntryId == current.Id, ct) is { } next)
			current = next;
		return current;
	}

	public async Task<(IReadOnlyList<LedgerEntry> Rows, int Total)> ListTableAsync(
		TransactionFilter filter, int page, int pageSize, CancellationToken ct = default)
	{
		var query = Filtered(filter);
		var total = await query.CountAsync(ct);
		var rows = await Sorted(query, filter).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
		return (rows, total);
	}

	public async Task<IReadOnlyList<TransactionTotalRow>> TotalsAsync(TransactionFilter filter, CancellationToken ct = default)
		=> await Filtered(filter)
			.GroupBy(e => new { e.EntryType, e.PaymentMode, e.Direction })
			.Select(g => new TransactionTotalRow(g.Key.EntryType, g.Key.PaymentMode, g.Key.Direction, g.Sum(e => e.NetAmount + e.VatAmount)))
			.ToListAsync(ct);

	/// <summary>
	/// Movimenti di cassa visibili in «Transazioni»: senza quelli annullati o sostituiti (hanno uno storno), senza gli
	/// storni e senza gli spostamenti di «Dividi conto».
	/// </summary>
	private IQueryable<LedgerEntry> Filtered(TransactionFilter f)
	{
		var query = _db.LedgerEntries.AsNoTracking()
			.Where(e => e.PropertyId == f.PropertyId
				&& e.ReversedEntryId == null
				&& e.Source != LedgerSource.ReservationSplit
				&& e.Source != LedgerSource.OpeningBalance
				&& !_db.LedgerEntries.Any(r => r.ReversedEntryId == e.Id));

		if (f.Types.Count > 0)
			query = query.Where(e => f.Types.Contains(e.EntryType));
		if (f.Modes.Count > 0 || f.IncludeNoMode)
		{
			var modes = f.Modes.Select(m => (PaymentMode?)m).ToList();
			query = f.IncludeNoMode
				? query.Where(e => e.PaymentMode == null || modes.Contains(e.PaymentMode))
				: query.Where(e => modes.Contains(e.PaymentMode));
		}
		if (f.OnlyWithMode)
			query = query.Where(e => e.PaymentMode != null);
		if (f.Online is { } online)
			query = online
				? query.Where(e => e.Source == LedgerSource.OnlineGateway || e.Source == LedgerSource.PaymentLink)
				: query.Where(e => e.Source != LedgerSource.OnlineGateway && e.Source != LedgerSource.PaymentLink);
		if (f.Operators.Count > 0)
			query = query.Where(e => e.RecordedByUserId != null && f.Operators.Contains(e.RecordedByUserId.Value));
		if (f.From is { } from)
			query = query.Where(e => e.OccurredAt >= from);
		if (f.To is { } to)
			query = query.Where(e => e.OccurredAt < to);
		if (f.Search is { } search)
		{
			var pattern = LikePattern.Contains(search);
			var customers = f.CustomerIds;
			query = query.Where(e =>
				(e.CustomerNameSnapshot != null && EF.Functions.ILike(e.CustomerNameSnapshot, pattern, LikePattern.EscapeChar))
				|| (e.BookingNumberSnapshot != null && EF.Functions.ILike(e.BookingNumberSnapshot, pattern, LikePattern.EscapeChar))
				|| (e.SpotLabelsSnapshot != null && EF.Functions.ILike(e.SpotLabelsSnapshot, pattern, LikePattern.EscapeChar))
				|| (e.CustomerPublicId != null && customers.Contains(e.CustomerPublicId.Value)));
		}
		return query;
	}

	/// <summary>Ordine della tabella su tutte le pagine; i valori mancanti restano in fondo in tutte e due le direzioni.</summary>
	private static IOrderedQueryable<LedgerEntry> Sorted(IQueryable<LedgerEntry> query, TransactionFilter f)
	{
		var d = f.Descending;
		IOrderedQueryable<LedgerEntry> sorted = f.SortField switch
		{
			TransactionTableFields.Amount => d
				? query.OrderByDescending(e => e.Direction == LedgerDirection.In ? e.NetAmount + e.VatAmount : -(e.NetAmount + e.VatAmount))
				: query.OrderBy(e => e.Direction == LedgerDirection.In ? e.NetAmount + e.VatAmount : -(e.NetAmount + e.VatAmount)),
			TransactionTableFields.CustomerName => d
				? query.OrderBy(e => e.CustomerNameSnapshot == null).ThenByDescending(e => EF.Functions.Collate(e.CustomerNameSnapshot!, NaturalSort.Collation))
				: query.OrderBy(e => e.CustomerNameSnapshot == null).ThenBy(e => EF.Functions.Collate(e.CustomerNameSnapshot!, NaturalSort.Collation)),
			TransactionTableFields.BookingNumber => d
				? query.OrderBy(e => e.BookingNumberSnapshot == null).ThenByDescending(e => EF.Functions.Collate(e.BookingNumberSnapshot!, NaturalSort.Collation))
				: query.OrderBy(e => e.BookingNumberSnapshot == null).ThenBy(e => EF.Functions.Collate(e.BookingNumberSnapshot!, NaturalSort.Collation)),
			TransactionTableFields.SpotLabels => d
				? query.OrderBy(e => e.SpotLabelsSnapshot == null).ThenByDescending(e => EF.Functions.Collate(e.SpotLabelsSnapshot!, NaturalSort.Collation))
				: query.OrderBy(e => e.SpotLabelsSnapshot == null).ThenBy(e => EF.Functions.Collate(e.SpotLabelsSnapshot!, NaturalSort.Collation)),
			TransactionTableFields.Type => d ? query.OrderByDescending(e => e.EntryType) : query.OrderBy(e => e.EntryType),
			TransactionTableFields.Mode => d
				? query.OrderBy(e => e.PaymentMode == null).ThenByDescending(e => e.PaymentMode)
				: query.OrderBy(e => e.PaymentMode == null).ThenBy(e => e.PaymentMode),
			TransactionTableFields.Date => d ? query.OrderByDescending(e => e.OccurredAt) : query.OrderBy(e => e.OccurredAt),
			// predefinito: i più recenti in alto
			_ => query.OrderByDescending(e => e.OccurredAt),
		};
		return d || string.IsNullOrEmpty(f.SortField) ? sorted.ThenByDescending(e => e.Id) : sorted.ThenBy(e => e.Id);
	}

	public Task SaveChangesAsync(CancellationToken ct = default) => _db.SaveChangesAsync(ct);

	private static readonly HashSet<string> DuplicateConstraints =
	[
		"uq_payment_ledger_entries_reversed_entry", "uq_payment_ledger_entries_replaces_entry", "uq_payment_ledger_entries_idempotency_key",
	];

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

	public async Task<IAsyncDisposable> BeginTransactionAsync(CancellationToken ct = default) => await _db.Database.BeginTransactionAsync(ct);

	public Task CommitAsync(CancellationToken ct = default) => _db.Database.CommitTransactionAsync(ct);
}
