# Prenotazioni - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Prenotazioni** del gestionale funzioni come la vuole il
frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con
richiesta, risposta, regole ed errori attesi.

La pagina è `/bookings/reservations`, la prima della sezione Prenotazioni del gestionale, visibile con il permesso
`bookings.list`. È una tabella: per ogni prenotazione dello stabilimento cognome e nome del cliente, primo e ultimo
giorno, stato del pagamento, postazioni, totale e importo da incassare; sopra la tabella il periodo, la ricerca e i
bottoni Esporta e Stampa; su ogni riga il cestino. Come tutte le tabelle del frontend usa la richiesta standard
(`TableQuery`) in POST.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | POST | `/api/booking/reservations/reservation-list` | Quattro campi in più nelle righe: `paymentStatus`, `spotLabels`, `total`, `balanceDue` |
| 2 | POST | `/api/booking/reservations/reservation-list` | Ordinamento anche su quei quattro campi |
| 3 | POST | `/api/booking/reservations/export-list` | Nuova: il file di Esporta e di Stampa, con le righe della tabella |

## Scelte che l'agente chiede allo sviluppatore

- I quattro campi della sezione 1 entrano nelle righe di `reservation-list`, che sono le stesse delle tabelle Database e
  Cestino (`ReservationRowDto`, usato anche da `trash-list`, `ReservationService.cs:220-242`). Se aggiungerli a
  `ReservationRowDto` (le altre due tabelle li ricevono e li ignorano) o fare un DTO solo per questa pagina lo decide lo
  sviluppatore: l'agente glielo chiede prima di scrivere codice. Rotta, corpo e nomi dei campi della risposta sono fissi.
- Come ordinare per `spotLabels` e `paymentStatus` nel database (sezione 2) lo decide lo sviluppatore; il risultato
  atteso è quello scritto nella sezione.
- Per la sezione 3: formati del file (la proposta è `xlsx` e `csv` come `export-log`, più `pdf` per Stampa), lingua delle
  intestazioni, nome del file e un eventuale tetto alle righe esportate li decide lo sviluppatore, l'agente glielo
  chiede. Il frontend si allinea.

## Come è oggi

- `POST /api/booking/reservations/reservation-list` (`Module.Booking/Endpoints/Endpoints.cs:277-280`, permesso
  `bookings.list`) risponde `TablePage<ReservationRowDto>` con `idBooking`, `customerName`, `reservationKind`,
  `dateFrom`, `dateTo`, `agreementName`, `reservationStatus` e `isTrashed`
  (`Module.Booking/Application/Dtos/ReservationDtos.cs:96-101`, righe costruite in `ReservationService.cs:239-241`).
  Non ha stato del pagamento, postazioni e importi.
- Si ordina solo per `customerName`, `reservationKind`, `dateFrom`, `dateTo`, `agreementName` e `reservationStatus`
  (`ReservationTableFields.Sortable`, `ReservationDtos.cs:13`; ordinamento in `ReservationRepository.cs:476-495`).
- Lo stato del pagamento si filtra già (`paymentStatus`, `ReservationRepository.cs:457-463`) e la ricerca trova già le
  postazioni (`ReservationRepository.cs:464-471`), ma i valori non tornano nelle righe.
- `GET /api/booking/reservations` (`Endpoints.cs:272-275`) ha questi dati in `ReservationSummaryDto`
  (`ReservationDtos.cs:150`, costruito in `ReservationService.Summary`, `ReservationService.cs:244-252`), ma non usa la
  richiesta standard delle tabelle: il frontend non la usa.
- Nessuna API esporta o stampa la lista delle prenotazioni. Il registro ha `POST /api/audit/export-log`
  (`Module.Audit/Endpoints/PropertyAuditEndpoints.cs:34-39`, richiesta `AuditLogExportRequest`,
  `Module.Audit/Application/Dtos/AuditDtos.cs:112-113`, file `TabularFile`, `Shared/Dtos/TabularFile.cs:7`).

## 1. POST `/api/booking/reservations/reservation-list`: campi nuovi nelle righe

### Cosa ci serve

