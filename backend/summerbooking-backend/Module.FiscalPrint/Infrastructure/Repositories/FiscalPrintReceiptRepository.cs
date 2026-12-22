using Microsoft.EntityFrameworkCore;
using Module.FiscalPrint.Application.Abstractions;
using Shared.Contracts.FiscalPrint;

namespace Module.FiscalPrint.Infrastructure.Repositories;

public sealed class FiscalPrintReceiptRepository : IFiscalPrintReceiptRepository
{
	private readonly DbContext _db;

	public FiscalPrintReceiptRepository(DbContext db) => _db = db;

	public async Task<IReadOnlyList<PrintedReceipt>> ListByReservationsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> reservationIds, CancellationToken ct = default)
	{
		if (reservationIds.Count == 0)
			return [];
		var ids = reservationIds.ToArray();
		return await _db.Receipts.AsNoTracking()
			.Where(r => r.PropertyId == propertyId && r.ReservationPublicId != null && ids.Contains(r.ReservationPublicId.Value))
			.Select(r => new PrintedReceipt(r.PublicId, r.ReservationPublicId!.Value, r.PrintedAt, r.RtFiscalAmount))
			.ToListAsync(ct);
	}
}
