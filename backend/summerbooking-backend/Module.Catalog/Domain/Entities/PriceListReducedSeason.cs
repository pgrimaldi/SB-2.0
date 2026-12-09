using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>Prezzo stagionale ridotto legato a un pacchetto, anche senza prezzi. Entità figlia dell'aggregate <see cref="PriceList"/>.</summary>
public sealed class PriceListReducedSeason : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long PriceListId { get; private set; }
	public long ReducedSeasonId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private PriceListReducedSeason() { }

	internal static PriceListReducedSeason Create(long reducedSeasonId) => new() { ReducedSeasonId = reducedSeasonId };
}
