# Magazzino - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Magazzino** del gestionale funzioni come la vuole il frontend.
Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con richiesta,
risposta, regole ed errori attesi.

La pagina è `/warehouse`, la voce Magazzino del menu del gestionale, visibile con il permesso `inventory.read`. È una
tabella sola: per ogni articolo di magazzino dello stabilimento il nome, la quantità totale e quanti pezzi sono
disponibili **oggi**, cioè il totale meno quelli che le prenotazioni impegnano nel giorno di oggi. Non modifica niente:
gli articoli si creano e si cambiano in Impostazioni › Magazzino (`inventory-items-list` e le altre API di
`/api/catalog/inventory-items`), che resta com'è.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | POST | `/api/catalog/inventory-items/warehouse-list` | Nuova: la tabella della pagina, con la disponibilità di oggi di ogni articolo |

Nessuna colonna nuova: nome, quantità totale, soglia e avviso sono già negli articoli (`InventoryItem`,
`Module.Catalog/Domain/Entities/InventoryItem.cs:15-22`), i pezzi impegnati in `booking.resource_consumptions`
(`ResourceConsumption`, `Module.Booking/Domain/Entities/ResourceConsumption.cs:53-69`).

## Scelte che l'agente chiede allo sviluppatore

- Come Catalog legge da Booking i pezzi impegnati oggi lo decide lo sviluppatore backend, l'agente glielo chiede prima
  di scrivere codice. Per esempio con un metodo in più in `IInventoryCommitments`
  (`Shared/Contracts/Booking/IInventoryCommitments.cs:7-14`), il contratto che Catalog usa già
  (`InventoryService.cs:284-287`) e che Booking implementa (`InventoryCommitments.cs`).
- `availableQuantity` si calcola con dati di un altro modulo ma si deve poter ordinare su tutte le pagine, non solo
  dentro una: come ottenerlo (per esempio leggendo tutti gli articoli dello stabilimento, che sono pochi, e ordinando e
  dividendo in pagine dopo il calcolo) lo decide lo sviluppatore, l'agente glielo chiede.
- `thresholdQuantity` e `isThresholdWarningActive` la pagina oggi non li mostra: se tenerli lo decide lo sviluppatore
  backend. Se li toglie, o se preferisce nomi diversi per i campi della risposta (per esempio `lowStockThreshold` e
  `lowStockAlertEnabled` come in `inventory-items-list`), l'agente glielo chiede prima di scrivere codice e il frontend
  si allinea. Il resto del contratto è fisso.

## Come è oggi

- Il frontend chiama `POST /api/catalog/inventory-items/warehouse-list` (`WarehouseService.list`), che nel backend
  non c'è: la pagina oggi funziona solo con i dati di prova del frontend.
- Il gruppo `/api/catalog/inventory-items` (`Module.Catalog/Endpoints/InventoryEndpoints.cs:22-23`) vuole il permesso
  `InventoryRead` (`inventory.read`, `Shared/Security/Permissions.cs:20`), lo stesso della pagina.
- `POST /api/catalog/inventory-items/inventory-items-list` (`InventoryEndpoints.cs:40-42`, `InventoryService.cs:79-88`)
  è la tabella di Impostazioni › Magazzino: ha nome, totale e soglia (`InventoryItemRowDto`,
  `Module.Catalog/Application/Dtos/InventoryDtos.cs:44`) ma non la disponibilità.
- I pezzi impegnati sono in `booking.resource_consumptions`: una riga per articolo, giorno e riga di prenotazione
  (`ResourceConsumption.ForItem`, `ResourceConsumption.cs:53-69`), con `ResourceType` `InventoryItem`, `ResourceId`
  uguale al `PublicId` dell'articolo, `ConsumptionDate`, `Quantity` e `State`. La prenotazione controlla il magazzino
  sommando per articolo e giorno i consumi non rilasciati (`ListItemUsageAsync`,
  `Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:306-316`); `IInventoryCommitments.ListFutureAsync`
  (`InventoryCommitments.cs:15-36`) usa le stesse condizioni ma dà solo il massimo giornaliero da un giorno in poi, non
  la quantità di un giorno.
- Con `confirmCapacity` una prenotazione si salva anche oltre i pezzi disponibili
  (`Module.Booking/Application/Services/ReservationWriter.cs:227-230`): i pezzi impegnati in un giorno possono essere più
  del totale.

## 1. POST `/api/catalog/inventory-items/warehouse-list`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/catalog/inventory-items` di `InventoryEndpoints.cs`, con lo stesso permesso del
  gruppo (`inventory.read`). Lo stabilimento è quello del token, come per `inventory-items-list` (`CurrentProperty`): il
  frontend non lo manda mai.
- Il corpo è la richiesta standard delle tabelle (`TableQuery`, `Shared/Dtos/TableQuery.cs`), la risposta
  `TablePage<T>` con `total` e `rows`, come `inventory-items-list`.
