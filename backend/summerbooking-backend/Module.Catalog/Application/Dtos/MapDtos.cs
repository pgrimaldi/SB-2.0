namespace Module.Catalog.Application.Dtos;

/// <summary>Configurazione completa: impostazioni del reticolo, elementi posizionati e quello che serve per disegnarli.</summary>
/// <param name="Sectors">File dello stabilimento (nome e ordine), citate da <see cref="MapSpotDto.SectorId"/>.</param>
/// <param name="BeachElements">Elementi spiaggia usati sulla mappa, con l'icona, citati da <see cref="MapSpotDto.BeachElementId"/>.</param>
public sealed record MapDto(MapSettingsDto Settings, IReadOnlyList<MapSpotDto> Spots, IReadOnlyList<SectorDto> Sectors, IReadOnlyList<MapBeachElementDto> BeachElements);

/// <param name="Rows">Numero di file.</param>
/// <param name="Columns">Numero massimo di articoli per fila.</param>
/// <param name="ResetDeletesBookings">false = «Reimposta mappa» e l'eliminazione di righe o colonne mantengono le prenotazioni.</param>
/// <param name="BackgroundVersion">Versione dell'immagine di sfondo.</param>
/// <param name="ConfigurationVersion">
/// Versione di reticolo, inclinazione, colore di sfondo, modo di reimpostazione e icone: va in <c>If-Match</c> nei
/// salvataggi di impostazioni e icone.
/// </param>
public sealed record MapSettingsDto(
	short Rows, short Columns, short TiltDegrees, string? BackgroundColor, MapBackgroundDto? Background,
	MapIconsDto Icons, bool ResetDeletesBookings, string BackgroundVersion, string ConfigurationVersion);

/// <param name="IconId">Sfondo del catalogo; null se caricato dal gestore.</param>
/// <param name="Name">Nome fisso dello sfondo del catalogo (es. <c>BackgroundBeach</c>); null se caricato dal gestore o senza nome.</param>
public sealed record MapBackgroundDto(Guid? IconId, string? Name, string? Url, bool IsCustom);

/// <param name="IconId">Icona del catalogo scelta; null = predefinita o caricata nel vecchio gestionale.</param>
/// <param name="Name">Nome fisso dell'icona scelta (es. <c>Umbrella1</c>); null se non è scelta o se la voce non ha un nome.</param>
/// <param name="IsDefault">
/// Con <paramref name="Name"/> null distingue i due casi: true = nessuna icona scelta (in <paramref name="IconId"/> e
/// <paramref name="Url"/> c'è la predefinita), false = icona scelta senza nome.
/// </param>
public sealed record MapIconRefDto(Guid? IconId, string? Name, string? Url, bool IsDefault);

public sealed record MapIconPairDto(MapIconRefDto Free, MapIconRefDto Occupied);

public sealed record CustomArticleIconsDto(short Variant, MapIconPairDto Icons);

public sealed record MapIconsDto(MapIconPairDto Umbrella, IReadOnlyList<CustomArticleIconsDto> CustomArticles);

/// <param name="Row">Riga dell'angolo in alto a sinistra, da 1 (lato mare).</param>
/// <param name="Column">Colonna dell'angolo in alto a sinistra, da 1 (sinistra).</param>
/// <param name="Label">Numero della postazione; null per un elemento spiaggia.</param>
/// <param name="IsArea">Area prenotata a posti, con o senza un numero massimo.</param>
/// <param name="AreaSeatCount">Numero massimo di posti di un'area; null = senza massimo (o non è un'area).</param>
/// <param name="OffsetX">Spostamento dentro la casella in quinti, da -2 a 2.</param>
/// <param name="Version">
/// Versione dei dati che <c>PUT /map/spots/{id}</c> scrive: va in <c>If-Match</c>. Rotazione, spostamento e posizione
/// nel reticolo non la cambiano.
/// </param>
public sealed record MapSpotDto(
	Guid Id, short Row, short Column, short RowSpan, short ColumnSpan, string SpotType, string? Label, Guid? SectorId,
	bool IsArea, short? AreaSeatCount, bool IsAgreementOnly, short RotationDegrees, short OffsetX, short OffsetY, Guid? BeachElementId,
	string Version);

/// <param name="BackgroundIconId">Sfondo del catalogo; null mantiene lo sfondo caricato, se c'è.</param>
public sealed record SaveMapSettingsRequest(
	short Rows, short Columns, short TiltDegrees, string? BackgroundColor, Guid? BackgroundIconId, bool ResetDeletesBookings);

