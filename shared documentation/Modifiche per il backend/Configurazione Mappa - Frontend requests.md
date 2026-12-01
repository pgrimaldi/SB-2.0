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
mostra gli elementi spiaggia (`GET /api/catalog/map/beach-elements`) come riquadri con icona e nome.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/catalog/inventory-articles` | Un campo in più, `isArea`: dice quali articoli sulla mappa sono aree con un numero massimo di posti |
| 2 | POST | `/api/catalog/map/spots` | Il Ticket sulla mappa diventa un'area: vuole `areaSeatCount` come le altre aree |
| 3 | PUT | `/api/catalog/map/spots/{id}` | Un campo in più nel corpo, `spotType`: la postazione può cambiare articolo |
| 4 | GET | `/api/catalog/map/beach-elements` (e `beachElements` di `GET /api/catalog/map`) | Un campo in più, `code`: un codice fisso per ogni elemento spiaggia |

Nessuna rotta nuova. Le sezioni 1-3 non vogliono colonne nuove: l'elenco degli articoli e i tipi di postazione sono
enum nel codice, e la postazione ha già `is_area` e `area_seat_count` (`catalog.map_spots`). La sezione 4 vuole un dato
in più per ogni elemento spiaggia: come salvarlo lo decide lo sviluppatore.

## Scelte che l'agente chiede allo sviluppatore

Le decide lo sviluppatore backend: l'agente gliele chiede prima di scrivere codice. I contratti delle sezioni 1 e 2
restano fissi.

- **Dove calcolare `isArea`**: per esempio un metodo `IsArea` in `InventoryArticles`, accanto a `IsMapPlaceable`, oppure
  passando dal `SpotType` con lo stesso codice e da `MapSpot.IsAreaType`.
- **Come rendere il Ticket un'area**: per esempio aggiungendo `SpotType.Ticket` a `MapSpot.IsAreaType`.
- **I Ticket già sulla mappa**: le righe di `catalog.map_spots` con `spot_type` `ticket` hanno `is_area` falso e
  `area_seat_count` vuoto. Se e come aggiornarle (una migration che le rende aree con un numero di posti, oppure
  lasciarle come sono finché il gestore non le rimette) e cosa fare delle loro prenotazioni.
- **Come cambiare l'articolo di una postazione** (sezione 3): per esempio un metodo di `MapSpot` accanto a `Edit` che
  cambia `SpotType`, `IsArea` e `AreaSeatCount` insieme, e cosa scrivere nel registro (`MapSpotUpdated`).
- **Cosa deve sapere Booking del cambio di articolo**: oggi `UpdateAsync` non pubblica eventi, mentre `MapSpotsChanged`
  (`Application/Services/MapEditorService.cs:310-317`) porta il tipo della postazione (`MapSpotRef`).
- **Dove tenere il `code` degli elementi spiaggia** (sezione 4): per esempio una colonna `code` in
  `catalog.map_beach_elements` (unica, vuota per gli elementi aggiunti dal systemadmin) con una migration che la
  riempie per i 10 elementi iniziali, oppure un enum nel codice legato al loro `public_id`. Se il systemadmin può dare
  o cambiare il `code` dal suo pannello (`/api/catalog/admin/beach-elements`) e se `AdminBeachElementDto` lo mostra.
- **Le prenotazioni già fatte su una postazione che cambia articolo** (per esempio un'area prenotata a posti che
  diventa un ombrellone): se permettere il cambio o rifiutarlo con un code nuovo. In quel caso il code va comunicato al
  frontend, che lo mostrerà sotto le tab del pannello.

## Come è oggi

- `GET /api/catalog/inventory-articles` (`Module.Catalog/Endpoints/InventoryEndpoints.cs:16-19`) vuole il permesso
  `InventoryRead` e non ha parametri. Risponde con `InventoryService.Articles()` (`Application/Services/InventoryService.cs:42-43`):
  tutti i 24 valori di `InventoryArticle` (`Domain/Enums/InventoryArticle.cs`), nell'ordine dell'enum, come
  `InventoryArticleDto(string Code, bool MapPlaceable)` (`Application/Dtos/InventoryDtos.cs:43`). `code` è `Codes.Of(articolo)`
  (snake_case, es. `sunbed_xl`, `custom_article1`); `mapPlaceable` viene da `InventoryArticles.IsMapPlaceable`
  (`Domain/Enums/InventoryArticle.cs:42`): falso solo per `sunbed_maxi`, `deckchair`, `directors_chair` e `gazebo`.
- Sulla mappa le aree sono i tipi per cui `MapSpot.IsAreaType` è vero (`Domain/Entities/MapSpot.cs:127-128`): `UmbrellaArea`,
  `CabinArea`, `SunbedArea` e `ParkingArea`. `Ticket` non è un'area.
- `POST /api/catalog/map/spots` (`Endpoints/MapEndpoints.cs:68-71`, permesso `CatalogSettings`) per un tipo area vuole
  `areaSeatCount` maggiore di 0 (`Application/Validators/MapValidators.cs:39`) e salva la postazione con `is_area` vero e
  il numero di posti (`MapSpot.cs:51-57`); per gli altri tipi, Ticket compreso, `areaSeatCount` viene ignorato
  (`Application/Services/MapEditorService.cs:85`) e `MapSpot.SetAreaSeatCount` lo rifiuta (`MapSpot.cs:89-93`).
- Una postazione area per Booking si prenota a posti, fino a `areaSeatCount` al giorno
  (`Module.Booking/Application/Services/MapService.cs:119-121`, `ReservationWriter.cs:535-537`, `SearchService.cs:146-153`),
  e non entra dove Booking esclude le aree (per esempio la prenotazione online esclusiva, `OnlineBookingService.cs:107`,
  e lo Sharing, `SharingLedger.cs:65`).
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
  `POST /api/catalog/map/spots`, con un id nuovo.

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
- `isArea` segue la stessa regola di `areaSeatCount`: è vero esattamente per i codici per cui `POST /api/catalog/map/spots`
  vuole `areaSeatCount` maggiore di 0. Se in futuro si aggiunge un'area, l'enum e la regola cambiano insieme e il
  frontend la mostra fra le aree senza modifiche.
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
| `isArea` | boolean | **Nuovo.** Sulla mappa è un'area con un numero massimo di posti (`areaSeatCount`) |

## 2. POST `/api/catalog/map/spots`: il Ticket è un'area

Nella pagina il Ticket ha il campo "Max" come le aree: il numero massimo di ingressi della sua postazione. Oggi il
backend lo ignorerebbe, perché per lui il Ticket non è un'area.

### Cosa ci serve

- Sulla mappa `ticket` è un'area come `sunbed_area`, `umbrella_area`, `parking_area` e `cabin_area`, ovunque il backend
  distingue le aree dagli altri tipi (`MapSpot.IsAreaType` o quello che lo sostituisce).
- `POST /api/catalog/map/spots` con `spotType` `ticket` vuole `areaSeatCount` maggiore di 0: senza, o con 0, risponde 400
  `validation.failed` con l'errore su `areaSeatCount`, con lo stesso `code` che dà oggi per le altre aree. Con un valore
  valido salva la postazione con `is_area` vero e il numero di posti, e risponde 201 come oggi.
- `GET /api/catalog/map` restituisce le postazioni Ticket con il loro `areaSeatCount`, come le altre aree.
- Per Booking una postazione Ticket diventa un'area come le altre: si prenota a posti fino a `areaSeatCount` al giorno e
  segue le stesse regole che Booking applica oggi alle aree (vedi "Come è oggi").
- Tutto il resto di `POST /api/catalog/map/spots` resta com'è: rotta, permesso `CatalogSettings`, corpo, risposta e le
  regole degli altri tipi.

## 3. PUT `/api/catalog/map/spots/{id}`: anche l'articolo (`spotType`)

Nella pagina il pannello di una casella occupata mostra la postazione e permette di cambiarne anche l'articolo. Il
cambio deve essere una sola operazione sulla stessa postazione (stesso id), non un'eliminazione seguita da una
creazione: se la seconda chiamata fallisse la casella resterebbe vuota.

### Cosa ci serve

- Il corpo ha un campo in più, **`spotType`** (string, obbligatorio), con gli stessi codici di `POST
  /api/catalog/map/spots` (`SpotType` in snake_case, es. `umbrella`, `tent`, `sunbed_area`). In C#
  `UpdateMapSpotRequest(string SpotType, string Label, Guid? SectorId, short? AreaSeatCount, bool IsAgreementOnly)`.
- `spotType` uguale a quello della postazione: tutto come oggi.
- `spotType` diverso: la postazione resta la stessa (id, casella, `rowSpan`, `columnSpan`, rotazione e spostamento) e
  prende il nuovo tipo, insieme agli altri campi del corpo; `isArea` segue il nuovo tipo come in `POST`
  (`MapSpot.IsAreaType`, con la sezione 2 anche `ticket`). Se il nuovo tipo è un'area vuole `areaSeatCount` maggiore di
  0, come `POST`: senza risponde 400 `validation.failed` con l'errore `validation.required` su `areaSeatCount`. Se il
  nuovo tipo non è un'area la postazione non ha più un numero di posti (`areaSeatCount` `null`).
- Un `spotType` che non è un tipo di postazione, o `beach_element` per un articolo: 400 `validation.failed` con
  l'errore `validation.invalid` su `spotType`, come `POST`.
- Risposta 200 con la postazione (`MapSpotDto`) con il nuovo `spotType` e il suo `areaSeatCount`; `GET
  /api/catalog/map` la restituisce così.
- Tutto il resto **resta com'è**: rotta, permesso `CatalogSettings`, le regole di `label`, `sectorId`, `areaSeatCount` e
  `isAgreementOnly`, gli errori di oggi (404 `map.spot_not_found`, 422 `map.beach_element_not_editable`, 409
  `map.label_taken` con `args.label`, 404 `catalog.sector_not_found`, 401 e 403) e il loro ordine.

```json
{
  "spotType": "tent",
  "label": "A1",
  "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
  "areaSeatCount": null,
  "isAgreementOnly": false
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `spotType` | string | **Nuovo.** Codice dell'articolo della postazione, come in `POST /api/catalog/map/spots` |
| `label` | string | Numero o nome della postazione, come oggi |
| `sectorId` | string (UUID) \| null | Fila/settore, come oggi |
| `areaSeatCount` | number \| null | Numero massimo di posti di un'area, come oggi; obbligatorio quando la postazione diventa un'area |
| `isAgreementOnly` | boolean | Riservata alle strutture convenzionate, come oggi |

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
  { "id": "01a17392-d440-7929-9abe-c52721203dd2", "code": "walkway_1", "name": "Passerella 1", "iconUrl": null },
  { "id": "01a17392-d444-7752-9853-8785b7e8b1da", "code": "shower", "name": "Doccia", "iconUrl": null },
  { "id": "6f1c2d3e-4a5b-4c6d-8e7f-901234567890", "code": null, "name": "Ombrellone gigante", "iconUrl": "https://cdn.example/beach/umbrella.png" }
]
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `id` | string (UUID) | Id dell'elemento, come oggi |
| `code` | string \| null | **Nuovo.** Codice fisso dell'elemento; `null` per un elemento senza codice |
| `name` | string | Nome del catalogo, come oggi |
| `iconUrl` | string \| null | Immagine caricata dal systemadmin, come oggi |

