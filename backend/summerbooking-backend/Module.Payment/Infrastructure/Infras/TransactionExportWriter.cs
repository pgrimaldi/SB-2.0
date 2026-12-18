using System.Globalization;
using System.Resources;
using BuildingBlocks.Infrastructure.Export;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Shared.Dtos;
using Shared.Localization;

namespace Module.Payment.Infrastructure.Infras;

/// <summary>
/// File di «Transazioni»: una riga per movimento e, in fondo, i totali (entrate, uscite, netto e per metodo). Testi nella
/// lingua della richiesta.
/// </summary>
public sealed class TransactionExportWriter : ITransactionExportWriter
{
	private static readonly ResourceManager Texts = new("Module.Payment.Resources.TransactionExport", typeof(TransactionExportWriter).Assembly);

	private static readonly string[] Columns =
	[
		"Column_Date", "Column_BookingNumber", "Column_Customer", "Column_Spots", "Column_Type", "Column_Mode", "Column_Amount", "Column_Note",
		"Column_Operator",
	];

	public TabularFile Write(IReadOnlyList<TransactionRowDto> rows, TransactionTotalsDto totals, string format, AppLanguage language, DateTime nowUtc)
	{
		var culture = SupportedLanguages.Culture(language);
		string T(string key) => Texts.GetString(key, culture) ?? key;
		string Amount(decimal amount) => amount.ToString("N2", culture);
		string Mode(string? mode) => mode is null ? T("Mode_none") : T("Mode_" + mode);

		var headers = Columns.Select(T).ToArray();
		var values = rows.Select(r => (IReadOnlyList<string?>)
		[
			ItalianTime.FromUtc(r.OccurredAt).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture), r.BookingNumber, r.CustomerName, r.SpotLabels,
			T("Type_" + r.Type), Mode(r.Mode), Amount(r.Amount), r.Note, r.RecordedByName,
		]).ToList();

		// totali in fondo, nella colonna degli importi
		IReadOnlyList<string?> TotalRow(string label, decimal amount) => [label, null, null, null, null, null, Amount(amount), null, null];
		if (rows.Count > 0)
		{
			values.Add(TotalRow(T("Total_In"), totals.In));
			values.Add(TotalRow(T("Total_Out"), -totals.Out));
			values.Add(TotalRow(T("Total_Net"), totals.Net));
			foreach (var byMode in totals.ByMode)
				values.Add(TotalRow(string.Format(culture, T("Total_Mode"), Mode(byMode.Mode)), byMode.Amount));
		}

		if (format == TransactionExportFormats.Pdf)
			return PdfReportWriter.Write(TransactionExportFormats.FileBaseName, new PdfTableReport(
				T("Title"),
				[string.Format(culture, T("PrintedAt"), ItalianTime.FromUtc(nowUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture))],
				headers, values,
				[1.3, 1.1, 1.8, 1.3, 1.0, 1.1, 1.0, 1.8, 1.3],
				EmptyText: T("Empty"),
				PageLabel: T("Page"),
				RightToLeft: SupportedLanguages.IsRightToLeft(language)));
		return TabularExportWriter.Write(
			TransactionExportFormats.FileBaseName, T("SheetName"), headers, values,
			format == TransactionExportFormats.Csv ? TabularFormat.Csv : TabularFormat.Xlsx);
	}
}
