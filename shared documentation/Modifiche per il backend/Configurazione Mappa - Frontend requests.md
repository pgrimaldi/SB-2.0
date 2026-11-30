# Configurazione Mappa - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Configurazione** del gestionale funzioni come la vuole il frontend.
Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con richiesta, risposta,
regole ed errori attesi.

La pagina è `/configuration` e si apre con il bottone "Configurazione" dell'header. Mostra il reticolo della mappa
(`GET /api/catalog/map`); il clic su una casella apre un pannello laterale. La sua tab "Seleziona l'articolo" mostra gli
articoli che si mettono sulla mappa, presi da `GET /api/catalog/inventory-articles`: in alto gli articoli singoli, sotto,
in un blocco a parte, le aree e il Ticket, ognuno con accanto il campo "Max" (il numero massimo di posti).

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/catalog/inventory-articles` | Un campo in più, `isArea`: dice quali articoli sulla mappa sono aree con un numero massimo di posti |
| 2 | POST | `/api/catalog/map/spots` | Il Ticket sulla mappa diventa un'area: vuole `areaSeatCount` come le altre aree |

Nessuna rotta nuova e nessuna colonna nuova: l'elenco degli articoli e i tipi di postazione sono enum nel codice, e la
postazione ha già `is_area` e `area_seat_count` (`catalog.map_spots`).

## Scelte che l'agente chiede allo sviluppatore

Le decide lo sviluppatore backend: l'agente gliele chiede prima di scrivere codice. I contratti delle sezioni 1 e 2
restano fissi.

- **Dove calcolare `isArea`**: per esempio un metodo `IsArea` in `InventoryArticles`, accanto a `IsMapPlaceable`, oppure
  passando dal `SpotType` con lo stesso codice e da `MapSpot.IsAreaType`.
- **Come rendere il Ticket un'area**: per esempio aggiungendo `SpotType.Ticket` a `MapSpot.IsAreaType`.
- **I Ticket già sulla mappa**: le righe di `catalog.map_spots` con `spot_type` `ticket` hanno `is_area` falso e
  `area_seat_count` vuoto. Se e come aggiornarle (una migration che le rende aree con un numero di posti, oppure
  lasciarle come sono finché il gestore non le rimette) e cosa fare delle loro prenotazioni.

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

## Cosa fa il frontend

- Il pannello della casella scelta chiama `GET /api/catalog/inventory-articles` la prima volta che si apre e tiene la
  risposta per le aperture successive.
- Mostra solo gli articoli con `mapPlaceable` vero, nell'ordine della risposta: quelli con `isArea` falso come caselle
  nell'elenco degli articoli, quelli con `isArea` vero (le aree e il Ticket) in un blocco a parte, sotto, ognuno con il
  campo "Max", il valore che manderà come `areaSeatCount`.
- Il nome di ogni articolo lo traduce il frontend dal `code`.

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
