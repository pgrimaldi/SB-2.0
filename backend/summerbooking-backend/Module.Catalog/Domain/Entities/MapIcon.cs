using Module.Catalog.Domain.Enums;
using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Catalogo globale/master delle icone/immagini per comporre la mappa spiaggia: sfondi, varianti
/// ombrellone/cabina/tenda/lettino nei due stati occupied/free.
/// </summary>
public sealed class MapIcon : IAuditable, ISoftDeletable
{
	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public short CategoryId { get; private set; }
	public MapIconCategory? Category { get; private set; }
	public MapIconState Type { get; private set; }
	public string Name { get; private set; } = null!;
	/// <summary>Nome fisso con cui il gestionale sceglie sfondo e icone (es. <c>Umbrella1</c>); null per le voci senza nome.</summary>
	public string? Code { get; private set; }
	public long MediaAssetId { get; private set; }
	public MediaAsset? MediaAsset { get; private set; }
	public bool IsActive { get; private set; }
	public bool IsDefault { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private MapIcon() { }

	public const int NameMaxLength = 120;

	public static MapIcon Create(short categoryId, MapIconState type, string name, long mediaAssetId, string? code = null) => new()
	{
		PublicId = Guid.CreateVersion7(),
		CategoryId = categoryId,
		Type = type,
		Name = name.Trim(),
		Code = code,
		MediaAssetId = mediaAssetId,
		IsActive = true,
	};

	public void Update(string name, bool isActive)
	{
		Name = name.Trim();
		IsActive = isActive;
	}

	public void SetDefault(bool isDefault) => IsDefault = isDefault;

	public void ReplaceImage(long mediaAssetId) => MediaAssetId = mediaAssetId;
}