Ogni riga ha, oltre ai campi di oggi, quattro campi calcolati come in `ReservationService.Summary`
(`ReservationService.cs:244-252`), così la tabella e il dettaglio dicono le stesse cose:

- **`paymentStatus`**: `paid`, `partial` o `unpaid` (`PaymentStatuses`, `Module.Booking/Domain/BookingCodes.cs:53-60`),
  calcolato con `PaymentStatusOf` (`ReservationService.cs:536-537`). Lo stesso valore che il filtro `paymentStatus` già
  usa per scegliere le righe.
- **`spotLabels`**: i nomi delle postazioni delle righe della prenotazione non eliminate, in ordine di primo giorno,
  senza doppioni (`ReservationService.cs:249`). `[]` per una prenotazione senza postazioni (per esempio solo servizi).
- **`total`** e **`balanceDue`**: `Total` e `BalanceDue` della prenotazione (`Reservation.cs:51` e `Reservation.cs:55`),
  **solo** se l'utente ha `bookings.amounts` (`CanSeeAmounts`, `Module.Booking/Application/Services/BookingSupport.cs:44`);
  altrimenti `null`, come in `Summary`.

Richiesta, errori, ricerca, filtri e pagine non cambiano.

### Risposta

200:

```json
{
  "total": 2,
  "rows": [
    {
      "idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "customerName": "Mario Rossi",
      "reservationKind": "spot",
      "dateFrom": "2026-07-05T00:00:00.000Z",
      "dateTo": "2026-07-12T00:00:00.000Z",
      "agreementName": null,
      "reservationStatus": "confirmed",
      "isTrashed": false,
      "paymentStatus": "partial",
      "spotLabels": ["A4", "B4"],
      "total": 200.0,
      "balanceDue": 100.0
    },
    {
      "idBooking": "8a2b4c6d-1e3f-4a5b-9c7d-0e1f2a3b4c5d",
      "customerName": "Sara Neri",
      "reservationKind": "service",
      "dateFrom": "2026-07-02T00:00:00.000Z",
      "dateTo": "2026-07-02T00:00:00.000Z",
      "agreementName": null,
      "reservationStatus": "pending",
      "isTrashed": false,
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
| `rows[].paymentStatus` | string | `paid`, `partial` o `unpaid` (`PaymentStatusOf`) |
| `rows[].spotLabels` | string[] | Nomi delle postazioni delle righe non eliminate, in ordine di primo giorno, senza doppioni |
| `rows[].total` | number \| null | `Total`; `null` senza `bookings.amounts` |
| `rows[].balanceDue` | number \| null | `BalanceDue`; `null` senza `bookings.amounts` |

## 2. POST `/api/booking/reservations/reservation-list`: ordinamento sui campi nuovi

### Cosa ci serve

`sortField` accetta anche `paymentStatus`, `spotLabels`, `total` e `balanceDue` (da aggiungere a
`ReservationTableFields.Sortable`, `ReservationDtos.cs:13`, e all'ordinamento di `ReservationRepository.cs:476-495`),
nella direzione di `sortDirection`, su tutte le pagine (non solo dentro una):

- `paymentStatus`: in ordine crescente prima `unpaid`, poi `partial`, poi `paid`;
- `spotLabels`: per il nome della prima postazione, in ordine naturale ("A2" prima di "A10") come `customerName`; le
  prenotazioni senza postazioni sempre in fondo, in tutte e due le direzioni;
- `total` e `balanceDue`: come numeri. Senza `bookings.amounts` gli importi non si vedono e non devono potersi dedurre
  dall'ordine: con `total` o `balanceDue` in `sortField` la risposta è 403 `auth.forbidden`. Il frontend rende
  ordinabili quelle due colonne solo a chi ha `bookings.amounts`.
- A parità di valore, l'ordine di oggi (`ThenBy(r => r.StayFrom).ThenBy(r => r.Id)`, `ReservationRepository.cs:495`).

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | `sortField` non ammesso, con `validation.invalid` sul campo `sortField` (`ReservationTableQueryValidator`, `ReservationValidators.cs:325-327`), come oggi |
| 403 | `auth.forbidden` | `sortField` `total` o `balanceDue` senza `bookings.amounts` |

## 3. POST `/api/booking/reservations/export-list`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/booking/reservations` di `Endpoints.cs`, con il permesso della lista
  (`bookings.list`). Lo stabilimento è quello del token: il frontend non lo manda mai.
