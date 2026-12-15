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
| 1 | POST | `/api/booking/reservations/booking-list` | Nuova: le righe della tabella Prenotazioni, con i soli campi della pagina e i filtri delle otto tendine del popup Filtri |
| 2 | POST | `/api/booking/reservations/export-booking-list` | Nuova: il file di Esporta e di Stampa, con le righe della tabella |
| 3 | POST | `/api/booking/groups/group-combobox` | Nuova: i gruppi dello stabilimento per la tendina Gruppo del popup Filtri |
| 4 | POST | `/api/booking/reservations/bulk-delete` | Modifica: `voidReceipts` al posto di `refund` per annullare le transazioni, il voucher (`isVoucher`, con una percentuale o uno sconto esistente) e l'annullo dei link di pagamento ancora da pagare |
| 5 | POST | `/api/catalog/discounts/discount-combobox` | Nuova: gli sconti e i voucher della pagina Sconti e voucher per la tendina del voucher nel popup del cestino |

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

- Per la sezione 4: com'è fatto il voucher creato con `voucherPercentageValue` (per esempio un codice sconto di
  `catalog.pricing_discounts` a importo fisso, valido una volta sola), come arriva al cliente il voucher, creato o
  scelto (per esempio per email), quanto dura, quale permesso serve, se `DELETE /api/booking/reservations/{id}`
  (`Endpoints.cs:311-314`) deve avere il voucher e se tiene i suoi parametri `refund` e `voidReceipts` li decide lo
  sviluppatore. Il frontend usa solo `bulk-delete` e mostra il messaggio del `code` di ogni errore.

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
- I dati degli altri filtri ci sono già:
  - stato del pagamento e hotel convenzionati sono filtri di `reservation-list`, `paymentStatus` e `idAffiliatedHotel`
    (`ReservationDtos.cs:19-20`, validati in `Module.Booking/Application/Validators/ReservationValidators.cs:351-352`,
    applicati in `ReservationRepository.cs:451-463`);
  - la prenotazione stagionale è `Reservation.HasSeasonalPass` (`Reservation.cs:31`, colonna
    `booking.reservations.has_seasonal_pass`), già filtro `Seasonal` di `GET /api/booking/reservations`
    (`ReservationRepository.cs:76-77`);
  - i gruppi di una prenotazione stanno in `booking.group_members` (`BookingGroupMember`,
    `Module.Booking/Domain/Entities/BookingGroupMember.cs:6-12`: una prenotazione è in al più un gruppo);
  - i codici della pagina Sconti e voucher applicati a una prenotazione stanno in `booking.discounts`
    (`BookingDiscount`, `Module.Booking/Domain/Entities/BookingDiscount.cs:36-43`), con `Origin` `CodeEntered` se il
    codice è stato digitato e `AutoApplied` se lo sconto è entrato da solo
    (`Module.Booking/Domain/Enums/DiscountOrigin.cs:6-10`,
    `Module.Booking/Application/Services/ReservationWriter.cs:247-249`).
- Nessuna API dà i gruppi nel formato delle tendine. `GET /api/booking/groups` (`Endpoints.cs:76-79`, permesso
  `bookings.read`) è l'elenco della pagina dei gruppi: paginato (al massimo 300 per pagina, `BookingRules.PageSizes`,
  `Module.Booking/Application/Validators/ReservationValidators.cs:23`), con `GroupSummaryDto`
  (`Module.Booking/Application/Dtos/OperationDtos.cs:25`) e ordinato per data di creazione se non si chiede altro
  (`Module.Booking/Application/Services/GroupService.cs:61`). Il frontend non la usa per la tendina.
- Nessuna API esporta o stampa la lista delle prenotazioni. Il registro ha `POST /api/audit/export-log`
  (`Module.Audit/Endpoints/PropertyAuditEndpoints.cs:34-39`, richiesta `AuditLogExportRequest`,
  `Module.Audit/Application/Dtos/AuditDtos.cs:112-113`, file `TabularFile`, `Shared/Dtos/TabularFile.cs:7`).
