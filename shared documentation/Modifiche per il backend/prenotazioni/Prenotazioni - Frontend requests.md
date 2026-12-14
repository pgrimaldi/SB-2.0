# Prenotazioni - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Prenotazioni** del gestionale funzioni come la vuole il
frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa fare, con richiesta,
risposta, regole ed errori attesi.

La pagina è `/bookings/reservations`, la prima della sezione Prenotazioni del gestionale, visibile con il permesso
`bookings.list`. È una tabella: per ogni prenotazione dello stabilimento cognome e nome del cliente, primo e ultimo
giorno, stato del pagamento, postazioni, totale e importo da incassare; sopra la tabella il periodo, il bottone Filtri
(un popup con tendine), la ricerca e i bottoni Esporta e Stampa; su ogni riga il cestino. Come tutte le tabelle del
frontend usa la richiesta standard (`TableQuery`) in POST, con **un'API sua e un oggetto di risposta suo**: la tabella
della pagina Database (Impostazioni → Database) ha la sua `reservation-list`, che resta com'è.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | POST | `/api/booking/reservations/booking-list` | Nuova: le righe della tabella Prenotazioni, con i soli campi della pagina e i filtri "In scadenza", "Online" e "Tipologia prenotazioni" |
| 2 | POST | `/api/booking/reservations/export-booking-list` | Nuova: il file di Esporta e di Stampa, con le righe della tabella |
| 3 | POST | `/api/booking/groups/group-combobox` | Nuova: i gruppi dello stabilimento per la tendina Gruppo del popup Filtri |

## Scelte che l'agente chiede allo sviluppatore

- I nomi delle classi nuove (il DTO della riga, il validatore della richiesta) li sceglie lo sviluppatore. Rotte, corpo
  delle richieste e nomi dei campi della risposta sono fissi.
- Come ordinare per `spotLabels` e `paymentStatus` nel database (sezione 1) lo decide lo sviluppatore; il risultato
  atteso è quello scritto nella sezione.
- Per la sezione 2: formati del file (la proposta è `xlsx` e `csv` come `export-log`, più `pdf` per Stampa), lingua delle
  intestazioni, nome del file e un eventuale tetto alle righe esportate li decide lo sviluppatore, l'agente glielo
  chiede. Il frontend si allinea.

- Per il filtro `online` (sezione 1): come Booking sa quali prenotazioni sono nate con un link di pagamento (per esempio
  un dato salvato sulla prenotazione quando il link nasce con lei, o una lettura dal modulo Payment) lo decide lo
  sviluppatore, anche se serve una colonna nuova nel database. Il risultato atteso è quello della sezione 1.

L'agente chiede allo sviluppatore anche ogni altra cosa interna al backend che questo documento non fissa.

## Come è oggi

- `POST /api/booking/reservations/reservation-list` (`Module.Booking/Endpoints/Endpoints.cs:278-281`) è l'API della
  pagina Database: risponde `TablePage<ReservationRowDto>` con le colonne di quella pagina
  (`Module.Booking/Application/Dtos/ReservationDtos.cs:95-100`). Non si cambia.
- Nessuna API restituisce le righe della pagina Prenotazioni con la richiesta standard. `GET /api/booking/reservations`
  (`Endpoints.cs:273-276`) ha questi dati in `ReservationSummaryDto` (`ReservationDtos.cs:150-154`), ma non usa la
  richiesta standard delle tabelle: il frontend non la usa.
- Quello che serve c'è già nel modulo:
  - stabilimento, cestino, postazioni dell'affiliato, periodo, ricerca, ordinamento e pagine di
    `ReservationService.TableAsync` (`Module.Booking/Application/Services/ReservationService.cs:220-242`) e
    `ReservationRepository.ListTableAsync` (`Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:416-499`);
  - stato del pagamento con `PaymentStatusOf` (`ReservationService.cs:536-537`) e postazioni come in
    `ReservationService.Summary` (`ReservationService.cs:249`);
  - importi solo con `bookings.amounts` (`CanSeeAmounts`, `Module.Booking/Application/Services/BookingSupport.cs:44`) e
    nomi dei clienti solo con `customers.read` (`VisibleName`, `BookingSupport.cs:73`).
