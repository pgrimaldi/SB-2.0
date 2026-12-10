# Configurazione Mappa - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Configurazione** del gestionale funzioni come la vuole il frontend.
Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con richiesta, risposta,
regole ed errori attesi.

La pagina è `/configuration` e si apre con il bottone "Configurazione" dell'header. Mostra il reticolo della mappa
(`GET /api/catalog/map`); il clic su una casella apre un pannello laterale. La sua tab "Seleziona l'articolo" mostra gli
articoli che si mettono sulla mappa, presi da `GET /api/catalog/inventory-articles`: in alto gli articoli singoli, sotto,
in un blocco a parte, le aree e il Ticket, ognuno con accanto il campo "Max" (il numero massimo di posti). Il clic su
una casella già occupata apre lo stesso pannello con i dati della postazione: si può cambiarla, anche nell'articolo
(per esempio un ombrellone che diventa una tenda), oppure liberare la casella. La tab "Seleziona elemento spiaggia"
mostra gli elementi spiaggia (`GET /api/catalog/map/beach-elements`) come riquadri con icona e nome: scegliere un
elemento su una casella occupata vuol dire che al posto dell'articolo ci sarà quell'elemento (per esempio una
passerella), e un elemento già sulla mappa si può cambiare con un altro elemento o, se occupa una sola casella, con un
articolo.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/catalog/inventory-articles` | Un campo in più, `isArea`: dice quali articoli sulla mappa sono aree con un numero massimo di posti |
| 2 | POST | `/api/catalog/map/spots` | Il Ticket sulla mappa diventa un'area, con `areaSeatCount` come le altre aree |
| 3 | PUT | `/api/catalog/map/spots/{id}` | Due campi in più nel corpo, `spotType` e `beachElementId`: la postazione può cambiare articolo, diventare un elemento spiaggia, cambiare elemento o tornare un articolo; con prenotazioni il cambio si rifiuta (409 `map.spot_booked`) |
| 4 | GET | `/api/catalog/map/beach-elements` (e `beachElements` di `GET /api/catalog/map`) | Un campo in più, `code`: un codice fisso per ogni elemento spiaggia |
| 5 | POST | `/api/catalog/map/spots` | Un elemento spiaggia su più caselle: uno per casella, non uno solo che le copre |
| 6 | GET, PUT | `/api/catalog/map` e `/api/catalog/map/spots/{id}` | Controllo di versione: `version` in ogni postazione, `If-Match` nella `PUT`, 409 `resource.version_conflict` |
| 7 | POST, PUT, GET | `/api/catalog/map/spots`, `/api/catalog/map/spots/{id}`, `/api/catalog/map` | Un'area anche senza numero massimo di posti (`areaSeatCount` `null`, senza limite in Booking); `isArea` in ogni postazione |

Nessuna rotta nuova. Le sezioni 1-3, 5 e 7 non vogliono colonne nuove: l'elenco degli articoli e i tipi di postazione sono
enum nel codice, e la postazione ha già `is_area` e `area_seat_count` (`catalog.map_spots`). La sezione 4 vuole un dato
in più per ogni elemento spiaggia: come salvarlo lo decide lo sviluppatore.

## Scelte che l'agente chiede allo sviluppatore

Le decide lo sviluppatore backend: l'agente gliele chiede prima di scrivere codice. I contratti delle sezioni 1-6
restano fissi.

- **Dove calcolare `isArea`**: per esempio un metodo `IsArea` in `InventoryArticles`, accanto a `IsMapPlaceable`, oppure
  passando dal `SpotType` con lo stesso codice e da `MapSpot.IsAreaType`.
- **Come rendere il Ticket un'area**: per esempio aggiungendo `SpotType.Ticket` a `MapSpot.IsAreaType`.
- **I Ticket già sulla mappa**: le righe di `catalog.map_spots` con `spot_type` `ticket` hanno `is_area` falso e
  `area_seat_count` vuoto. Se aggiornarle subito con una migration (che le rende aree con un numero di posti) e cosa fare
  delle loro prenotazioni; senza migration si riallineano alla prima `PUT` (sezione 3, "Stesso `spotType`").
- **Il Ticket in Booking** (sezione 2): con `is_area` vero Booking controlla già i posti dell'area
  (`Module.Booking/Application/Services/ReservationWriter.cs:535-537`), ma `SpotKinds.ResourceTypeOf` tiene `ticket` come
  `ResourceType.Ticket` e non `ResourceType.AreaSeat` (`Module.Booking/Domain/SpotKinds.cs:22-23`). Se cambiarlo, e cosa
  cambia nei consumi e nei report di Booking, lo decide lo sviluppatore; il risultato è fisso (sezione 2).
- **Come cambiare l'articolo di una postazione** (sezione 3): per esempio un metodo di `MapSpot` accanto a `Edit` che
  cambia `SpotType`, `IsArea` e `AreaSeatCount` insieme, e cosa scrivere nel registro (`MapSpotUpdated`).
- **Come trasformare una postazione in elemento spiaggia e viceversa** (sezione 3): per esempio un metodo di `MapSpot`
  che mette `SpotType.BeachElement` e `BeachElementId` e svuota numero/nome, settore, posti e convenzionate, e uno che
  fa il contrario; cosa scrivere nel registro. Se tenere la costante `CatalogErrors.MapBeachElementNotEditable`
  (`Domain/CatalogErrors.cs:99`), che la `PUT` non usa più.
- **Cosa deve sapere Booking del cambio di articolo** o di una postazione che diventa un elemento spiaggia (che non si
  prenota) o torna un articolo: oggi `UpdateAsync` non pubblica eventi, mentre `MapSpotsChanged`
  (`Application/Services/MapEditorService.cs:310-317`) porta il tipo della postazione (`MapSpotRef`).
- **Gli elementi spiaggia su più caselle** (sezione 5): se tenere `MapSpot.CreateBeachElement` con `rowSpan` e
  `columnSpan` e la costante `CatalogErrors.MapSelectionNotRectangular` (`Domain/CatalogErrors.cs:98`), che `POST` non
  usa più. Gli elementi già sulla mappa che coprono più caselle restano come sono (sezione 5): il frontend li gestisce
  (sezione 3).
- **Dove tenere il `code` degli elementi spiaggia** (sezione 4): per esempio una colonna `code` in
  `catalog.map_beach_elements` (unica, vuota per gli elementi aggiunti dal systemadmin) con una migration che la
  riempie per i 10 elementi iniziali, oppure un enum nel codice legato al loro `public_id`. Se il systemadmin può dare
  o cambiare il `code` dal suo pannello (`/api/catalog/admin/beach-elements`) e se `AdminBeachElementDto` lo mostra.
- **Un'area senza massimo** (sezione 7): come la rappresenta `MapSpot` (oggi `CreateArticle` lo rifiuta,
  `Domain/Entities/MapSpot.cs:51-53`) e come Booking tratta "nessun limite" nei controlli che oggi usano
  `AreaSeatCount ?? 0` (`Module.Booking/Application/Services/MapService.cs:121`, `ReservationWriter.cs:537`,
  `SearchService.cs:153`), e se altre parti di Booking (Sharing, report) leggono `AreaSeatCount`. Il risultato è
  fisso (sezione 7).
- **Come Catalog sa se una postazione ha prenotazioni** (sezione 3, 409 `map.spot_booked`): oggi Booking non espone
  a Catalog un modo per chiederlo (in `Shared/Contracts/Booking` c'è solo `IOnlineBookingPayments`); per esempio un
  contratto nuovo in `Shared/Contracts/Booking` implementato da Booking. Il risultato è fisso (sezione 3), il modo lo
  sceglie lo sviluppatore.

## Come è oggi

- `GET /api/catalog/inventory-articles` (`Module.Catalog/Endpoints/InventoryEndpoints.cs:16-19`) vuole il permesso
  `InventoryRead` e non ha parametri. Risponde con `InventoryService.Articles()` (`Application/Services/InventoryService.cs:42-43`):
  tutti i 24 valori di `InventoryArticle` (`Domain/Enums/InventoryArticle.cs`), nell'ordine dell'enum, come
  `InventoryArticleDto(string Code, bool MapPlaceable)` (`Application/Dtos/InventoryDtos.cs:43`). `code` è `Codes.Of(articolo)`
  (snake_case, es. `sunbed_xl`, `custom_article1`); `mapPlaceable` viene da `InventoryArticles.IsMapPlaceable`
  (`Domain/Enums/InventoryArticle.cs:42`): falso solo per `sunbed_maxi`, `deckchair`, `directors_chair` e `gazebo`.
- Sulla mappa le aree sono i tipi per cui `MapSpot.IsAreaType` è vero (`Domain/Entities/MapSpot.cs:127-128`): `umbrella_area`,
  `cabin_area`, `sunbed_area` e `parking_area`. `ticket` non è un'area.
- `POST /api/catalog/map/spots` (`Endpoints/MapEndpoints.cs:68-71`, permesso `CatalogSettings`) per un tipo area vuole
  `areaSeatCount` maggiore di 0 (`Application/Validators/MapValidators.cs:39`) e salva la postazione con `is_area` vero e
  il numero di posti (`MapSpot.cs:51-57`); per gli altri tipi, Ticket compreso, `areaSeatCount` viene ignorato: la
  `POST` lo azzera (`Application/Services/MapEditorService.cs:85`, `MapSpot.cs:57`) e la `PUT` lo scarta in silenzio se
  la postazione non è un'area (`MapEditorService.cs:112-113`).
- Una postazione area per Booking si prenota a posti, fino a `areaSeatCount` al giorno
  (`Module.Booking/Application/Services/MapService.cs:119-121`, `ReservationWriter.cs:535-537`, `SearchService.cs:146-153`),
  e non entra dove Booking esclude le aree (per esempio la prenotazione online esclusiva, `OnlineBookingService.cs:107`,
  e lo Sharing, `SharingLedger.cs:65`).
- Per Booking il tipo `ticket` è `ResourceType.Ticket` (`Module.Booking/Domain/SpotKinds.cs:22`), che come gli
  articoli personalizzati resta fuori dal vincolo di occupazione (`SpotKinds.cs:6-10`); i tipi che finiscono in `_area`
  sono `ResourceType.AreaSeat`. Il controllo dei posti di un'area guarda invece `IsArea` della postazione
  (`ReservationWriter.cs:535-537`).
- La risposta di `GET /api/catalog/inventory-articles` non dice quali articoli sono aree: oggi il frontend dovrebbe
  tenerne un elenco suo, che resterebbe indietro se il backend ne aggiungesse una.
- `GET /api/catalog/map/beach-elements` (`Endpoints/MapEndpoints.cs:62-64`, permesso `CatalogRead`) risponde con gli
  elementi spiaggia attivi del catalogo della piattaforma, nell'ordine del catalogo (`MapSettingsService.ListBeachElementsAsync`,
  `Application/Services/MapSettingsService.cs:144-151`), come `MapBeachElementDto(Guid Id, string Name, string? IconUrl)`
  (`Application/Dtos/MapDtos.cs:67`). Lo stesso DTO è in `beachElements` di `GET /api/catalog/map`
  (`MapDto`, `MapDtos.cs:6`), con gli elementi usati sulla mappa (`Application/Services/MapProjection.cs:28-36`).
  `name` è un testo libero (al massimo 80 caratteri) che il systemadmin può cambiare
  (`Domain/Entities/MapBeachElement.cs`); l'icona c'è solo se il systemadmin la carica. La migration
  `Infrastructure/Migrations/20261025145840_MapEditorLayout.cs:292-302` crea 10 elementi, senza icona: Passerella 1, 2
  e 3, Prato, Doccia, Guarda spiaggia, Pianta, Bar, Ingresso e Torretta. Niente nella risposta dice quale elemento è
  quale, se non il nome, che può cambiare e resta in italiano in tutte le lingue.
- `PUT /api/catalog/map/spots/{id}` (`Endpoints/MapEndpoints.cs:73-76`, permesso `CatalogSettings`) ha il corpo
  `UpdateMapSpotRequest(string Label, Guid? SectorId, short? AreaSeatCount, bool IsAgreementOnly)`
  (`Application/Dtos/MapDtos.cs:56`): non c'è il tipo. Il validatore (`Application/Validators/MapValidators.cs:44-51`)
  vuole `label` non vuoto e al massimo 32 caratteri, `areaSeatCount` maggiore di 0 quando c'è. `UpdateAsync`
  (`Application/Services/MapEditorService.cs:101-119`) risponde 404 `map.spot_not_found`, 422
  `map.beach_element_not_editable` per un elemento spiaggia, 409 `map.label_taken` se il numero/nome è di un'altra
  postazione, 404 `catalog.sector_not_found`; poi cambia numero/nome, settore e convenzionate (`MapSpot.Edit`,
  `Domain/Entities/MapSpot.cs:77-87`) e il numero di posti solo se la postazione è già un'area e `areaSeatCount` c'è
  (`MapSpot.SetAreaSeatCount`, `MapSpot.cs:89-94`). `SpotType` e `IsArea` si decidono alla creazione
  (`MapSpot.cs:23-25`, `45-57`) e poi non cambiano più: oggi, per mettere una tenda al posto di un ombrellone, la
  postazione va eliminata (`DELETE /api/catalog/map/spots/{id}`, `MapEndpoints.cs:83-88`) e ricreata con
  `POST /api/catalog/map/spots`, con un id nuovo. Lo stesso vale per mettere un elemento spiaggia al posto di un
  articolo, o un altro elemento o un articolo al posto di un elemento.
- Un elemento spiaggia nasce solo con `POST /api/catalog/map/spots` (`spotType` `beach_element`, `beachElementId`
  obbligatorio, numero/nome, settore, posti e convenzionate ignorati: `MapValidators.cs:33-40`,
  `MapEditorService.cs:267-281`) e copre tutte le caselle scelte, che devono formare un rettangolo (`rowSpan` e
  `columnSpan`). Un articolo occupa sempre una sola casella (`Domain/Entities/MapSpot.cs:118`).

Un estratto della risposta di oggi di `GET /api/catalog/inventory-articles`:

```json
[
  { "code": "umbrella", "mapPlaceable": true },
  { "code": "sunbed_maxi", "mapPlaceable": false },
  { "code": "sunbed_area", "mapPlaceable": true }
]
```

## 1. GET `/api/catalog/inventory-articles`: campo `isArea`

### Cosa ci serve

- Ogni elemento della risposta ha un campo in più, **`isArea`** (boolean, mai `null`), dopo `code` e `mapPlaceable`. In
  C# `InventoryArticleDto(string Code, bool MapPlaceable, bool IsArea)`, in JSON `isArea` come gli altri campi.
- `isArea` è `true` solo per gli articoli che sulla mappa sono aree, cioè quelli il cui codice è anche un `SpotType` per
  cui `MapSpot.IsAreaType` è vero: con la sezione 2 `sunbed_area`, `umbrella_area`, `parking_area`, `cabin_area` e
  `ticket`. Per tutti gli altri è `false`, compresi gli articoli con `mapPlaceable` falso.
- Un articolo con `isArea` vero ha sempre `mapPlaceable` vero.
- `isArea` è vero esattamente per i codici che sulla mappa sono aree (`MapSpot.IsAreaType`), quelli per cui
  `POST /api/catalog/map/spots` accetta `areaSeatCount` (sezione 7). Se in futuro si aggiunge un'area, l'enum e la
  regola cambiano insieme e il frontend la mostra fra le aree senza modifiche.
- Tutto il resto **resta com'è**: rotta, metodo, permesso `InventoryRead`, nessun parametro, i 24 elementi nell'ordine
  dell'enum, `code` e `mapPlaceable` con gli stessi valori, risposta 200. Senza token valido 401 `auth.unauthenticated`,
  senza `InventoryRead` 403 `auth.forbidden`, come oggi.

```json
[
  { "code": "umbrella", "mapPlaceable": true, "isArea": false },
  { "code": "sunbed", "mapPlaceable": true, "isArea": false },
  { "code": "sunbed_maxi", "mapPlaceable": false, "isArea": false },
  { "code": "ticket", "mapPlaceable": true, "isArea": true },
  { "code": "sunbed_area", "mapPlaceable": true, "isArea": true },
  { "code": "custom_article1", "mapPlaceable": true, "isArea": false }
]
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `code` | string | Codice dell'articolo (`Codes.Of`), come oggi |
| `mapPlaceable` | boolean | L'articolo si mette sulla mappa, come oggi |
| `isArea` | boolean | **Nuovo.** Sulla mappa è un'area, con o senza un numero massimo di posti (`areaSeatCount`) |

