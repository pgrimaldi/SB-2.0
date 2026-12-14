using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;

namespace Module.Catalog.Infrastructure.Repositories;

public sealed class SeasonRepository : ISeasonRepository
{
	private readonly DbContext _db;

	public SeasonRepository(DbContext db) => _db = db;

	public Task<PricingSeason?> FindAsync(long propertyId, CancellationToken ct = default)
		=> _db.PricingSeasons.Include(s => s.TariffPeriods).Include(s => s.NextSeasonPeriods).AsSplitQuery().FirstOrDefaultAsync(s => s.PropertyId == propertyId, ct);

	public void Add(PricingSeason season) => _db.PricingSeasons.Add(season);

	public Task LockPropertyAsync(long propertyId, CancellationToken ct = default)
		=> _db.Properties.IgnoreQueryFilters().Where(p => p.Id == propertyId).Select(p => p.Id).ForUpdate().ToListAsync(ct);

	public async Task<IReadOnlySet<short>> ListDeletedPeriodKeysAsync(long propertyId, CancellationToken ct = default)
		=> (await _db.TariffPeriods.IgnoreQueryFilters().AsNoTracking()
			.Where(p => _db.PricingSeasons.Any(s => s.Id == p.SeasonId && s.PropertyId == propertyId))
			.GroupBy(p => p.PeriodGroupKey)
			.Where(g => g.All(p => p.DeletedAt != null))
			.Select(g => g.Key)
			.ToListAsync(ct)).ToHashSet();

	public async Task<IReadOnlyList<string>> ListServicesUsingPeriodAsync(long propertyId, short groupKey, CancellationToken ct = default)
	{
		var priced = await (
			from price in _db.ServiceSaleItemPeriodPrices
			join item in _db.ServiceSaleItems on price.SaleItemId equals item.Id
			where item.PropertyId == propertyId && item.HasPeriodPrices && price.TariffPeriodGroup == groupKey
			select item.Name).ToListAsync(ct);
		var hourly = await (
			from option in _db.ServiceHourlyOptions
			join item in _db.ServiceSaleItems on option.SaleItemId equals item.Id
			where item.PropertyId == propertyId && item.HasPeriodPrices && option.PeriodGroupKey == groupKey
			select item.Name).ToListAsync(ct);
		return priced.Concat(hourly).Distinct().ToList();
	}

	public async Task RemoveAllRowsPricesAsync(long propertyId, short groupKey, CancellationToken ct = default)
	{
		var rows = await (
			from price in _db.PriceListPeriodPrices
			join list in _db.PriceLists on price.PriceListId equals list.Id
			where list.PropertyId == propertyId && price.TariffPeriodGroup == groupKey && price.SectorId == null
			select price).ToListAsync(ct);
		if (rows.Count == 0)
			return;
		var ids = rows.Select(r => r.Id).ToList();
		_db.PriceListStayPrices.RemoveRange(await _db.PriceListStayPrices.Where(s => ids.Contains(s.PeriodPriceId)).ToListAsync(ct));
		_db.PriceListPeriodPrices.RemoveRange(rows);
	}

	public async Task<IReadOnlyList<string>> ListPeriodUsagesAsync(long propertyId, short groupKey, CancellationToken ct = default)
	{
		var own = await (
			from price in _db.PriceListPeriodPrices
			join list in _db.PriceLists on price.PriceListId equals list.Id
			where list.PropertyId == propertyId && price.TariffPeriodGroup == groupKey && price.SectorId != null
			select list.Name).Distinct().ToListAsync(ct);

		var agreements = await (
			from price in _db.AgreementPriceListPeriodPrices
			join list in _db.AgreementPriceLists on price.PriceListId equals list.Id
			join partner in _db.AgreementPartners on list.PartnerId equals partner.Id
			where partner.PropertyId == propertyId && price.TariffPeriodGroup == groupKey
			select partner.Name + " – " + list.Name).Distinct().ToListAsync(ct);

		return [.. own, .. agreements];
	}
}

public sealed class SectorRepository : ISectorRepository
{
	private readonly DbContext _db;

	public SectorRepository(DbContext db) => _db = db;

	public async Task<IReadOnlyList<SectorRef>> FindRefsAsync(IReadOnlyCollection<long> ids, CancellationToken ct = default)
		=> ids.Count == 0
			? []
			: await _db.MapSectors.IgnoreQueryFilters().AsNoTracking().Where(s => ids.Contains(s.Id))
				.Select(s => new SectorRef(s.Id, s.PublicId, s.SortOrder, s.DeletedAt != null)).ToListAsync(ct);

	public async Task<IReadOnlyList<MapSector>> ListAsync(long propertyId, CancellationToken ct = default)
		=> await _db.MapSectors.AsNoTracking().Where(s => s.PropertyId == propertyId).OrderBy(s => s.SortOrder).ThenBy(s => s.Id).ToListAsync(ct);