- Nessuna API dà gli sconti e i voucher della pagina Sconti e voucher (`catalog.pricing_discounts`, entità `Discount`,
  `Module.Catalog/Domain/Entities/Discount.cs:12`) nel formato delle tendine. Le API del gruppo `/api/catalog/discounts`
  (`Module.Catalog/Endpoints/DiscountEndpoints.cs:19`, letture con il permesso `catalog.read`,
  `DiscountEndpoints.cs:17`) sono quelle della pagina: `GET /api/catalog/discounts` (`DiscountEndpoints.cs:21-23`) è
  paginata (`DiscountQuery`, 50 per pagina se non si chiede altro, `Module.Catalog/Application/Dtos/DiscountDtos.cs:3`)
  con `DiscountDto`, e `POST /api/catalog/discounts/voucher-list` (`DiscountEndpoints.cs:53-55`) è la tabella della
  pagina, paginata, con `VoucherRowDto`. Il frontend non le usa per la tendina.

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
    { "field": "online", "value": ["no", "payment_link"] },
    { "field": "reservationKind", "value": ["spot"] },
    { "field": "paymentStatus", "value": ["unpaid", "partial"] },
    { "field": "seasonalBooking", "value": ["no"] },
    { "field": "idAffiliatedHotel", "value": ["5e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a51"] },
    { "field": "idGroup", "value": ["7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a72"] },
    { "field": "voucherBooking", "value": ["yes"] }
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
| `filters` | array | Solo `datetimeFrom`, `datetimeTo`, `expiring`, `online`, `reservationKind`, `paymentStatus`, `seasonalBooking`, `idAffiliatedHotel`, `idGroup` e `voucherBooking`, ognuno al massimo una volta e senza valori ripetuti. Un solo valore per `datetimeFrom`, `datetimeTo`, `expiring`, `reservationKind`, `seasonalBooking` e `voucherBooking`; da uno a tre per `online` e `paymentStatus`; uno o più per `idAffiliatedHotel` e `idGroup`. `datetimeFrom` e `datetimeTo`: il giorno nei primi 10 caratteri (`ReservationTableFilters.Day`); come in `reservation-list`, una prenotazione è nel periodo se almeno un suo giorno ci cade, una senza date non è in nessun periodo (`ReservationRepository.cs:426-429`). `expiring`: `next_day`, `next_three_days`, `next_seven_days` o `next_fifteen_days`; `online`: `yes`, `no` e/o `payment_link`; `reservationKind`: `spot` o `service`; `paymentStatus`: `unpaid`, `partial` e/o `paid`; `seasonalBooking` e `voucherBooking`: `yes` o `no`; `idAffiliatedHotel` e `idGroup`: UUID (regole qui sotto). I filtri valgono tutti insieme, e insieme alla ricerca |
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

Il filtro `online` è la tendina "Online" del popup Filtri, a più scelte. Le tre voci non si sovrappongono: ogni
prenotazione è in una sola. Con più valori la lista ha le prenotazioni di ognuna delle voci scelte; senza il filtro, o
con tutti e tre i valori, ha tutte le prenotazioni.

| Valore | Prenotazioni |
|---|---|
| `yes` | Prenotate dal cliente online: `Channel` `Customer` |
| `no` | Fatte dal gestionale (`Channel` `Manager`) senza un link di pagamento nato con la prenotazione |
| `payment_link` | Fatte dal gestionale e mandate al cliente con un link di pagamento nato con la prenotazione (`Origin` `BookingCreation`), qualunque sia lo stato del link: da pagare, pagato, scaduto o revocato |

Un link mandato dopo, dal dettaglio della prenotazione (`Origin` `BookingDetail`), non cambia la voce: la prenotazione
resta in `no`. I valori sono fissi: nel frontend sono l'enum `OnlineFilter`. Un valore diverso da questi tre o
ripetuto dà 400 `validation.invalid` su `filters`.

