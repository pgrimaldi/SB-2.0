using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Events;
using Shared.Contracts.Payment;
using Shared.Dtos;
using Shared.Security;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>
/// Scadenziario: promemoria liberi di importi da ricevere o da pagare. Nessun legame con prenotazioni e incassi: segnare
/// «Pagato» cambia solo lo stato; un promemoria che si ripete crea la scadenza successiva quando diventa pagato.
/// </summary>
public sealed class ReminderService
{
	/// <summary>Ruoli che ricevono gli avvisi dello scadenziario.</summary>
	public static readonly IReadOnlyList<string> NotifiedRoles = [RoleCodes.SuperAdmin, RoleCodes.Admin, RoleCodes.Manager];

	private readonly IDueReminderRepository _reminders;
	private readonly PaymentScope _scope;
	private readonly PaymentAudit _audit;
	private readonly ReminderQueryValidator _queryValidator;
	private readonly SaveReminderValidator _saveValidator;
	private readonly ReminderStatusValidator _statusValidator;

	public ReminderService(
		IDueReminderRepository reminders, PaymentScope scope, PaymentAudit audit, ReminderQueryValidator queryValidator,
		SaveReminderValidator saveValidator, ReminderStatusValidator statusValidator)
	{
		_reminders = reminders;
		_scope = scope;
		_audit = audit;
		_queryValidator = queryValidator;
		_saveValidator = saveValidator;
		_statusValidator = statusValidator;
	}

	public async Task<ReminderPageDto> ListAsync(TableQuery query, CancellationToken ct = default)
	{
		_queryValidator.EnsureValid(query);
		var filter = new DueReminderFilter(
			_scope.PropertyId,
			PaymentFieldRules.Values(query.Filters, ReminderTableFields.Status).Select(v => Codes.TryParse<DueReminderStatus>(v, out var s) ? s : default).ToList(),
			PaymentFieldRules.Values(query.Filters, ReminderTableFields.Kind).Select(v => Codes.TryParse<DueReminderKind>(v, out var k) ? k : default).ToList(),
			PaymentFieldRules.Day(query.Filters, ReminderTableFields.DueFrom), PaymentFieldRules.Day(query.Filters, ReminderTableFields.DueTo),
			query.SearchText, query.SortField, query.Descending);
		var (rows, total) = await _reminders.ListTableAsync(filter, query.Page, query.PageSize, ct);
		var totals = await _reminders.TotalsAsync(filter, ct);
		decimal Sum(DueReminderKind kind, DueReminderStatus status) => totals.Where(t => t.Kind == kind && t.Status == status).Sum(t => t.Amount);
		return new ReminderPageDto(total, rows.Select(Dto).ToList(), new ReminderTotalsDto(
			Sum(DueReminderKind.Receivable, DueReminderStatus.Unpaid), Sum(DueReminderKind.Receivable, DueReminderStatus.Paid),
			Sum(DueReminderKind.Payable, DueReminderStatus.Unpaid), Sum(DueReminderKind.Payable, DueReminderStatus.Paid)));
	}

	public async Task<ReminderDto> GetAsync(Guid id, CancellationToken ct = default)
		=> Dto(await LoadAsync(id, ct));

	public async Task<ReminderDto> CreateAsync(SaveReminderRequest request, CancellationToken ct = default)
	{
		_saveValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		var reminder = DueReminder.Create(propertyId, Data(request), _scope.UserId);
		if (Status(request) == DueReminderStatus.Paid)
			reminder.SetStatus(DueReminderStatus.Paid, _scope.UtcNow, _scope.UserId);
		_reminders.Add(reminder);
		await _reminders.SaveChangesAsync(ct);
		await AuditAsync(AuditActionCodes.Payment.ReminderCreated, reminder, null, ct);
		return Dto(reminder);
	}

