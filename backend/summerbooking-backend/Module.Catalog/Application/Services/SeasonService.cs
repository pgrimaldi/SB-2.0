using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Security;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Impostazioni › Stagioni e periodi. Le scritture sulla stagione passano una alla volta (riga dello stabilimento
/// bloccata fino al commit): controlli, contatore delle chiavi e scrittura lavorano sugli stessi dati.
/// </summary>
public sealed class SeasonService
{
	private readonly ISeasonRepository _seasons;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly ICurrentUser _user;
	private readonly CatalogAudit _audit;
	private readonly SaveSeasonRequestValidator _seasonValidator;
	private readonly SaveTariffPeriodRequestValidator _periodValidator;
	private readonly DeleteTariffPeriodRangesRequestValidator _rangesValidator;

	public SeasonService(
		ISeasonRepository seasons, IUnitOfWork unitOfWork, CurrentProperty property, ICurrentUser user, CatalogAudit audit,
		SaveSeasonRequestValidator seasonValidator, SaveTariffPeriodRequestValidator periodValidator,
		DeleteTariffPeriodRangesRequestValidator rangesValidator)
	{
		_seasons = seasons;
		_unitOfWork = unitOfWork;
		_property = property;
		_user = user;
		_audit = audit;
		_seasonValidator = seasonValidator;
		_periodValidator = periodValidator;
		_rangesValidator = rangesValidator;
	}

	// ----- Date della stagione -----

	public async Task<SeasonDto?> GetAsync(CancellationToken ct = default)
		=> await _seasons.FindAsync(await _property.IdAsync(ct), ct) is { } season ? SeasonOf(season) : null;

	/// <summary>
	/// Salva le quattro date con il controllo di versione. Senza stagione si crea senza <c>If-Match</c>; se nel frattempo
	/// l'ha creata un altro, 409.
	/// </summary>
	public async Task<SeasonDto> SaveAsync(SaveSeasonRequest request, string? expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_seasonValidator.EnsureValid(request);
		var dates = new SeasonDates(request.StartsOn, request.EndsOn, request.NextStartsOn, request.NextEndsOn);

		PricingSeason season;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _seasons.LockPropertyAsync(propertyId, ct);
			var current = await _seasons.FindAsync(propertyId, ct);
			if (current is null)
			{
				if (expectedVersion is not null)
					throw DomainException.Conflict(CommonErrorCodes.VersionConflict);
				season = PricingSeason.Create(propertyId, dates, _user.UserId);
				_seasons.Add(season);
			}
			else
			{
				if (expectedVersion is null)
					throw DomainException.Conflict(CommonErrorCodes.VersionConflict);
				VersionTag.EnsureMatches(SeasonOf(current).Version, expectedVersion);
				season = current;
				season.SetDates(dates);
			}
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await _audit.RecordAsync(AuditActionCodes.Catalog.SeasonUpdated, AuditActionCodes.Catalog.Targets.Season, null,
			new Dictionary<string, object?> { ["startsOn"] = dates.StartsOn, ["endsOn"] = dates.EndsOn }, ct);
		return SeasonOf(season);
	}

	// ----- Periodi della stagione corrente -----

	public async Task<IReadOnlyList<TariffPeriodDto>> ListPeriodsAsync(CancellationToken ct = default)
		=> await _seasons.FindAsync(await _property.IdAsync(ct), ct) is { } season ? Periods(season) : [];

	public async Task<TariffPeriodDto> CreatePeriodAsync(SaveTariffPeriodRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_periodValidator.EnsureValid(request);
		short key;
		PricingSeason season;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			season = await LockedSeasonAsync(propertyId, ct);
			EnsurePeriodAllowed(season, request, null);
			key = season.TakePeriodKey();
			await ReplacePeriodAsync(season, key, request, ct);
			await tx.CommitAsync(ct);
		}
		await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodCreated, key, request.Name, ct);
		return Periods(season).Single(p => p.Key == key);
	}

	public async Task<TariffPeriodDto> UpdatePeriodAsync(short key, SaveTariffPeriodRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_periodValidator.EnsureValid(request);
		PricingSeason season;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			season = await LockedSeasonAsync(propertyId, ct);
			RequirePeriod(season, key);
			VersionTag.EnsureMatches(Periods(season).Single(p => p.Key == key).Version, expectedVersion);
			EnsurePeriodAllowed(season, request, key);
			await ReplacePeriodAsync(season, key, request, ct);
			await tx.CommitAsync(ct);
		}
		await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodUpdated, key, request.Name, ct);
		return Periods(season).Single(p => p.Key == key);
	}

	/// <summary>
	/// Elimina il periodo se nessun listino (le righe «tutte le file» dei listini dello stabilimento non contano) e nessun
	/// servizio con i prezzi per periodo lo usa. Le righe «tutte le file» si eliminano con il periodo.
	/// </summary>
	public async Task DeletePeriodAsync(short key, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		string name;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			var season = await LockedSeasonAsync(propertyId, ct);
			name = RequirePeriod(season, key);
			var priceLists = await _seasons.ListPeriodUsagesAsync(season.PropertyId, key, ct);
			if (priceLists.Count > 0)
				throw DomainException.Conflict(CatalogErrors.PeriodInUse, new Dictionary<string, object?> { ["priceLists"] = priceLists });
			var services = await _seasons.ListServicesUsingPeriodAsync(season.PropertyId, key, ct);
			if (services.Count > 0)
				throw DomainException.Conflict(CatalogErrors.PeriodInUseByServices, new Dictionary<string, object?> { ["services"] = services });

			await _seasons.RemoveAllRowsPricesAsync(season.PropertyId, key, ct);
			foreach (var old in season.TariffPeriods.Where(p => p.PeriodGroupKey == key).ToList())
				season.TariffPeriods.Remove(old);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodDeleted, key, name, ct);
	}

	/// <summary>Cancella intervalli di uno o più periodi della stagione corrente: tutti o nessuno.</summary>
	public Task DeleteRangesAsync(DeleteTariffPeriodRangesRequest request, CancellationToken ct = default)
		=> DeleteRangesAsync(request, next: false, ct);

	// ----- Periodi della stagione successiva -----

	/// <summary>Periodi della stagione successiva: stesse regole, dentro le date della stagione successiva.</summary>
	public async Task<IReadOnlyList<TariffPeriodDto>> ListNextPeriodsAsync(CancellationToken ct = default)
		=> await _seasons.FindAsync(await _property.IdAsync(ct), ct) is { } season ? NextPeriods(season) : [];

	/// <summary>
	/// Nuovo periodo della stagione successiva. Con <c>ContinuesPeriodKey</c> prende la chiave di quel periodo della
	/// stagione corrente (il rinnovo li abbina per chiave); senza, una chiave mai usata in nessuna delle due stagioni.
	/// </summary>
	public async Task<TariffPeriodDto> CreateNextPeriodAsync(SaveTariffPeriodRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_periodValidator.EnsureValid(request);
		short key;
		PricingSeason season;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			season = await LockedNextSeasonAsync(propertyId, ct);
			if (request.ContinuesPeriodKey is { } continues)
			{
				RequirePeriod(season, continues);
				if (season.NextSeasonPeriods.Any(p => p.DeletedAt is null && p.PeriodGroupKey == continues))
					throw DomainException.Conflict(CatalogErrors.PeriodKeyTaken, new Dictionary<string, object?> { ["key"] = continues });
			}
			EnsureNextPeriodAllowed(season, request, null);
			key = request.ContinuesPeriodKey ?? season.TakePeriodKey();
			ReplaceNextPeriod(season, key, request);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodCreated, key, request.Name, ct, next: true);
		return NextPeriods(season).Single(p => p.Key == key);
	}

	public async Task<TariffPeriodDto> UpdateNextPeriodAsync(short key, SaveTariffPeriodRequest request, string expectedVersion, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_periodValidator.EnsureValid(request);
		PricingSeason season;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			season = await LockedNextSeasonAsync(propertyId, ct);
			RequireNextPeriod(season, key);
			VersionTag.EnsureMatches(NextPeriods(season).Single(p => p.Key == key).Version, expectedVersion);
			EnsureNextPeriodAllowed(season, request, key);
			ReplaceNextPeriod(season, key, request);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodUpdated, key, request.Name, ct, next: true);
		return NextPeriods(season).Single(p => p.Key == key);
	}

	public async Task DeleteNextPeriodAsync(short key, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		string name;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			var season = await LockedSeasonAsync(propertyId, ct);
			name = RequireNextPeriod(season, key);
			ReplaceNextPeriod(season, key, null);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodDeleted, key, name, ct, next: true);
	}

	/// <summary>Cancella intervalli di uno o più periodi della stagione successiva: tutti o nessuno.</summary>
	public Task DeleteNextRangesAsync(DeleteTariffPeriodRangesRequest request, CancellationToken ct = default)
		=> DeleteRangesAsync(request, next: true, ct);

	// ----- Regole comuni -----

	/// <summary>
	/// Intervalli da cancellare: ognuno deve essere di un periodo della stagione, e ogni periodo deve tenere almeno un
	/// intervallo. Si tolgono solo le righe elencate; gli altri intervalli tengono id, nome e chiave.
	/// </summary>
	private async Task DeleteRangesAsync(DeleteTariffPeriodRangesRequest request, bool next, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		_rangesValidator.EnsureValid(request);
		var ranges = request.Ranges!.Select(r => (Key: r!.Key!.Value, StartsOn: r.StartsOn!.Value, EndsOn: r.EndsOn!.Value)).Distinct().ToList();
		var touched = new Dictionary<short, string>();
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			var season = next ? await LockedNextSeasonAsync(propertyId, ct) : await LockedSeasonAsync(propertyId, ct);
			var rows = next
				? season.NextSeasonPeriods.Where(p => p.DeletedAt is null).Select(p => (Row: (object)p, p.PeriodGroupKey, p.Name, p.StartsOn, p.EndsOn)).ToList()
				: season.TariffPeriods.Where(p => p.DeletedAt is null).Select(p => (Row: (object)p, p.PeriodGroupKey, p.Name, p.StartsOn, p.EndsOn)).ToList();
			if (ranges.Any(r => rows.All(x => x.PeriodGroupKey != r.Key)))
				throw DomainException.NotFound(CatalogErrors.PeriodNotFound);
			var removed = ranges.Select(r => rows.FirstOrDefault(x => x.PeriodGroupKey == r.Key && x.StartsOn == r.StartsOn && x.EndsOn == r.EndsOn)).ToList();
			if (removed.Any(x => x.Row is null))
				throw DomainException.NotFound(CatalogErrors.PeriodRangeNotFound);
			foreach (var key in ranges.Select(r => r.Key).Distinct())
				if (rows.Count(x => x.PeriodGroupKey == key) <= removed.Count(x => x.PeriodGroupKey == key))
					throw DomainException.Unprocessable(CatalogErrors.PeriodRangesRequired);

			foreach (var row in removed)
			{
				touched[row.PeriodGroupKey] = row.Name;
				if (row.Row is NextSeasonTariffPeriod nextRow)
					season.NextSeasonPeriods.Remove(nextRow);
				else
					season.TariffPeriods.Remove((TariffPeriod)row.Row);
			}
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		foreach (var (key, name) in touched)
			await RecordPeriodAsync(AuditActionCodes.Catalog.TariffPeriodUpdated, key, name, ct, next);
	}

	/// <summary>
	/// Intervalli del periodo: quelli con le stesse date restano (id e fascia), con il nome nuovo; gli altri si tolgono e
	/// i nuovi si aggiungono. Il vincolo di non sovrapposizione non è differibile: prima si salvano le cancellazioni.
	/// </summary>
	private async Task ReplacePeriodAsync(PricingSeason season, short key, SaveTariffPeriodRequest request, CancellationToken ct)
	{
		var wanted = request.Ranges.Select(r => (r.StartsOn, r.EndsOn)).ToHashSet();
		var existing = season.TariffPeriods.Where(p => p.PeriodGroupKey == key && p.DeletedAt is null).ToList();
		foreach (var old in existing.Where(p => !wanted.Contains((p.StartsOn, p.EndsOn))))
			season.TariffPeriods.Remove(old);
		foreach (var kept in existing.Where(p => wanted.Contains((p.StartsOn, p.EndsOn))))
			kept.Rename(request.Name);
		await _unitOfWork.SaveChangesAsync(ct);

		var present = existing.Select(p => (p.StartsOn, p.EndsOn)).ToHashSet();
		foreach (var range in request.Ranges.Where(r => !present.Contains((r.StartsOn, r.EndsOn))).OrderBy(r => r.StartsOn))
			season.TariffPeriods.Add(TariffPeriod.Create(season.Id, key, request.Name, range.StartsOn, range.EndsOn));
		await _unitOfWork.SaveChangesAsync(ct);
	}

	private static void ReplaceNextPeriod(PricingSeason season, short key, SaveTariffPeriodRequest? request)
	{
		foreach (var old in season.NextSeasonPeriods.Where(p => p.PeriodGroupKey == key).ToList())
			season.NextSeasonPeriods.Remove(old);
		foreach (var range in request?.Ranges.OrderBy(r => r.StartsOn) ?? Enumerable.Empty<DateRangeDto>())
			season.NextSeasonPeriods.Add(NextSeasonTariffPeriod.Create(season.Id, key, request!.Name, range.StartsOn, range.EndsOn));
	}

	/// <summary>Blocca lo stabilimento, poi legge la stagione: una lettura fatta prima resterebbe con i dati vecchi.</summary>
	private async Task<PricingSeason> LockedSeasonAsync(long propertyId, CancellationToken ct)
	{
		await _seasons.LockPropertyAsync(propertyId, ct);
		return await _seasons.FindAsync(propertyId, ct) ?? throw DomainException.Unprocessable(CatalogErrors.SeasonRequired);
	}

	private async Task<PricingSeason> LockedNextSeasonAsync(long propertyId, CancellationToken ct)
	{
		var season = await LockedSeasonAsync(propertyId, ct);
		return season.NextSeasonStartsOn is null ? throw DomainException.Unprocessable(CatalogErrors.NextSeasonRequired) : season;
	}

	private static string RequireNextPeriod(PricingSeason season, short key)
		=> season.NextSeasonPeriods.FirstOrDefault(p => p.PeriodGroupKey == key && p.DeletedAt is null)?.Name
			?? throw DomainException.NotFound(CatalogErrors.PeriodNotFound);

	private static void EnsureNextPeriodAllowed(PricingSeason season, SaveTariffPeriodRequest request, short? exceptKey)
	{
		var name = request.Name.Trim();
		if (season.NextSeasonPeriods.Any(p => p.DeletedAt is null && p.PeriodGroupKey != exceptKey
				&& string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase)))
			throw DomainException.Conflict(CatalogErrors.PeriodNameTaken);
		if (request.Ranges.Any(r => r.StartsOn < season.NextSeasonStartsOn || r.EndsOn > season.NextSeasonEndsOn))
			throw DomainException.Unprocessable(CatalogErrors.PeriodOutsideSeason, new Dictionary<string, object?>
			{
				["seasonStartsOn"] = season.NextSeasonStartsOn,
				["seasonEndsOn"] = season.NextSeasonEndsOn,
			});
	}

	private static string RequirePeriod(PricingSeason season, short key)
		=> season.TariffPeriods.FirstOrDefault(p => p.PeriodGroupKey == key && p.DeletedAt is null)?.Name
			?? throw DomainException.NotFound(CatalogErrors.PeriodNotFound);

	private static void EnsurePeriodAllowed(PricingSeason season, SaveTariffPeriodRequest request, short? exceptKey)
	{
		var name = request.Name.Trim();
		if (season.TariffPeriods.Any(p => p.DeletedAt is null && p.PeriodGroupKey != exceptKey
				&& string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase)))
			throw DomainException.Conflict(CatalogErrors.PeriodNameTaken);
		if (request.Ranges.Any(r => r.StartsOn < season.SeasonStartsOn || r.EndsOn > season.SeasonEndsOn))
			throw DomainException.Unprocessable(CatalogErrors.PeriodOutsideSeason, new Dictionary<string, object?>
			{
				["seasonStartsOn"] = season.SeasonStartsOn,
				["seasonEndsOn"] = season.SeasonEndsOn,
			});
	}

	/// <summary>Le quattro date e la loro versione (il contatore delle chiavi, sulla stessa riga, non la cambia).</summary>
	private static SeasonDto SeasonOf(PricingSeason s)
	{
		var dto = new SeasonDto(s.SeasonStartsOn, s.SeasonEndsOn, s.NextSeasonStartsOn, s.NextSeasonEndsOn, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	/// <summary>Un periodo con la versione di nome e intervalli.</summary>
	private static TariffPeriodDto Period(short key, string name, IEnumerable<DateRangeDto> ranges, short? continuesPeriodKey)
	{
		var dto = new TariffPeriodDto(key, name, ranges.OrderBy(r => r.StartsOn).ToList(), "", continuesPeriodKey);
		return dto with { Version = VersionTag.FromHash(new { dto.Name, dto.Ranges }) };
	}

	private static List<TariffPeriodDto> Periods(PricingSeason season)
		=> season.TariffPeriods
			.Where(p => p.DeletedAt is null)
			.GroupBy(p => p.PeriodGroupKey)
			.Select(g => Period(g.Key, g.First().Name, g.Select(p => new DateRangeDto(p.StartsOn, p.EndsOn)), null))
			.OrderBy(p => p.Ranges[0].StartsOn)
			.ToList();

	/// <summary>Periodi della stagione successiva; <c>ContinuesPeriodKey</c> se la stagione corrente ha un periodo con la stessa chiave.</summary>
	private static List<TariffPeriodDto> NextPeriods(PricingSeason season)
	{
		var current = season.TariffPeriods.Where(p => p.DeletedAt is null).Select(p => p.PeriodGroupKey).ToHashSet();
		return season.NextSeasonPeriods
			.Where(p => p.DeletedAt is null)
			.GroupBy(p => p.PeriodGroupKey)
			.Select(g => Period(g.Key, g.First().Name, g.Select(p => new DateRangeDto(p.StartsOn, p.EndsOn)),
				current.Contains(g.Key) ? g.Key : null))
			.OrderBy(p => p.Ranges[0].StartsOn)
			.ToList();
	}

	private Task RecordPeriodAsync(string actionCode, short key, string name, CancellationToken ct, bool next = false)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.TariffPeriod, null,
			new Dictionary<string, object?> { ["key"] = key, ["name"] = name.Trim(), ["season"] = next ? "next" : "current" }, ct);
}
