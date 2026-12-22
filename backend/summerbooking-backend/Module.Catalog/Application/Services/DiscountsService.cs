using System.Globalization;
using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Module.Catalog.Domain.Pricing;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Infrastructure;
using Shared.Localization;
using Shared.Security;
using Shared.Utils;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Impostazioni › Sconti e voucher. Uno sconto per prenotazione e il calcolo sono del motore di prezzo. Ogni scrittura che
/// sceglie un codice (aggiunta, modifica, duplicazione) tiene in transazione il lock sulla riga dello stabilimento fino al
/// commit: il controllo del codice già usato, la scelta dei codici delle copie e il salvataggio passano uno alla volta,
/// quindi l'indice unico sui codici non scatta e il codice già usato risponde sempre con il codice.
/// </summary>
public sealed class DiscountsService
{
	private const string DayFormat = "yyyy-MM-dd";

	private readonly IDiscountRepository _repository;
	private readonly ISectorRepository _sectors;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly DiscountQueryValidator _queryValidator;
	private readonly SaveDiscountRequestValidator _validator;
	private readonly BulkIdsRequestValidator _bulkValidator;
	private readonly DiscountTableQueryValidator _tableValidator;
	private readonly SaveVoucherRequestValidator _voucherValidator;
	private readonly VoucherIdsRequestValidator _idsValidator;
	private readonly IDateTimeProvider _clock;

	public DiscountsService(
		IDiscountRepository repository, ISectorRepository sectors, IUnitOfWork unitOfWork, CurrentProperty property, ICurrentUser user,
		CatalogAudit audit, DiscountQueryValidator queryValidator, SaveDiscountRequestValidator validator, BulkIdsRequestValidator bulkValidator,
		DiscountTableQueryValidator tableValidator, SaveVoucherRequestValidator voucherValidator, VoucherIdsRequestValidator idsValidator,
		IDateTimeProvider clock)
	{
		_clock = clock;
		_repository = repository;
		_sectors = sectors;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_queryValidator = queryValidator;
		_validator = validator;
		_bulkValidator = bulkValidator;
		_tableValidator = tableValidator;
		_voucherValidator = voucherValidator;
		_idsValidator = idsValidator;
	}

	public async Task<PagedResult<DiscountDto>> ListAsync(DiscountQuery query, CancellationToken ct = default)
	{
		_queryValidator.EnsureValid(query);
		var propertyId = await _property.IdAsync(ct);
		var (items, total) = await _repository.ListAsync(new DiscountFilter(propertyId, string.IsNullOrWhiteSpace(query.Search) ? null : query.Search.Trim(),
			query.SortBy, query.SortDir == SortDirections.Desc), query.Page, query.PageSize, ct);
		var sectors = await ContentMapping.SectorPublicIdsAsync(_sectors, propertyId, ct);
		return new PagedResult<DiscountDto>(total, query.Page, query.PageSize, items.Select(d => ToDto(d, sectors)).ToList());
	}

	public async Task<DiscountDto> GetAsync(Guid id, CancellationToken ct = default)
	{
		var discount = await LoadAsync(id, ct);
		return ToDto(discount, await ContentMapping.SectorPublicIdsAsync(_sectors, discount.PropertyId, ct));
	}