- Il canale della prenotazione c'è: `Reservation.Channel` (`Module.Booking/Domain/Entities/Reservation.cs:23`),
  `Customer` per quelle prenotate dal cliente online, `Manager` per quelle del gestionale. I link di pagamento stanno
  nel modulo Payment (`PaymentRequestLink`, `Module.Payment/Domain/Entities/PaymentRequestLink.cs:14-16`: prenotazione
  in `ReservationPublicId`, provenienza in `Origin`, `Module.Payment/Domain/Enums/PaymentRequestOrigin.cs`), senza
  chiave verso Booking e senza API che li creino o li leggano. Nessun filtro delle tabelle usa l'uno o gli altri.
- Nella copia del database DEV i link di pagamento (`payment.request_links`, 1.390 righe) non puntano a nessuna
  prenotazione presente: nessun `reservation_public_id` coincide con un `booking.reservations.public_id`. L'agente lo
  segnala allo sviluppatore: con questi dati il filtro `online` `payment_link` non troverebbe niente.
- Nessuna API dà i gruppi nel formato delle tendine. `GET /api/booking/groups` (`Endpoints.cs:76-79`, permesso
  `bookings.read`) è l'elenco della pagina dei gruppi: paginato (al massimo 300 per pagina, `BookingRules.PageSizes`,
  `Module.Booking/Application/Validators/ReservationValidators.cs:23`), con `GroupSummaryDto`
  (`Module.Booking/Application/Dtos/OperationDtos.cs:25`) e ordinato per data di creazione se non si chiede altro
  (`Module.Booking/Application/Services/GroupService.cs:61`). Il frontend non la usa per la tendina.
- Nessuna API esporta o stampa la lista delle prenotazioni. Il registro ha `POST /api/audit/export-log`
  (`Module.Audit/Endpoints/PropertyAuditEndpoints.cs:34-39`, richiesta `AuditLogExportRequest`,
  `Module.Audit/Application/Dtos/AuditDtos.cs:112-113`, file `TabularFile`, `Shared/Dtos/TabularFile.cs:7`).

## 1. POST `/api/booking/reservations/booking-list`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/booking/reservations` (`MapReservations`, `Endpoints.cs:271`), con il permesso
  `bookings.list`. Lo stabilimento è quello del token: il frontend non lo manda mai.
- Un DTO della riga **solo suo**, con i campi della risposta qui sotto e nessun altro: non `ReservationRowDto`, non
  `ReservationSummaryDto`. `reservation-list` e il suo DTO non cambiano.
- Le righe sono le prenotazioni dello stabilimento che non sono nel cestino, con la stessa regola di
  `reservation-list` per l'affiliato con le postazioni limitate: vede solo le prenotazioni con una sua postazione
  (`RestrictedSpotIdsAsync`, `ReservationRepository.cs:423-425`).

