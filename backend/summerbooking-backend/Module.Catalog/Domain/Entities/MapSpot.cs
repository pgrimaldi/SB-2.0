using Module.Catalog.Domain.Enums;
using Shared.Contracts;

namespace Module.Catalog.Domain.Entities;

/// <summary>
/// Elemento posizionato nel reticolo della mappa: una postazione prenotabile (ombrellone, lettino, cabina, area…)
/// referenziata da Booking come risorsa, oppure un elemento spiaggia solo grafico (passerella, doccia…).
/// </summary>
public sealed class MapSpot : IAuditable, ISoftDeletable
{
	public const int LabelMaxLength = 32;
	public const short RotationStep = 45;
	public const short MaxOffset = 2;

	public long Id { get; private set; }
	public Guid PublicId { get; private set; }
	public long PropertyId { get; private set; }
	public Property? Property { get; private set; }
	public long? SectorId { get; private set; }
	public MapSector? Sector { get; private set; }
	public string? Label { get; private set; }
	public SpotType SpotType { get; private set; }
	public bool IsArea { get; private set; }
	public short? AreaSeatCount { get; private set; }
	public short? GridRow { get; private set; }
	public short? GridColumn { get; private set; }
	public short RowSpan { get; private set; } = 1;
	public short ColumnSpan { get; private set; } = 1;
	public short RotationDegrees { get; private set; }
	public short OffsetX { get; private set; }
	public short OffsetY { get; private set; }
	public bool IsAgreementOnly { get; private set; }
	public long? BeachElementId { get; private set; }
	public MapBeachElement? BeachElement { get; private set; }
	public bool IsBookable { get; private set; }
	public Guid? CreatedByUserPublicId { get; private set; }
	public DateTime CreatedAt { get; private set; }
	public DateTime UpdatedAt { get; private set; }
	public DateTime? DeletedAt { get; private set; }

	private MapSpot() { }

	/// <summary>
	/// Postazione prenotabile (articolo o area di articoli) in una cella del reticolo. Un'area senza
	/// <paramref name="areaSeatCount"/> non ha un numero massimo di posti.
	/// </summary>
	public static MapSpot CreateArticle(
		long propertyId, short row, short column, SpotType type, string label, long? sectorId, short? areaSeatCount,
		bool isAgreementOnly, Guid? createdBy)
	{
		if (type == SpotType.BeachElement)
			throw new ArgumentException("Un articolo non può essere un elemento spiaggia.", nameof(type));
		var spot = New(propertyId, row, column, type, createdBy);
		spot.IsBookable = true;
		spot.SetArticle(type, label, sectorId, areaSeatCount, isAgreementOnly);
		return spot;
	}

	/// <summary>Elemento spiaggia solo grafico, anche su più celle; nessun numero né settore.</summary>
	public static MapSpot CreateBeachElement(long propertyId, short row, short column, long beachElementId, short rowSpan, short columnSpan, Guid? createdBy)
	{
		if (rowSpan < 1 || columnSpan < 1)
			throw new ArgumentException("Un elemento occupa almeno una cella.", nameof(rowSpan));
		var spot = New(propertyId, row, column, SpotType.BeachElement, createdBy);
		spot.BeachElementId = beachElementId;
		spot.RowSpan = rowSpan;
		spot.ColumnSpan = columnSpan;
		return spot;
	}

	public bool IsBeachElement => SpotType == SpotType.BeachElement;

	public void Edit(string label, long? sectorId, bool isAgreementOnly)
	{
		if (IsBeachElement)
			throw new InvalidOperationException("Un elemento spiaggia non ha numero né settore.");
		var trimmed = label.Trim();
		if (trimmed.Length is 0 or > LabelMaxLength)
			throw new ArgumentException("Numero o nome della postazione vuoto o troppo lungo.", nameof(label));
		Label = trimmed;
		SectorId = sectorId;
		IsAgreementOnly = isAgreementOnly;
	}