	public async Task<DiscountDto> CreateAsync(SaveDiscountRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var propertyId = await _property.IdAsync(ct);
		var discount = Discount.Create(propertyId, _user.UserId);
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			await ApplyAsync(discount, request, ct);
			_repository.Add(discount);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.DiscountCreated, discount, ct);
		_unitOfWork.ClearTracking();
		return await GetAsync(discount.PublicId, ct);
	}

	public async Task<DiscountDto> UpdateAsync(Guid id, SaveDiscountRequest request, CancellationToken ct = default)
	{
		_validator.EnsureValid(request);
		var propertyId = await _property.IdAsync(ct);
		Discount discount;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			await _repository.LockAsync(propertyId, id, ct);
			discount = await LoadAsync(id, ct);
			await ApplyAsync(discount, request, ct);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.DiscountUpdated, discount, ct);
		_unitOfWork.ClearTracking();
		return await GetAsync(discount.PublicId, ct);
	}

	public async Task DeleteAsync(Guid id, CancellationToken ct = default)
	{
		var discount = await LoadAsync(id, ct);
		_repository.Remove(discount);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.DiscountDeleted, discount, ct);
	}

	public async Task<BulkResult> DeleteManyAsync(BulkIdsRequest request, CancellationToken ct = default)
	{
		_bulkValidator.EnsureValid(request);
		var ids = request.Ids.Distinct().ToList();
		var found = await _repository.FindManyAsync(await _property.IdAsync(ct), ids, ct);
		foreach (var discount in found)
			_repository.Remove(discount);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var discount in found)
			await RecordAsync(AuditActionCodes.Catalog.DiscountDeleted, discount, ct);
		var done = found.Select(d => d.PublicId).ToHashSet();
		return new BulkResult(ids.Where(done.Contains).ToList(), ids.Where(i => !done.Contains(i)).Select(i => new BulkFailure(i, CatalogErrors.DiscountNotFound, null)).ToList());
	}

	/// <summary>Tabella di Impostazioni › Sconti e voucher.</summary>
	public async Task<TablePage<VoucherRowDto>> TableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_tableValidator.EnsureValid(query);
		var sortField = string.IsNullOrEmpty(query.SortField) ? DiscountTableFields.VoucherName : query.SortField;
		var (rows, total) = await _repository.ListPageAsync(
			new DiscountPageFilter(propertyId, query.SearchText, sortField, query.Descending, query.Page, query.PageSize), ct);
		return new TablePage<VoucherRowDto>(total, rows.Select(r => new VoucherRowDto(
			r.PublicId, r.Name, UtcDay(r.ValidFrom), UtcDay(r.ValidTo), Codes.Of(r.Type), r.Value)).ToList());
	}

	/// <summary>
	/// Tendina degli sconti da dare come voucher nell'eliminazione delle prenotazioni: solo quelli che il cliente può usare
	/// (con il codice, attivi, con utilizzi rimasti e non scaduti), per nome in ordine naturale.
	/// </summary>
	public async Task<IReadOnlyList<DiscountVoucherComboboxItem>> VoucherComboboxAsync(CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		var today = DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow));
		return (await _repository.ListActiveWithCodeByNameAsync(propertyId, ct))
			.Where(d => DiscountRules.IsUsableAsVoucher(d, today))
			.Select(d => new DiscountVoucherComboboxItem(d.PublicId, d.Name ?? d.Code, d.MaxUses, d.UsedCount,
				d.MaxUses is { } max ? Math.Max(0, max - d.UsedCount) : null))
			.ToList();
	}

	/// <summary>
	/// Tendina di «Applica codice sconto»: i codici degli sconti attivi, per codice in ordine naturale. Date, giorni, canale
	/// e utilizzi rimasti li controlla il salvataggio della prenotazione.
	/// </summary>
	public async Task<IReadOnlyList<ComboboxItem>> CodeComboboxAsync(CancellationToken ct = default)
		=> (await _repository.ListActiveCodesAsync(await _property.IdAsync(ct), ct)).Select(d => new ComboboxItem(d.PublicId, d.Code)).ToList();

	/// <summary>Lettura del popup di modifica, con la versione da rimandare nel salvataggio.</summary>
	public async Task<VoucherDto> GetSelectedAsync(string? idVoucher, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		var discount = await LoadAsync(ParseId(idVoucher), ct);
		return ToVoucherDto(discount, await _sectors.ListAsync(propertyId, ct));
	}

	/// <summary>Salvataggio del popup «Aggiungi nuovo sconto/voucher».</summary>
	public async Task AddAsync(SaveVoucherRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_voucherValidator.EnsureValid(request);
		var discount = Discount.Create(propertyId, _user.UserId);
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			await ApplyAsync(discount, request, ct);
			_repository.Add(discount);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.DiscountCreated, discount, ct);
	}

	/// <summary>
	/// Salvataggio del popup di modifica. Controllo della versione e scrittura stanno sotto il lock della riga: di due
	/// salvataggi con la stessa versione passa solo il primo.
	/// </summary>
	/// <returns>La nuova versione.</returns>
	public async Task<string> UpdateFromPanelAsync(SaveVoucherRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_voucherValidator.EnsureValid(request);
		var id = ParseId(request.IdVoucher);
		Discount discount;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			await _repository.LockAsync(propertyId, id, ct);
			discount = await LoadAsync(id, ct);
			VersionTag.EnsureMatches(ToVoucherDto(discount, await _sectors.ListAsync(propertyId, ct)).Version, expectedVersion);
			await ApplyAsync(discount, request, ct);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.DiscountUpdated, discount, ct);
		_unitOfWork.ClearTracking();
		return (await GetSelectedAsync(id.ToString(), ct)).Version;
	}

	/// <summary>Elimina tutti gli sconti o nessuno, con le loro righe figlie.</summary>
	public async Task DeleteAllAsync(VoucherIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_idsValidator.EnsureValid(request);
		var discounts = await LoadAllAsync(propertyId, request.IdVouchers!, ct);
		foreach (var discount in discounts)
			_repository.Remove(discount);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var discount in discounts)
			await RecordAsync(AuditActionCodes.Catalog.DiscountDeleted, discount, ct);
	}

	/// <summary>
	/// Duplica tutti gli sconti o nessuno. Codice e nome delle copie li sceglie il backend fra quelli liberi, sotto il lock
	/// dello stabilimento: nessun altro salvataggio prende un codice fra la scelta e il commit. La copia è spenta e mai usata.
	/// </summary>
	public async Task DuplicateAllAsync(VoucherIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_idsValidator.EnsureValid(request);
		List<Discount> copies;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockPropertyAsync(propertyId, ct);
			var sources = await LoadAllAsync(propertyId, request.IdVouchers!, ct);
			var (codes, names) = await _repository.ListCodesAndNamesAsync(propertyId, ct);
			var takenCodes = CopyNames.Taken(codes);
			var takenNames = CopyNames.Taken(names);
			copies = sources.Select(s => s.CopyAs(
				CopyNames.Next(s.Code, Discount.CodeMaxLength, takenCodes),
				s.Name is null ? null : CopyNames.Next(s.Name, Discount.NameMaxLength, takenNames),
				_user.UserId)).ToList();
			foreach (var copy in copies)
				_repository.Add(copy);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		foreach (var copy in copies)
			await RecordAsync(AuditActionCodes.Catalog.DiscountCreated, copy, ct);
	}

	private async Task ApplyAsync(Discount discount, SaveDiscountRequest r, CancellationToken ct)
	{
		Codes.TryParse<DiscountType>(r.Type, out var type);
		Codes.TryParse<DiscountScope>(r.Scope, out var scope);
		Codes.TryParse<DiscountApplicableChannel>(r.Channel, out var channel);
		var weekdays = ContentMapping.Weekdays(r.Weekdays);
		var ranges = (r.TimeRanges ?? []).OrderBy(t => t.From).Select(t => (t.From, t.To)).ToList();
		var windows = (r.Periods ?? []).Select(p => new DiscountWindow(p.StartsOn, p.EndsOn,
			p.Weekdays is null ? weekdays : ContentMapping.Weekdays(p.Weekdays),
			p.TimeRanges is null ? ranges : p.TimeRanges.Select(t => (t.From, t.To)).ToList())).ToList();
		var sectorIds = await CheckAsync(discount, r.Code, r.MaxUses, windows, scope, r.SectorIds, ct);

		discount.Update(new DiscountData(
			r.Code, ContentMapping.Clean(r.Name), r.RequiresCode, type, r.Value, scope,
			(r.ServiceCategories ?? []).Select(c => Codes.TryParse<DiscountServiceCategory>(c, out var v) ? v : default).ToList(), channel, r.MaxUses,
			r.IsActive, weekdays));
		discount.ReplaceTimeRanges(ranges);
		discount.ReplaceWindows(windows);
		discount.SetSectors(sectorIds);
	}

	/// <summary>Dal popup: canale, utilizzi e, senza periodi, giorni e fasce dello sconto restano com'erano.</summary>
	private async Task ApplyAsync(Discount discount, SaveVoucherRequest r, CancellationToken ct)
	{
		Codes.TryParse<DiscountType>(r.DiscountType, out var type);
		Codes.TryParse<DiscountScope>(r.DiscountScope, out var scope);
		var windows = (r.ValidityPeriods ?? []).Select(p => new DiscountWindow(
			DiscountRulesValidation.Day(p!.ValidFrom!.Value), DiscountRulesValidation.Day(p.ValidTo!.Value),
			p.DaysOfWeek!.Select(d => (Weekday)(d!.Value - 1)).ToList(),
			(p.TimeSlots ?? []).Select(s => (SaveBathhouseGeneralRequestValidator.Time(s!.From)!.Value, SaveBathhouseGeneralRequestValidator.Time(s.To)!.Value)).ToList()))
			.ToList();
		var code = r.VoucherCode!.Trim();
		var sectorIds = await CheckAsync(discount, code, r.MaxUseQuantity, windows, scope, r.IdSectors, ct);
		var isNew = discount.Id == 0;

		discount.Update(new DiscountData(
			code, r.VoucherName!.Trim(), r.IsCodeRequired!.Value, type, r.DiscountValue!.Value, scope,
			(r.ServiceCategories ?? []).Select(c => Codes.TryParse<DiscountServiceCategory>(c, out var v) ? v : default).ToList(),
			isNew ? DiscountApplicableChannel.ManagerAndOnline : discount.ApplicableChannel, r.MaxUseQuantity, r.IsEnabled!.Value, discount.Weekdays));
		discount.ReplaceWindows(windows);
		discount.SetSectors(sectorIds);
	}

	/// <summary>
	/// Controlli che guardano i dati salvati, nell'ordine degli errori: codice già usato, massimo sotto gli utilizzi,
	/// periodi sovrapposti, settori che non ci sono.
	/// </summary>
	/// <returns>Gli id interni dei settori scelti.</returns>
	private async Task<IReadOnlyList<long>> CheckAsync(
		Discount discount, string code, int? maxUses, IReadOnlyList<DiscountWindow> windows, DiscountScope scope, IReadOnlyList<Guid>? sectorIds,
		CancellationToken ct)
	{
		var trimmed = code.Trim();
		if (await _repository.CodeExistsAsync(discount.PropertyId, trimmed, discount.Id == 0 ? null : discount.Id, ct))
			throw DomainException.Conflict(CatalogErrors.DiscountCodeTaken, new Dictionary<string, object?> { ["code"] = trimmed });
		if (maxUses is not null && maxUses < discount.UsedCount)
			throw DomainException.Unprocessable(CatalogErrors.DiscountMaxUsesBelowUsed, new Dictionary<string, object?> { ["usedCount"] = discount.UsedCount });
		if (DiscountWindow.FirstOverlap(windows) is { } overlap)
		{
			var (first, second) = overlap;
			throw DomainException.Unprocessable(CatalogErrors.DiscountPeriodsOverlap, new Dictionary<string, object?>
			{
				["firstIndex"] = first,
				["firstFrom"] = Day(windows[first].StartsOn),
				["firstTo"] = Day(windows[first].EndsOn),
				["secondIndex"] = second,
				["secondFrom"] = Day(windows[second].StartsOn),
				["secondTo"] = Day(windows[second].EndsOn),
			});
		}
		return scope == DiscountScope.All ? [] : await ContentMapping.SectorIdsAsync(_sectors, discount.PropertyId, sectorIds, ct);
	}

	private async Task<Discount> LoadAsync(Guid id, CancellationToken ct)
		=> await _repository.FindAsync(await _property.IdAsync(ct), id, ct) ?? throw DomainException.NotFound(CatalogErrors.DiscountNotFound);

	private async Task<IReadOnlyList<Discount>> LoadAllAsync(long propertyId, IReadOnlyList<Guid> ids, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _repository.FindManyAsync(propertyId, distinct, ct)).ToDictionary(d => d.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.DiscountNotFound)).ToList();
	}

	private static Guid ParseId(string? id)
		=> Guid.TryParse(id, out var guid) ? guid : throw DomainException.NotFound(CatalogErrors.DiscountNotFound);

	private static DateTime? UtcDay(DateOnly? day) => day?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

	private static string Day(DateOnly day) => day.ToString(DayFormat, CultureInfo.InvariantCulture);

	private static string Time(TimeOnly time) => time.ToString(SaveBathhouseGeneralRequestValidator.TimeFormat, CultureInfo.InvariantCulture);

	/// <summary>Dati del popup in un ordine fisso, così la versione non dipende dall'ordine delle righe nel database.</summary>
	private static VoucherDto ToVoucherDto(Discount d, IReadOnlyList<MapSector> sectors)
	{
		var order = sectors.Select((s, i) => (s.Id, i)).ToDictionary(x => x.Id, x => x.i);
		var byId = sectors.ToDictionary(s => s.Id, s => s.PublicId);
		var dto = new VoucherDto(
			d.PublicId, d.Name, d.Code, d.RequiresCode,
			d.ValidityWindows.OrderBy(w => w.StartsOn).ThenBy(w => w.EndsOn).ThenBy(w => w.Id).Select(w => new VoucherPeriodReadDto(
				w.StartsOn.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), w.EndsOn.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
				(w.Weekdays.Length == 0 ? Enum.GetValues<Weekday>() : w.Weekdays).Order().Select(x => (int)x + 1).ToList(),
				w.TimeRanges.OrderBy(t => t.From).ThenBy(t => t.To).Select(t => new VoucherTimeSlotReadDto(Time(t.From), Time(t.To))).ToList())).ToList(),
			Codes.Of(d.Type), d.Value, Codes.Of(d.Scope), ContentMapping.CodesOf(d.AppliesToServiceCategories.Order()),
			d.RestrictedSectors.Where(s => order.ContainsKey(s.SectorId)).OrderBy(s => order[s.SectorId]).Select(s => byId[s.SectorId]).ToList(),
			d.MaxUses, d.IsActive, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	private static DiscountDto ToDto(Discount d, IReadOnlyDictionary<long, Guid> sectors)
	{
		var windows = d.ValidityWindows.OrderBy(w => w.StartsOn).ToList();
		var periods = windows.Select(w => new DiscountPeriodDto(w.StartsOn, w.EndsOn, ContentMapping.CodesOf(w.Weekdays),
			w.TimeRanges.OrderBy(t => t.From).Select(t => new DateRangeTimeDto(t.From, t.To)).ToList())).ToList();
		IReadOnlyList<string> weekdays = ContentMapping.CodesOf(d.Weekdays);
		IReadOnlyList<DateRangeTimeDto> ranges = d.TimeRanges.OrderBy(t => t.From).Select(t => new DateRangeTimeDto(t.From, t.To)).ToList();
		if (periods.Count > 0)
		{
			var same = periods.All(p => p.Weekdays!.SequenceEqual(periods[0].Weekdays!) && p.TimeRanges!.SequenceEqual(periods[0].TimeRanges!));
			weekdays = same ? periods[0].Weekdays! : [];
			ranges = same ? periods[0].TimeRanges! : [];
		}
		return new DiscountDto(
			d.PublicId, d.Code, d.Name, d.RequiresCode, Codes.Of(d.Type), d.Value, Codes.Of(d.Scope), ContentMapping.CodesOf(d.AppliesToServiceCategories),
			d.RestrictedSectors.Select(s => sectors.GetValueOrDefault(s.SectorId)).Where(g => g != Guid.Empty).ToList(), Codes.Of(d.ApplicableChannel),
			d.MaxUses, d.UsedCount, d.IsActive, periods, weekdays, ranges);
	}

	private Task RecordAsync(string actionCode, Discount discount, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.Discount, discount.PublicId,
			new Dictionary<string, object?> { ["code"] = discount.Code, ["type"] = Codes.Of(discount.Type), ["value"] = discount.Value }, ct);
}