## Cosa fa il frontend

- Il pannello della casella scelta chiama `GET /api/catalog/inventory-articles` la prima volta che si apre e tiene la
  risposta per le aperture successive.
- Mostra solo gli articoli con `mapPlaceable` vero, nell'ordine della risposta: quelli con `isArea` falso come caselle
  nell'elenco degli articoli, quelli con `isArea` vero (le aree e il Ticket) in un blocco a parte, sotto, ognuno con il
  campo "Max", il valore che manderà come `areaSeatCount`.
- Il nome di ogni articolo lo traduce il frontend dal `code`.
- Sulla mappa ogni postazione di `GET /api/catalog/map` ha la sua icona al posto del cerchio della casella; il clic
  sull'icona apre il pannello con i dati della postazione. Salva manda `PUT /api/catalog/map/spots/{id}` con tutto il
  modello (`spotType`, `label`, `sectorId`, `areaSeatCount`, `isAgreementOnly`), anche i campi non cambiati; senza
  modifiche non chiama niente. Finché `spotType` non c'è, con il backend di oggi il cambio di articolo non si applica.
- Nel pannello di una casella occupata c'è anche "Libero": dopo una conferma il frontend chiama
  `DELETE /api/catalog/map/spots/{id}`, API di oggi usata così com'è.
