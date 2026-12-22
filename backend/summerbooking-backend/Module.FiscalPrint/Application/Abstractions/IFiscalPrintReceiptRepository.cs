using Shared.Contracts.FiscalPrint;

namespace Module.FiscalPrint.Application.Abstractions;

public interface IFiscalPrintReceiptRepository
{
	/// <summary>Gli scontrini stampati dello stabilimento per le prenotazioni indicate.</summary>
	Task<IReadOnlyList<PrintedReceipt>> ListByReservationsAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default);
}
