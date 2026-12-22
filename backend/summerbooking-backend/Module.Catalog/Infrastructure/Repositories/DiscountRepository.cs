using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Infrastructure;

namespace Module.Catalog.Infrastructure.Repositories;

public sealed class DiscountRepository : IDiscountRepository
{
	private readonly DbContext _db;
	private readonly IDateTimeProvider _clock;

	public DiscountRepository(DbContext db, IDateTimeProvider clock)
	{
		_db = db;
		_clock = clock;
	}

	public async Task<(IReadOnlyList<Discount> Items, int Total)> ListAsync(DiscountFilter filter, int page, int pageSize, CancellationToken ct = default)
	{
		var discounts = WithChildren().AsNoTracking().Where(d => d.PropertyId == filter.PropertyId);
		if (filter.Search is { } search)
			discounts = discounts.Where(d => EF.Functions.ILike(d.Code, LikePattern.Contains(search), LikePattern.EscapeChar) || d.Name != null && EF.Functions.ILike(d.Name, LikePattern.Contains(search), LikePattern.EscapeChar));
		var total = await discounts.CountAsync(ct);
		var sorted = (filter.SortBy, filter.Descending) switch
		{
			(DiscountSortFields.Value, false) => discounts.OrderBy(d => d.Value),
			(DiscountSortFields.Value, true) => discounts.OrderByDescending(d => d.Value),
			(_, true) => discounts.OrderByDescending(d => d.Code),
			_ => discounts.OrderBy(d => d.Code),
		};
		return (await sorted.ThenBy(d => d.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct), total);
	}

	public Task<Discount?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> WithChildren().FirstOrDefaultAsync(d => d.PropertyId == propertyId && d.PublicId == publicId, ct);

	public async Task<IReadOnlyList<Discount>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await WithChildren().Where(d => d.PropertyId == propertyId && publicIds.Contains(d.PublicId)).ToListAsync(ct);

