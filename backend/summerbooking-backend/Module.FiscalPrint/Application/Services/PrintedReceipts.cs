using Module.FiscalPrint.Application.Abstractions;
using Shared.Contracts.FiscalPrint;

namespace Module.FiscalPrint.Application.Services;

/// <summary>Scontrini stampati sul registratore RT per le prenotazioni, letti da Booking. Il registratore non li annulla.</summary>
public sealed class PrintedReceipts : IPrintedReceipts
{
	private readonly IFiscalPrintReceiptRepository _receipts;

	public PrintedReceipts(IFiscalPrintReceiptRepository receipts) => _receipts = receipts;

	public Task<IReadOnlyList<PrintedReceipt>> ListAsync(Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default)
		=> _receipts.ListByReservationsAsync(propertyId, reservationIds, ct);
}
