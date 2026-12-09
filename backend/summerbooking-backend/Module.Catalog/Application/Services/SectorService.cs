using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Security;

namespace Module.Catalog.Application.Services;

/// <summary>Impostazioni › Settori e file (settore e fila sono la stessa cosa).</summary>
public sealed class SectorService
{
	private readonly ISectorRepository _sectors;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly SaveSectorRequestValidator _validator;
	private readonly SectorTableQueryValidator _tableValidator;
	private readonly SectorIdsRequestValidator _idsValidator;

	private const int CopyAttempts = 3;
	private const string NameConstraint = "uq_catalog_map_sectors_property_name";

	public SectorService(
		ISectorRepository sectors, IUnitOfWork unitOfWork, CurrentProperty property, ICurrentUser user, CatalogAudit audit,
		SaveSectorRequestValidator validator, SectorTableQueryValidator tableValidator, SectorIdsRequestValidator idsValidator)
	{
		_sectors = sectors;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_validator = validator;
		_tableValidator = tableValidator;
		_idsValidator = idsValidator;
	}

	/// <summary>Tabella di Impostazioni › Settori e file, con la versione di ogni riga.</summary>
	public async Task<TablePage<SectorRowDto>> TableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_tableValidator.EnsureValid(query);
		var filter = new SectorPageFilter(propertyId, query.SearchText, query.SortField == SectorSortFields.SectorName,
			query.Descending, query.Page, query.PageSize);
		var (sectors, total) = await _sectors.ListPageAsync(filter, ct);
		return new TablePage<SectorRowDto>(total,
			sectors.Select(s => new SectorRowDto(s.PublicId, s.Name, VersionTag.FromRowVersion(s.Version))).ToList());
	}

	public async Task<IReadOnlyList<SectorDto>> ListAsync(CancellationToken ct = default)
		=> (await _sectors.ListAsync(await _property.IdAsync(ct), ct)).Select(SectorDto.FromEntity).ToList();

	/// <summary>Tendina dei settori, nell'ordine dei settori.</summary>
	public async Task<IReadOnlyList<ComboboxItem>> ComboboxAsync(CancellationToken ct = default)
		=> (await _sectors.ListAsync(await _property.IdAsync(ct), ct)).Select(s => new ComboboxItem(s.PublicId, s.Name)).ToList();

	public async Task<SectorDto> CreateAsync(SaveSectorRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var propertyId = await _property.IdAsync(ct);
		await EnsureNameFreeAsync(propertyId, request.Name, null, ct);

		var sector = MapSector.Create(propertyId, request.Name, await _sectors.NextSortOrderAsync(propertyId, ct), _user.UserId);
		_sectors.Add(sector);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.SectorCreated, sector, ct);
		return SectorDto.FromEntity(sector);
	}

	/// <summary>Rinomina con il controllo di versione; restituisce anche la nuova versione per l'ETag.</summary>
	public async Task<(SectorDto Sector, string Version)> UpdateAsync(Guid id, SaveSectorRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_validator.EnsureValid(request);
		var sector = await _sectors.FindAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.SectorNotFound);
		VersionTag.EnsureMatches(VersionTag.FromRowVersion(sector.Version), expectedVersion);
		await EnsureNameFreeAsync(sector.PropertyId, request.Name, sector.Id, ct);

		sector.Rename(request.Name);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.SectorUpdated, sector, ct);
		return (SectorDto.FromEntity(sector), VersionTag.FromRowVersion(sector.Version));
	}

	public async Task DeleteAsync(Guid id, CancellationToken ct = default)
	{
		var sector = await LoadAsync(id, ct);
		if (await InUseErrorAsync(sector, ct) is { } inUse)
			throw inUse;

		_sectors.Remove(sector);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.SectorDeleted, sector, ct);
	}

	/// <summary>
	/// Elimina tutti i settori o nessuno: prima che esistano tutti, poi che nessuno sia usato. L'errore è quello del primo
	/// settore nell'ordine della richiesta.
	/// </summary>
	public async Task DeleteAllAsync(SectorIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_idsValidator.EnsureValid(request);
		var sectors = await LoadAllAsync(propertyId, request.IdSectors!, ct);
		foreach (var sector in sectors)
			if (await InUseErrorAsync(sector, ct) is { } inUse)
				throw inUse;

		foreach (var sector in sectors)
			_sectors.Remove(sector);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var sector in sectors)
			await RecordAsync(AuditActionCodes.Catalog.SectorDeleted, sector, ct);
	}

	/// <summary>
	/// Duplica tutti i settori o nessuno: copie in fondo all'ordine, nell'ordine della richiesta. Se un altro
	/// salvataggio prende uno dei nomi nel frattempo, si ricalcolano e si riprova.
	/// </summary>
	public async Task DuplicateAllAsync(SectorIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_idsValidator.EnsureValid(request);
		var sources = await LoadAllAsync(propertyId, request.IdSectors!, ct);

		for (var attempt = 1; ; attempt++)
		{
			var taken = CopyNames.Taken(await _sectors.ListNamesAsync(propertyId, ct));
			var order = await _sectors.NextSortOrderAsync(propertyId, ct);
			var copies = sources.Select((s, i) => MapSector.Create(propertyId, CopyNames.Next(s.Name, MapSector.NameMaxLength, taken),
				(short)(order + i), _user.UserId)).ToList();
			foreach (var copy in copies)
				_sectors.Add(copy);
			if (await _unitOfWork.TrySaveChangesAsync(NameConstraint, ct))
			{
				foreach (var copy in copies)
					await RecordAsync(AuditActionCodes.Catalog.SectorCreated, copy, ct);
				return;
			}
			foreach (var copy in copies)
				_sectors.Remove(copy);
			if (attempt == CopyAttempts)
				throw DomainException.Conflict(CatalogErrors.SectorNameTaken);
		}
	}

	private async Task<IReadOnlyList<MapSector>> LoadAllAsync(long propertyId, IReadOnlyList<Guid> ids, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _sectors.FindManyAsync(propertyId, distinct, ct)).ToDictionary(s => s.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.SectorNotFound)).ToList();
	}

	private async Task<DomainException?> InUseErrorAsync(MapSector sector, CancellationToken ct)
	{
		var usage = await _sectors.CountUsagesAsync(sector.Id, ct);
		return usage.Any
			? DomainException.Conflict(CatalogErrors.SectorInUse, new Dictionary<string, object?>
			{
				["sectorName"] = sector.Name,
				["mapSpots"] = usage.MapSpots,
				["priceLists"] = usage.PriceLists,
				["stayLimits"] = usage.StayLimits,
				["discounts"] = usage.Discounts,
				["services"] = usage.Services,
				["automaticPrices"] = usage.AutomaticPrices,
			})
			: null;
	}

	private async Task<MapSector> LoadAsync(Guid id, CancellationToken ct)
		=> await _sectors.FindAsync(await _property.IdAsync(ct), id, ct) ?? throw DomainException.NotFound(CatalogErrors.SectorNotFound);

	private async Task EnsureNameFreeAsync(long propertyId, string name, long? exceptId, CancellationToken ct)
	{
		if (await _sectors.NameExistsAsync(propertyId, name.Trim(), exceptId, ct))
			throw DomainException.Conflict(CatalogErrors.SectorNameTaken);
	}

	private Task RecordAsync(string actionCode, MapSector sector, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.Sector, sector.PublicId,
			new Dictionary<string, object?> { ["name"] = sector.Name }, ct);
}
