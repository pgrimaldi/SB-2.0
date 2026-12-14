namespace Shared.Contracts.Booking;

/// <summary>
/// Quanto degli articoli di magazzino è già impegnato dalle prenotazioni: lo chiede Catalog prima di abbassare la
/// quantità di un articolo o di eliminarlo, e per i pezzi disponibili del giorno. Lo implementa Booking.
/// </summary>
public interface IInventoryCommitments
{
	/// <summary>
	/// Impegni dal giorno <paramref name="fromDay"/> in poi degli articoli indicati (public_id), solo per quelli che ne
	/// hanno. Non contano le prenotazioni annullate né i consumi rilasciati.
	/// </summary>
	Task<IReadOnlyList<InventoryCommitment>> ListFutureAsync(
		Guid propertyId, IReadOnlyCollection<Guid> itemIds, DateOnly fromDay, CancellationToken ct = default);

	/// <summary>
	/// Pezzi impegnati nel giorno <paramref name="day"/> degli articoli indicati (public_id), tutte le fasce del giorno
	/// sommate, solo per quelli che ne hanno. Sono le stesse condizioni del controllo del magazzino della prenotazione: non
	/// contano i consumi rilasciati, contano quelli tenuti per le prenotazioni online da confermare o da pagare.
	/// </summary>
	Task<IReadOnlyDictionary<Guid, int>> ListDayQuantitiesAsync(
		Guid propertyId, IReadOnlyCollection<Guid> itemIds, DateOnly day, CancellationToken ct = default);
}

/// <param name="Bookings">Prenotazioni diverse che usano l'articolo.</param>
/// <param name="MaxDailyQuantity">Quantità più alta impegnata in un solo giorno.</param>
public sealed record InventoryCommitment(Guid ItemId, int Bookings, int MaxDailyQuantity);
