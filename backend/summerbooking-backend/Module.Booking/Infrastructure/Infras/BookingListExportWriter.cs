using System.Globalization;
using System.Resources;
using BuildingBlocks.Infrastructure.Export;
using Module.Booking.Application.Abstractions;
using Module.Booking.Application.Dtos;
using Shared.Dtos;
using Shared.Localization;

namespace Module.Booking.Infrastructure.Infras;

/// <summary>
/// File della pagina Prenotazioni con le colonne della tabella, intestazioni e stati del pagamento da
/// Resources/BookingListExport.*.resx nella lingua della richiesta. Un valore che l'utente non vede (nome, importi) resta
/// una cella vuota; in arabo il PDF va da destra a sinistra.
/// </summary>
public sealed class BookingListExportWriter : IBookingListExportWriter
{
	private static readonly ResourceManager Texts = new("Module.Booking.Resources.BookingListExport", typeof(BookingListExportWriter).Assembly);

	private static readonly string[] Columns =
	[
		"Column_Customer", "Column_From", "Column_To", "Column_PaymentStatus", "Column_Spots", "Column_Total", "Column_BalanceDue",
	];

	public TabularFile Write(IReadOnlyList<BookingListRowDto> rows, string format, AppLanguage language, string propertyName, DateTime nowUtc)
	{
		var culture = SupportedLanguages.Culture(language);
		string T(string key) => Texts.GetString(key, culture) ?? key;
		static string? Day(DateTime? day) => day?.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
		string? Amount(decimal? amount) => amount?.ToString("N2", culture);

		var headers = Columns.Select(T).ToArray();
		var values = rows.Select(r => (IReadOnlyList<string?>)
		[
			r.CustomerName, Day(r.DateFrom), Day(r.DateTo), T("PaymentStatus_" + r.PaymentStatus), string.Join(", ", r.SpotLabels),
			Amount(r.Total), Amount(r.BalanceDue),
		]).ToList();

		if (format == BookingListExportFormats.Pdf)
			return PdfReportWriter.Write(BookingListExportFormats.FileBaseName, new PdfTableReport(
				T("Title"),
				[
					string.Format(culture, T("Property"), propertyName),
					string.Format(culture, T("PrintedAt"), ItalianTime.FromUtc(nowUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture)),
				],
				headers, values,
				[2.6, 1.0, 1.0, 1.4, 2.0, 1.0, 1.1],
				EmptyText: T("Empty"),
				PageLabel: T("Page"),
				RightToLeft: SupportedLanguages.IsRightToLeft(language)));
		return TabularExportWriter.Write(
			BookingListExportFormats.FileBaseName, T("SheetName"), headers, values,
			format == BookingListExportFormats.Csv ? TabularFormat.Csv : TabularFormat.Xlsx);
	}
}
