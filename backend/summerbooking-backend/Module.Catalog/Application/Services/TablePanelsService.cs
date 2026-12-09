using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Catalog.Application.Abstractions;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Application.Validators;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Dtos;
using Shared.Localization;
using Shared.Utils;
using static Module.Catalog.Application.Services.ServicePanelSupport;

namespace Module.Catalog.Application.Services;

/// <summary>
/// Impostazioni › Servizi, tab Prenotazione tavoli: tabella, eliminazioni e duplicazioni in blocco e i pannelli letti e
/// salvati una tab alla volta, con la versione della tab sotto il lock della riga.
/// </summary>
public sealed class TablePanelsService
{
	private static readonly TableServiceCreateValidator CreateValidator = new();
	private static readonly TableServiceGeneralValidator GeneralValidator = new();
	private static readonly TableServiceAvailabilityValidator AvailabilityValidator = new();
	private static readonly TableServiceIdsValidator IdsValidator = new();

	private readonly IServiceCatalogRepository _repository;
	private readonly IUnitOfWork _unitOfWork;
	private readonly CurrentProperty _property;
	private readonly CatalogAudit _audit;
	private readonly IRequestLanguage _language;
	private readonly NamedServiceTableQueryValidator _table;

	public TablePanelsService(
		IServiceCatalogRepository repository, IUnitOfWork unitOfWork, CurrentProperty property, CatalogAudit audit, IRequestLanguage language,
		NamedServiceTableQueryValidator table)
	{
		_repository = repository;
		_unitOfWork = unitOfWork;
		_property = property;
		_audit = audit;
		_language = language;
		_table = table;
	}

	public async Task<TablePage<TableServiceRowDto>> TableAsync(TableQuery query, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		_table.EnsureValid(query);
		var (rows, total) = await _repository.ListTablePageAsync(
			new NamedPageFilter(propertyId, _language.Language, query.SearchText, ServicePanelSortFields.ServiceName, query.Descending, query.Page, query.PageSize), ct);
		return new TablePage<TableServiceRowDto>(total, rows.Select(r => new TableServiceRowDto(r.PublicId, r.Name)).ToList());
	}