	public async Task<(IReadOnlyList<DiscountRow> Rows, int Total)> ListPageAsync(DiscountPageFilter filter, CancellationToken ct = default)
	{
		var discounts = _db.Discounts.AsNoTracking().Where(d => d.PropertyId == filter.PropertyId);
		if (filter.Search is { } search)
			discounts = discounts.Where(d => EF.Functions.ILike(d.Code, LikePattern.Contains(search), LikePattern.EscapeChar) || d.Name != null && EF.Functions.ILike(d.Name, LikePattern.Contains(search), LikePattern.EscapeChar));
		var total = await discounts.CountAsync(ct);

		var rows = discounts.Select(d => new
		{
			d.Id,
			d.PublicId,
			Name = d.Name ?? d.Code,
			From = d.ValidityWindows.Min(w => (DateOnly?)w.StartsOn),
			To = d.ValidityWindows.Max(w => (DateOnly?)w.EndsOn),
			d.Type,
			d.Value,
		});
		var sorted = (filter.SortField, filter.Descending) switch
		{
			(DiscountTableFields.ValidFrom, false) => rows.OrderBy(r => r.From == null).ThenBy(r => r.From),
			(DiscountTableFields.ValidFrom, true) => rows.OrderBy(r => r.From == null).ThenByDescending(r => r.From),
			(DiscountTableFields.ValidTo, false) => rows.OrderBy(r => r.To == null).ThenBy(r => r.To),
			(DiscountTableFields.ValidTo, true) => rows.OrderBy(r => r.To == null).ThenByDescending(r => r.To),
			(DiscountTableFields.DiscountType, false) => rows.OrderBy(r => r.Type == DiscountType.Percentage ? 0 : 1),
			(DiscountTableFields.DiscountType, true) => rows.OrderByDescending(r => r.Type == DiscountType.Percentage ? 0 : 1),
			(DiscountTableFields.DiscountValue, false) => rows.OrderBy(r => r.Value),
			(DiscountTableFields.DiscountValue, true) => rows.OrderByDescending(r => r.Value),
			(DiscountTableFields.VoucherName, true) => rows.OrderByDescending(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)),
			_ => rows.OrderBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)),
		};
		var page = await sorted.ThenBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)).ThenBy(r => r.Id)
			.Skip((filter.Page - 1) * filter.PageSize).Take(filter.PageSize).ToListAsync(ct);
		return (page.Select(r => new DiscountRow(r.PublicId, r.Name, r.From, r.To, r.Type, r.Value)).ToList(), total);
	}

	public Task LockPropertyAsync(long propertyId, CancellationToken ct = default)
		=> _db.Properties.IgnoreQueryFilters().Where(p => p.Id == propertyId).Select(p => p.Id).ForUpdate().ToListAsync(ct);

	public Task LockAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.Discounts.Where(x => x.PropertyId == propertyId && x.PublicId == publicId).Select(x => x.Id).ForUpdate().ToListAsync(ct);

	public async Task<(IReadOnlyList<string> Codes, IReadOnlyList<string> Names)> ListCodesAndNamesAsync(long propertyId, CancellationToken ct = default)
	{
		var rows = await _db.Discounts.AsNoTracking().Where(d => d.PropertyId == propertyId).Select(d => new { d.Code, d.Name }).ToListAsync(ct);
		return (rows.Select(r => r.Code).ToList(), rows.Where(r => r.Name != null).Select(r => r.Name!).ToList());
	}

	public Task<bool> CodeExistsAsync(long propertyId, string code, long? exceptId, CancellationToken ct = default)
	{
		var upper = code.Trim().ToUpper();
		return _db.Discounts.AnyAsync(d => d.PropertyId == propertyId && d.Code.Trim().ToUpper() == upper && d.Id != exceptId, ct);
	}

	public async Task<IReadOnlyList<Discount>> ListActiveWithCodeByNameAsync(long propertyId, CancellationToken ct = default)
		=> await _db.Discounts.Include(d => d.ValidityWindows).AsNoTracking()
			.Where(d => d.PropertyId == propertyId && d.RequiresCode && d.IsActive && d.Code != "")
			.OrderBy(d => EF.Functions.Collate(d.Name ?? d.Code, NaturalSort.Collation)).ThenBy(d => d.Id)
			.AsSplitQuery().ToListAsync(ct);

	public async Task<IReadOnlyList<(Guid PublicId, string Code)>> ListActiveCodesAsync(long propertyId, CancellationToken ct = default)
		=> (await _db.Discounts.AsNoTracking()
			.Where(d => d.PropertyId == propertyId && d.RequiresCode && d.IsActive && d.Code != "")
			.OrderBy(d => EF.Functions.Collate(d.Code, NaturalSort.Collation)).ThenBy(d => d.Id)
			.Select(d => new { d.PublicId, d.Code }).ToListAsync(ct))
			.Select(d => (d.PublicId, d.Code)).ToList();

	public async Task<IReadOnlyList<Discount>> ListIssuedForReservationAsync(long propertyId, Guid reservationId, CancellationToken ct = default)
		=> await WithChildren().Where(d => d.PropertyId == propertyId && d.IssuedForReservationId == reservationId).ToListAsync(ct);

	public void Add(Discount discount) => _db.Discounts.Add(discount);

	/// <summary>
	/// Un solo UPDATE condizionato: due prenotazioni contemporanee non possono prendere entrambe l'ultimo utilizzo, perché
	/// la condizione sul massimo si valuta sulla riga bloccata dall'aggiornamento.
	/// </summary>
	public async Task<bool> TryRedeemAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> await _db.Discounts
			.Where(d => d.PropertyId == propertyId && d.PublicId == publicId && (d.MaxUses == null || d.UsedCount < d.MaxUses))
			.ExecuteUpdateAsync(u => u.SetProperty(d => d.UsedCount, d => d.UsedCount + 1).SetProperty(d => d.UpdatedAt, _clock.UtcNow), ct) == 1;

	public async Task ReleaseAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> await _db.Discounts
			.Where(d => d.PropertyId == propertyId && d.PublicId == publicId && d.UsedCount > 0)
			.ExecuteUpdateAsync(u => u.SetProperty(d => d.UsedCount, d => d.UsedCount - 1).SetProperty(d => d.UpdatedAt, _clock.UtcNow), ct);

	public void Remove(Discount discount) => _db.Discounts.Remove(discount);

	private IQueryable<Discount> WithChildren()
		=> _db.Discounts.Include(d => d.ValidityWindows).ThenInclude(w => w.TimeRanges).Include(d => d.RestrictedSectors).Include(d => d.TimeRanges)
			.AsSplitQuery();
}