	/// <summary>
	/// Articolo della postazione, anche diverso da quello di prima o al posto di un elemento spiaggia: area e posti
	/// seguono il tipo, come alla creazione, e un'area senza <paramref name="areaSeatCount"/> resta senza massimo.
	/// Casella, ampiezza, rotazione e spostamento non cambiano, quindi l'elemento deve coprire una casella sola.
	/// </summary>
	public void ChangeToArticle(SpotType type, string label, long? sectorId, short? areaSeatCount, bool isAgreementOnly)
	{
		if (type == SpotType.BeachElement)
			throw new ArgumentException("Un articolo non può essere un elemento spiaggia.", nameof(type));
		if (SpansCells)
			throw new InvalidOperationException("Un articolo occupa una sola casella.");
		if (IsBeachElement)
		{
			BeachElementId = null;
			IsBookable = true;
		}
		SetArticle(type, label, sectorId, areaSeatCount, isAgreementOnly);
	}

	/// <summary>
	/// La postazione diventa l'elemento spiaggia indicato, nella stessa casella e con la stessa ampiezza: senza numero,
	/// settore, posti e convenzionate, e non più prenotabile.
	/// </summary>
	public void ChangeToBeachElement(long beachElementId)
	{
		SpotType = SpotType.BeachElement;
		BeachElementId = beachElementId;
		Label = null;
		SectorId = null;
		IsArea = false;
		AreaSeatCount = null;
		IsAgreementOnly = false;
		IsBookable = false;
	}

	/// <summary>Elemento che copre più di una casella: solo un elemento spiaggia può farlo.</summary>
	public bool SpansCells => RowSpan > 1 || ColumnSpan > 1;

	private void SetArticle(SpotType type, string label, long? sectorId, short? areaSeatCount, bool isAgreementOnly)
	{
		var isArea = IsAreaType(type);
		if (isArea && areaSeatCount < 1)
			throw new ArgumentException("Il numero massimo di posti di un'area è almeno 1.", nameof(areaSeatCount));
		SpotType = type;
		IsArea = isArea;
		AreaSeatCount = isArea ? areaSeatCount : null;
		Edit(label, sectorId, isAgreementOnly);
	}

	/// <summary>Rotazione a passi di 45° e spostamento a quinti di casella, sempre dentro la casella.</summary>
	public void Place(short rotationDegrees, short offsetX, short offsetY)
	{
		if (rotationDegrees % RotationStep != 0 || rotationDegrees is < 0 or >= 360)
			throw new ArgumentException("Rotazione non valida.", nameof(rotationDegrees));
		if (Math.Abs((int)offsetX) > MaxOffset || Math.Abs((int)offsetY) > MaxOffset)
			throw new ArgumentException("Spostamento fuori dalla casella.", nameof(offsetX));
		RotationDegrees = rotationDegrees;
		OffsetX = offsetX;
		OffsetY = offsetY;
	}

	/// <summary>Nuova posizione dopo l'inserimento o l'eliminazione di una riga o colonna del reticolo.</summary>
	public void MoveTo(short row, short column)
	{
		GridRow = row;
		GridColumn = column;
	}

	/// <summary>Nuova ampiezza dopo l'inserimento o l'eliminazione di una riga o colonna che attraversa l'elemento.</summary>
	public void Resize(short rowSpan, short columnSpan)
	{
		if (rowSpan < 1 || columnSpan < 1 || (!IsBeachElement && (rowSpan > 1 || columnSpan > 1)))
			throw new ArgumentException("Ampiezza non valida.", nameof(rowSpan));
		RowSpan = rowSpan;
		ColumnSpan = columnSpan;
	}

	public bool Covers(short row, short column)
		=> GridRow <= row && row < GridRow + RowSpan && GridColumn <= column && column < GridColumn + ColumnSpan;

	/// <summary>Tipi che sulla mappa sono aree, prenotate a posti; il Ticket conta gli ingressi allo stesso modo.</summary>
	public static bool IsAreaType(SpotType type)
		=> type is SpotType.UmbrellaArea or SpotType.CabinArea or SpotType.SunbedArea or SpotType.ParkingArea or SpotType.Ticket;

	private static MapSpot New(long propertyId, short row, short column, SpotType type, Guid? createdBy) => new()
	{
		PublicId = Guid.CreateVersion7(),
		PropertyId = propertyId,
		SpotType = type,
		GridRow = row,
		GridColumn = column,
		CreatedByUserPublicId = createdBy,
	};
}