## 2. POST `/api/catalog/map/spots`: il Ticket è un'area

Nella pagina il Ticket ha il campo "Max" come le aree: il numero massimo di ingressi della sua postazione. Oggi il
backend lo ignorerebbe, perché per lui il Ticket non è un'area.

### Cosa ci serve

- Sulla mappa `ticket` è un'area come `sunbed_area`, `umbrella_area`, `parking_area` e `cabin_area`, ovunque il backend
  distingue le aree dagli altri tipi (`MapSpot.IsAreaType` o quello che lo sostituisce).
- `POST /api/catalog/map/spots` con `spotType` `ticket` tratta `areaSeatCount` come per le altre aree (sezione 7):
  `null` vuol dire senza massimo, un valore dev'essere maggiore di 0 (con 0 risponde 400 `validation.failed` con
  l'errore su `areaSeatCount`, con lo stesso `code` che dà oggi per le altre aree). Salva la postazione con `is_area`
  vero e risponde 201 come oggi.
- `GET /api/catalog/map` restituisce le postazioni Ticket con il loro `areaSeatCount`, come le altre aree.
- Per Booking una postazione Ticket diventa un'area come le altre: si prenota a posti fino a `areaSeatCount` al giorno
  (senza limite se non c'è, sezione 7) e segue le stesse regole che Booking applica oggi alle aree (vedi "Come è
  oggi").
- Tutto il resto di `POST /api/catalog/map/spots` resta com'è: rotta, permesso `CatalogSettings`, corpo, risposta e le
  regole degli altri tipi.

## 3. PUT `/api/catalog/map/spots/{id}`: anche l'articolo (`spotType`) e l'elemento spiaggia (`beachElementId`)

Nella pagina il pannello di una casella occupata mostra la postazione e permette di cambiarne anche l'articolo, di
metterci un elemento spiaggia al posto dell'articolo, di cambiare l'elemento o di rimetterci un articolo. Il cambio
deve essere una sola operazione sulla stessa postazione (stesso id), non un'eliminazione seguita da una creazione: se
la seconda chiamata fallisse la casella resterebbe vuota.

### Cosa ci serve

- Il corpo ha due campi in più, **`spotType`** (string, obbligatorio), con gli stessi codici di `POST
  /api/catalog/map/spots` (`SpotType` in snake_case, es. `umbrella`, `tent`, `sunbed_area`, `beach_element`), e
  **`beachElementId`** (string UUID o `null`), l'elemento del catalogo come in `POST`. `label` diventa facoltativo come
  `firstLabel` di `POST`, perché un elemento spiaggia non ce l'ha. In C# `UpdateMapSpotRequest(string SpotType,
  string? Label, Guid? SectorId, short? AreaSeatCount, bool IsAgreementOnly, Guid? BeachElementId)`.
- La postazione resta sempre la stessa: id, casella, `rowSpan`, `columnSpan`, rotazione e spostamento non cambiano.
- **`spotType` di un articolo** (non `beach_element`): le regole di oggi per `label`, `sectorId`, `areaSeatCount` e
  `isAgreementOnly` (`label` obbligatorio, al massimo 32 caratteri), `beachElementId` ignorato.
  - Stesso `spotType` della postazione: tutto come oggi, tranne quando `IsArea` della postazione non corrisponde più
    al suo tipo (`MapSpot.IsAreaType`; oggi solo i Ticket creati prima della sezione 2, con `is_area` falso): la `PUT`
    la riallinea, cioè diventa un'area con l'`areaSeatCount` del corpo (anche `null`, senza massimo: sezione 7), come
    un cambio di tipo verso un'area.
  - `spotType` diverso: la postazione prende il nuovo tipo, insieme agli altri campi del corpo; `isArea` segue il nuovo
    tipo come in `POST` (`MapSpot.IsAreaType`, con la sezione 2 anche `ticket`). Se il nuovo tipo è un'area prende
    l'`areaSeatCount` del corpo, anche `null` (senza massimo, sezione 7). Se il nuovo tipo non è un'area la postazione
    non ha più un numero di posti (`areaSeatCount` `null`).
  - La postazione è un elemento spiaggia: torna un articolo con i campi del corpo, e `beachElementId` diventa `null`.
    Solo se l'elemento copre una casella sola: con `rowSpan` o `columnSpan` maggiore di 1 risponde **422
    `map.spot_spans_cells`** (code nuovo, perché un articolo occupa una sola casella) e la postazione non cambia.
- **`spotType` `beach_element`**: vuole `beachElementId`, come `POST` (senza: 400 `validation.failed` con l'errore
  `validation.required` su `beachElementId`); un elemento che non c'è o non è attivo risponde 404
  `map.beach_element_not_found`, come `POST`. `label`, `sectorId`, `areaSeatCount` e `isAgreementOnly` sono ignorati
  e non si controllano (niente `map.label_taken` né `catalog.sector_not_found`), come in `POST`. La postazione diventa
  quell'elemento: `beachElementId` dell'elemento, `label`, `sectorId` e `areaSeatCount` `null`, `isAgreementOnly`
  falso, `isArea` falso. Vale sia per un articolo che diventa un elemento sia per un elemento che ne diventa un altro.
- Un `spotType` che non è un tipo di postazione: 400 `validation.failed` con l'errore `validation.invalid` su
  `spotType`, come `POST`.
- **Postazione con prenotazioni**: se `spotType` è diverso da quello della postazione (un altro articolo, o
  `beach_element` al posto di un articolo) e la postazione ha prenotazioni non annullate che finiscono oggi o dopo
  (oggi nel fuso dell'header `X-Time-Zone`), risponde **409 `map.spot_booked`**, senza `errors[]` né `args`, e la
  postazione non cambia: le prenotazioni non devono mai restare su un articolo diverso da quello prenotato o su un
  elemento spiaggia. Con lo stesso `spotType` (numero/nome, fila, posti, convenzionate) la modifica resta permessa.
- La `PUT` non risponde più 422 `map.beach_element_not_editable`.
- Risposta 200 con la postazione (`MapSpotDto`) con il nuovo `spotType`, `beachElementId`, `label`, `sectorId` e
  `areaSeatCount`; `GET /api/catalog/map` la restituisce così, con l'elemento in `beachElements`.
- Tutto il resto **resta com'è**: rotta, permesso `CatalogSettings` e gli errori di oggi, nell'ordine della tabella
  "Errori della `PUT`" qui sotto.

```json
{
  "spotType": "tent",
  "label": "A1",
  "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "beachElementId": null
}
```

Un ombrellone che diventa una passerella (il frontend manda tutto il modello, con numero/nome e fila svuotati;
`isAgreementOnly` della postazione viene ignorato):

```json
{
  "spotType": "beach_element",
  "label": null,
  "sectorId": null,
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "beachElementId": "3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b01"
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `spotType` | string | **Nuovo.** Codice dell'articolo della postazione, o `beach_element`, come in `POST /api/catalog/map/spots` |
| `label` | string \| null | Numero o nome della postazione: obbligatorio per un articolo, ignorato per un elemento spiaggia |
| `sectorId` | string (UUID) \| null | Fila/settore, come oggi; ignorato per un elemento spiaggia |
| `areaSeatCount` | number \| null | Numero massimo di posti di un'area: `null` senza massimo (sezione 7), altrimenti maggiore di 0 |
| `isAgreementOnly` | boolean | Riservata alle strutture convenzionate, come oggi; ignorato per un elemento spiaggia |
| `beachElementId` | string (UUID) \| null | **Nuovo.** Elemento spiaggia del catalogo: obbligatorio con `spotType` `beach_element`, ignorato altrimenti |

### Errori della `PUT`

Nell'ordine in cui si controllano. Dopo `resource.version_conflict` (sezione 6) e `map.spot_booked` i controlli
dipendono da `spotType`: per un articolo le righe "articolo", per `beach_element` le righe "elemento".

| Status | `code` | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Token assente, scaduto o non valido. |
| 403 | `auth.forbidden` | Utente senza il permesso `CatalogSettings`. |
| 400 | `validation.failed` | Corpo non valido, con `errors[]`: `spotType` sconosciuto (`validation.invalid`); per un articolo `label` vuoto o di più di 32 caratteri, `areaSeatCount` 0 o meno; per `beach_element` `beachElementId` mancante (`validation.required`). |
| 403 | `catalog.property_required` | Token senza stabilimento (`CurrentProperty`, `Application/Services/CurrentProperty.cs:23`). |
| 404 | `catalog.property_not_found` | Lo stabilimento del token non esiste (`CurrentProperty.cs:34`). |
| 404 | `map.spot_not_found` | `{id}` non è una postazione della mappa dello stabilimento. |
| 409 | `resource.version_conflict` | `If-Match` non è più la versione della postazione (sezione 6). |
| 428 | `resource.precondition_required` | `If-Match` manca o è vuoto, senza `errors[]`. Niente cambia. |
| 409 | `map.spot_booked` | `spotType` diverso con prenotazioni da oggi in poi, senza `args`. |
| 422 | `map.spot_spans_cells` | Articolo: la postazione è un elemento su più caselle, senza `args`. |
| 409 | `map.label_taken` | Articolo: `label` è il numero/nome di un'altra postazione, con `args.label`. |
| 404 | `catalog.sector_not_found` | Articolo: `sectorId` non è un settore dello stabilimento. |
| 404 | `map.beach_element_not_found` | Elemento: `beachElementId` non è un elemento attivo del catalogo. |

Ogni errore ha il corpo Problem Details del backend, per esempio:

```json
{
  "type": "https://errors.summerbooking/map/spot_booked",
  "title": "map.spot_booked",
  "status": 409,
  "code": "map.spot_booked",
  "traceId": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
}
```

## 4. GET `/api/catalog/map/beach-elements`: campo `code`

Il frontend mostra ogni elemento spiaggia con un'icona sua e con il nome nelle 7 lingue dell'app. Per farlo gli serve
sapere quale elemento è, con un dato che non cambia quando il systemadmin rinomina l'elemento.

### Cosa ci serve

- Ogni elemento della risposta ha un campo in più, **`code`** (string o `null`), dopo `id`. In C#
  `MapBeachElementDto(Guid Id, string? Code, string Name, string? IconUrl)`.
- I 10 elementi iniziali hanno questi `code`, fissi (snake_case, unici, mai cambiati):

| Elemento | `code` |
|---|---|
| Passerella 1 | `walkway_1` |
| Passerella 2 | `walkway_2` |
| Passerella 3 | `walkway_3` |
| Prato | `lawn` |
| Doccia | `shower` |
| Guarda spiaggia | `lifeguard` |
| Pianta | `plant` |
| Bar | `bar` |
| Ingresso | `entrance` |
| Torretta | `tower` |

- Un elemento aggiunto dopo dal systemadmin ha `code` `null` (a meno che lo sviluppatore non preveda un modo per
  darglielo): il frontend lo mostra con `name` e `iconUrl` della risposta.
- Lo stesso campo, con lo stesso valore, c'è in `beachElements` di `GET /api/catalog/map`, che usa lo stesso DTO.
- Tutto il resto **resta com'è**: rotte, permesso `CatalogRead`, solo gli elementi attivi nella `GET` del catalogo,
  ordine, `id`, `name`, `iconUrl`, risposta 200, 401 e 403 come oggi.

```json
[
  { "id": "3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b01", "code": "walkway_1", "name": "Passerella 1", "iconUrl": null },
  { "id": "3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b02", "code": "shower", "name": "Doccia", "iconUrl": null },
  { "id": "6f1c2d3e-4a5b-4c6d-8e7f-901234567890", "code": null, "name": "Ombrellone gigante", "iconUrl": "https://cdn.example/beach/umbrella.png" }
]
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `id` | string (UUID) | Id dell'elemento, come oggi |
| `code` | string \| null | **Nuovo.** Codice fisso dell'elemento; `null` per un elemento senza codice |
| `name` | string | Nome del catalogo, come oggi |
| `iconUrl` | string \| null | Immagine caricata dal systemadmin, come oggi |

## 5. POST `/api/catalog/map/spots`: un elemento spiaggia per casella

Nella pagina si scelgono più caselle vuote e poi un elemento spiaggia: ogni casella scelta deve avere il suo elemento
(tre caselle, tre passerelle), che poi si cambia o si libera da solo, come gli articoli. Oggi il backend crea un solo
elemento che copre tutte le caselle e vuole che formino un rettangolo (`Application/Services/MapEditorService.cs:267-281`,
`Domain/Entities/MapSpot.cs:64-73`).

### Cosa ci serve

- Con `spotType` `beach_element`, `POST /api/catalog/map/spots` crea una postazione per ogni casella di `cells`, tutte
  con lo stesso `beachElementId`, ognuna su una sola casella (`rowSpan` e `columnSpan` 1), come fa per gli articoli.
  Come oggi sono senza numero/nome, settore, posti e convenzionate: `firstLabel`, `sectorId`, `areaSeatCount`,
  `isAgreementOnly` e `numbering` vengono ignorati.
- Le caselle non devono più formare un rettangolo: il `POST` non risponde più 422 `map.selection_not_rectangular`.
- Tutto il resto **resta com'è**: rotta, permesso `CatalogSettings`, corpo, i controlli delle caselle (400
  `validation.failed` su `cells`, 422 `map.cell_outside_grid`, 409 `map.cell_occupied` con `args.row` e
  `args.column`: se una casella non va bene non si crea niente), `beachElementId` obbligatorio (400 `validation.failed`
  con `validation.required`), 404 `map.beach_element_not_found`, risposta 201 con le postazioni create, ora una per
  casella. Gli elementi già sulla mappa che coprono più caselle restano come sono.

```json
{
  "cells": [{ "row": 1, "column": 4 }, { "row": 1, "column": 5 }, { "row": 3, "column": 2 }],
  "spotType": "beach_element",
  "firstLabel": null,
  "sectorId": null,
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "beachElementId": "3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b01",
  "numbering": { "vertical": false, "leftToRight": true, "seaToInland": true }
}
```

Risposta 201: tre postazioni, una per casella, ognuna con `spotType` `beach_element`, `beachElementId` di Passerella 1,
`rowSpan` e `columnSpan` 1, `label`, `sectorId` e `areaSeatCount` `null`.

## 6. Controllo di versione sulla modifica di una postazione

Oggi, se due utenti cambiano la stessa postazione, vince chi salva per ultimo: il pannello parte dai dati della
postazione letti con `GET /api/catalog/map` all'apertura della pagina (anche molto prima) e la `PUT` della sezione 3
manda tutto il modello, quindi riscrive in silenzio quello che un altro utente ha cambiato nel frattempo. Il backend non
ha un controllo di concorrenza sulle postazioni: nessun token di concorrenza su `MapSpot`, nessun `If-Match`
(`MapEditorService.UpdateAsync`, `Application/Services/MapEditorService.cs:101-119`; `MapSpotDto` senza versione,
`Application/Dtos/MapDtos.cs:31-33`). Il frontend chiede la **concorrenza ottimistica** degli altri documenti, con il
**codice di errore unico** `resource.version_conflict`, come `impostazioni/Impostazioni magazzino - Frontend
requests.md` (sezione 7) e `impostazioni/Settori e file - Frontend requests.md` (sezione 4): se lì è già fatto, qui si
aggiunge solo l'API della tabella sotto.

### Cosa ci serve

- **Versione in ogni postazione**: il pannello non fa una lettura sua, parte dalla postazione di `GET /api/catalog/map`.
  Per questo ogni postazione di `spots` (`MapSpotDto`) ha il campo `version` (stringa opaca), la versione di quella
  postazione; lo stesso `MapSpotDto` delle risposte di `POST` e `PUT /api/catalog/map/spots` la porta anche lì. Cambia
  ogni volta che cambia uno dei dati che la `PUT` scrive (`spotType`, `label`, `sectorId`, `areaSeatCount`,
  `isAgreementOnly`, `beachElementId`), anche quando li cambia un'altra chiamata, e solo allora: rotazione e
  spostamento (`PUT /api/catalog/map/spots/placements`) non la cambiano.
- **`If-Match` nella `PUT`**: il frontend manda la `version` della postazione nell'header `If-Match: "<version>"`. Se
  non è più quella attuale, il backend non salva niente e risponde **409 `resource.version_conflict`**, senza
  `errors[]`. Senza `If-Match` risponde 428 `resource.precondition_required`: il frontend lo manda sempre.
- **`ETag` nella risposta**: la `PUT` riuscita restituisce la nuova versione nell'header `ETag: "<version>"`, oltre al
  `MapSpotDto`.
- Il 409 `resource.version_conflict` si controlla dopo il 404 `map.spot_not_found` e prima di tutti gli altri errori
  della sezione 3 (`map.spot_booked`, `map.spot_spans_cells`, `map.beach_element_not_found`, `map.label_taken`,
  `catalog.sector_not_found`).
- **Controllo e salvataggio sono una cosa sola**: di due `PUT` nello stesso momento sulla stessa postazione con lo
  stesso `If-Match`, una risponde 200 e l'altra 409 `resource.version_conflict`; mai un 500.
- **Come farlo lo sceglie lo sviluppatore del backend** (un hash dei dati coperti, un contatore aggiornato quando
  cambiano...): l'agente glielo chiede prima di scrivere codice. Un token di tutta la riga (come `xmin`) cambierebbe
  anche con rotazione e spostamento. Il frontend tratta la versione come una stringa opaca e non la confronta mai.
- `POST /api/catalog/map/spots` e `DELETE /api/catalog/map/spots/{id}` non ne hanno bisogno, come nel resto dell'app:
  la creazione non rimanda dati letti, l'eliminazione lavora solo con l'id.

### Cosa fa il frontend

Con 409 `resource.version_conflict` il pannello si chiude, compare l'avviso "Nel frattempo un altro utente ha modificato
questi dati: li abbiamo ricaricati. Rifai le tue modifiche." e la pagina rilegge `GET /api/catalog/map`: è la nuova
lettura, perché non c'è una lettura della singola postazione. L'utente riapre la postazione, che parte dai dati e dalla
versione nuovi.

## 7. Aree senza numero massimo di posti

Nella pagina il campo "Max" di un'area (e del Ticket) è facoltativo: vuoto vuol dire che l'area non ha un numero
massimo di posti; se c'è, è maggiore di 0. Oggi il backend lo vuole sempre (`Application/Validators/MapValidators.cs:39`,
`Domain/Entities/MapSpot.cs:51-53`) e Booking tratta un'area senza massimo come piena, con 0 posti (`AreaSeatCount ?? 0`
in `Module.Booking/Application/Services/MapService.cs:121`, `ReservationWriter.cs:537`, `SearchService.cs:153`). La
mappa, poi, riconosce un'area solo dal suo `areaSeatCount`, perché `MapSpotDto` non dice se è un'area
(`Application/Dtos/MapDtos.cs:31-33`).

### Cosa ci serve

- `POST /api/catalog/map/spots` e `PUT /api/catalog/map/spots/{id}` (sezione 3) accettano per un'area
  `areaSeatCount` `null`: la postazione è un'area (`is_area` vero) senza un numero massimo di posti. Un valore presente
  resta maggiore di 0 e al massimo 32767, come oggi (400 `validation.failed` con lo stesso `code` di oggi su
  `areaSeatCount`). Non esiste più il 400 `validation.required` su `areaSeatCount` per le aree.
- Per Booking un'area senza massimo si prenota **senza limite di posti al giorno**: nessun controllo di capienza la
  considera piena (né la mappa delle prenotazioni, né la scrittura delle prenotazioni, né la ricerca). Le aree con un
  massimo restano come oggi.
- `MapSpotDto` ha un campo in più, **`isArea`** (boolean), il valore di `is_area` della postazione: vero per le aree,
  con o senza massimo, falso per gli altri articoli e per gli elementi spiaggia. C'è in ogni risposta con `MapSpotDto`
  (`spots` di `GET /api/catalog/map`, `POST` e `PUT` delle postazioni).
- Tutto il resto **resta com'è**: rotte, permessi, gli altri campi e le regole degli articoli che non sono aree.

```json
{
  "id": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
  "row": 1,
  "column": 1,
  "rowSpan": 1,
  "columnSpan": 1,
  "spotType": "sunbed_area",
  "label": "AL1",
  "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
  "isArea": true,
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "rotationDegrees": 0,
  "offsetX": 0,
  "offsetY": 0,
  "beachElementId": null,
  "version": "5f0c2a9e"
}
```

### Cosa fa il frontend

Il campo "Max" di un'area si può lasciare vuoto: il frontend manda `areaSeatCount` `null`. Sulla mappa un'area (con le
sue quattro icone piccole) si riconosce da `isArea`; finché il backend non lo manda, la riconosce dal suo
`areaSeatCount`, quindi un'area senza massimo comparirebbe come un articolo normale.

## API esistenti usate così come sono

- `DELETE /api/catalog/map/spots/{id}` (Libero, dopo la conferma): così com'è; il frontend non usa la risposta (204).

Altre API che la pagina usa sono chieste in altri documenti, non qui:

- `GET /api/catalog/map`: i nomi di sfondo e icone (`settings.background.name`, `settings.icons`) sono chiesti in
  `impostazioni/Configura mappa - Frontend requests.md` (sezione 3, la stessa lettura delle impostazioni); `version` e
  `code` sono nelle sezioni 6 e 4 di questo documento.
- `POST /api/catalog/sectors/sector-combobox` (tendina della fila): oggi il backend non ce l'ha; è chiesta in
  `impostazioni/Servizi - Frontend requests.md` (sezione 25), con la stessa risposta per tutte le pagine che la usano.

## Cosa fa il frontend

- Il pannello della casella scelta chiama `GET /api/catalog/inventory-articles` la prima volta che si apre e tiene la
  risposta per le aperture successive.
- Mostra solo gli articoli con `mapPlaceable` vero, nell'ordine della risposta: quelli con `isArea` falso come caselle
  nell'elenco degli articoli, quelli con `isArea` vero (le aree e il Ticket) in un blocco a parte, sotto, ognuno con il
  campo "Max", il valore che manderà come `areaSeatCount`.
- Il nome di ogni articolo lo traduce il frontend dal `code`.
- Sulla mappa ogni postazione di `GET /api/catalog/map` ha la sua icona al posto del cerchio della casella; il clic
  sull'icona apre il pannello con i dati della postazione. Salva manda `PUT /api/catalog/map/spots/{id}` con tutto il
  modello (`spotType`, `label`, `sectorId`, `areaSeatCount`, `isAgreementOnly`, `beachElementId`), anche i campi non
  cambiati; senza modifiche non chiama niente. Finché la sezione 3 non c'è, con il backend di oggi il cambio di
  articolo o di elemento non si applica: un elemento spiaggia al posto di un articolo risponde 400 su `label` (il
  validatore di oggi lo vuole e gira per primo), su un elemento già sulla mappa 422 `map.beach_element_not_editable`;
  con un elemento scelto il frontend mostra questi errori sotto le tab.
- Nel pannello di una casella occupata c'è anche "Libero": dopo una conferma il frontend chiama
  `DELETE /api/catalog/map/spots/{id}`, API di oggi usata così com'è.
- Con 409 `map.spot_booked` (sezione 3) il frontend mostra il messaggio in un popup e il pannello resta aperto con le
  scelte dell'utente.
- La tab "Seleziona elemento spiaggia" chiama `GET /api/catalog/map/beach-elements` e mostra come riquadri, con icona e
  nome, gli elementi che hanno un'immagine: per un elemento con `code` icona e nome tradotto sono del frontend, per uno
  senza `code` `iconUrl` e `name` della risposta. Gli elementi senza nessuna immagine non compaiono (oggi Bar, Ingresso
  e Torretta, che non hanno un'icona del frontend): con il backend di oggi, senza `code` (sezione 4) e senza icone
  caricate dal systemadmin, la tab è vuota. Scegliere un elemento toglie l'articolo scelto e svuota numero/nome e fila, che
  con un elemento non sono obbligatori. Salva sulle caselle vuote scelte manda `POST /api/catalog/map/spots` con tutte
  le caselle in `cells`, `spotType` `beach_element` e `beachElementId` = `id` dell'elemento scelto, e sulla mappa
  disegna un elemento in ogni casella (sezione 5: finché non c'è, il backend ne crea uno solo e vuole un rettangolo,
  `map.selection_not_rectangular` sotto le tab); su una casella occupata la `PUT` della sezione 3 con gli stessi due campi. Su un elemento che copre più caselle gli
  articoli sono spenti (si cambia solo con un altro elemento o con "Libero"); `map.spot_spans_cells` lo mostra sotto
  le tab del pannello.
- Dopo ogni salvataggio riuscito rilegge `GET /api/catalog/map`; con 404 `map.spot_not_found` chiude il pannello,
  rilegge la mappa e mostra il messaggio.

## Verifica

Con un token che ha `inventory.read`:

1. `GET /api/catalog/inventory-articles` risponde 200 con 24 elementi, ognuno con `code`, `mapPlaceable` e `isArea`, nello
   stesso ordine e con gli stessi `code` e `mapPlaceable` di oggi.
2. `isArea` è vero esattamente per `sunbed_area`, `umbrella_area`, `parking_area`, `cabin_area` e `ticket`, falso per gli
   altri 19, compresi `sunbed_maxi`, `deckchair`, `directors_chair` e `gazebo`.
3. Un test automatico controlla che, per ogni valore di `InventoryArticle`, `isArea` sia uguale a `MapSpot.IsAreaType` (o
   a quello che lo sostituisce) del `SpotType` con lo stesso codice (falso se non c'è un `SpotType` con quel codice), e
   che ogni articolo con `isArea` vero abbia `mapPlaceable` vero.
4. Con un token che ha anche `catalog.settings`, e un corpo per il resto valido (celle libere del reticolo e
   `firstLabel`): `POST /api/catalog/map/spots` con un `spotType` che ha `isArea` vero e `areaSeatCount` 0 risponde
   400 `validation.failed` con l'errore su `areaSeatCount`, senza `areaSeatCount` risponde 201 (sezione 7); con un
   `spotType` che ha `mapPlaceable` vero e `isArea` falso, senza `areaSeatCount`, risponde 201.
5. `POST /api/catalog/map/spots` con `spotType` `ticket`: con `areaSeatCount` 0, 400 `validation.failed` su
   `areaSeatCount`; senza, 201 senza massimo; con `areaSeatCount` 30, 201, e `GET /api/catalog/map` restituisce la postazione con
   `areaSeatCount` 30. Per quella postazione Booking accetta prenotazioni dello stesso giorno fino a 30 posti in tutto e
   rifiuta la successiva con 409 `booking.area_full` (`ReservationWriter.cs:535-543`), come per le altre aree.
6. Senza `inventory.read` la `GET` risponde 403 `auth.forbidden`; senza token valido 401 `auth.unauthenticated`, come oggi.
7. Con `catalog.settings`, su un ombrellone già sulla mappa: `PUT /api/catalog/map/spots/{id}` con `spotType` `tent` e
   gli altri campi validi risponde 200 con lo stesso `id` e `spotType` `tent`, e `GET /api/catalog/map` restituisce la
   postazione nella stessa casella come tenda.
8. Sulla stessa postazione `PUT` con `spotType` `sunbed_area` senza `areaSeatCount` risponde 200 con `isArea` vero e
   `areaSeatCount` `null`; con `areaSeatCount` 20 risponde 200 con `areaSeatCount` 20. Tornando a
   `umbrella`, la risposta ha `areaSeatCount` `null`.
9. `PUT` con un codice sconosciuto risponde 400 `validation.failed` con `validation.invalid` su `spotType`; con lo
   stesso `spotType` della postazione si comporta come oggi.
10. Con `catalog.read`: `GET /api/catalog/map/beach-elements` risponde 200 con gli elementi attivi, ognuno con `id`,
    `code`, `name` e `iconUrl`; i 10 elementi iniziali hanno i `code` della tabella della sezione 4.
11. Dopo aver rinominato un elemento dal pannello del systemadmin, il suo `code` non cambia.
12. Dopo `POST /api/catalog/map/spots` con `spotType` `beach_element` e `beachElementId` di Doccia, `GET
    /api/catalog/map` ha in `beachElements` l'elemento con `code` `shower`.
13. Su un ombrellone già sulla mappa, `PUT /api/catalog/map/spots/{id}` con `spotType` `beach_element` e senza
    `beachElementId` risponde 400 `validation.failed` con `validation.required` su `beachElementId`; con un id che non
    c'è, 404 `map.beach_element_not_found`; con l'id di Passerella 1 (e `label`, `sectorId` e `isAgreementOnly` della
    postazione) risponde 200 con lo stesso `id`, `spotType` `beach_element`, `beachElementId` di Passerella 1, `label`,
    `sectorId` e `areaSeatCount` `null`, `isAgreementOnly` falso; `GET /api/catalog/map` restituisce la postazione
    nella stessa casella con Passerella 1 in `beachElements`. Il suo vecchio numero/nome si può dare a un'altra
    postazione.
14. Sulla stessa postazione `PUT` con `spotType` `beach_element` e l'id di Doccia risponde 200 con lo stesso `id` e
    `beachElementId` di Doccia.
15. Sulla stessa postazione `PUT` con `spotType` `umbrella`, `label` `A9` e un settore risponde 200 con lo stesso `id`,
    `spotType` `umbrella`, `label` `A9` e `beachElementId` `null`; senza `label` risponde 400 `validation.failed` con
    l'errore su `label`.
16. Su un elemento già sulla mappa che copre due caselle (`rowSpan` o `columnSpan` 2, creato prima della sezione 5), `PUT` con `spotType`
    `umbrella` e gli altri campi validi risponde 422 `map.spot_spans_cells` e la postazione non cambia; con
    `spotType` `beach_element` e un altro elemento risponde 200 e copre ancora le due caselle.
17. `POST /api/catalog/map/spots` con `spotType` `beach_element`, `beachElementId` di Passerella 1 e tre caselle libere
    che non formano un rettangolo (es. 1-4, 1-5 e 3-2) risponde 201 con tre postazioni, ognuna su una casella
    (`rowSpan` e `columnSpan` 1) con `beachElementId` di Passerella 1; `GET /api/catalog/map` le restituisce tutte e tre.
    Ognuna si cambia (`PUT`) o si libera (`DELETE`) senza toccare le altre.
18. Lo stesso `POST` con una delle tre caselle già occupata risponde 409 `map.cell_occupied` e non crea niente.
19. Su un ombrellone con una prenotazione non annullata che finisce domani, `PUT /api/catalog/map/spots/{id}` con
    `spotType` `tent`, o con `spotType` `beach_element` e un elemento, risponde 409 `map.spot_booked` senza `errors[]`
    e la postazione non cambia; con lo stesso `spotType` `umbrella` e un altro `label` risponde 200. Con la prenotazione
    annullata, o finita ieri, il cambio in `tent` risponde 200.
20. `GET /api/catalog/map` dà una `version` per ogni postazione. La `PUT` di una postazione con quella `version` in
    `If-Match` risponde 200 con l'header `ETag` della nuova versione, diversa da prima; la stessa `PUT` ripetuta con la
    versione vecchia risponde 409 `resource.version_conflict` senza `errors[]` e la postazione non cambia; senza
    `If-Match` risponde 409 allo stesso modo.
21. Ruotare o spostare una postazione (`PUT /api/catalog/map/spots/placements`) non cambia la sua `version`.
22. Su un ombrellone ruotato e spostato, una `PUT` con `spotType` `tent` (e una con `beach_element`) risponde 200 con
    la stessa casella, `rowSpan`, `columnSpan`, `rotationDegrees`, `offsetX` e `offsetY` di prima.
23. `PUT` con `spotType` `beach_element`, un elemento valido, il `label` di un'altra postazione e un `sectorId` che non
    esiste risponde 200: con un elemento `label` e `sectorId` non si controllano (niente `map.label_taken` né
    `catalog.sector_not_found`). Nel database la riga rispetta `ck_catalog_map_spots_beach_element`
    (`Infrastructure/Configurations/MapSpotConfiguration.cs:18-19`): `beach_element_id` pieno e `label` vuoto; tornando
    un articolo, `beach_element_id` vuoto e `label` pieno.
24. Ordine degli errori: su un ombrellone, `PUT` con `spotType` `tent`, il `label` di un'altra postazione e un
    `sectorId` che non esiste risponde 409 `map.label_taken` (prima di `catalog.sector_not_found`); la stessa con
    `If-Match` vecchio risponde 409 `resource.version_conflict`; su un elemento su due caselle, `PUT` con `spotType`
    `umbrella` e il `label` di un'altra postazione risponde 422 `map.spot_spans_cells`.
25. Un Ticket con `is_area` falso (creato prima della sezione 2): `PUT` con `spotType` `ticket` e `areaSeatCount` 30
    risponde 200 con `isArea` vero e `areaSeatCount` 30, e `GET /api/catalog/map` lo restituisce come area; senza
    `areaSeatCount` diventa un'area senza massimo.
26. `POST /api/catalog/map/spots` con `spotType` `sunbed_area`, due caselle e senza `areaSeatCount` risponde 201 con due
    postazioni, `isArea` vero e `areaSeatCount` `null`; `GET /api/catalog/map` dà `isArea` per ogni postazione (vero
    per le aree, falso per gli altri articoli e gli elementi spiaggia).
27. Su un'area senza massimo Booking accetta prenotazioni dello stesso giorno per qualunque numero di posti (per esempio
    500 in tutto), senza `booking.area_full`; un'area con `areaSeatCount` 30 rifiuta ancora la prenotazione oltre i 30
    posti.