	/// <summary>
	/// Salva tutti i campi (il dettaglio li modifica uno per volta, ma manda il promemoria intero con la versione letta).
	/// Lo stato si cambia anche qui, con le stesse regole di <see cref="SetStatusAsync"/>.
	/// </summary>
	public async Task<ReminderStatusResultDto> UpdateAsync(Guid id, SaveReminderRequest request, string version, CancellationToken ct = default)
	{
		_saveValidator.EnsureValid(request);
		var reminder = await LoadAsync(id, ct);
		VersionTag.EnsureMatches(VersionTag.FromRowVersion(reminder.Version), version);
		var before = Dto(reminder);
		reminder.Apply(Data(request));
		var next = reminder.SetStatus(Status(request), _scope.UtcNow, _scope.UserId);
		if (next is not null)
			_reminders.Add(next);
		await _reminders.SaveChangesAsync(ct);
		await AuditAsync(AuditActionCodes.Payment.ReminderUpdated, reminder, before, ct);
		if (next is not null)
			await AuditAsync(AuditActionCodes.Payment.ReminderCreated, next, null, ct);
		return new ReminderStatusResultDto(Dto(reminder), next is null ? null : Dto(next));
	}

	/// <summary>Menu Pagato / Non pagato: cambia solo lo stato, nessun incasso.</summary>
	public async Task<ReminderStatusResultDto> SetStatusAsync(Guid id, ReminderStatusRequest request, string? version, CancellationToken ct = default)
	{
		_statusValidator.EnsureValid(request);
		var reminder = await LoadAsync(id, ct);
		if (version is not null)
			VersionTag.EnsureMatches(VersionTag.FromRowVersion(reminder.Version), version);
		var before = Dto(reminder);
		Codes.TryParse<DueReminderStatus>(request.Status, out var status);
		var next = reminder.SetStatus(status, _scope.UtcNow, _scope.UserId);
		if (next is not null)
			_reminders.Add(next);
		await _reminders.SaveChangesAsync(ct);
		await AuditAsync(AuditActionCodes.Payment.ReminderUpdated, reminder, before, ct);
		if (next is not null)
			await AuditAsync(AuditActionCodes.Payment.ReminderCreated, next, null, ct);
		return new ReminderStatusResultDto(Dto(reminder), next is null ? null : Dto(next));
	}

	/// <summary>Elimina più promemoria, tutti o nessuno.</summary>
	public async Task<BulkResult> DeleteAsync(IReadOnlyList<Guid> ids, CancellationToken ct = default)
	{
		var distinct = ids.Distinct().ToList();
		var found = (await _reminders.FindManyAsync(_scope.PropertyId, distinct, ct)).ToDictionary(r => r.PublicId);
		var missing = distinct.Where(id => !found.ContainsKey(id)).Select(id => new BulkFailure(id, PaymentErrors.ReminderNotFound)).ToList();
		if (missing.Count > 0)
			return new BulkResult([], missing);
		foreach (var reminder in found.Values)
			_reminders.Remove(reminder);
		await _reminders.SaveChangesAsync(ct);
		foreach (var reminder in found.Values)
			await AuditAsync(AuditActionCodes.Payment.ReminderDeleted, reminder, null, ct);
		return new BulkResult(distinct, []);
	}

	private async Task<DueReminder> LoadAsync(Guid id, CancellationToken ct)
		=> await _reminders.FindAsync(_scope.PropertyId, id, ct) ?? throw DomainException.NotFound(PaymentErrors.ReminderNotFound);

	private static DueReminderData Data(SaveReminderRequest r) => new(
		r.Kind is { } k && Codes.TryParse<DueReminderKind>(k, out var kind) ? kind : DueReminderKind.Receivable,
		r.CustomerId, r.CounterpartyName.Trim(), Trimmed(r.Description), r.Amount, r.DueDate, r.RepeatEveryDays, Trimmed(r.Note));