### Richiesta

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "rossi",
  "filters": [
    { "field": "datetimeFrom", "value": ["2026-07-01T00:00:00.000Z"] },
    { "field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"] },
    { "field": "expiring", "value": ["next_seven_days"] },
    { "field": "online", "value": ["payment_link"] },
    { "field": "reservationKind", "value": ["spot"] }
  ],
  "sortField": "dateFrom",
  "sortDirection": "ascending"
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `page` | int | Da 1 in su |
| `pageSize` | int | 10, 20, 50 o 100 (`TableQuery.PageSizes`) |
| `search` | string | Al massimo 100 caratteri. Trova come `reservation-list`: numero della prenotazione, nome del cliente, email o telefono del cliente, nome di una postazione (`ReservationService.cs:225`, `ReservationRepository.cs:464-471`) |
| `filters` | array | Solo `datetimeFrom`, `datetimeTo`, `expiring`, `online` e `reservationKind`, ognuno al massimo una volta; un solo valore, tranne `reservationKind` che ne ha uno o due. `datetimeFrom` e `datetimeTo`: il giorno nei primi 10 caratteri (`ReservationTableFilters.Day`); come in `reservation-list`, una prenotazione è nel periodo se almeno un suo giorno ci cade, una senza date non è in nessun periodo (`ReservationRepository.cs:426-429`). `expiring`: `next_day`, `next_three_days`, `next_seven_days` o `next_fifteen_days`; `online`: `yes`, `no` o `payment_link`; `reservationKind`: `spot` e/o `service` (regole qui sotto). I filtri valgono tutti insieme, e insieme alla ricerca |
| `sortField` | string | Vuoto (ordine predefinito: primo giorno crescente, come `reservation-list`), `customerName`, `dateFrom`, `dateTo`, `paymentStatus`, `spotLabels`, `total` o `balanceDue` |
| `sortDirection` | string | `ascending` o `descending` |

L'ordinamento vale su tutte le pagine, non solo dentro una:

- `customerName`, `dateFrom` e `dateTo`: come in `reservation-list` (`ReservationRepository.cs:476-495`).
- `customerName` solo con `customers.read` (`CanSeeCustomerNames`, `BookingSupport.cs:53`): senza, i nomi non si vedono
  e non devono potersi dedurre dall'ordine, quindi con `customerName` in `sortField` la risposta è 403
  `auth.forbidden`. Qui `booking-list` è diversa da `reservation-list`, che oggi lo permette. Il frontend rende
  ordinabile Cognome e nome solo a chi ha `customers.read`.
- `paymentStatus`: in ordine crescente prima `unpaid`, poi `partial`, poi `paid`.
- `spotLabels`: per il nome della prima postazione, in ordine naturale ("A2" prima di "A10") come `customerName`; le
  prenotazioni senza postazioni sempre in fondo, in tutte e due le direzioni.
- `total` e `balanceDue`: come numeri. Senza `bookings.amounts` gli importi non si vedono e non devono potersi dedurre
  dall'ordine: con `total` o `balanceDue` in `sortField` la risposta è 403 `auth.forbidden`. Il frontend rende
  ordinabili quelle due colonne solo a chi ha `bookings.amounts`.
- A parità di valore, primo giorno e poi id, come `reservation-list` (`ThenBy(r => r.StayFrom).ThenBy(r => r.Id)`,
  `ReservationRepository.cs:495`).

Il filtro `expiring` è la tendina "In scadenza" del popup Filtri, a scelta singola: tiene le prenotazioni il cui
**ultimo giorno** (`Reservation.StayTo`, `Module.Booking/Domain/Entities/Reservation.cs:40`, il `dateTo` della
risposta) cade fra **domani** e oggi più N giorni, estremi compresi. Oggi è il giorno in Italia, come per mappa e
ingressi (`BookingScope.Today`, `BookingSupport.cs:78`). Le prenotazioni senza date non sono mai in scadenza, e
nemmeno quelle che finiscono oggi o sono già finite.

| Valore | Ultimo giorno | Con oggi 14/12 |
|---|---|---|
| `next_day` | domani | 15/12 |
| `next_three_days` | da domani a oggi + 3 | dal 15/12 al 17/12 |
| `next_seven_days` | da domani a oggi + 7 | dal 15/12 al 21/12 |
| `next_fifteen_days` | da domani a oggi + 15 | dal 15/12 al 29/12 |

I valori sono fissi: nel frontend sono l'enum `ExpiringFilter`. Più di un valore o un valore diverso da questi quattro
danno 400 `validation.invalid` su `filters`.

Il filtro `online` è la tendina "Online" del popup Filtri, a scelta singola. Le tre voci non si sovrappongono: ogni
prenotazione è in una sola.

