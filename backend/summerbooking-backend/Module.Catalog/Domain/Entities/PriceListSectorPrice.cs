using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Prezzo base per settore di un pacchetto; l'esistenza della riga marca anche l'applicabilità del
/// pacchetto al settore. Entità figlia dell'aggregate <see cref="PriceList"/>.
/// </summary>
public sealed class PriceListSectorPrice : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long PriceListId { get; private set; }
	public long SectorId { get; private set; }
	/// <summary>Prezzo stagionale (giornata intera): quello del pannello e del preventivo.</summary>
	public decimal? BasePrice { get; private set; }
	public decimal? HalfDayPrice { get; private set; }
	/// <summary>Valore «seasonal» del vecchio gestionale: non si usa.</summary>
	public decimal? SeasonalPrice { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private PriceListSectorPrice() { }

	internal static PriceListSectorPrice Create(long sectorId, decimal? seasonal, decimal? halfDay)
		=> new() { SectorId = sectorId, BasePrice = seasonal, HalfDayPrice = halfDay };

	internal static PriceListSectorPrice Copy(PriceListSectorPrice s)
		=> new() { SectorId = s.SectorId, BasePrice = s.BasePrice, HalfDayPrice = s.HalfDayPrice, SeasonalPrice = s.SeasonalPrice };

	internal void SetPrices(decimal? seasonal, decimal? halfDay)
	{
		BasePrice = seasonal;
		HalfDayPrice = halfDay;
	}
}
