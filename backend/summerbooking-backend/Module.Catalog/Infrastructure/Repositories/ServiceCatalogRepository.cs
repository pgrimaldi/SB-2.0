using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Localization;

namespace Module.Catalog.Infrastructure.Repositories;

public sealed class ServiceCatalogRepository : IServiceCatalogRepository
{
	private readonly DbContext _db;

	public ServiceCatalogRepository(DbContext db) => _db = db;

	public async Task<(IReadOnlyList<ServiceSaleItem> Items, int Total)> ListAsync(ServiceFilter filter, int page, int pageSize, CancellationToken ct = default)
	{
		var items = _db.ServiceSaleItems.AsNoTracking().Where(s => s.PropertyId == filter.PropertyId);
		if (filter.Kind is { } kind)
			items = items.Where(s => s.Kind == kind);
		if (filter.Search is { } search)
			items = items.Where(s => EF.Functions.ILike(s.Name, LikePattern.Contains(search), LikePattern.EscapeChar));

		var total = await items.CountAsync(ct);
		var sorted = (filter.SortBy, filter.Descending) switch
		{
			(ServiceSortFields.Price, false) => items.OrderBy(s => s.Price),
			(ServiceSortFields.Price, true) => items.OrderByDescending(s => s.Price),
			(_, true) => items.OrderByDescending(s => s.Name),
			_ => items.OrderBy(s => s.Name),
		};
		var result = await sorted.ThenBy(s => s.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
		return (result, total);
	}

	public async Task<IReadOnlyList<ServiceSaleItem>> ListAllAsync(long propertyId, CancellationToken ct = default)
		=> await _db.ServiceSaleItems.AsNoTracking().Where(s => s.PropertyId == propertyId).OrderBy(s => s.Kind).ThenBy(s => s.Name).ToListAsync(ct);

	public async Task<IReadOnlyList<ServiceSaleItem>> ListWithAvailabilityAsync(long propertyId, CancellationToken ct = default)
		=> await _db.ServiceSaleItems
			.Include(s => s.BookingOptions)
			.Include(s => s.HourlyOptions).ThenInclude(h => h.Slots)
			.AsSplitQuery().AsNoTracking()
			.Where(s => s.PropertyId == propertyId)
			.ToListAsync(ct);

	public Task<ServiceSaleItem?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> WithChildren().FirstOrDefaultAsync(s => s.PropertyId == propertyId && s.PublicId == publicId, ct);

	public async Task<IReadOnlyList<ServiceSaleItem>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await _db.ServiceSaleItems.Where(s => s.PropertyId == propertyId && publicIds.Contains(s.PublicId)).ToListAsync(ct);

	public async Task<IReadOnlyDictionary<Guid, long>> FindIdsAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> publicIds.Count == 0
			? new Dictionary<Guid, long>()
			: await _db.ServiceSaleItems.AsNoTracking().Where(s => s.PropertyId == propertyId && publicIds.Contains(s.PublicId))
				.ToDictionaryAsync(s => s.PublicId, s => s.Id, ct);

	public async Task<IReadOnlyDictionary<long, Guid>> FindPublicIdsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default)
		=> ids.Count == 0
			? new Dictionary<long, Guid>()
			: await _db.ServiceSaleItems.AsNoTracking().Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.PublicId, ct);

	public void Add(ServiceSaleItem item) => _db.ServiceSaleItems.Add(item);

	public void Remove(ServiceSaleItem item) => _db.ServiceSaleItems.Remove(item);

	public async Task<int?> FindIconIdAsync(Guid publicId, CancellationToken ct = default)
		=> await _db.ServiceTypeIcons.AsNoTracking().Where(i => i.PublicId == publicId && i.IsActive).Select(i => (int?)i.Id).FirstOrDefaultAsync(ct);

	public async Task<IReadOnlyDictionary<int, (Guid PublicId, long? AssetId)>> FindIconsAsync(IReadOnlyCollection<int> ids, CancellationToken ct = default)
		=> ids.Count == 0
			? new Dictionary<int, (Guid, long?)>()
			: (await _db.ServiceTypeIcons.AsNoTracking().Where(i => ids.Contains(i.Id)).Select(i => new { i.Id, i.PublicId, i.IconAssetId }).ToListAsync(ct))
				.ToDictionary(i => i.Id, i => (i.PublicId, i.IconAssetId));

	public async Task<IReadOnlyList<AutomaticPrice>> ListAutomaticAsync(long propertyId, CancellationToken ct = default)
		=> await AutomaticWithChildren().AsNoTracking().Where(a => a.PropertyId == propertyId).OrderBy(a => a.Name).ToListAsync(ct);

	public Task<AutomaticPrice?> FindAutomaticAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> AutomaticWithChildren().FirstOrDefaultAsync(a => a.PropertyId == propertyId && a.PublicId == publicId, ct);

	public async Task<IReadOnlyList<AutomaticPrice>> ListAutomaticForServiceAsync(long saleItemId, CancellationToken ct = default)
		=> await _db.AutomaticPrices.Include(a => a.Services).Where(a => a.Services.Any(s => s.SaleItemId == saleItemId)).ToListAsync(ct);

	public void AddAutomatic(AutomaticPrice price) => _db.AutomaticPrices.Add(price);

	public void RemoveAutomatic(AutomaticPrice price) => _db.AutomaticPrices.Remove(price);

	public async Task<IReadOnlyList<TableService>> ListTablesAsync(long propertyId, CancellationToken ct = default)
		=> await TablesWithChildren().AsNoTracking().Where(t => t.PropertyId == propertyId).OrderBy(t => t.Name).ToListAsync(ct);

	public Task<TableService?> FindTableAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> TablesWithChildren().FirstOrDefaultAsync(t => t.PropertyId == propertyId && t.PublicId == publicId, ct);

	public void AddTable(TableService service) => _db.TableServices.Add(service);

	public void RemoveTable(TableService service) => _db.TableServices.Remove(service);

	public async Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> ListServicePageAsync(NamedPageFilter f, ServiceSaleKind kind, CancellationToken ct = default)
	{
		var rows = _db.ServiceSaleItems.AsNoTracking().Where(s => s.PropertyId == f.PropertyId && s.Kind == kind).Select(s => new
		{
			s.Id,
			s.PublicId,
			Name = s.Translations.Where(t => t.Language == f.Language).Select(t => t.Name).FirstOrDefault() ?? s.Name,
			s.Category,
			s.Price,
		});
		if (f.Search is { } search)
			rows = rows.Where(r => EF.Functions.ILike(r.Name, LikePattern.Contains(search), LikePattern.EscapeChar));
		var total = await rows.CountAsync(ct);
		var sorted = (f.SortField, f.Descending) switch
		{
			(ServicePanelSortFields.Category, false) => rows.OrderBy(r => r.Category == null).ThenBy(r => r.Category),
			(ServicePanelSortFields.Category, true) => rows.OrderBy(r => r.Category == null).ThenByDescending(r => r.Category),
			(ServicePanelSortFields.Price, false) => rows.OrderBy(r => r.Price),
			(ServicePanelSortFields.Price, true) => rows.OrderByDescending(r => r.Price),
			(_, true) => rows.OrderByDescending(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)),
			_ => rows.OrderBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)),
		};
		var page = await sorted.ThenBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)).ThenBy(r => r.Id)
			.Skip((f.Page - 1) * f.PageSize).Take(f.PageSize).ToListAsync(ct);
		return (page.Select(r => new ServicePanelRow(r.PublicId, r.Name, r.Category, r.Price)).ToList(), total);
	}

	public async Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> ListAutomaticPageAsync(NamedPageFilter f, CancellationToken ct = default)
	{
		var rows = _db.AutomaticPrices.AsNoTracking().Where(a => a.PropertyId == f.PropertyId).Select(a => new
		{
			a.Id,
			a.PublicId,
			Name = a.Translations.Where(t => t.Language == f.Language).Select(t => t.Name).FirstOrDefault() ?? a.Name,
			a.Price,
		});
		if (f.Search is { } search)
			rows = rows.Where(r => EF.Functions.ILike(r.Name, LikePattern.Contains(search), LikePattern.EscapeChar));
		var total = await rows.CountAsync(ct);
		var sorted = (f.SortField, f.Descending) switch
		{
			(ServicePanelSortFields.Price, false) => rows.OrderBy(r => r.Price),
			(ServicePanelSortFields.Price, true) => rows.OrderByDescending(r => r.Price),
			(_, true) => rows.OrderByDescending(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)),
			_ => rows.OrderBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)),
		};
		var page = await sorted.ThenBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)).ThenBy(r => r.Id)
			.Skip((f.Page - 1) * f.PageSize).Take(f.PageSize).ToListAsync(ct);
		return (page.Select(r => new ServicePanelRow(r.PublicId, r.Name, null, r.Price)).ToList(), total);
	}

	public async Task<(IReadOnlyList<ServicePanelRow> Rows, int Total)> ListTablePageAsync(NamedPageFilter f, CancellationToken ct = default)
	{
		var rows = _db.TableServices.AsNoTracking().Where(t => t.PropertyId == f.PropertyId).Select(t => new
		{
			t.Id,
			t.PublicId,
			Name = t.Translations.Where(x => x.Language == f.Language).Select(x => x.Name).FirstOrDefault() ?? t.Name,
		});
		if (f.Search is { } search)
			rows = rows.Where(r => EF.Functions.ILike(r.Name, LikePattern.Contains(search), LikePattern.EscapeChar));
		var total = await rows.CountAsync(ct);
		var sorted = f.Descending
			? rows.OrderByDescending(r => EF.Functions.Collate(r.Name, NaturalSort.Collation))
			: rows.OrderBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation));
		var page = await sorted.ThenBy(r => r.Id).Skip((f.Page - 1) * f.PageSize).Take(f.PageSize).ToListAsync(ct);
		return (page.Select(r => new ServicePanelRow(r.PublicId, r.Name, null, 0)).ToList(), total);
	}

	public async Task<IReadOnlyList<(Guid PublicId, ServiceSaleKind Kind, string Name)>> ListServiceNamesAsync(
		long propertyId, AppLanguage language, CancellationToken ct = default)
		=> (await _db.ServiceSaleItems.AsNoTracking().Where(s => s.PropertyId == propertyId)
			.Select(s => new { s.Id, s.PublicId, s.Kind, Name = s.Translations.Where(t => t.Language == language).Select(t => t.Name).FirstOrDefault() ?? s.Name })
			.OrderBy(r => EF.Functions.Collate(r.Name, NaturalSort.Collation)).ThenBy(r => r.Id)
			.ToListAsync(ct)).Select(r => (r.PublicId, r.Kind, r.Name)).ToList();

	public async Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListServiceNamesByLanguageAsync(
		long propertyId, ServiceSaleKind kind, CancellationToken ct = default)
	{
		var items = _db.ServiceSaleItems.AsNoTracking().Where(s => s.PropertyId == propertyId && s.Kind == kind);
		var main = await items.Select(s => new { s.DefaultLanguage, s.Name }).ToListAsync(ct);
		var translated = await items.SelectMany(s => s.Translations).Select(t => new { t.Language, t.Name }).ToListAsync(ct);
		return main.Select(m => (m.DefaultLanguage, m.Name)).Concat(translated.Select(t => (t.Language, t.Name))).ToList();
	}

	public async Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListAutomaticNamesByLanguageAsync(long propertyId, CancellationToken ct = default)
	{
		var items = _db.AutomaticPrices.AsNoTracking().Where(a => a.PropertyId == propertyId);
		var main = await items.Select(a => new { a.DefaultLanguage, a.Name }).ToListAsync(ct);
		var translated = await items.SelectMany(a => a.Translations).Select(t => new { t.Language, t.Name }).ToListAsync(ct);
		return main.Select(m => (m.DefaultLanguage, m.Name)).Concat(translated.Select(t => (t.Language, t.Name))).ToList();
	}

	public async Task<IReadOnlyList<(AppLanguage Language, string Name)>> ListTableNamesByLanguageAsync(long propertyId, CancellationToken ct = default)
	{
		var items = _db.TableServices.AsNoTracking().Where(a => a.PropertyId == propertyId);
		var main = await items.Select(a => new { a.DefaultLanguage, a.Name }).ToListAsync(ct);
		var translated = await items.SelectMany(a => a.Translations).Select(t => new { t.Language, t.Name }).ToListAsync(ct);
		return main.Select(m => (m.DefaultLanguage, m.Name)).Concat(translated.Select(t => (t.Language, t.Name))).ToList();
	}

	public async Task<IReadOnlyList<ServiceSaleItem>> FindManyWithChildrenAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await WithChildren().Where(s => s.PropertyId == propertyId && publicIds.Contains(s.PublicId)).ToListAsync(ct);

	public async Task<IReadOnlyList<AutomaticPrice>> FindAutomaticManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await AutomaticWithChildren().Where(a => a.PropertyId == propertyId && publicIds.Contains(a.PublicId)).ToListAsync(ct);

	public async Task<IReadOnlyList<TableService>> FindTablesManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await TablesWithChildren().Where(t => t.PropertyId == propertyId && publicIds.Contains(t.PublicId)).ToListAsync(ct);

	public Task LockServiceAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.ServiceSaleItems.Where(x => x.PropertyId == propertyId && x.PublicId == publicId).Select(x => x.Id).ForUpdate().ToListAsync(ct);

	public Task LockAutomaticAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.AutomaticPrices.Where(x => x.PropertyId == propertyId && x.PublicId == publicId).Select(x => x.Id).ForUpdate().ToListAsync(ct);

	public Task LockTableAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.TableServices.Where(x => x.PropertyId == propertyId && x.PublicId == publicId).Select(x => x.Id).ForUpdate().ToListAsync(ct);

	public async Task<IReadOnlyDictionary<int, ServiceIconRef>> FindIconRefsAsync(IReadOnlyCollection<int> ids, CancellationToken ct = default)
		=> ids.Count == 0
			? new Dictionary<int, ServiceIconRef>()
			: await _db.ServiceTypeIcons.IgnoreQueryFilters().AsNoTracking().Where(i => ids.Contains(i.Id))
				.Select(i => new ServiceIconRef(i.Id, i.Type, i.Name, i.Code, i.IsActive && i.DeletedAt == null))
				.ToDictionaryAsync(i => i.Id, ct);

	public async Task<int?> FindIconIdByCodeAsync(IReadOnlyCollection<ServiceSaleKind> types, string code, CancellationToken ct = default)
		=> await _db.ServiceTypeIcons.AsNoTracking().Where(i => i.Code == code && i.IsActive && types.Contains(i.Type))
			.OrderBy(i => i.Id).Select(i => (int?)i.Id).FirstOrDefaultAsync(ct);

	public async Task<IReadOnlyDictionary<long, (Guid PublicId, ServiceSaleKind Kind)>> FindServiceRefsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default)
		=> ids.Count == 0
			? new Dictionary<long, (Guid, ServiceSaleKind)>()
			: (await _db.ServiceSaleItems.AsNoTracking().Where(s => ids.Contains(s.Id)).Select(s => new { s.Id, s.PublicId, s.Kind }).ToListAsync(ct))
				.ToDictionary(s => s.Id, s => (s.PublicId, s.Kind));

	private IQueryable<ServiceSaleItem> WithChildren()
		=> _db.ServiceSaleItems
			.Include(s => s.Variants).Include(s => s.Translations).Include(s => s.BookingOptions)
			.Include(s => s.PeriodPrices).Include(s => s.Sectors).Include(s => s.TimeSlots).Include(s => s.HourlyOptions)
			.AsSplitQuery();

	private IQueryable<AutomaticPrice> AutomaticWithChildren()
		=> _db.AutomaticPrices.Include(a => a.Translations).Include(a => a.Services).Include(a => a.Periods).ThenInclude(p => p.TimeRanges)
			.Include(a => a.Sectors).AsSplitQuery();

	private IQueryable<TableService> TablesWithChildren()
		=> _db.TableServices.Include(t => t.Translations).Include(t => t.TableTypes)
			.Include(t => t.Availabilities).ThenInclude(a => a.Slots).AsSplitQuery();
}