| Valore | Prenotazioni |
|---|---|
| `yes` | Prenotate dal cliente online: `Channel` `Customer` |
| `no` | Fatte dal gestionale (`Channel` `Manager`) senza un link di pagamento nato con la prenotazione |
| `payment_link` | Fatte dal gestionale e mandate al cliente con un link di pagamento nato con la prenotazione (`Origin` `BookingCreation`), qualunque sia lo stato del link: da pagare, pagato, scaduto o revocato |

Un link mandato dopo, dal dettaglio della prenotazione (`Origin` `BookingDetail`), non cambia la voce: la prenotazione
resta in `no`. I valori sono fissi: nel frontend sono l'enum `OnlineFilter`. Più di un valore o un valore diverso da
questi tre danno 400 `validation.invalid` su `filters`.

Il filtro `reservationKind` è la tendina "Tipologia prenotazioni" del popup Filtri, a più scelte. Usa il tipo della
prenotazione che il backend ha già, `Reservation.Kind` (`Module.Booking/Domain/Entities/Reservation.cs:21`, enum
`ReservationKind`, `Module.Booking/Domain/Enums/ReservationKind.cs:6`), lo stesso che `reservation-list` ordina in
`reservationKind` (`ReservationRepository.cs:484`):

| Valore | Voce della tendina | Prenotazioni |
|---|---|---|
| `spot` | Spiaggia | Con postazioni (`ReservationKind.Spot`) |
| `service` | Cassa | Di soli servizi (`ReservationKind.Service`) |

Con tutti e due i valori ci sono le prenotazioni di tutti e due i tipi. I valori sono quelli che il frontend ha
nell'enum `ReservationKind`. Un valore diverso da questi due o ripetuto dà 400 `validation.invalid` su `filters`.

### Risposta

200:

```json
{
  "total": 2,
  "rows": [
    {
      "idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "customerName": "Mario Rossi",
      "dateFrom": "2026-07-05T00:00:00.000Z",
      "dateTo": "2026-07-12T00:00:00.000Z",
      "paymentStatus": "partial",
      "spotLabels": ["A4", "B4"],
      "total": 200.0,
      "balanceDue": 100.0
    },
    {
      "idBooking": "8a2b4c6d-1e3f-4a5b-9c7d-0e1f2a3b4c5d",
      "customerName": "Sara Neri",
      "dateFrom": "2026-07-02T00:00:00.000Z",
      "dateTo": "2026-07-02T00:00:00.000Z",
      "paymentStatus": "unpaid",
      "spotLabels": [],
      "total": 45.0,
      "balanceDue": 45.0
    }
  ]
}
```

| Campo | Tipo | Valore |
|---|---|---|
| `total` | int | Le prenotazioni che rispettano ricerca e periodo, in tutte le pagine |
| `rows[].idBooking` | string (uuid) | Id pubblico della prenotazione, quello che il frontend manda a `bulk-delete` |
| `rows[].customerName` | string \| null | Il nome del cliente copiato nella prenotazione, come in `reservation-list` (`VisibleName`): `null` senza `customers.read` o senza cliente |
| `rows[].dateFrom` | string \| null | Primo giorno, a mezzanotte UTC, come in `reservation-list`; `null` senza date |
| `rows[].dateTo` | string \| null | Ultimo giorno, a mezzanotte UTC; `null` senza date |
| `rows[].paymentStatus` | string | `paid`, `partial` o `unpaid` (`PaymentStatusOf`): lo stesso valore della mappa e del dettaglio |
| `rows[].spotLabels` | string[] | Nomi delle postazioni delle righe non eliminate, in ordine di primo giorno, senza doppioni (come `Summary`); `[]` senza postazioni (per esempio solo servizi) |
| `rows[].total` | number \| null | `Total` della prenotazione; `null` senza `bookings.amounts` |
| `rows[].balanceDue` | number \| null | `BalanceDue` della prenotazione; `null` senza `bookings.amounts` |

### Errori