- La tab "Seleziona elemento spiaggia" chiama `GET /api/catalog/map/beach-elements` e mostra ogni elemento come un
  riquadro con icona e nome: per un elemento con `code` icona e nome tradotto sono del frontend, per uno senza `code`
  `iconUrl` e `name` della risposta. Salva su una casella vuota manda `POST /api/catalog/map/spots` con `spotType`
  `beach_element` e `beachElementId` = `id` dell'elemento scelto.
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
   `firstLabel`): `POST /api/catalog/map/spots` con un `spotType` che ha `isArea` vero e senza `areaSeatCount` risponde
   400 `validation.failed` con l'errore su `areaSeatCount`; con un `spotType` che ha `mapPlaceable` vero e `isArea`
   falso, sempre senza `areaSeatCount`, risponde 201.
5. `POST /api/catalog/map/spots` con `spotType` `ticket`: senza `areaSeatCount` o con 0, 400 `validation.failed` su
   `areaSeatCount`; con `areaSeatCount` 30, 201, e `GET /api/catalog/map` restituisce la postazione con
   `areaSeatCount` 30. Per quella postazione Booking accetta prenotazioni dello stesso giorno fino a 30 posti in tutto e
   rifiuta la successiva con 409 `booking.area_full` (`ReservationWriter.cs:535-543`), come per le altre aree.
