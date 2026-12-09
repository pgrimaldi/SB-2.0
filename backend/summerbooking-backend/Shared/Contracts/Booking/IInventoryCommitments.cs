namespace Shared.Contracts.Booking;

/// <summary>
/// Quanto degli articoli di magazzino è già impegnato dalle prenotazioni: lo chiede Catalog prima di abbassare la
/// quantità di un articolo o di eliminarlo. Lo implementa Booking.
/// </summary>
public interface IInventoryCommitments
{
	/// <summary>
	/// Impegni dal giorno <paramref name="fromDay"/> in poi degli articoli indicati (public_id), solo per quelli che ne
	/// hanno. Non contano le prenotazioni annullate né i consumi rilasciati.
	/// </summary>
	Task<IReadOnlyList<InventoryCommitment>> ListFutureAsync(
		Guid propertyId, IReadOnlyCollection<Guid> itemIds, DateOnly fromDay, CancellationToken ct = default);
}

/// <param name="Bookings">Prenotazioni diverse che usano l'articolo.</param>
/// <param name="MaxDailyQuantity">Quantità più alta impegnata in un solo giorno.</param>
public sealed record InventoryCommitment(Guid ItemId, int Bookings, int MaxDailyQuantity);