Nell'ordine comune (`Informazioni per il frontend/Impostazioni - Risposte del backend.md`, punto 2.12), come
`reservation-list`, che legge lo stabilimento prima di validare la richiesta (`ReservationService.cs:222-223`):

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.list` |
| 403 | `booking.property_required` | Token senza stabilimento (`BookingSupport.cs:31`) |
| 400 | `validation.failed` | Richiesta non valida, con l'errore sul campo: `validation.invalid` su `page`, `pageSize`, `sortField`, `sortDirection` o `filters` (campo non ammesso, ripetuto, senza un valore, con un giorno non valido, `expiring` od `online` con più di un valore o con un valore non ammesso, `reservationKind` con un valore non ammesso o ripetuto); `validation.max_length` su `search`; `validation.end_before_start` su `filters` con `datetimeTo` prima di `datetimeFrom` |
| 403 | `auth.forbidden` | `sortField` `total` o `balanceDue` senza `bookings.amounts`, o `customerName` senza `customers.read` |

## 2. POST `/api/booking/reservations/export-booking-list`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/booking/reservations` di `Endpoints.cs`, con il permesso `bookings.list`. Lo
  stabilimento è quello del token: il frontend non lo manda mai.
- Restituisce un file con **tutte** le righe che `booking-list` troverebbe con la stessa ricerca, lo stesso periodo e lo
  stesso ordine (le regole della sezione 1), senza pagine.
- Colonne, nell'ordine della pagina: Cognome e nome, Dal, al, Stato del pagamento, Postazioni, Totale, Da incassare.
  Senza `bookings.amounts` Totale e Da incassare sono vuoti (o non ci sono), mai i valori veri. Il nome del cliente
  segue la stessa regola delle righe (`VisibleName`).
- Il frontend la chiama per "Esporta" (file da scaricare) e per "Stampa" (un file da stampare, la proposta è un PDF
  che il browser apre e stampa).

### Richiesta

Come `AuditLogExportRequest` (`AuditDtos.cs:112-113`): la richiesta di `booking-list` senza `page` e `pageSize`, più
`format`.

```json
{
  "search": "rossi",
  "filters": [
    { "field": "datetimeFrom", "value": ["2026-07-01T00:00:00.000Z"] },
    { "field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"] }
  ],
  "sortField": "dateFrom",
  "sortDirection": "ascending",
  "format": "xlsx"
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `search` | string | Come in `booking-list` |
| `filters` | array | Come in `booking-list` |
| `sortField` | string | Come in `booking-list` |
| `sortDirection` | string | `ascending` o `descending` |
| `format` | string | Proposta: `xlsx` (predefinito), `csv`, `pdf`; da confermare con lo sviluppatore |

### Risposta

200 con il file (`Results.File`, come `export-log`), con `Content-Type` del formato e `Content-Disposition` con il
nome del file.

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.list` |
| 403 | `booking.property_required` | Token senza stabilimento |
| 400 | `validation.failed` | Richiesta non valida, con l'errore sul campo come in `booking-list` (`format` non ammesso: `validation.invalid`) |
| 403 | `auth.forbidden` | `sortField` `total` o `balanceDue` senza `bookings.amounts`, o `customerName` senza `customers.read` |

## 3. POST `/api/booking/groups/group-combobox`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/booking/groups` (`MapGroups`, `Endpoints.cs:72-74`), con il permesso `bookings.read`
  come `GET /api/booking/groups`. Lo stabilimento è quello del token (`BookingScope.PropertyId`,
  `BookingSupport.cs:31`): il frontend non lo manda mai.
- È la tendina "Gruppo" del popup Filtri della pagina: come le altre tendine del backend (per esempio
  `POST /api/catalog/agreement-partners/agreement-partner-combobox`,
  `Module.Catalog/Endpoints/AgreementEndpoints.cs:30-33`) non ha corpo né paginazione e risponde con **tutti** i gruppi
  in `ComboboxItem` (`Shared/Dtos/TableQuery.cs:41`).
