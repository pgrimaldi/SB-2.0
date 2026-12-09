using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Prezzo base / mezza giornata / stagionale di un listino/voucher di una convenzione per settore. Entità figlia di
/// <see cref="AgreementPriceList"/>.
/// </summary>
public sealed class AgreementPriceListSectorPrice : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long PriceListId { get; private set; }
	public AgreementPriceList? PriceList { get; private set; }
	public long SectorId { get; private set; }
	public MapSector? Sector { get; private set; }
	/// <summary>Prezzo stagionale (giornata intera): quello del pannello e del preventivo.</summary>
	public decimal? BasePrice { get; private set; }
	public decimal? HalfDayPrice { get; private set; }
	/// <summary>Valore «seasonal» del vecchio gestionale: non si usa.</summary>
	public decimal? SeasonalPrice { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private AgreementPriceListSectorPrice() { }

	internal static AgreementPriceListSectorPrice Create(long sectorId, decimal? seasonal, decimal? halfDay)
		=> new() { SectorId = sectorId, BasePrice = seasonal, HalfDayPrice = halfDay };

	internal void SetPrices(decimal? seasonal, decimal? halfDay)
	{
		BasePrice = seasonal;
		HalfDayPrice = halfDay;
	}
}
