using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>Settore abilitato di un listino limitato (is_sector_restricted). Entità figlia dell'aggregate <see cref="PriceList"/>.</summary>
public sealed class PriceListSector : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public long PriceListId { get; private set; }
	public long SectorId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private PriceListSector() { }

	internal static PriceListSector Create(long sectorId) => new() { SectorId = sectorId };
}