- I gruppi sono quelli dello stabilimento non eliminati (il filtro globale di `ISoftDeletable`,
  `BuildingBlocks.Infrastructure/Persistence/ModuleDbContextConventions.cs:20-32`), con la stessa regola di
  `GET /api/booking/groups` per chi ha le postazioni limitate: vede un gruppo se ne vede almeno una prenotazione, o se
  l'ha creato lui ed è vuoto (`RestrictedSpotIdsAsync` come in `GroupService.cs:59-62`, condizione di
  `Module.Booking/Infrastructure/Repositories/BookingGroupRepository.cs:32-41`).
- Ordinati per nome crescente e poi per id, come `GET /api/booking/groups` con `sortBy=name`
  (`BookingGroupRepository.cs:47`).

### Richiesta

`POST /api/booking/groups/group-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene; `[]` se lo stabilimento non ha gruppi.

```json
[
  { "id": "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a71", "value": "Famiglia Bianchi" },
  { "id": "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a72", "value": "Gruppo Mario Rossi" },
  { "id": "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a73", "value": "Hotel 5 Stelle" }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `id` | string (UUID) | `PublicId` del gruppo, lo stesso di `GET /api/booking/groups` |
| `value` | string | `Name` del gruppo, come è salvato (al massimo 120 caratteri, `BookingGroup.NameMaxLength`) |

### Errori

Nell'ordine comune (punto 2.12):

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.read` |
| 403 | `booking.property_required` | Token senza stabilimento (`BookingSupport.cs:31`) |

## API esistenti usate così come sono

- `POST /api/booking/reservations/bulk-delete` (`Endpoints.cs:315-318`, permesso `bookings.delete`,
  `TrashService.DeleteAsync`, `TrashService.cs:65-119`): il cestino di una riga e quello delle righe scelte, con gli id
  e sempre `refund` e `voidReceipts` `false`. Il frontend legge `succeeded` e `failed` della risposta e mostra il primo
  motivo di `failed`.
- `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`AgreementEndpoints.cs:30-33`, permesso
  `catalog.read`, `AgreementsService.ComboboxPartnersAsync`,
  `Module.Catalog/Application/Services/AgreementsService.cs:109-110`): gli hotel convenzionati della tendina
  "Prenotazioni con convenzioni" del popup Filtri.

## Cosa fa il frontend

- A ogni ingresso chiama `booking-list` con la prima pagina, 10 righe, nessuna ricerca, nessun ordinamento e il periodo
  scelto in `filters` (`datetimeFrom` / `datetimeTo`, `[]` per "Tutte le date"). La richiama a ogni cambio di pagina,
  righe per pagina, ricerca, ordinamento o periodo.
- Mostra Cognome e nome, Dal, al, Stato (`paymentStatus` tradotto), Postazione (`spotLabels` separati da virgola),
  Totale e Da incassare (in euro). Un valore `null` o `[]` si vede come «—».
- Oggi rende ordinabili Dal, al e, per chi ha `customers.read`, Cognome e nome; Stato, Postazione e, per chi ha
  `bookings.amounts`, Totale e Da incassare quando `booking-list` c'è.
- Esporta e Stampa sono spenti finché non c'è la sezione 2.
- Il popup Filtri legge a ogni apertura gli hotel (`agreement-partner-combobox`) e i gruppi (`group-combobox`, sezione
  3): ogni tendina mostra le voci con `value` e tiene l'`id`. Se una lettura fallisce, sotto la tendina compare il
  messaggio del `code` e aprendola la si rilegge. Finché non c'è la sezione 3, sotto la tendina Gruppo compare l'errore.
  Le scelte del popup non sono ancora mandate a `booking-list`: quando lo saranno, "In scadenza" manderà `expiring` e
  "Online" `online`, ognuno con il solo valore scelto, e "Tipologia prenotazioni" `reservationKind` con i valori
  scelti.