- Le righe sono gli stessi articoli di `inventory-items-list` (`CatalogRepositories.cs:190-210`): tutti quelli dello
  stabilimento del token, mai di altri stabilimenti, mai quelli eliminati.
- **`availableQuantity`** = `TotalQuantity` meno la somma di `Quantity` dei consumi di quell'articolo nel giorno di oggi:
  `ResourceType` `InventoryItem`, `ResourceId` uguale al `PublicId` dell'articolo, stesso stabilimento,
  `ConsumptionDate` uguale a oggi e `State` diverso da `Released`. Sono le stesse condizioni con cui la prenotazione
  controlla il magazzino (`ReservationRepository.cs:310-312`), quindi:
  - contano i consumi confermati e quelli tenuti per le prenotazioni online da confermare o da pagare (`Held`,
    `ResourceConsumption.cs:123`);
  - mattina e pomeriggio dello stesso giorno si sommano, come nel controllo della prenotazione;
  - i consumi di ieri, di domani e degli altri giorni non contano.
- Oggi è il giorno nell'ora dello stabilimento, come lo calcola già `CommitmentsAsync`
  (`DateOnly.FromDateTime(ItalianTime.FromUtc(_clock.UtcNow))`, `InventoryService.cs:286-287`). La richiesta non ha date.
- `availableQuantity` **può essere negativo** (per esempio `-3`) quando i pezzi impegnati oggi sono più del totale: il
  backend non lo porta a 0, il frontend mostra il numero com'è.
- **Ricerca**: come `inventory-items-list`, nel nome, senza distinguere maiuscole e minuscole
  (`CatalogRepositories.cs:193-194`), con `search` senza spazi ai lati (`TableQuery.SearchText`, `TableQuery.cs:18`).
  `""` o solo spazi: nessuna ricerca.
- **Ordinamento**: `sortField` è uno fra `name`, `totalQuantity`, `availableQuantity` e `thresholdQuantity`, nella
  direzione di `sortDirection`.
  - `name` in ordine naturale ("Lettino 2" prima di "Lettino 10"), come `inventory-items-list`
    (`CatalogRepositories.cs:204-205`);
  - `totalQuantity` e `availableQuantity` come numeri (i negativi prima di 0 in ordine crescente);
  - `thresholdQuantity`: gli articoli senza soglia sempre in fondo, in tutte e due le direzioni, come `lowStockThreshold`
    in `inventory-items-list` (`CatalogRepositories.cs:202-203`);
  - `sortField` `""`: per `name`, nella direzione di `sortDirection` (`InventoryService.cs:83`);
  - a parità di valore, il nome in ordine naturale crescente e poi l'id (`CatalogRepositories.cs:207`).
- **Pagine**: `total` conta tutti gli articoli trovati, `rows` è la pagina richiesta. Oltre l'ultima pagina `rows` è
  vuoto e `total` resta quello vero.
- **Validazione**: un validatore che deriva da `TableQueryValidator`
  (`BuildingBlocks.Application/Validation/TableQueryValidator.cs:12-25`) con i quattro campi ordinabili e nessun campo
  filtrabile, come `InventoryTableQueryValidator` (`Module.Catalog/Application/Validators/InventoryValidators.cs:43-46`).
  Il frontend manda sempre `filters: []`.

### Richiesta

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "lett",
  "filters": [],
  "sortField": "availableQuantity",
  "sortDirection": "descending"
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `page` | number (intero) | Da 1 |
| `pageSize` | number (intero) | Uno fra 10, 20, 50 e 100 (`TableQuery.PageSizes`) |
| `search` | string | Al massimo 100 caratteri (`TableQuery.SearchMaxLength`) |
| `filters` | array | Sempre `[]` |
| `sortField` | string | `""`, `name`, `totalQuantity`, `availableQuantity` o `thresholdQuantity` |
| `sortDirection` | string | `ascending` o `descending` |

### Risposta

200:

```json
{
  "total": 3,
  "rows": [
    {
      "idArticle": "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b",
      "name": "Lettino",
      "totalQuantity": 120,
      "availableQuantity": 84,
      "thresholdQuantity": 10,
      "isThresholdWarningActive": true
    },
    {
      "idArticle": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
      "name": "Lettino XL",
      "totalQuantity": 16,
      "availableQuantity": 16,
      "thresholdQuantity": 4,
      "isThresholdWarningActive": false
    },
    {
      "idArticle": "5a9c3e7d-2b4f-4c1a-9e8d-7f6a5b4c3d2e",
      "name": "Lettino Relax",
      "totalQuantity": 20,
      "availableQuantity": -3,
      "thresholdQuantity": null,
      "isThresholdWarningActive": false
    }
  ]
}
```

