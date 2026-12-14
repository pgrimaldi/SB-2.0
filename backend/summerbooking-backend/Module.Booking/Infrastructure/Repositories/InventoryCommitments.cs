using Microsoft.EntityFrameworkCore;
using Module.Booking.Domain.Enums;
using Shared.Contracts.Booking;

namespace Module.Booking.Infrastructure.Repositories;

/// <summary>Impegni degli articoli di magazzino letti dai consumi delle prenotazioni.</summary>
public sealed class InventoryCommitments : IInventoryCommitments
{
	private readonly DbContext _db;

	public InventoryCommitments(DbContext db) => _db = db;

	public async Task<IReadOnlyList<InventoryCommitment>> ListFutureAsync(
		Guid propertyId, IReadOnlyCollection<Guid> itemIds, DateOnly fromDay, CancellationToken ct = default)
	{
		if (itemIds.Count == 0)
			return [];
		var consumptions = _db.ResourceConsumptions.AsNoTracking()
			.Where(c => c.PropertyId == propertyId && c.ResourceType == ResourceType.InventoryItem && c.ResourceId != null
				&& itemIds.Contains(c.ResourceId.Value) && c.ConsumptionDate >= fromDay && c.State != ConsumptionState.Released);

		var daily = await consumptions
			.GroupBy(c => new { ItemId = c.ResourceId!.Value, c.ConsumptionDate })
			.Select(g => new { g.Key.ItemId, Quantity = g.Sum(c => c.Quantity) })
			.GroupBy(d => d.ItemId)
			.Select(g => new { ItemId = g.Key, Max = g.Max(d => d.Quantity) })
			.ToListAsync(ct);
		var bookings = await consumptions
			.Where(c => c.BookingNumber != null)
			.GroupBy(c => c.ResourceId!.Value)
			.Select(g => new { ItemId = g.Key, Count = g.Select(c => c.BookingNumber).Distinct().Count() })
			.ToDictionaryAsync(b => b.ItemId, b => b.Count, ct);

		return daily.Select(d => new InventoryCommitment(d.ItemId, bookings.GetValueOrDefault(d.ItemId), d.Max)).ToList();
	}

	public async Task<IReadOnlyDictionary<Guid, int>> ListDayQuantitiesAsync(
		Guid propertyId, IReadOnlyCollection<Guid> itemIds, DateOnly day, CancellationToken ct = default)
	{
		if (itemIds.Count == 0)
			return new Dictionary<Guid, int>();
		return await _db.ResourceConsumptions.AsNoTracking()
			.Where(c => c.PropertyId == propertyId && c.ResourceType == ResourceType.InventoryItem && c.ResourceId != null
				&& itemIds.Contains(c.ResourceId.Value) && c.ConsumptionDate == day && c.State != ConsumptionState.Released)
			.GroupBy(c => c.ResourceId!.Value)
			.Select(g => new { ItemId = g.Key, Quantity = g.Sum(c => c.Quantity) })
			.ToDictionaryAsync(x => x.ItemId, x => x.Quantity, ct);
	}
}
