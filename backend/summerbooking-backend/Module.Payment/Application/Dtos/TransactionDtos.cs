using Shared.Dtos;

namespace Module.Payment.Application.Dtos;

/// <summary>Campi ordinabili e filtrabili di «Transazioni».</summary>
public static class TransactionTableFields
{
	public const string Date = "date";
	public const string Amount = "amount";
	public const string CustomerName = "customerName";
	public const string BookingNumber = "bookingNumber";
	public const string SpotLabels = "spotLabels";
	public const string Type = "type";
	public const string Mode = "mode";

	/// <summary>Filtro: <c>true</c> solo pagamenti online, <c>false</c> solo gli altri.</summary>
	public const string Online = "online";

	/// <summary>Filtro: id degli utenti che hanno registrato il movimento.</summary>
	public const string Operator = "operator";

	/// <summary>Filtro: primo giorno compreso (<c>yyyy-MM-dd</c>, calendario italiano).</summary>
	public const string DateFrom = "dateFrom";

	/// <summary>Filtro: ultimo giorno compreso.</summary>
	public const string DateTo = "dateTo";

	public static readonly string[] Sortable = [Date, Amount, CustomerName, BookingNumber, SpotLabels, Type, Mode];
	public static readonly string[] Filters = [Type, Mode, Online, Operator, DateFrom, DateTo];

	/// <summary>Valore del filtro <see cref="Mode"/> per i movimenti senza metodo.</summary>
	public const string NoMode = "none";
}

/// <summary>Una riga di «Transazioni». <c>Amount</c> ha il segno: negativo per i rimborsi.</summary>
/// <param name="Type">deposit, payment, refund, top_up (ricarica di una tessera).</param>
/// <param name="Mode">Codici di <c>PaymentModeCodes</c>; null senza metodo.</param>
/// <param name="Online">Pagamento online (carta, PayPal, Klarna, Satispay, link).</param>
/// <param name="RecordedByName">Chi l'ha registrato; null per i pagamenti online del cliente.</param>
public sealed record TransactionRowDto(
	Guid Id, DateTime OccurredAt, Guid? ReservationId, string? BookingNumber, Guid? CustomerId, string? CustomerName, string? SpotLabels,
	string Type, string? Mode, bool Online, decimal Amount, string? Note, Guid? RecordedByUserId, string? RecordedByName);

/// <summary>Totali in fondo a «Transazioni», con gli stessi filtri e la stessa ricerca della tabella.</summary>
/// <param name="In">Entrate.</param>
/// <param name="Out">Uscite (rimborsi), come numero positivo.</param>
/// <param name="Net">Entrate meno uscite.</param>
public sealed record TransactionTotalsDto(
	decimal In, decimal Out, decimal Net, IReadOnlyList<TransactionModeTotalDto> ByMode, IReadOnlyList<TransactionTypeTotalDto> ByType,
	decimal Online);

/// <param name="Mode">null = senza metodo.</param>
public sealed record TransactionModeTotalDto(string? Mode, decimal Amount);

public sealed record TransactionTypeTotalDto(string Type, decimal Amount);

/// <summary>Pagina di «Transazioni»: righe, numero di righe e totali.</summary>
public sealed record TransactionPageDto(int Total, IReadOnlyList<TransactionRowDto> Rows, TransactionTotalsDto Totals);

/// <summary>File di «Transazioni»: gli stessi filtri della tabella, senza pagine.</summary>
/// <param name="Format">xlsx (predefinito), csv o pdf.</param>
public sealed record TransactionExportRequest(
	string? Search, IReadOnlyList<TableFilter>? Filters, string? SortField, string? SortDirection, string? Format = null);

public static class TransactionExportFormats
{
	public const string Xlsx = "xlsx";
	public const string Csv = "csv";
	public const string Pdf = "pdf";

	public static readonly string[] All = [Xlsx, Csv, Pdf];

	/// <summary>Nome del file, seguito dal giorno e dall'estensione.</summary>
	public const string FileBaseName = "transazioni";

	/// <summary>Righe massime di un file: oltre si chiede di restringere filtri o periodo.</summary>
	public const int MaxRows = 20000;
}