6. Senza `inventory.read` la `GET` risponde 403 `auth.forbidden`; senza token valido 401 `auth.unauthenticated`, come oggi.
7. Con `catalog.settings`, su un ombrellone già sulla mappa: `PUT /api/catalog/map/spots/{id}` con `spotType` `tent` e
   gli altri campi validi risponde 200 con lo stesso `id` e `spotType` `tent`, e `GET /api/catalog/map` restituisce la
   postazione nella stessa casella come tenda.
8. Sulla stessa postazione `PUT` con `spotType` `sunbed_area` senza `areaSeatCount` risponde 400 `validation.failed`
   con `validation.required` su `areaSeatCount`; con `areaSeatCount` 20 risponde 200 con `areaSeatCount` 20. Tornando a
   `umbrella`, la risposta ha `areaSeatCount` `null`.
9. `PUT` con `spotType` `beach_element` o un codice sconosciuto risponde 400 `validation.failed` con
   `validation.invalid` su `spotType`; con lo stesso `spotType` della postazione si comporta come oggi.
10. Con `catalog.read`: `GET /api/catalog/map/beach-elements` risponde 200 con gli elementi attivi, ognuno con `id`,
    `code`, `name` e `iconUrl`; i 10 elementi iniziali hanno i `code` della tabella della sezione 4.
11. Dopo aver rinominato un elemento dal pannello del systemadmin, il suo `code` non cambia.
12. Dopo `POST /api/catalog/map/spots` con `spotType` `beach_element` e `beachElementId` di Doccia, `GET
    /api/catalog/map` ha in `beachElements` l'elemento con `code` `shower`.