	public async Task DeleteAllAsync(ServicePanelIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		IdsValidator.EnsureValid(request);
		var services = await LoadAllAsync(propertyId, request.IdTableServices!, ct);
		foreach (var service in services)
			_repository.RemoveTable(service);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var service in services)
			await RecordAsync(AuditActionCodes.Catalog.TableServiceDeleted, service, ct);
	}

	public async Task DuplicateAllAsync(ServicePanelIdsRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		IdsValidator.EnsureValid(request);
		var sources = await LoadAllAsync(propertyId, request.IdTableServices!, ct);
		var names = new CopyNameSets(await _repository.ListTableNamesByLanguageAsync(propertyId, ct), TableService.NameMaxLength);
		var copies = sources.Select(s => s.CopyAs(names.Next(s.DefaultLanguage, s.Name), names.Next(s.Translations.Select(t => (t.Language, t.Name))))).ToList();
		foreach (var copy in copies)
			_repository.AddTable(copy);
		await _unitOfWork.SaveChangesAsync(ct);
		foreach (var copy in copies)
			await RecordAsync(AuditActionCodes.Catalog.TableServiceDuplicated, copy, ct);
	}

	public async Task CreateAsync(SaveTableServicePanelRequest request, CancellationToken ct = default)
	{
		var propertyId = await _property.IdAsync(ct);
		CreateValidator.EnsureValid(request);
		var service = TableService.Create(propertyId);
		ApplyGeneral(service, request);
		ApplyAvailability(service, request);
		_repository.AddTable(service);
		await _unitOfWork.SaveChangesAsync(ct);
		await RecordAsync(AuditActionCodes.Catalog.TableServiceCreated, service, ct);
	}

	public async Task<TableServiceGeneralDto> GetGeneralAsync(string? id, CancellationToken ct = default) => GeneralDto(await LoadAsync(id, ct));

	public async Task<TableServiceAvailabilityBookingsDto> GetAvailabilityAsync(string? id, CancellationToken ct = default) => AvailabilityDto(await LoadAsync(id, ct));

	public Task<string> UpdateGeneralAsync(SaveTableServicePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(GeneralValidator, request, expectedVersion, s => GeneralDto(s).Version, s =>
		{
			ApplyGeneral(s, request);
			return Task.CompletedTask;
		}, ct);

	public Task<string> UpdateAvailabilityAsync(SaveTableServicePanelRequest request, string expectedVersion, CancellationToken ct = default)
		=> SaveTabAsync(AvailabilityValidator, request, expectedVersion, s => AvailabilityDto(s).Version, async s =>
		{
			// Tipi di tavolo unici per posti con un vincolo non differibile: prima si salvano le cancellazioni.
			s.ReplaceTableTypes([]);
			await _unitOfWork.SaveChangesAsync(ct);
			ApplyAvailability(s, request);
		}, ct);

	private async Task<string> SaveTabAsync(
		TableServicePanelValidator validator, SaveTableServicePanelRequest request, string expectedVersion, Func<TableService, string> version,
		Func<TableService, Task> apply, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		validator.EnsureValid(request);
		var id = ParseId(request.IdTableService, CatalogErrors.TableServiceNotFound);
		TableService service;
		await using (var tx = await _unitOfWork.BeginTransactionAsync(ct))
		{
			await _repository.LockTableAsync(propertyId, id, ct);
			service = await _repository.FindTableAsync(propertyId, id, ct) ?? throw DomainException.NotFound(CatalogErrors.TableServiceNotFound);
			VersionTag.EnsureMatches(version(service), expectedVersion);
			await apply(service);
			await _unitOfWork.SaveChangesAsync(ct);
			await tx.CommitAsync(ct);
		}
		await RecordAsync(AuditActionCodes.Catalog.TableServiceUpdated, service, ct);
		_unitOfWork.ClearTracking();
		return version((await _repository.FindTableAsync(propertyId, id, ct))!);
	}

	private static void ApplyGeneral(TableService service, SaveTableServicePanelRequest r)
	{
		var (language, name, description, others) = Texts(r.DefaultLanguage, r.Translations);
		service.SetDefaultLanguage(language);
		service.Update(Data(service) with { Name = name, Description = description, IsHighlighted = r.IsHighlighted!.Value });
		service.SetTranslations(others);
	}

	private static void ApplyAvailability(TableService service, SaveTableServicePanelRequest r)
	{
		var seats = r.AvailabilityMode == TableServicePanelValidator.Seats;
		var deposit = r.BookingPayment == TableServicePanelValidator.PaymentDeposit;
		Codes.TryParse<DepositMode>(r.DepositMode, out var depositMode);
		service.Update(Data(service) with
		{
			CapacityMode = seats ? TableCapacityMode.Seats : TableCapacityMode.Tables,
			TotalSeats = seats ? Small(r.TotalSeatQuantity) : null,
			AverageMealMinutes = Small(r.AverageMealMinutes),
			MaxBookingsPerSlot = Small(r.MaxBookingPerTimeSlotQuantity),
			MinSeatsPerBooking = Small(r.MinSeatPerBookingQuantity),
			MaxSeatsPerBooking = Small(r.MaxSeatPerBookingQuantity),
			IsOnlineBookable = r.IsOnlineBookingEnabled!.Value,
			DepositMode = deposit ? depositMode : DepositMode.None,
			DepositType = deposit ? r.DepositAmount is not null ? DepositType.Amount : DepositType.Percentage : null,
			DepositValue = deposit ? r.DepositAmount ?? r.DepositPercentage : null,
		});
		service.ReplaceTableTypes(seats ? [] : (r.TableGroups ?? []).OfType<TableGroupPanelDto>()
			.Select(g => ((short)g.SeatPerTableQuantity!.Value, (short)g.TableQuantity!.Value)).ToList());
		service.ReplaceAvailabilities((r.Availabilities ?? []).OfType<TableAvailabilityPanelDto>().OrderBy(a => a.DateFrom).Select(a =>
			new TableServiceAvailabilityData(Day(a.DateFrom)!.Value, Day(a.DateTo)!.Value, (a.Days ?? []).OfType<TableDayPanelDto>()
				.Where(d => d.IsEnabled == true).OrderBy(d => d.DayOfWeek)
				.SelectMany(d => new[] { new TimeRangePanelDto(d.StartTime, d.EndTime) }.Concat((d.OtherTimeSlots ?? []).OfType<TimeRangePanelDto>())
					.Select(t => ((Weekday?)(Weekday)(d.DayOfWeek!.Value - 1), ParseTime(t.StartTime)!.Value, ParseTime(t.EndTime)!.Value)))
				.ToList())));
	}

	private static TableServiceGeneralDto GeneralDto(TableService t)
	{
		var dto = new TableServiceGeneralDto(t.PublicId, SupportedLanguages.Code(t.DefaultLanguage),
			Texts(t.DefaultLanguage, t.Name, t.Description, t.Translations.Select(x => (x.Language, x.Name, x.Description))), t.IsHighlighted, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	/// <summary>Una fascia senza giorno vale per tutti e sette i giorni; ogni giorno ha la prima fascia e le altre in ordine di inizio.</summary>
	private static TableServiceAvailabilityBookingsDto AvailabilityDto(TableService t)
	{
		var availabilities = t.Availabilities.OrderBy(a => a.StartsOn).ThenBy(a => a.EndsOn).ThenBy(a => a.Id).Select(a =>
		{
			var days = Enumerable.Range(1, 7).Select(day =>
			{
				var slots = a.Slots.Where(s => s.Weekday is null || (int)s.Weekday.Value + 1 == day).OrderBy(s => s.From).ThenBy(s => s.To).ToList();
				return (TableDayPanelDto?)new TableDayPanelDto(day, slots.Count > 0, slots.Count > 0 ? Time(slots[0].From) : null,
					slots.Count > 0 ? Time(slots[0].To) : null,
					slots.Skip(1).Select(s => (TimeRangePanelDto?)new TimeRangePanelDto(Time(s.From), Time(s.To))).ToList());
			}).ToList();
			return new TableAvailabilityPanelDto(UtcDay(a.StartsOn), UtcDay(a.EndsOn), days);
		}).ToList();
		var deposit = t.DepositMode != DepositMode.None;
		var dto = new TableServiceAvailabilityBookingsDto(
			availabilities, t.CapacityMode == TableCapacityMode.Seats ? TableServicePanelValidator.Seats : TableServicePanelValidator.Tables,
			t.TableTypes.OrderBy(x => x.Seats).Select(x => new TableGroupPanelDto(x.Count, x.Seats)).ToList(), t.TotalSeats, t.AverageMealMinutes,
			t.MaxBookingsPerSlot, t.MinSeatsPerBooking, t.MaxSeatsPerBooking,
			deposit ? TableServicePanelValidator.PaymentDeposit : TableServicePanelValidator.PaymentNone,
			Codes.Of(t.DepositMode == DepositMode.PerPerson ? DepositMode.PerPerson : DepositMode.Total),
			deposit && t.DepositType == DepositType.Percentage ? t.DepositValue : null, deposit && t.DepositType == DepositType.Amount ? t.DepositValue : null,
			t.IsOnlineBookable, "");
		return dto with { Version = VersionTag.FromHash(dto) };
	}

	private static TableServiceData Data(TableService t) => new(
		t.Name, t.Description, t.IsOnlineBookable, t.IsHighlighted, t.CapacityMode, t.TotalSeats, t.AverageMealMinutes, t.MaxBookingsPerSlot,
		t.MinSeatsPerBooking, t.MaxSeatsPerBooking, t.DepositMode, t.DepositType, t.DepositValue);

	private async Task<TableService> LoadAsync(string? id, CancellationToken ct)
	{
		var propertyId = await _property.IdAsync(ct);
		return await _repository.FindTableAsync(propertyId, ParseId(id, CatalogErrors.TableServiceNotFound), ct)
			?? throw DomainException.NotFound(CatalogErrors.TableServiceNotFound);
	}

	private async Task<IReadOnlyList<TableService>> LoadAllAsync(long propertyId, IReadOnlyList<Guid> ids, CancellationToken ct)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _repository.FindTablesManyAsync(propertyId, distinct, ct)).ToDictionary(t => t.PublicId);
		return distinct.Select(id => found.GetValueOrDefault(id) ?? throw DomainException.NotFound(CatalogErrors.TableServiceNotFound)).ToList();
	}

	private Task RecordAsync(string actionCode, TableService service, CancellationToken ct)
		=> _audit.RecordAsync(actionCode, AuditActionCodes.Catalog.Targets.TableService, service.PublicId,
			new Dictionary<string, object?> { ["name"] = service.Name }, ct);
}