/// <summary>Icone di un articolo nei due stati; null = icona predefinita.</summary>
public sealed record SaveMapIconPairRequest(Guid? FreeIconId, Guid? OccupiedIconId);

/// <summary>Sfondo scelto per nome fra quelli del catalogo.</summary>
/// <param name="BackgroundName">Uno dei nomi degli sfondi (es. <c>BackgroundBeach</c>).</param>
public sealed record UpdateMapBackgroundRequest(string? BackgroundName);

/// <summary>Icone Libero e Occupato di un articolo, per nome; null = nessuna icona scelta.</summary>
public sealed record MapIconNamesDto(string? FreeIcon, string? OccupiedIcon);

/// <param name="Variant">Articolo personalizzato, da 1 a 8.</param>
public sealed record CustomArticleIconNamesDto(short Variant, string? FreeIcon, string? OccupiedIcon);

/// <summary>
/// Riquadro «Imposta reticolo» intero: file, articoli per fila, inclinazione e icone per nome di ombrellone e degli 8
/// articoli personalizzati. Sfondo, colore e modo di reimpostazione non cambiano.
/// </summary>
/// <param name="RowQuantity">Numero di file.</param>
/// <param name="MaxRowItemQuantity">Numero massimo di articoli per fila.</param>
/// <param name="CustomArticleIcons">Esattamente una voce per ogni articolo personalizzato.</param>
public sealed record UpdateMapConfigurationRequest(
	int? RowQuantity, int? MaxRowItemQuantity, int? TiltDegrees, MapIconNamesDto? UmbrellaIcons,
	IReadOnlyList<CustomArticleIconNamesDto>? CustomArticleIcons);

public sealed record MapCellDto(short Row, short Column);

/// <summary>Ordine della numerazione automatica quando si riempiono più caselle.</summary>
/// <param name="Vertical">true = lungo le colonne (dal mare all'interno o viceversa), false = lungo le righe.</param>
public sealed record MapNumberingDto(bool Vertical, bool SeaToInland, bool LeftToRight);

/// <summary>
/// Inserimento nelle caselle selezionate. Articoli e aree: uno per casella, numerati in successione da
/// <paramref name="FirstLabel"/>. Elemento spiaggia: uno solo sull'intero rettangolo selezionato.
/// </summary>
/// <param name="AreaSeatCount">Numero massimo di posti di un'area; null = senza massimo. Ignorato per gli altri tipi.</param>
public sealed record FillMapCellsRequest(
	IReadOnlyList<MapCellDto> Cells, string SpotType, string? FirstLabel, Guid? SectorId, short? AreaSeatCount,
	bool IsAgreementOnly, Guid? BeachElementId, MapNumberingDto? Numbering);

/// <summary>
/// Modello completo della postazione. Con un articolo valgono numero, settore, posti e convenzionate; con
/// <c>beach_element</c> solo <paramref name="BeachElementId"/>. La postazione resta la stessa (id, casella, ampiezza,
/// rotazione e spostamento).
/// </summary>
/// <param name="SpotType">Articolo della postazione o <c>beach_element</c>, come in <see cref="FillMapCellsRequest"/>.</param>
/// <param name="AreaSeatCount">Numero massimo di posti di un'area; null = senza massimo. Ignorato per gli altri tipi.</param>
/// <param name="BeachElementId">Elemento spiaggia del catalogo; obbligatorio con <c>beach_element</c>, ignorato altrimenti.</param>
public sealed record UpdateMapSpotRequest(
	string SpotType, string? Label, Guid? SectorId, short? AreaSeatCount, bool IsAgreementOnly, Guid? BeachElementId);

public sealed record MapSpotPlacementDto(Guid Id, short RotationDegrees, short OffsetX, short OffsetY);

public sealed record PlaceMapSpotsRequest(IReadOnlyList<MapSpotPlacementDto> Items);

/// <param name="At">Posizione della nuova riga o colonna, da 1 a quante ce ne sono più una.</param>
public sealed record InsertMapLineRequest(short At);

/// <param name="Code">Nome fisso con cui il gestionale sceglie sfondo e icone; null per le voci senza nome.</param>
public sealed record MapIconDto(Guid Id, string Category, string State, string Name, string? Code, string? Url, bool IsDefault);

/// <param name="Code">Codice fisso degli elementi di base (es. <c>shower</c>); null per quelli aggiunti dal systemadmin.</param>
public sealed record MapBeachElementDto(Guid Id, string? Code, string Name, string? IconUrl);