- Restituisce un file con **tutte** le righe che la tabella troverebbe con la stessa ricerca, gli stessi filtri e lo
  stesso ordine (le regole di `reservation-list` e delle sezioni 1 e 2), senza pagine.
- Colonne, nell'ordine della pagina: Cognome e nome, Dal, al, Stato del pagamento, Postazioni, Totale, Da incassare.
  Senza `bookings.amounts` Totale e Da incassare sono vuoti (o non ci sono), mai i valori veri. Il nome del cliente
  segue la stessa regola delle righe (`VisibleName`, `ReservationService.cs:240`).
- Il frontend la chiama per "Esporta" (file da scaricare) e per "Stampa" (un file da stampare, la proposta è un PDF
  che il browser apre e stampa).

### Richiesta

Come `AuditLogExportRequest` (`AuditDtos.cs:112-113`): la richiesta della tabella senza `page` e `pageSize`, più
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
| `search` | string | Al massimo 100 caratteri, come la tabella |
| `filters` | array | Gli stessi campi e valori di `reservation-list` |
| `sortField` | string | Gli stessi valori di `reservation-list` (sezione 2 compresa) |
| `sortDirection` | string | `ascending` o `descending` |
| `format` | string | Proposta: `xlsx` (predefinito), `csv`, `pdf`; da confermare con lo sviluppatore |

### Risposta

200 con il file (`Results.File`, come `export-log`), con `Content-Type` del formato e `Content-Disposition` con il
nome del file.

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | Richiesta non valida, con l'errore sul campo come in `reservation-list` (`format` non ammesso: `validation.invalid`) |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.list`; `sortField` `total` o `balanceDue` senza `bookings.amounts` |

## API esistenti usate così come sono

- `POST /api/booking/reservations/bulk-delete` (`Endpoints.cs:315-318`, permesso `bookings.delete`,
  `TrashService.DeleteAsync`, `TrashService.cs:65-119`): il cestino di una riga e quello delle righe scelte, con gli id
  e sempre `refund` e `voidReceipts` `false`. Il frontend legge `succeeded` e `failed` della risposta e mostra il primo
  motivo di `failed`.

## Cosa fa il frontend

- A ogni ingresso chiama `reservation-list` con la prima pagina, 10 righe, nessuna ricerca, nessun ordinamento e il
  periodo scelto in `filters` (`datetimeFrom` / `datetimeTo`, `[]` per "Tutte le date"). La richiama a ogni cambio di
  pagina, righe per pagina, ricerca, ordinamento o periodo.
- Mostra Cognome e nome, Dal, al, Stato (`paymentStatus` tradotto), Postazione (`spotLabels` separati da virgola),
  Totale e Da incassare (in euro). Un valore che manca (`null`, `[]` o assente) si vede come «—».
- Oggi si ordinano Cognome e nome, Dal e al. Con la sezione 2 si ordineranno anche Stato e Postazione e, per chi ha
  `bookings.amounts`, Totale e Da incassare.
- Esporta e Stampa sono spenti finché non c'è la sezione 3.

## Verifica

Con un token che ha `bookings.list` e `bookings.amounts`, nello stabilimento una prenotazione di Mario Rossi sulle
postazioni A4 e B4, totale 200 e 100 già pagati:

1. `reservation-list` ha la riga con `paymentStatus` `partial`, `spotLabels` `["A4", "B4"]`, `total` 200 e
   `balanceDue` 100.
2. Con un token senza `bookings.amounts` la stessa riga ha `total` e `balanceDue` `null`, e `sortField` `total` dà 403
   `auth.forbidden`.
3. Con `sortField` `paymentStatus` e `ascending` le prenotazioni da pagare vengono prima di quelle pagate in parte, poi
   quelle pagate; una prenotazione di soli servizi (`spotLabels` `[]`) con `sortField` `spotLabels` è in fondo in tutte
   e due le direzioni.
4. `export-list` con la stessa ricerca e gli stessi filtri dà un file con le stesse righe della tabella, tutte le pagine
   insieme, nello stesso ordine.