	private static DueReminderStatus Status(SaveReminderRequest r)
		=> r.Status is { } s && Codes.TryParse<DueReminderStatus>(s, out var status) ? status : DueReminderStatus.Unpaid;

	private static string? Trimmed(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

	private ReminderDto Dto(DueReminder r) => new(
		r.PublicId, Codes.Of(r.Kind), Codes.Of(r.Status), r.Status == DueReminderStatus.Unpaid && r.DueDate < _scope.Today, r.CustomerId,
		r.CounterpartyName, r.Description, r.Amount, r.DueDate, r.RepeatEveryDays, r.Note, r.PaidAt, r.CreatedAt, VersionTag.FromRowVersion(r.Version));

	private Task AuditAsync(string action, DueReminder reminder, ReminderDto? before, CancellationToken ct)
	{
		var metadata = new Dictionary<string, object?>
		{
			["counterparty"] = reminder.CounterpartyName, ["amount"] = reminder.Amount, ["dueDate"] = reminder.DueDate,
			["kind"] = Codes.Of(reminder.Kind), ["status"] = Codes.Of(reminder.Status),
		};
		if (before is not null)
		{
			metadata["previousAmount"] = before.Amount;
			metadata["previousDueDate"] = before.DueDate;
			metadata["previousStatus"] = before.Status;
		}
		return _audit.RecordAsync(action, reminder.PropertyId, AuditActionCodes.Payment.Targets.DueReminder, reminder.PublicId, metadata, ct: ct);
	}
}

/// <summary>
/// Avvisi dello scadenziario in campanella: uno quando la scadenza è vicina, poi uno al giorno dopo la scadenza finché
/// non è segnato «Pagato», per <see cref="PaymentRules.MaxOverdueNotifications"/> giorni. Li manda il job.
/// </summary>
public sealed class ReminderNotifier
{
	private const int Batch = 500;

	private readonly IDueReminderRepository _reminders;
	private readonly IIntegrationEventPublisher _events;

	public ReminderNotifier(IDueReminderRepository reminders, IIntegrationEventPublisher events)
	{
		_reminders = reminders;
		_events = events;
	}

	/// <returns>Avvisi mandati.</returns>
	public async Task<int> NotifyAsync(DateTime nowUtc, TimeSpan notice, CancellationToken ct = default)
	{
		var today = DateOnly.FromDateTime(Shared.Localization.ItalianTime.FromUtc(nowUtc));
		var dueUntil = DateOnly.FromDateTime(Shared.Localization.ItalianTime.FromUtc(nowUtc + notice));
		var sent = 0;

		foreach (var reminder in await _reminders.ListDueSoonAsync(dueUntil, Batch, ct))
		{
			reminder.MarkDueSoonNotified(nowUtc);
			if (reminder.DueDate < today)
				continue;
			await PublishAsync(reminder, PaymentActivityKinds.ReminderDueSoon, nowUtc, ct);
			sent++;
		}

		var startOfToday = PaymentScope.StartOfDay(today);
		foreach (var reminder in await _reminders.ListOverdueAsync(today, PaymentRules.MaxOverdueNotifications, startOfToday, Batch, ct))
		{
			reminder.MarkOverdueNotified(nowUtc);
			await PublishAsync(reminder, PaymentActivityKinds.ReminderOverdue, nowUtc, ct);
			sent++;
		}
		await _reminders.SaveChangesAsync(ct);
		return sent;
	}

	private Task PublishAsync(DueReminder r, string kind, DateTime now, CancellationToken ct)
		=> _events.PublishAsync(new PaymentActivity(Guid.CreateVersion7(), now, r.PropertyId, kind, r.PublicId, ReminderService.NotifiedRoles,
			new Dictionary<string, object?>
			{
				["counterparty"] = r.CounterpartyName, ["amount"] = r.Amount, ["dueDate"] = r.DueDate.ToString("yyyy-MM-dd"),
				["kind"] = Codes.Of(r.Kind),
			}), ct);
}