| Campo | Tipo | Da `InventoryItem` (`InventoryItem.cs:15-22`) |
|---|---|---|
| `total` | number (intero) | Articoli trovati, di tutte le pagine |
| `rows[].idArticle` | string (UUID) | `PublicId` |
| `rows[].name` | string | `Name` |
| `rows[].totalQuantity` | number (intero) | `TotalQuantity` |
| `rows[].availableQuantity` | number (intero, anche negativo) | `TotalQuantity` meno i pezzi impegnati oggi (vedi sopra) |
| `rows[].thresholdQuantity` | number (intero) \| null | `LowStockThreshold`; `null` senza soglia |
| `rows[].isThresholdWarningActive` | boolean | `LowStockAlertEnabled` |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | Richiesta non valida (`ProblemDetailsWriter.cs:55-56`), con l'errore sul campo: `validation.invalid` per `page`, `pageSize`, `sortField`, `sortDirection` e `filters` non vuoto, `validation.max_length` per `search` oltre 100 caratteri (`ValidatorExtensions.cs:20-30`) |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `inventory.read` |
| 403 | `catalog.property_required` | Token senza stabilimento (`CurrentProperty.cs:23`) |

## API esistenti usate così come sono

Nessuna: la pagina chiama solo l'API della sezione 1. `inventory-items-list` e le altre API di
`/api/catalog/inventory-items` restano come sono per Impostazioni › Magazzino.

## Cosa fa il frontend

- La pagina si apre dal menu solo con `inventory.read`; senza, la voce non c'è e la pagina non si apre.
- A ogni ingresso chiama la sezione 1 con la prima pagina, 10 righe, nessuna ricerca, nessun ordinamento
  (`sortField` `""`, `sortDirection` `ascending`) e `filters: []`. La richiama a ogni cambio di pagina, di righe per
  pagina, di ricerca o di ordinamento; la pagina precedente resta a schermo finché non arriva la nuova.
- Mostra tre colonne, tutte ordinabili: Articoli (`name`), Totale (`totalQuantity`) e Disponibili
  (`availableQuantity`, anche negativo). `thresholdQuantity` e `isThresholdWarningActive` oggi non li mostra.
- La tabella non ha azioni: niente selezione, creazione, modifica, duplicazione o eliminazione.
- Se la chiamata non riesce mostra il popup di errore di lettura con il messaggio del codice ricevuto e il bottone
  Riprova (senza Riprova per 403); la tabella resta vuota.

## Verifica

Con un token che ha `inventory.read`, nello stabilimento un articolo "Lettino" con totale 120, soglia 10 e avviso
attivo:

1. Con una prenotazione che impegna oggi 30 lettini e una prenotazione online da pagare che ne tiene oggi 6,
   `warehouse-list` ha "Lettino" con `totalQuantity` 120, `availableQuantity` 84, `thresholdQuantity` 10 e
   `isThresholdWarningActive` vero.
2. Un consumo rilasciato oggi (uscita anticipata o prenotazione annullata), uno di ieri e uno di domani non cambiano
   `availableQuantity`; dopo la mezzanotte dell'ora dello stabilimento conta il giorno nuovo.
3. Due prenotazioni dello stesso giorno, una la mattina con 10 lettini e una il pomeriggio con 5: `availableQuantity` è
   il totale meno 15.
4. Una prenotazione salvata con `confirmCapacity` che impegna oggi 123 lettini su 120: `availableQuantity` è `-3`.
5. Un articolo senza consumi oggi ha `availableQuantity` uguale a `totalQuantity`; uno senza soglia ha
   `thresholdQuantity` `null`.
6. `search` `"lett"` e `"  LETT  "` trovano "Lettino" e "Lettino XL" e non "Ombrellone"; `total` conta solo quelli
   trovati.
7. Con `sortField` `availableQuantity` e `descending` gli articoli vanno dal più disponibile al meno (i negativi in
   fondo), anche fra pagine diverse; con `thresholdQuantity` quelli senza soglia sono in fondo in tutte e due le
   direzioni; con `sortField` `""` sono per nome in ordine naturale ("Lettino 2" prima di "Lettino 10").
8. Con 12 articoli e `pageSize` 10: 10 righe nella pagina 1, 2 nella pagina 2, nessuna nella 3, `total` sempre 12.
9. Gli articoli di un altro stabilimento e quelli eliminati non compaiono mai.
10. `pageSize` 5, `page` 0, `sortField` `lowStockThreshold`, `sortDirection` `""` o un filtro in `filters` rispondono
    400 `validation.failed` con `validation.invalid` sul campo; `search` di 101 caratteri con `validation.max_length`.
11. Senza `inventory.read` la risposta è 403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated`.
12. `inventory-items-list` e le altre API di `/api/catalog/inventory-items` rispondono come prima della modifica.