## Verifica

Con un token che ha `bookings.list`, `bookings.amounts` e `customers.read`, nello stabilimento una prenotazione di
Mario Rossi dal 5 al 12 luglio sulle postazioni A4 e B4, totale 200 e 100 già pagati:

1. `booking-list` ha la riga con `customerName` `Mario Rossi`, `paymentStatus` `partial`, `spotLabels` `["A4", "B4"]`,
   `total` 200 e `balanceDue` 100, e nessun campo oltre a quelli della sezione 1.
2. Con un token senza `bookings.amounts` la stessa riga ha `total` e `balanceDue` `null`, e `sortField` `total` dà 403
   `auth.forbidden`. Con un token senza `customers.read` la riga ha `customerName` `null`, e `sortField`
   `customerName` dà 403 `auth.forbidden`, anche in `export-booking-list`.
3. Con `sortField` `paymentStatus` e `ascending` le prenotazioni da pagare vengono prima di quelle pagate in parte, poi
   quelle pagate; una prenotazione di soli servizi (`spotLabels` `[]`) con `sortField` `spotLabels` è in fondo in tutte
   e due le direzioni.
4. La ricerca `"B4"` trova la prenotazione; con il periodo dal 10 al 20 luglio c'è, con il periodo dal 13 al 20 luglio
   no. Un filtro `bookingTypology` (che `booking-list` non ha) dà 400 `validation.failed` con `validation.invalid` su
   `filters`.
5. La prenotazione messa nel cestino con `bulk-delete` non c'è più; le prenotazioni di un altro stabilimento non ci
   sono mai.
6. `reservation-list` risponde come prima, con gli stessi campi: la pagina Database non cambia.
7. `export-booking-list` con la stessa ricerca e lo stesso periodo dà un file con le stesse righe della tabella, tutte le
   pagine insieme, nello stesso ordine.
8. Con i gruppi "Gruppo Mario Rossi", "Hotel 5 Stelle" e "Famiglia Bianchi" nello stabilimento, `group-combobox` dà i
   tre `{ id, value }` in ordine di nome, con gli stessi `id` di `GET /api/booking/groups`; un gruppo eliminato o di un
   altro stabilimento non c'è mai, e senza gruppi la risposta è `[]`.
9. Con un token senza `bookings.read` `group-combobox` dà 403 `auth.forbidden`; un affiliato con le postazioni limitate
   riceve gli stessi gruppi che vede in `GET /api/booking/groups`.
10. Con oggi 14/12 e tre prenotazioni che finiscono il 14/12, il 15/12 e il 20/12, `booking-list` con `expiring`
    `next_day` dà solo quella del 15/12, con `next_three_days` la stessa, con `next_seven_days` e `next_fifteen_days`
    quelle del 15/12 e del 20/12; quella che finisce oggi non c'è mai. Insieme a un periodo o a una ricerca restano
    solo le prenotazioni che rispettano tutto.
11. `expiring` con `["next_day", "next_three_days"]` o con `["next_ten_days"]` dà 400 `validation.failed` con
    `validation.invalid` su `filters`; `export-booking-list` con `expiring` dà le stesse righe di `booking-list`.
12. Con una prenotazione fatta dal cliente online, una del gestionale senza link, una del gestionale nata con un link
    (anche scaduto) e una del gestionale a cui il link è stato mandato dopo dal dettaglio, `online` `yes` dà solo la
    prima, `no` la seconda e la quarta, `payment_link` solo la terza.
13. `online` con `["yes", "no"]` o con `["sms"]` dà 400 `validation.failed` con `validation.invalid` su `filters`.
14. Con una prenotazione con postazioni e una di soli servizi, `reservationKind` `["spot"]` dà solo la prima,
    `["service"]` solo la seconda, `["spot", "service"]` tutte e due; `["spot", "spot"]` o `["bar"]` danno 400
    `validation.failed` con `validation.invalid` su `filters`.
