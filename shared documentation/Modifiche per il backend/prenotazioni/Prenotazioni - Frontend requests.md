# Prenotazioni - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Prenotazioni** del gestionale funzioni come la vuole il
frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa fare, con richiesta,
risposta, regole ed errori attesi.

La pagina è `/bookings/reservations`, la prima della sezione Prenotazioni del gestionale, visibile con il permesso
`bookings.list`. È una tabella: per ogni prenotazione dello stabilimento cognome e nome del cliente, primo e ultimo
giorno, stato del pagamento, postazioni, totale e importo da incassare; sopra la tabella il periodo, la ricerca e i
bottoni Esporta e Stampa; su ogni riga il cestino. Come tutte le tabelle del frontend usa la richiesta standard
(`TableQuery`) in POST, con **un'API sua e un oggetto di risposta suo**: la tabella della pagina Database (Impostazioni
→ Database) ha la sua `reservation-list`, che resta com'è.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | POST | `/api/booking/reservations/booking-list` | Nuova: le righe della tabella Prenotazioni, con i soli campi della pagina |
| 2 | POST | `/api/booking/reservations/export-booking-list` | Nuova: il file di Esporta e di Stampa, con le righe della tabella |

## Scelte che l'agente chiede allo sviluppatore

- I nomi delle classi nuove (il DTO della riga, il validatore della richiesta) li sceglie lo sviluppatore. Rotte, corpo
  delle richieste e nomi dei campi della risposta sono fissi.
- Come ordinare per `spotLabels` e `paymentStatus` nel database (sezione 1) lo decide lo sviluppatore; il risultato
  atteso è quello scritto nella sezione.
- Per la sezione 2: formati del file (la proposta è `xlsx` e `csv` come `export-log`, più `pdf` per Stampa), lingua delle
  intestazioni, nome del file e un eventuale tetto alle righe esportate li decide lo sviluppatore, l'agente glielo
  chiede. Il frontend si allinea.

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
    { "field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"] }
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
| `filters` | array | Solo `datetimeFrom` e `datetimeTo`, ognuno al massimo una volta e con un solo valore: il giorno nei primi 10 caratteri (`ReservationTableFilters.Day`). Come in `reservation-list`, una prenotazione è nel periodo se almeno un suo giorno ci cade; una senza date non è in nessun periodo (`ReservationRepository.cs:426-429`) |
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
| 400 | `validation.failed` | Richiesta non valida, con l'errore sul campo: `validation.invalid` su `page`, `pageSize`, `sortField`, `sortDirection` o `filters` (campo non ammesso, ripetuto, senza un valore o con un giorno non valido); `validation.max_length` su `search`; `validation.end_before_start` su `filters` con `datetimeTo` prima di `datetimeFrom` |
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

## API esistenti usate così come sono

- `POST /api/booking/reservations/bulk-delete` (`Endpoints.cs:315-318`, permesso `bookings.delete`,
  `TrashService.DeleteAsync`, `TrashService.cs:65-119`): il cestino di una riga e quello delle righe scelte, con gli id
  e sempre `refund` e `voidReceipts` `false`. Il frontend legge `succeeded` e `failed` della risposta e mostra il primo
  motivo di `failed`.

## Cosa fa il frontend

- A ogni ingresso chiama `booking-list` con la prima pagina, 10 righe, nessuna ricerca, nessun ordinamento e il periodo
  scelto in `filters` (`datetimeFrom` / `datetimeTo`, `[]` per "Tutte le date"). La richiama a ogni cambio di pagina,
  righe per pagina, ricerca, ordinamento o periodo.
- Mostra Cognome e nome, Dal, al, Stato (`paymentStatus` tradotto), Postazione (`spotLabels` separati da virgola),
  Totale e Da incassare (in euro). Un valore `null` o `[]` si vede come «—».
- Oggi rende ordinabili Dal, al e, per chi ha `customers.read`, Cognome e nome; Stato, Postazione e, per chi ha
  `bookings.amounts`, Totale e Da incassare quando `booking-list` c'è.
- Esporta e Stampa sono spenti finché non c'è la sezione 2.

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