Il filtro `reservationKind` è la tendina "Tipologia prenotazioni" del popup Filtri, a scelta singola: senza il filtro
la lista ha le prenotazioni di tutti e due i tipi, con il filtro solo quelle del tipo scelto. Usa il tipo della
prenotazione che il backend ha già, `Reservation.Kind` (`Module.Booking/Domain/Entities/Reservation.cs:21`, enum
`ReservationKind`, `Module.Booking/Domain/Enums/ReservationKind.cs:6`), lo stesso che `reservation-list` ordina in
`reservationKind` (`ReservationRepository.cs:484`):

| Valore | Voce della tendina | Prenotazioni |
|---|---|---|
| `spot` | Spiaggia | Con postazioni (`ReservationKind.Spot`) |
| `service` | Cassa | Di soli servizi (`ReservationKind.Service`) |

I valori sono quelli che il frontend ha nell'enum `ReservationKind`. Più di un valore o un valore diverso da questi
due danno 400 `validation.invalid` su `filters`.

Il filtro `paymentStatus` è la tendina "Stato pagamento" del popup Filtri, a più scelte. Ogni prenotazione ha uno solo
dei tre stati, con la stessa regola del campo `paymentStatus` della risposta (`PaymentStatusOf`,
`ReservationService.cs:536-537`) e del filtro `paymentStatus` di `reservation-list`
(`ReservationRepository.cs:457-463`). Con più valori la lista ha le prenotazioni di ognuno; senza il filtro, o con
tutti e tre i valori, ha tutte le prenotazioni.

| Valore | Voce della tendina | Prenotazioni |
|---|---|---|
| `unpaid` | In attesa di pagamento | Niente pagato e totale maggiore di 0 |
| `partial` | Pagato parzialmente | Qualcosa pagato e ancora qualcosa da incassare |
| `paid` | Pagato totalmente | Niente da incassare, comprese quelle con totale 0 |

I valori sono quelli che il frontend ha nell'enum `PaymentStatusFilter`, gli stessi di `reservation-list`
(`PaymentStatuses`, `Module.Booking/Domain/BookingCodes.cs:53-60`). Un valore diverso da questi tre o ripetuto dà 400
`validation.invalid` su `filters`.

Il filtro `seasonalBooking` è la tendina "Prenotazioni stagionali" del popup Filtri, a scelta singola: `yes` tiene le
prenotazioni stagionali (`Reservation.HasSeasonalPass` `true`, `Reservation.cs:31`), `no` le altre, comprese quelle di
soli servizi, che non sono mai stagionali (commento della colonna `has_seasonal_pass`,
`Module.Booking/Infrastructure/Configurations/ReservationConfiguration.cs:92-96`). È la stessa condizione del filtro
`Seasonal` di `GET /api/booking/reservations` (`ReservationRepository.cs:76-77`). Senza il filtro la lista ha tutte le
prenotazioni.

Il filtro `voucherBooking` è la tendina "Prenotazioni con voucher" del popup Filtri, a scelta singola. Il voucher è un
codice della pagina Sconti e voucher (`catalog.pricing_discounts`) **digitato** nella prenotazione: `yes` tiene le
prenotazioni con almeno uno sconto applicato non eliminato in `booking.discounts` con `Origin` `CodeEntered`, `no` le
altre. Non contano gli sconti entrati da soli (`Origin` `AutoApplied`), lo sconto manuale della prenotazione
(`ManualDiscountType`, che non sta in `booking.discounts`) e i prezzi voucher delle convenzioni con gli hotel
(`booking.agreement_lines` con `list_type` `voucher`). Senza il filtro la lista ha tutte le prenotazioni.

Per `seasonalBooking` e `voucherBooking` i valori sono quelli che il frontend ha nell'enum `AgreementBookingFilter`, gli
stessi di `agreementBooking` di `reservation-list` (`ReservationTableFields.Yes` / `No`, `ReservationDtos.cs:24-25`).
Più di un valore o un valore diverso da `yes` e `no` danno 400 `validation.invalid` su `filters`.

