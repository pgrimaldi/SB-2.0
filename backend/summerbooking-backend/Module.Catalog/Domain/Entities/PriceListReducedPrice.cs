using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>Prezzo del «stagionale ridotto» <see cref="ReducedSeason"/> per un pacchetto e una fila.</summary>
public sealed class PriceListReducedPrice : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long PriceListId { get; private set; }
	public long ReducedSeasonId { get; private set; }
	public long SectorId { get; private set; }
	/// <summary>Prezzo a giornata intera; null = senza prezzo ridotto per la giornata intera.</summary>
	public decimal? Price { get; private set; }
	/// <summary>Prezzo di mezza giornata; null = senza prezzo ridotto per la mezza giornata.</summary>
	public decimal? HalfDayPrice { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private PriceListReducedPrice() { }

	internal static PriceListReducedPrice Create(long reducedSeasonId, long sectorId, decimal? price, decimal? halfDayPrice)
		=> new() { ReducedSeasonId = reducedSeasonId, SectorId = sectorId, Price = price, HalfDayPrice = halfDayPrice };

	internal void SetPrices(decimal? price, decimal? halfDayPrice)
	{
		Price = price;
		HalfDayPrice = halfDayPrice;
	}
}
