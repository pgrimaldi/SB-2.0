using Microsoft.EntityFrameworkCore;
using Module.Fiskaly.Application.Abstractions;
using Module.Fiskaly.Domain.Enums;

namespace Module.Fiskaly.Infrastructure.Repositories;

public sealed class ReceiptRepository : IReceiptRepository
{
	private readonly DbContext _db;

	public ReceiptRepository(DbContext db) => _db = db;

	public async Task<IReadOnlyList<ReservationReceiptRow>> ListFiscalByReservationsAsync(
		Guid propertyId, IReadOnlyCollection<Guid> reservationIds, IReadOnlyCollection<ReceiptRecordState> states, CancellationToken ct = default)
	{
		if (reservationIds.Count == 0)
			return [];
		var ids = reservationIds.ToArray();
		var wanted = states.ToArray();
		return await _db.Receipts.AsNoTracking()
			.Where(r => r.PropertyId == propertyId && r.ReservationPublicId != null && ids.Contains(r.ReservationPublicId.Value)
				&& r.DocumentKind == ReceiptKind.Fiscal && wanted.Contains(r.RecordState))
			.Select(r => new ReservationReceiptRow(r.PublicId, r.ReservationPublicId!.Value, r.RecordState, r.SignedAt, r.TotalAmount, r.CancelledAt))
			.ToListAsync(ct);
	}
}