	public async Task<(IReadOnlyList<MapSector> Sectors, int Total)> ListPageAsync(SectorPageFilter filter, CancellationToken ct = default)
	{
		var sectors = _db.MapSectors.AsNoTracking().Where(s => s.PropertyId == filter.PropertyId);
		if (filter.Search is { } search)
			sectors = sectors.Where(s => EF.Functions.ILike(s.Name, LikePattern.Contains(search), LikePattern.EscapeChar));

		var total = await sectors.CountAsync(ct);
		var sorted = (filter.SortByName, filter.Descending) switch
		{
			(true, false) => sectors.OrderBy(s => EF.Functions.Collate(s.Name, NaturalSort.Collation)).ThenBy(s => s.SortOrder),
			(true, true) => sectors.OrderByDescending(s => EF.Functions.Collate(s.Name, NaturalSort.Collation)).ThenBy(s => s.SortOrder),
			_ => sectors.OrderBy(s => s.SortOrder),
		};
		var page = await sorted.ThenBy(s => s.Id).Skip((filter.Page - 1) * filter.PageSize).Take(filter.PageSize).ToListAsync(ct);
		return (page, total);
	}

	public Task<MapSector?> FindAsync(long propertyId, Guid publicId, CancellationToken ct = default)
		=> _db.MapSectors.FirstOrDefaultAsync(s => s.PropertyId == propertyId && s.PublicId == publicId, ct);

	public async Task<IReadOnlyList<MapSector>> FindManyAsync(long propertyId, IReadOnlyCollection<Guid> publicIds, CancellationToken ct = default)
		=> await _db.MapSectors.Where(s => s.PropertyId == propertyId && publicIds.Contains(s.PublicId)).ToListAsync(ct);

	public async Task<IReadOnlyList<string>> ListNamesAsync(long propertyId, CancellationToken ct = default)
		=> await _db.MapSectors.AsNoTracking().Where(s => s.PropertyId == propertyId).Select(s => s.Name).ToListAsync(ct);

	public Task<bool> NameExistsAsync(long propertyId, string name, long? exceptId, CancellationToken ct = default)
	{
		var lower = name.ToLower();
		return _db.MapSectors.AnyAsync(s => s.PropertyId == propertyId && s.Name.ToLower() == lower && s.Id != exceptId, ct);
	}

	public async Task<short> NextSortOrderAsync(long propertyId, CancellationToken ct = default)
		=> (short)((await _db.MapSectors.Where(s => s.PropertyId == propertyId).MaxAsync(s => (short?)s.SortOrder, ct) ?? -1) + 1);

	/// <summary>
	/// Usi del settore fra le righe non eliminate di padri non eliminati (il filtro globale vale su ogni DbSet). Un
	/// articolo aggiuntivo conta solo per le righe che il suo pannello mostra: prezzi stagionali, per periodo e
	/// intermedi, non i settori abilitati e i prezzi ridotti, che l'utente non potrebbe togliere. I limiti di
	/// soggiorno online contano solo se la loro riga di opzioni non è eliminata.
	/// </summary>
	public async Task<SectorUsage> CountUsagesAsync(long sectorId, CancellationToken ct = default)
	{
		var priceLists = await _db.PriceLists.CountAsync(l =>
			_db.PriceListSectorPrices.Any(p => p.PriceListId == l.Id && p.SectorId == sectorId)
			|| _db.PriceListPeriodPrices.Any(p => p.PriceListId == l.Id
				&& (p.SectorId == sectorId || _db.PriceListStayPrices.Any(s => s.PeriodPriceId == p.Id && s.SectorId == sectorId)))
			|| (l.Kind == PriceListKind.Package && _db.PriceListReducedPrices.Any(r => r.PriceListId == l.Id && r.SectorId == sectorId))
			|| (l.Kind == PriceListKind.Package && _db.PriceListSectors.Any(x => x.PriceListId == l.Id && x.SectorId == sectorId)), ct);
		return new SectorUsage(
			await _db.MapSpots.CountAsync(s => s.SectorId == sectorId, ct),
			priceLists + await _db.AgreementPriceListSectorPrices.CountAsync(p => p.SectorId == sectorId, ct),
			await _db.OnlineStayLimits.CountAsync(l => l.SectorId == sectorId && _db.OnlineBookingSettings.Any(s => s.Id == l.SettingsId), ct),
			await _db.Discounts.CountAsync(d => _db.DiscountSectors.Any(x => x.DiscountId == d.Id && x.SectorId == sectorId), ct),
			await _db.ServiceSaleItems.CountAsync(s => s.IsSectorRestricted
				&& _db.ServiceSaleItemSectors.Any(x => x.SaleItemId == s.Id && x.SectorId == sectorId), ct),
			await _db.AutomaticPrices.CountAsync(a => a.IsSectorRestricted
				&& _db.AutomaticPriceSectors.Any(x => x.AutomaticPriceId == a.Id && x.SectorId == sectorId), ct));
	}

	public void Add(MapSector sector) => _db.MapSectors.Add(sector);

	public void Remove(MapSector sector) => _db.MapSectors.Remove(sector);
}
