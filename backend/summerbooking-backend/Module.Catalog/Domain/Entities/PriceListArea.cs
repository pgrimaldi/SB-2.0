using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>Area della mappa abilitata per un pacchetto (solo dato del pannello: il preventivo non la guarda). Entità figlia dell'aggregate <see cref="PriceList"/>.</summary>
public sealed class PriceListArea : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long PriceListId { get; private set; }
	public long SpotId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private PriceListArea() { }

	internal static PriceListArea Create(long spotId) => new() { SpotId = spotId };
}