Il filtro `idAffiliatedHotel` è la tendina "Prenotazioni con convenzioni" del popup Filtri, a più scelte: i valori sono
gli `id` di `POST /api/catalog/agreement-partners/agreement-partner-combobox`. Tiene le prenotazioni con la convenzione
di uno degli hotel scelti, nella testata o in una riga di convenzione non eliminata, esattamente come il filtro
`idAffiliatedHotel` di `reservation-list` (stesso nome, `ReservationDtos.cs:19`; `ReservationRepository.cs:451-456`). Un
valore che non è un UUID o è ripetuto dà 400 `validation.invalid` su `filters`; un UUID che non è un hotel dello
stabilimento non dà errore e non tiene nessuna prenotazione, come in `reservation-list`.

Il filtro `idGroup` è la tendina "Gruppo" del popup Filtri, a più scelte: i valori sono gli `id` di `group-combobox`
(sezione 3), cioè il `PublicId` dei gruppi. Tiene le prenotazioni che sono in uno dei gruppi scelti, con un legame non
eliminato in `booking.group_members`. Un valore che non è un UUID o è ripetuto dà 400 `validation.invalid` su
`filters`; un UUID che non è un gruppo dello stabilimento non dà errore e non tiene nessuna prenotazione, come
`idAffiliatedHotel`.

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
| 400 | `validation.failed` | Richiesta non valida, con l'errore sul campo: `validation.invalid` su `page`, `pageSize`, `sortField`, `sortDirection` o `filters` (campo non ammesso, ripetuto, senza un valore, con un giorno non valido, con un valore ripetuto o non ammesso, `expiring`, `reservationKind`, `seasonalBooking` o `voucherBooking` con più di un valore, `idAffiliatedHotel` o `idGroup` con un valore che non è un UUID); `validation.max_length` su `search`; `validation.end_before_start` su `filters` con `datetimeTo` prima di `datetimeFrom` |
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
| `id` | string (UUID) | `PublicId` del gruppo, lo stesso di `GET /api/booking/groups`; il frontend lo manda nel filtro `idGroup` di `booking-list` (sezione 1) |
| `value` | string | `Name` del gruppo, come è salvato (al massimo 120 caratteri, `BookingGroup.NameMaxLength`) |

### Errori

