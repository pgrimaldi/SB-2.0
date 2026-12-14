using Module.Booking.Application.Dtos;
using Shared.Dtos;
using Shared.Localization;

namespace Module.Booking.Application.Abstractions;

/// <summary>File della tabella della pagina Prenotazioni (Esporta e Stampa), con i testi nella lingua della richiesta.</summary>
public interface IBookingListExportWriter
{
	/// <param name="format">Uno di <see cref="BookingListExportFormats"/>.</param>
	/// <param name="propertyName">Nome dello stabilimento, nell'intestazione del PDF.</param>
	TabularFile Write(IReadOnlyList<BookingListRowDto> rows, string format, AppLanguage language, string propertyName, DateTime nowUtc);
}
