namespace Module.Payment.Application.Dtos;

/// <summary>Campi ordinabili e filtrabili dello scadenziario.</summary>
public static class ReminderTableFields
{
	public const string DueDate = "dueDate";
	public const string Amount = "amount";
	public const string CounterpartyName = "counterpartyName";
	public const string Status = "status";
	public const string Kind = "kind";

	/// <summary>Filtro: prima scadenza compresa (<c>yyyy-MM-dd</c>).</summary>
	public const string DueFrom = "dueFrom";

	/// <summary>Filtro: ultima scadenza compresa.</summary>
	public const string DueTo = "dueTo";

	public static readonly string[] Sortable = [DueDate, Amount, CounterpartyName, Status, Kind];
	public static readonly string[] Filters = [Status, Kind, DueFrom, DueTo];
}

/// <summary>Un promemoria dello scadenziario.</summary>
/// <param name="Kind">receivable (da ricevere) o payable (da pagare).</param>
/// <param name="Status">unpaid o paid.</param>
/// <param name="Overdue">Scaduto e non pagato.</param>
/// <param name="RepeatEveryDays">Scadenza che si ripete ogni tanti giorni; null = una volta sola.</param>
/// <param name="Version">Da rimandare in <c>If-Match</c> per modificarlo.</param>
public sealed record ReminderDto(
	Guid Id, string Kind, string Status, bool Overdue, Guid? CustomerId, string CounterpartyName, string? Description, decimal Amount,
	DateOnly DueDate, short? RepeatEveryDays, string? Note, DateTime? PaidAt, DateTime CreatedAt, string Version);

/// <summary>Totali in fondo allo scadenziario: da ricevere e da pagare, ancora aperti e già pagati.</summary>
public sealed record ReminderTotalsDto(decimal ReceivableUnpaid, decimal ReceivablePaid, decimal PayableUnpaid, decimal PayablePaid);

public sealed record ReminderPageDto(int Total, IReadOnlyList<ReminderDto> Rows, ReminderTotalsDto Totals);

/// <summary>Nuovo promemoria, o tutti i campi di uno esistente.</summary>
/// <param name="Kind">receivable o payable; predefinito receivable.</param>
/// <param name="CustomerId">Cliente dello stabilimento, se c'è: il nome si scrive comunque in <c>CounterpartyName</c>.</param>
/// <param name="Status">unpaid (predefinito) o paid.</param>
public sealed record SaveReminderRequest(
	string? Kind, Guid? CustomerId, string CounterpartyName, string? Description, decimal Amount, DateOnly DueDate, short? RepeatEveryDays,
	string? Note, string? Status);

/// <summary>Cambio di stato dal menu Pagato / Non pagato.</summary>
public sealed record ReminderStatusRequest(string Status);

/// <summary>Esito del cambio di stato: il promemoria e, se si ripete, la scadenza successiva appena creata.</summary>
public sealed record ReminderStatusResultDto(ReminderDto Reminder, ReminderDto? Next);