Nell'ordine comune (punto 2.12):

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.read` |
| 403 | `booking.property_required` | Token senza stabilimento (`BookingSupport.cs:31`) |

## 4. POST `/api/booking/reservations/bulk-delete`

### Cosa ci serve

- La rotta c'è (`Endpoints.cs:316-319`, permesso `bookings.delete`, `TrashService.DeleteAsync`,
  `TrashService.cs:65-118`): mette le prenotazioni nel cestino annullandole. Il frontend la usa per il cestino di una
  riga e per quello delle righe scelte. Oggi la richiesta (`DeleteReservationsRequest`, `ReservationDtos.cs:104`) ha
  `refund`, che rimborsa gli incassi (`TrashService.cs:95-101`), e `voidReceipts`, che annulla gli scontrini
  (`TrashService.cs:102-108`); `refund` vale solo insieme a `voidReceipts` (`TrashService.cs:72-73`).
- **Un solo campo per annullare le transazioni.** `refund` esce dalla richiesta: `voidReceipts` `true` fa quello che
  oggi fanno `refund` e `voidReceipts` `true` insieme, cioè rimborsa gli incassi e annulla gli scontrini; `false`
  nessuna delle due cose. Il permesso resta quello di oggi, `payments.refund` (`TrashService.cs:70-71`).
- Se fra le prenotazioni scelte ce n'è almeno una con un incasso, il frontend mostra il popup "Vuoi annullare le
  prenotazioni?" con due caselle, una o l'altra: "Annulla le transazioni" manda `voidReceipts` `true`; "Genera voucher"
  manda `isVoucher` `true` e o la percentuale del campo "Valore voucher (%)" in `voucherPercentageValue` o lo
  sconto scelto nella tendina "Voucher e sconti esistenti" (sezione 5) in `idVoucher`, mai tutti e due. Senza incassi lo
  stesso popup non ha caselle e manda `voidReceipts` e `isVoucher` `false`, `voucherPercentageValue` e `idVoucher`
  `null`. In entrambi i casi il testo dice che si annullano anche le richieste di pagamento in attesa.
- **Il voucher.** Con `isVoucher` non si rimborsa niente e non si annullano scontrini: il voucher è al posto delle
  transazioni annullate. Riguarda solo le prenotazioni scelte che hanno un incasso (`Paid` maggiore di 0); le altre
  vanno nel cestino senza voucher.
  - Con `voucherPercentageValue` il backend crea per ognuna un voucher che vale `voucherPercentageValue` per cento del
    prezzo della prenotazione (`Total`).
  - Con `idVoucher` il voucher è lo sconto o voucher scelto, l'`id` di `discount-combobox` (sezione 5). Il backend non
    lo cambia mai: la sua riga di `catalog.pricing_discounts` (codice, valore, usi, date e il resto) e le sue finestre
    di validità restano come sono. Uno sconto si cambia solo da Impostazioni → Sconti e voucher.
  - Cosa fa poi il backend con il voucher, creato o scelto (per esempio mandarlo per email al cliente), lo decide lo
    sviluppatore.
- **I link di pagamento.** Mettendo una prenotazione nel cestino, i suoi link di pagamento ancora da pagare
  (`PaymentRequestLink` con `ReservationPublicId` uguale all'id della prenotazione e `Status` `Pending`,
  `Module.Payment/Domain/Entities/PaymentRequestLink.cs:14-15`, `Module.Payment/Domain/Enums/PaymentRequestStatus.cs:6`)
  diventano `Canceled` e non si possono più pagare. Vale con o senza rimborso e voucher. Oggi `MoveToTrashAsync`
  (`TrashService.cs:276-291`) non li tocca.
- Il resto non cambia: un id che non c'è più va in `failed` con `booking.reservation_not_found`, gli altri vanno avanti.

### Richiesta

```json
{
  "ids": ["5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81", "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82"],
  "voidReceipts": false,
  "isVoucher": true,
  "voucherPercentageValue": 15.5,
  "idVoucher": null
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `ids` | array di string (UUID) | Come oggi (`DeleteReservationsValidator`, `ReservationValidators.cs:141-145`) |
| `voidReceipts` | boolean | Cambia: `true` rimborsa gli incassi e annulla gli scontrini (oggi `refund` e `voidReceipts` insieme); solo con `isVoucher` `false` |
| `isVoucher` | boolean | Nuovo. `true`: un voucher al posto delle transazioni annullate, con uno solo fra `voucherPercentageValue` e `idVoucher`; `false`: tutti e due `null` |
| `voucherPercentageValue` | number o `null` | Nuovo. Con `isVoucher` `true` e `idVoucher` `null`: maggiore di 0, al massimo 100, con al massimo 2 decimali. Altrimenti `null` |
| `idVoucher` | string (UUID) o `null` | Nuovo. Con `isVoucher` `true` e `voucherPercentageValue` `null`: l'`id` di uno sconto o voucher dello stabilimento non eliminato, come in `discount-combobox` (sezione 5). Altrimenti `null` |

Il frontend manda sempre questi cinque campi e mai `refund`.

### Risposta

Come oggi: 200 con `DeleteResultDto` (`ReservationDtos.cs:159-161`). Il frontend legge `succeeded` e `failed`.

### Errori

Quelli di oggi più quelli del voucher, nell'ordine comune (punto 2.12). `booking.refund_requires_void_receipts`
(`TrashService.cs:72-73`) non serve più, perché `refund` non c'è.

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | `validation.invalid` su `isVoucher`: `true` senza `voucherPercentageValue` né `idVoucher`, o insieme a `voidReceipts` `true`; su `voucherPercentageValue`: 0 o meno, più di 100, più di 2 decimali, diverso da `null` con `isVoucher` `false` o insieme a `idVoucher`; su `idVoucher`: non è un UUID, o diverso da `null` con `isVoucher` `false` |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.delete`, o senza il permesso che lo sviluppatore sceglie per il voucher |
| 403 | `booking.refund_forbidden` | Come oggi: `voidReceipts` senza `payments.refund` (`TrashService.cs:70-71`) |
| 404 | `pricing.discount_not_found` | `idVoucher` non è uno sconto dello stabilimento, o è eliminato (`CatalogErrors.DiscountNotFound`, `Module.Catalog/Domain/CatalogErrors.cs:63`, come in `DiscountsService.cs:307`); nessuna prenotazione va nel cestino |

## 5. POST `/api/catalog/discounts/discount-combobox`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/catalog/discounts` (`DiscountEndpoints.cs:19`), con il permesso `catalog.read` come
  le altre letture del gruppo (`DiscountEndpoints.cs:17`) e come
  `POST /api/catalog/agreement-partners/agreement-partner-combobox`
  (`Module.Catalog/Endpoints/AgreementEndpoints.cs:30-33`). Lo stabilimento è quello del token (`CurrentProperty`,
  `Module.Catalog/Application/Services/CurrentProperty.cs:22` e `:34`, come in `DiscountsService.TableAsync`,
  `Module.Catalog/Application/Services/DiscountsService.cs:133`): il frontend non lo manda mai.
- È la tendina "Voucher e sconti esistenti" del popup del cestino (sezione 4), che si accende quando si spunta "Genera
  voucher (%)": come le altre tendine del backend non ha corpo né paginazione e risponde con **tutti** gli sconti e i
  voucher in `ComboboxItem` (`Shared/Dtos/TableQuery.cs:41`).
- Le voci sono le righe della tabella della pagina Sconti e voucher (`voucher-list`, `DiscountsService.cs:131-140`):
  quelle dello stabilimento (`DiscountRepository.ListPageAsync`,
  `Module.Catalog/Infrastructure/Repositories/DiscountRepository.cs:46`), non eliminate (il filtro globale di
  `ISoftDeletable`, `Discount.cs:12`, `BuildingBlocks.Infrastructure/Persistence/ModuleDbContextConventions.cs:20-32`),
  anche quelle non attive o fuori dalle date di validità, come nella tabella.
- In ordine come la tabella senza un ordinamento scelto: per nome crescente, con l'ordinamento naturale, e poi per id
  (`DiscountRepository.cs:72-74`).
- L'`id` scelto arriva a `bulk-delete` in `idVoucher` (sezione 4).

### Richiesta

`POST /api/catalog/discounts/discount-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene; `[]` se lo stabilimento non ha sconti né voucher.

```json
[
  { "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e11", "value": "Estate 2026" },
  { "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e12", "value": "PROMO10" },
  { "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e13", "value": "Voucher fedeltà" }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `id` | string (UUID) | `PublicId` dello sconto, lo stesso di `idVoucher` di `voucher-list` e di `GET /api/catalog/discounts/{id}` |
| `value` | string | Il nome come nella tabella della pagina: `Name` se c'è, altrimenti `Code` (`DiscountRepository.cs:55`); al massimo 120 caratteri (`Discount.NameMaxLength`, `Discount.cs:45`) |

### Errori

Nell'ordine comune (punto 2.12):

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento (`CurrentProperty.cs:22`) |
| 404 | `catalog.property_not_found` | Lo stabilimento del token non c'è più (`CurrentProperty.cs:34`) |

## API esistenti usate così come sono

- `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`AgreementEndpoints.cs:30-33`, permesso
  `catalog.read`, `AgreementsService.ComboboxPartnersAsync`,
  `Module.Catalog/Application/Services/AgreementsService.cs:109-110`): gli hotel convenzionati della tendina
  "Prenotazioni con convenzioni" del popup Filtri. I loro `id` vanno nel filtro `idAffiliatedHotel` di `booking-list`
  (sezione 1).

## Cosa fa il frontend

- A ogni ingresso chiama `booking-list` con la prima pagina, 10 righe, nessuna ricerca, nessun ordinamento e il periodo
  scelto in `filters` (`datetimeFrom` / `datetimeTo`, `[]` per "Tutte le date"). La richiama a ogni cambio di pagina,
  righe per pagina, ricerca, ordinamento o periodo, e a ogni "Applica" del popup Filtri con scelte cambiate.
- Mostra Cognome e nome, Dal, al, Stato (`paymentStatus` tradotto), Postazione (`spotLabels` separati da virgola),
  Totale e Da incassare (in euro). Un valore `null` o `[]` si vede come «—».
- Il cestino guarda lo Stato delle prenotazioni scelte: se almeno una è `paid` o `partial` mostra il popup della sezione
  4, con "Annulla le transazioni" spenta per chi non ha `payments.refund`; se no lo stesso popup, senza caselle, chiede
  solo la conferma e manda `voidReceipts` e `isVoucher` `false`, `voucherPercentageValue` e `idVoucher` `null`. Dopo la
  risposta rilegge la tabella e mostra il primo motivo di `failed`.
- Oggi rende ordinabili Dal, al e, per chi ha `customers.read`, Cognome e nome; Stato, Postazione e, per chi ha
  `bookings.amounts`, Totale e Da incassare quando `booking-list` c'è.
- Esporta e Stampa sono spenti finché non c'è la sezione 2.
- Il popup Filtri legge a ogni apertura gli hotel (`agreement-partner-combobox`) e i gruppi (`group-combobox`, sezione
  3): ogni tendina mostra le voci con `value` e tiene l'`id`. Se una lettura fallisce, sotto la tendina compare il
  messaggio del `code` e aprendola la si rilegge. Finché non c'è la sezione 3, sotto la tendina Gruppo compare l'errore.
  Con "Applica", ogni tendina con almeno una scelta manda in `filters`, insieme al periodo, il suo filtro della
  sezione 1. "Prenotazioni stagionali", "In scadenza", "Prenotazioni con voucher" e "Tipologia prenotazioni"
  (`seasonalBooking`, `expiring`, `voucherBooking`, `reservationKind`) con il solo valore scelto; "Stato pagamento",
  "Prenotazioni con convenzioni", "Gruppo" e "Online" (`paymentStatus`, `idAffiliatedHotel`, `idGroup`, `online`) con
  i valori scelti, senza doppioni.
- Spuntando "Genera voucher" nel popup del cestino si accendono, sotto le caselle, il campo "Valore voucher (%)" e,
  accanto, la tendina "Voucher e sconti esistenti", che legge `discount-combobox` (sezione 5): mostra le voci con
  `value` e tiene l'`id`; la prima voce, "Nessun voucher", toglie la scelta. I due sono uno o l'altro: scrivere una
  percentuale spegne e svuota la tendina, scegliere uno sconto spegne e svuota la percentuale; togliendo la spunta a
  "Genera voucher" si svuotano tutti e due. "Conferma" resta spento finché uno dei due non è pieno e manda `isVoucher`
  `true` con quello in `voucherPercentageValue` o in `idVoucher`, l'altro `null`. Se la lettura della tendina fallisce,
  sotto compare il messaggio del `code` e aprendola la si rilegge.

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
    prima, `no` la seconda e la quarta, `payment_link` solo la terza, `["no", "payment_link"]` le ultime tre e
    `["yes", "no", "payment_link"]` tutte e quattro.
13. `online` con `["yes", "yes"]` o con `["sms"]` dà 400 `validation.failed` con `validation.invalid` su `filters`.
14. Con una prenotazione con postazioni e una di soli servizi, `reservationKind` `["spot"]` dà solo la prima,
    `["service"]` solo la seconda e senza il filtro ci sono tutte e due; `["spot", "service"]` o `["bar"]` danno 400
    `validation.failed` con `validation.invalid` su `filters`.
15. Con due prenotazioni, una di totale 200 con 100 pagati e una senza incassi, `bulk-delete` con `isVoucher` `true` e
    `voucherPercentageValue` `15.5` le mette tutte e due nel cestino, crea un voucher da 31 euro solo per la prima e non
    rimborsa niente.
16. `voucherPercentageValue` `0`, `100.5` o `12.345` con `isVoucher` `true`, o `10` con `isVoucher` `false`, dà 400
    `validation.failed` con `validation.invalid` su `voucherPercentageValue`; `isVoucher` `true` insieme a
    `voidReceipts` `true`, o senza `voucherPercentageValue` né `idVoucher`, dà 400 con `validation.invalid` su
    `isVoucher`. In tutti i casi nessuna prenotazione va nel cestino.
17. Una prenotazione con un link di pagamento `Pending` e uno `Paid`, messa nel cestino con `bulk-delete`, ha il primo
    `Canceled` e il secondo `Paid`; il link annullato non si può più pagare.
18. Con tre prenotazioni, una senza incassi, una di totale 200 con 100 pagati e una pagata tutta, `paymentStatus`
    `["unpaid"]` dà solo la prima, `["unpaid", "partial"]` le prime due e `["unpaid", "partial", "paid"]` tutte e
    tre, come senza il filtro; `["paid", "paid"]` o `["late"]` danno 400 `validation.failed` con `validation.invalid`
    su `filters`.
19. Con una prenotazione stagionale e una giornaliera, `seasonalBooking` `["yes"]` dà solo la prima e `["no"]` solo la
    seconda; `["yes", "no"]` dà 400 `validation.failed` con `validation.invalid` su `filters`.
20. Con una prenotazione con un codice di Sconti e voucher digitato, una con uno sconto entrato da solo e una con il
    prezzo voucher di un hotel convenzionato, `voucherBooking` `["yes"]` dà solo la prima e `["no"]` le altre due.
21. Con due prenotazioni convenzionate con due hotel diversi e una senza convenzione, `idAffiliatedHotel` con l'id del
    primo hotel dà solo la sua prenotazione, con tutti e due gli id le prime due; un id che non è un UUID dà 400
    `validation.failed` con `validation.invalid` su `filters`, un UUID sconosciuto nessuna riga.
22. Con una prenotazione nel gruppo "Famiglia Bianchi", una in "Hotel 5 Stelle" e una senza gruppo, `idGroup` con l'id
    di "Famiglia Bianchi" dà solo la prima, con tutti e due gli id le prime due; tolta la prima dal gruppo, non c'è
    più. `export-booking-list` con gli stessi filtri dà le stesse righe di `booking-list`.
23. Con un token che ha anche `catalog.read` e nello stabilimento lo sconto "PROMO10" senza nome, lo sconto "Estate
    2026" e il voucher "Voucher fedeltà", `discount-combobox` dà i tre `{ id, value }` in ordine di nome
    (`Estate 2026`, `PROMO10`, `Voucher fedeltà`), con gli stessi id e nomi di `voucher-list`; uno non attivo c'è, uno
    eliminato o di un altro stabilimento non c'è mai, e senza sconti né voucher la risposta è `[]`.
24. Con un token senza `catalog.read` `discount-combobox` dà 403 `auth.forbidden`, senza token valido 401
    `auth.unauthenticated`.
25. Con due prenotazioni, una di totale 200 con 100 pagati e una senza incassi, `bulk-delete` con `isVoucher` `true` e
    l'`id` di uno sconto di `discount-combobox` in `idVoucher` le mette tutte e due nel cestino e non rimborsa niente;
    lo sconto, letto con `GET /api/catalog/discounts/{id}`, è identico a prima.
26. `idVoucher` che non è un UUID, insieme a `voucherPercentageValue` `10` o con `isVoucher` `false`, dà 400
    `validation.failed` con `validation.invalid` su `idVoucher`; un UUID sconosciuto, di uno sconto eliminato o di un
    altro stabilimento dà 404 `pricing.discount_not_found`. In tutti e due i casi nessuna prenotazione va nel cestino.
27. Con una prenotazione di totale 200 con 100 pagati, `bulk-delete` con `voidReceipts` `true` e `isVoucher` `false`
    rimborsa i 100 e annulla gli scontrini, come oggi `refund` e `voidReceipts` `true` insieme; con un token senza
    `payments.refund` dà 403 `booking.refund_forbidden`.
