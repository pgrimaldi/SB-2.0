# Mappa - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Mappa** del gestionale funzioni come la vuole il frontend. Il
documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con richiesta, risposta,
regole ed errori attesi.

La pagina è `/beachmap`, la prima voce del menu e quella dove si arriva dopo l'accesso. Mostra la mappa impostata in
Configurazione (`GET /api/catalog/map`) con le prenotazioni del giorno (`GET /api/booking/map?date=`): su ogni
postazione prenotata, al posto dell'icona, un piccolo riquadro con il numero della postazione, il nome del cliente e le
date dal-al della prenotazione su quella postazione. Il clic su una postazione prenotata apre accanto alla mappa il
pannello della prenotazione, che sotto le note mostra chi le ha modificate per ultimo e quando. Il pannello è **solo da consultare**: non modifica la prenotazione, che si apre completa
(e si modifica) con il suo bottone "Apri prenotazione". Per questo al frontend bastano i dati del momento in cui ha letto
la mappa: vuole che con la lettura della mappa arrivino anche tutti i dati del pannello, così il pannello si apre senza
altre chiamate e la mappa con i suoi pannelli potrà funzionare anche senza rete (il frontend terrà la risposta nel
browser).

Le due letture della pagina si collegano con l'id della postazione: `spotId` di `occupants` è l'`id` di `spots` di
`GET /api/catalog/map` (il `public_id` di `catalog.map_spots`: `MapProjection.cs:91-92` in Catalog,
`BookingLineConfiguration.cs:49-51` in Booking). Il frontend le chiama insieme e le collega da sé: nessuna delle due deve
contenere l'altra.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/booking/map` | Due campi in più in ogni elemento di `occupants`, `from` e `to`: il primo e l'ultimo giorno della postazione nella prenotazione (o nella riserva) |
| 2 | GET | `/api/booking/reservations/{id}` | Un campo in più, `noteUpdatedByName`: il nome dell'utente che ha modificato le note per ultimo |
| 3 | GET | `/api/booking/map` (scelta consigliata) oppure la nuova `/api/booking/map/reservations` | Il dettaglio breve di ogni prenotazione del giorno (`reservations`), con tutti i dati del pannello della prenotazione |
| 4 | GET | `/api/booking/map` | Un giorno, come oggi, oppure un intervallo dal-al (`date` e il nuovo `to`), con le prenotazioni di tutti quei giorni |
| 5 | GET | `/api/booking/map` | Un campo in più in ogni elemento di `occupants`, `channel`: se la prenotazione è online o del gestionale |

Nessuna colonna nuova: le date ci sono già in `booking.booking_lines` e nelle riserve, il nome dell'utente nel suo
account (lo stesso nome che il registro mostra come `actorName`), i dati del pannello nelle prenotazioni e il nome delle
convenzioni in `catalog.agreement_partners`, il canale nella colonna `booking_channel` delle prenotazioni. Una rotta
nuova solo se lo sviluppatore sceglie la strada B della
sezione 3.

## Scelte che l'agente chiede allo sviluppatore

- I contratti delle sezioni 1, 2 e 5 sono fissi e i dati esistono già. Se lo sviluppatore preferisce nomi diversi da
  `from`, `to`, `noteUpdatedByName` e `channel`, l'agente glielo chiede prima di scrivere codice e il frontend si
  allinea.
- Sezione 2: come leggere il nome dell'account (per esempio con `IUserDirectory`, che Booking usa già) lo decide lo
  sviluppatore backend: l'agente glielo chiede prima di scrivere codice. Il valore invece è fisso (vedi sezione 2).
- Sezione 3: **dove** mandare il dettaglio breve lo decide lo sviluppatore backend, e l'agente glielo chiede prima di
  scrivere codice: **A**, un campo `reservations` in più nella risposta di `GET /api/booking/map` (quella che il
  frontend preferisce: una sola chiamata per mappa e pannelli), oppure **B**, una nuova
  `GET /api/booking/map/reservations?date=` che il frontend chiama insieme a `GET /api/booking/map`. Il contenuto è lo
  stesso nelle due strade ed è fisso (vedi sezione 3).
- Sezione 3: come leggere i dati (in blocco per tutte le prenotazioni del giorno o in altro modo) e come avere il nome
  delle convenzioni da Catalog lo decide lo sviluppatore backend: l'agente glielo chiede prima di scrivere codice.
- Sezione 4: il giorno singolo e l'intervallo dal-al sono tutti e due necessari e il contratto è fisso. Il numero
  massimo di giorni dell'intervallo lo decide lo sviluppatore backend (il frontend propone i 62 del planner) e come
  leggere i dati dei giorni (in blocco o un giorno alla volta): l'agente glielo chiede prima di scrivere codice, e il
  frontend si allinea al massimo scelto.

## Come è oggi

- `GET /api/booking/map` (`Module.Booking/Endpoints/Endpoints.cs:368-370`) vuole il permesso `BookingsRead`
  (`bookings.read`) e il parametro facoltativo `date` (`DateOnly`, oggi se manca). Risponde con
  `MapService.DayAsync` (`Application/Services/MapService.cs:46-76`) un `MapDayDto(Date, Occupants, Released)`
  (`Application/Dtos/ReservationDtos.cs:134`).
- Ogni elemento di `occupants` è un `MapOccupantDto` (`ReservationDtos.cs:128-131`): postazione, mezza giornata, tipo
  (`reservation` o `hold`), id, numero e cliente della prenotazione, pagamento, stagionale, `isFirstDay`, `isLastDay`,
  check-in, check-out, ingresso, posti e note. Le date della postazione non ci sono: solo se quel giorno è il primo
  (`isFirstDay`) o l'ultimo (`isLastDay`).
- Le date ci sono già dove `DayAsync` legge i dati: per le prenotazioni `BookingLine.StartDate` e `EndDate`
  (`Domain/Entities/BookingLine.cs:29-30`), che `DayAsync` usa per `isFirstDay` e `isLastDay` (`MapService.cs:64`); per
  le riserve `SpotHold.StartDate` e `EndDate` (`Domain/Entities/SpotHold.cs:19-20`), usate allo stesso modo
  (`MapService.cs:71`).
- Il planner (`GET /api/booking/planner`) dà già le stesse date con i nomi `From` e `To` (`PlannerLineDto` e
  `PlannerHoldDto`, `ReservationDtos.cs:136-140`), ma vuole un intervallo e un'altra chiamata: la mappa ne fa una sola.
- `GET /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:266-273`) vuole il permesso
  `BookingsRead` (`bookings.read`) e risponde con `ReservationService.GetAsync` (`ReservationService.cs:175-180`) un
  `ReservationDto` (`ReservationDtos.cs:105-111`), costruito da `ToDtoAsync` (`ReservationService.cs:516`); lo stesso
  `ReservationDto` è la risposta anche delle altre API delle prenotazioni (creazione, salvataggio, spostamento...).
- Delle note il `ReservationDto` ha il testo (`Note`), quando sono state cambiate l'ultima volta (`NoteUpdatedAt`) e
  l'id dell'utente che le ha cambiate (`NoteUpdatedBy`, `ReservationDtos.cs:107-108`), presi da `Reservation.Note`,
  `NoteUpdatedAt` e `NoteUpdatedByUserId` (`Domain/Entities/Reservation.cs:35-37`, `ReservationService.cs:554`). Li
  scrive `Reservation.SetNote` solo quando il testo cambia (`Reservation.cs:240-252`), con l'utente del token
  (`ReservationService.cs:84` e `119`). La colonna `note_updated_by_user_id` contiene il `public_id` di
  `identity.access_users` (`Infrastructure/Configurations/ReservationConfiguration.cs:209-211`). Il nome dell'utente non
  c'è.
- Il nome di un account per gli altri moduli lo dà `IUserDirectory.FindAsync` (`Shared/Contracts/Identity/IUserDirectory.cs:15-18`):
  `UserSummary.DisplayName`, cioè nome e cognome (`Account.FullName`), altrimenti lo username, altrimenti l'email
  (`Module.Identity/Application/Services/UserDirectory.cs:30-34`); `null` se l'account non esiste o è stato cancellato.
  È il nome che il registro salva come `actorName` (`Shared/Contracts/Audit/AuditTrail.cs:35-37`). In Booking lo usano
  già `TrashService` e `SpotDirectory` (`TrashService.cs:29`, `BookingSupport.cs:96`); `ReservationService` oggi non lo
  riceve.
- `MapService.DayAsync` legge le righe del giorno con la loro prenotazione (`ListLinesAsync`, `MapService.cs:51`) e per
  ognuna dà in `occupants` solo i campi di `MapOccupantDto` (`MapService.cs:61-66`): niente righe delle altre postazioni,
  pacchetti, articoli aggiunti, servizi, importi (tranne `balanceDue`), note, icone o gruppo. Il pannello li
  prende da `ReservationDto`, che `ToDtoAsync` costruisce una prenotazione alla volta (`ReservationService.cs:516-562`):
  righe non eliminate in ordine di `StartDate` e poi di numero della postazione, con pacchetto, prezzo e articoli
  aggiunti (`ReservationService.cs:522-538`); servizi non eliminati in ordine di giorno, con `kind`
  `automatic_price` per le righe che non sono servizi di Catalog (`ServicesOfAsync`, `ReservationService.cs:495-508`);
  importi e prezzi solo con `BookingsAmounts` (`_scope.CanSeeAmounts`, `BookingSupport.cs:43`); gruppo da
  `GroupsOfAsync`, che accetta più prenotazioni insieme (`Application/Abstractions/IBookingRepositories.cs:190`).
- `MapService.DayAsync` legge un giorno solo (`MapService.cs:48`): le righe e le riserve li prende con
  `ListLinesAsync` e `ListActiveAsync` passando lo stesso giorno come inizio e fine (`MapService.cs:51` e `68`), metodi
  che accettano già un intervallo (`IBookingRepositories.cs:69` e `208`) e che il planner usa con `from` e `to`
  (`MapService.cs:85` e `87`). Le giornate liberate da un check-out anticipato (`MapService.cs:54-56`), gli ingressi
  (`ListEntrancesAsync`, `MapService.cs:58`, `IBookingRepositories.cs:79`) e le offerte di rivendita di `released`
  (`ListOnDayAsync`, `MapService.cs:72`, `IBookingRepositories.cs:239`, una per giorno: `OfferDate`,
  `ResaleRepository.cs:39-40`) sono letti per quel giorno. `MapReleasedDto` non ha la data (`OperationDtos.cs:146`).
- `GET /api/booking/planner` (`Endpoints.cs:372-375`) vuole `from` e `to` e risponde 422 `validation.out_of_range`
  con `maxDays` quando `to` è prima di `from` o l'intervallo supera 62 giorni (`MapService.cs:81-82`,
  `BookingRules.MaxPlannerDays`, `Application/Validators/ReservationValidators.cs:16`;
  `Shared/Contracts/Errors/ValidationErrorCodes.cs:17`).
- La convenzione di una riga è solo un id: `BookingAgreementLine.AgreementPartnerId`
  (`Domain/Entities/BookingAgreementLine.cs:16`), il `public_id` di `catalog.agreement_partners`
  (`Infrastructure/Configurations/BookingAgreementLineConfiguration.cs:40-43`); `ToDtoAsync` dà quello della prima
  convenzione della riga (`ReservationService.cs:529`). Il nome sta in Catalog, `AgreementPartner.Name`
  (`Module.Catalog/Domain/Entities/AgreementPartner.cs:15`); i contratti che Booking ha verso Catalog
  (`Shared/Contracts/Catalog/IBookingCatalog.cs`) non lo danno: per questo la sezione 3 lo chiede in ogni riga
  (`agreementPartnerName`).

## 1. GET `/api/booking/map`: campi `from` e `to`

### Cosa ci serve

- Ogni elemento di `occupants` ha due campi in più, **`from`** e **`to`** (date `DateOnly`, in JSON `"AAAA-MM-GG"`
  come `date` della risposta, mai `null`), dopo `dayPart`. In C# per esempio
  `MapOccupantDto(Guid SpotId, string DayPart, DateOnly From, DateOnly To, string Kind, ...)`, gli altri campi come oggi.
- Per una prenotazione (`kind` `reservation`) sono `StartDate` e `EndDate` della riga di quella postazione
  (`BookingLine`), non le date dell'intero soggiorno (`Reservation.StayFrom` e `StayTo`): se la prenotazione ha più
  postazioni con date diverse, ognuna ha le sue.
- Per una riserva (`kind` `hold`) sono `StartDate` e `EndDate` della riserva (`SpotHold`).
- Il giorno della mappa è sempre compreso: `from` ≤ `date` ≤ `to`. `isFirstDay` è vero esattamente quando
  `from` = `date`, `isLastDay` quando `to` = `date`, come oggi.
- Tutto il resto **resta com'è**: rotta, metodo, parametro `date`, permesso `bookings.read`, gli altri campi con gli
  stessi valori (`balanceDue` solo con `bookings.amounts`), `released`, risposta 200. Senza token valido 401
  `auth.unauthenticated`, senza `bookings.read` 403 `auth.forbidden`, come oggi.

```json
{
  "date": "2026-07-15",
  "occupants": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "dayPart": "full_day",
      "from": "2026-07-01",
      "to": "2026-07-31",
      "kind": "reservation",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
      "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
      "holdId": null,
      "bookingNumber": "LDM-0042",
      "customerName": "Giulia Ferri",
      "paymentStatus": "partial",
      "balanceDue": 45,
      "isSeasonal": false,
      "isFirstDay": false,
      "isLastDay": false,
      "isCheckedIn": true,
      "isCheckedOut": false,
      "enteredToday": true,
      "seats": 1,
      "hasNote": false
    },
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01",
      "dayPart": "morning",
      "from": "2026-07-15",
      "to": "2026-07-15",
      "kind": "hold",
      "reservationId": null,
      "lineId": null,
      "holdId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5c01",
      "bookingNumber": null,
      "customerName": null,
      "paymentStatus": null,
      "balanceDue": null,
      "isSeasonal": false,
      "isFirstDay": true,
      "isLastDay": true,
      "isCheckedIn": false,
      "isCheckedOut": false,
      "enteredToday": false,
      "seats": 1,
      "hasNote": false
    }
  ],
  "released": []
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `from` | string (`AAAA-MM-GG`) | **Nuovo.** Primo giorno della postazione nella prenotazione (`BookingLine.StartDate`) o nella riserva (`SpotHold.StartDate`) |
| `to` | string (`AAAA-MM-GG`) | **Nuovo.** Ultimo giorno della postazione nella prenotazione (`BookingLine.EndDate`) o nella riserva (`SpotHold.EndDate`) |

## 2. GET `/api/booking/reservations/{id}`: campo `noteUpdatedByName`

### Cosa ci serve

- Il `ReservationDto` ha un campo in più, **`noteUpdatedByName`** (`string`, `null` ammesso), subito dopo
  `noteUpdatedBy`. In C# per esempio `ReservationDto(..., string? Note, DateTime? NoteUpdatedAt, Guid? NoteUpdatedBy,
  string? NoteUpdatedByName, IReadOnlyList<string> CustomerTags, ...)`, gli altri campi come oggi.
- Il valore è il `DisplayName` che `IUserDirectory.FindAsync` dà per `NoteUpdatedByUserId`, letto al momento della
  risposta: nome e cognome dell'account, altrimenti lo username, altrimenti l'email, come `actorName` del registro.
- È `null` quando `noteUpdatedBy` è `null` (le note non sono mai state cambiate da un utente) e quando l'account non
  esiste più (`FindAsync` dà `null`).
- Il campo c'è in **tutte** le risposte che danno un `ReservationDto`, con lo stesso valore, e nel dettaglio breve della
  sezione 3: il pannello della Mappa lo prende da lì.
- Tutto il resto **resta com'è**: rotte, metodi, permessi, gli altri campi con gli stessi valori (`noteUpdatedBy`
  compreso), header `ETag`, risposte e codici di errore (404 `booking.reservation_not_found`, 403 `auth.forbidden`, 403
  `booking.property_required`, 401 `auth.unauthenticated`).

Estratto della risposta di `GET /api/booking/reservations/{id}` (i campi che non compaiono restano come oggi):

```json
{
  "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
  "bookingNumber": "LDM-0042",
  "note": "Cliente abituale: preferisce la prima fila.",
  "noteUpdatedAt": "2026-06-02T13:30:00Z",
  "noteUpdatedBy": "3f2a9c1e-7b4d-4e8a-9c6f-0a1b2c3d4e5f",
  "noteUpdatedByName": "Luca Verdi",
  "customerTags": ["pets"],
  "version": 3
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `noteUpdatedByName` | string \| null | **Nuovo.** Nome dell'utente che ha modificato le note per ultimo (`DisplayName` di `IUserDirectory.FindAsync` per `NoteUpdatedByUserId`); `null` senza utente o se l'account non esiste più |

## 3. Il dettaglio breve delle prenotazioni con la lettura della mappa

### Cosa ci serve

Con la lettura della mappa di un giorno arriva anche, per ogni prenotazione che occupa una postazione quel giorno, il suo
**dettaglio breve**: tutti e soli i dati che il pannello della prenotazione mostra, più gli id che servono ai suoi
bottoni (prenotazione, cliente, righe). Il frontend apre così il pannello senza altre chiamate (né
`GET /api/booking/reservations/{id}` né la tendina delle convenzioni) e potrà tenere la risposta nel browser per mostrare
mappa e pannelli anche senza rete. Il pannello non modifica la prenotazione: niente versione, niente dati che servono
solo a salvarla.

**Dove** (lo decide lo sviluppatore, vedi "Scelte che l'agente chiede allo sviluppatore"):

- **A (consigliata dal frontend)**: `GET /api/booking/map` ha un campo in più, **`reservations`**, dopo `released`:
  `MapDayDto(DateOnly Date, IReadOnlyList<MapOccupantDto> Occupants, IReadOnlyList<MapReleasedDto> Released,
  IReadOnlyList<MapReservationDto> Reservations)`. Tutto il resto della risposta resta com'è.
- **B**: una nuova `GET /api/booking/map/reservations?date=AAAA-MM-GG`, nel gruppo `/map` che il backend ha già
  (`Endpoints.cs:226`), che risponde con il solo elenco (`IReadOnlyList<MapReservationDto>`). Ha lo stesso parametro
  `date` (facoltativo, oggi se manca), lo stesso permesso `bookings.read`, gli stessi errori e lo stesso stabilimento dal
  token di `GET /api/booking/map`, e per lo stesso giorno dà le stesse prenotazioni che `occupants` nomina.

**Quali prenotazioni**: una voce per ogni prenotazione nominata da almeno un elemento di `occupants` con `kind`
`reservation` (`reservationId`) nella risposta di quel giorno, di qualunque mezza giornata, una volta sola anche se
occupa più postazioni. Nessuna voce per le riserve (`hold`) e per le prenotazioni che non compaiono in `occupants`. Se
`occupants` non ha prenotazioni, `reservations` è un elenco vuoto, mai `null`.

**Cosa contiene** `MapReservationDto`: gli stessi campi, con gli stessi nomi, tipi e valori, del `ReservationDto` della
stessa prenotazione (`GET /api/booking/reservations/{id}`), ma solo questi; in più `agreementPartnerName` in ogni riga.

| Campo | Tipo | Valore |
|---|---|---|
| `id` | string (UUID) | `ReservationDto.Id`: il `reservationId` di `occupants` |
| `customer` | oggetto \| null | `id` e `fullName` di `ReservationDto.Customer`; `null` come in `ReservationDto` |
| `paymentStatus` | string | `paid`, `partial` o `unpaid`, come `ReservationDto.PaymentStatus` |
| `amounts` | oggetto \| null | `total`, `deposit` e `balanceDue` di `ReservationDto.Amounts`; `null` senza `bookings.amounts`, come oggi |
| `note` | string \| null | `ReservationDto.Note` |
| `noteUpdatedAt` | string (data e ora UTC) \| null | `ReservationDto.NoteUpdatedAt` |
| `noteUpdatedByName` | string \| null | Come nella sezione 2 |
| `customerTags` | string[] | `ReservationDto.CustomerTags`, anche vuoto |
| `lines` | oggetto[] | **Tutte** le righe di `ReservationDto.Lines`, anche quelle di altre postazioni o di altri giorni, nello stesso ordine, ognuna con i campi qui sotto |
| `services` | oggetto[] | **Tutti** i servizi di `ReservationDto.Services`, nello stesso ordine, ognuno con i campi qui sotto; anche vuoto |
| `group` | oggetto \| null | `id`, `name` e `reservationCount` di `ReservationDto.Group`; `null` se la prenotazione non è in un gruppo |

Campi di ogni riga (`lines`):

| Campo | Tipo | Valore |
|---|---|---|
| `id` | string (UUID) | `ReservationLineDto.Id`: il `lineId` di `occupants` |
| `spotId` | string (UUID) \| null | `ReservationLineDto.SpotId` |
| `spotLabel` | string \| null | `ReservationLineDto.SpotLabel` |
| `sectorName` | string \| null | `ReservationLineDto.SectorName` |
| `from` | string (`AAAA-MM-GG`) | `ReservationLineDto.From` |
| `to` | string (`AAAA-MM-GG`) | `ReservationLineDto.To` |
| `packageName` | string \| null | `ReservationLineDto.PackageName` |
| `amount` | number \| null | `ReservationLineDto.Amount` (`null` senza `bookings.amounts`, come oggi) |
| `agreementPartnerId` | string (UUID) \| null | `ReservationLineDto.AgreementPartnerId` |
| `agreementPartnerName` | string \| null | **Nuovo.** `Name` della struttura convenzionata con quell'id in `catalog.agreement_partners`, anche se nel frattempo è stata eliminata; `null` solo quando `agreementPartnerId` è `null` |
| `additionals` | oggetto[] | `name`, `quantity` e `amount` di ogni voce di `ReservationLineDto.Additionals`, nello stesso ordine; `amount` `null` senza `bookings.amounts`, come oggi; anche vuoto |

Campi di ogni servizio (`services`): `id`, `kind` (`bar`, `normal`, `hourly` o `automatic_price`), `name`, `quantity`,
`date` (`AAAA-MM-GG` o `null`), `slotStart` e `slotEnd` (`HH:mm:ss` o `null`) e `amount` (`null` senza
`bookings.amounts`), con i valori di `ReservationServiceDto`.

Regole:

- I dati sono quelli del momento della risposta, uguali a quelli che `GET /api/booking/reservations/{id}` darebbe nello
  stesso istante per la stessa prenotazione (con lo stesso utente e gli stessi permessi).
- Permesso: `bookings.read`, come `GET /api/booking/map`; gli importi solo con anche `bookings.amounts`, come oggi.
  L'affiliato vede solo le prenotazioni delle postazioni che vede, come per `occupants`.
- Strada A: tutto il resto di `GET /api/booking/map` resta com'è (rotta, metodo, parametro `date`, permesso, gli altri
  campi con gli stessi valori, errori: 401 `auth.unauthenticated` senza token valido, 403 `auth.forbidden` senza
  `bookings.read`).
- `GET /api/booking/reservations/{id}` resta com'è (con il campo della sezione 2): il pannello non la
  chiama; la prenotazione completa la legge la pagina che si apre con "Apri prenotazione".

Esempio con la strada A (con la strada B la risposta è il solo elenco `reservations`):

```json
{
  "date": "2026-07-15",
  "occupants": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "dayPart": "full_day",
      "from": "2026-07-01",
      "to": "2026-07-31",
      "kind": "reservation",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
      "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
      "holdId": null,
      "bookingNumber": "LDM-0042",
      "customerName": "Giulia Ferri",
      "paymentStatus": "partial",
      "balanceDue": 45,
      "isSeasonal": false,
      "isFirstDay": false,
      "isLastDay": false,
      "isCheckedIn": true,
      "isCheckedOut": false,
      "enteredToday": true,
      "seats": 1,
      "hasNote": true
    }
  ],
  "released": [],
  "reservations": [
    {
      "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
      "customer": { "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f6c00", "fullName": "Giulia Ferri" },
      "paymentStatus": "partial",
      "amounts": { "total": 221.1, "deposit": 176.1, "balanceDue": 45 },
      "note": "Cliente abituale: preferisce la prima fila.",
      "noteUpdatedAt": "2026-07-10T13:30:00Z",
      "noteUpdatedByName": "Luca Verdi",
      "customerTags": ["pets", "arrow_up"],
      "lines": [
        {
          "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
          "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
          "spotLabel": "91",
          "sectorName": "Fila 4",
          "from": "2026-07-01",
          "to": "2026-07-31",
          "packageName": "Ombrellone e 2 lettini",
          "amount": 120,
          "agreementPartnerId": null,
          "agreementPartnerName": null,
          "additionals": [{ "name": "sdraio", "quantity": 1, "amount": 40 }]
        },
        {
          "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5f00",
          "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
          "spotLabel": "91",
          "sectorName": "Fila 4",
          "from": "2026-08-07",
          "to": "2026-08-09",
          "packageName": "Ombrellone e 2 lettini",
          "amount": 45,
          "agreementPartnerId": "4b8e1f30-2a6d-4c9e-9f1a-7e3d2c1b0a90",
          "agreementPartnerName": "Hotel Miramare",
          "additionals": []
        }
      ],
      "services": [
        { "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d00", "kind": "bar", "name": "caffè", "quantity": 1, "date": "2026-07-01", "slotStart": null, "slotEnd": null, "amount": 1.1 },
        { "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d01", "kind": "hourly", "name": "Pedalò", "quantity": 1, "date": "2026-07-31", "slotStart": "14:00:00", "slotEnd": "15:00:00", "amount": 15 }
      ],
      "group": { "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5e00", "name": "Prenotazioni estate Giulia Ferri", "reservationCount": 3 }
    }
  ]
}
```

## 4. GET `/api/booking/map`: un giorno o un intervallo dal-al

### Cosa ci serve

L'header della Mappa ha la scelta dei giorni dal-al. Oggi il frontend tiene dal e al sempre uguali e chiede un giorno
solo, come adesso. `GET /api/booking/map` deve accettare **due date**, dal e al: un giorno solo, come oggi, oppure un
intervallo, e in quel caso rispondere con le prenotazioni di **tutti** i giorni dell'intervallo. Il frontend mostrerà
per ogni postazione la prima prenotazione dell'intervallo (vedi "Cosa fa il frontend"): la sceglie lui, il backend
manda tutte quelle dei giorni chiesti.

Richiesta:

- `date` resta com'è: il primo giorno (`AAAA-MM-GG`, facoltativo, oggi se manca).
- **`to`**, nuovo e facoltativo: l'ultimo giorno (`AAAA-MM-GG`). Senza `to`, o con `to` uguale a `date`, la richiesta
  è di un giorno solo.
- Con `to` prima di `date`, o con più giorni del massimo (il frontend propone 62, come il planner): 422
  `validation.out_of_range` con `maxDays`, come `GET /api/booking/planner`. Il frontend non manda mai un intervallo
  così: lo controlla prima.

Risposta (lo stesso `MapDayDto`, con le sezioni 1 e 3):

- Un giorno solo: **identica a oggi** (con i campi delle sezioni 1 e 3), più il campo `to` uguale a `date`.
- **`to`**, nuovo campo dopo `date`: l'ultimo giorno della richiesta (uguale a `date` per un giorno solo).
- `occupants`: ogni riga di prenotazione (`kind` `reservation`) e ogni riserva (`kind` `hold`) che occupa una
  postazione in almeno un giorno dell'intervallo, **una volta sola** anche se occupa più giorni; `from` e `to` (sezione
  1) dicono i suoi giorni, anche prima di `date` o dopo `to`. Una riga liberata da un check-out anticipato non conta nei
  giorni liberati: compare se occupa la postazione in almeno un giorno dell'intervallo non liberato.
- I campi di un giorno valgono per l'intervallo: `isFirstDay` è vero quando `from` è un giorno dell'intervallo,
  `isLastDay` quando lo è `to`, `enteredToday` quando c'è un ingresso in almeno un giorno dell'intervallo. Con un giorno
  solo sono gli stessi valori di oggi.
- `released`: le offerte di rivendita di tutti i giorni dell'intervallo. Ogni elemento ha un campo nuovo, **`date`**
  (`AAAA-MM-GG`, il giorno dell'offerta, `OfferDate`), dopo `spotId`: con un giorno solo è uguale a `date` della
  risposta.
- `reservations` (sezione 3, strada A; con la strada B la sua API accetta lo stesso `to`): una voce per ogni
  prenotazione nominata in `occupants`, come nella sezione 3.
- Tutto il resto **resta com'è**: rotta, metodo, permesso `bookings.read`, stabilimento dal token, l'affiliato vede
  solo le sue postazioni, `balanceDue` e gli importi solo con `bookings.amounts`. Senza token valido 401
  `auth.unauthenticated`, senza `bookings.read` 403 `auth.forbidden`.

Esempio: `GET /api/booking/map?date=2026-07-15&to=2026-07-16` (i campi della sezione 3 sono omessi):

```json
{
  "date": "2026-07-15",
  "to": "2026-07-16",
  "occupants": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "dayPart": "full_day",
      "from": "2026-07-01",
      "to": "2026-07-15",
      "kind": "reservation",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
      "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
      "holdId": null,
      "bookingNumber": "LDM-0042",
      "customerName": "Giulia Ferri",
      "paymentStatus": "partial",
      "balanceDue": 45,
      "isSeasonal": false,
      "isFirstDay": false,
      "isLastDay": true,
      "isCheckedIn": true,
      "isCheckedOut": false,
      "enteredToday": true,
      "seats": 1,
      "hasNote": false
    },
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "dayPart": "full_day",
      "from": "2026-07-16",
      "to": "2026-07-20",
      "kind": "reservation",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f6a00",
      "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f6b00",
      "holdId": null,
      "bookingNumber": "LDM-0057",
      "customerName": "Marco Neri",
      "paymentStatus": "paid",
      "balanceDue": 0,
      "isSeasonal": false,
      "isFirstDay": true,
      "isLastDay": false,
      "isCheckedIn": false,
      "isCheckedOut": false,
      "enteredToday": false,
      "seats": 1,
      "hasNote": false
    }
  ],
  "released": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e05",
      "date": "2026-07-16",
      "offerId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f7a00",
      "dayPart": "full_day",
      "kind": "absence",
      "state": "available",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f7b00",
      "bookingNumber": "LDM-0031"
    }
  ]
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `to` (richiesta) | string (`AAAA-MM-GG`), facoltativo | **Nuovo.** Ultimo giorno; senza, un giorno solo (`date`) |
| `to` (risposta) | string (`AAAA-MM-GG`) | **Nuovo.** Ultimo giorno della richiesta, uguale a `date` per un giorno solo |
| `released[].date` | string (`AAAA-MM-GG`) | **Nuovo.** Giorno dell'offerta di rivendita (`OfferDate`) |

## 5. GET `/api/booking/map`: campo `channel`

### Cosa ci serve

Il riquadro di una postazione prenotata ha a sinistra una barra che dice il tipo di prenotazione: azzurra se giornaliera
(non stagionale e con tutte le postazioni nello stesso giorno; servizi e tavoli non contano), viola se stagionale
(`isSeasonal`, che `occupants` ha già), e con la metà bassa arancione se la prenotazione è stata fatta online. Per
l'online serve il canale della prenotazione.

- Ogni elemento di `occupants` ha un campo in più, **`channel`** (`string`, `null` ammesso), dopo `isSeasonal`: per una
  prenotazione (`kind` `reservation`) il canale della prenotazione, `Reservation.Channel`
  (`Domain/Entities/Reservation.cs:23`, colonna `booking_channel`, `ReservationConfiguration.cs:55-56`), scritto come
  `channel` di `ReservationDto`: `customer` (online) o `manager` (gestionale) (`ReservationDtos.cs:104-106`,
  `Codes.Of(r.Channel)` in `ReservationService.cs:543`). In C# per esempio
  `MapOccupantDto(..., bool IsSeasonal, string? Channel, bool IsFirstDay, ...)`, gli altri campi come oggi.
- Per una riserva (`kind` `hold`) è `null`.
- `DayAsync` ha già la prenotazione di ogni riga (`l.Reservation`, `MapService.cs:61-66`), da cui prende anche
  `isSeasonal`.
- Tutto il resto **resta com'è**: rotta, metodo, parametro `date`, permesso `bookings.read`, gli altri campi con gli
  stessi valori, risposta 200. Senza token valido 401 `auth.unauthenticated`, senza `bookings.read` 403
  `auth.forbidden`, come oggi. Con le sezioni 1, 3 e 4 il campo c'è allo stesso modo.

Estratto della risposta (i campi che non compaiono restano come oggi):

```json
{
  "date": "2026-07-15",
  "occupants": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "kind": "reservation",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
      "isSeasonal": true,
      "channel": "customer"
    },
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01",
      "kind": "hold",
      "holdId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5c01",
      "isSeasonal": false,
      "channel": null
    }
  ]
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `channel` | string \| null | **Nuovo.** `customer` (prenotazione online) o `manager` (gestionale), come `ReservationDto.Channel`; `null` per le riserve |

## API esistenti usate così come sono

- `GET /api/catalog/map`: la mappa (reticolo, postazioni con il loro numero `label`, icone, sfondo), letta insieme a
  `GET /api/booking/map` a ogni ingresso nella pagina. Le modifiche alla sua risposta chieste nel documento
  `Configurazione Mappa - Frontend requests.md` servono anche qui: la sezione 4 (`code` di ogni elemento spiaggia: la
  Mappa ne prende l'icona e fa riempire la casella a passerelle e prato) e la sezione 7 (`isArea` di ogni postazione: la
  Mappa mostra le aree con le loro icone e non mette il riquadro della prenotazione). Finché mancano, il frontend usa
  l'icona caricata dell'elemento spiaggia e considera area una postazione con `areaSeatCount`. Il controllo di versione
  della sezione 6 alla Mappa non serve: qui la mappa non si modifica.

## Cosa fa il frontend

- A ogni ingresso legge `GET /api/catalog/map` e `GET /api/booking/map?date=` con il giorno mostrato, insieme: oggi la
  prima volta, poi l'ultimo scelto, che resta finché si resta nel gestionale. Poi, a ogni clic su un altro giorno della
  barra dei giorni sopra la mappa (mesi da gennaio a dicembre dell'anno corrente), su "Non oggi", che riporta a oggi, o
  a ogni cambio delle date dal-al dell'header, rilegge solo `GET /api/booking/map?date=` con quel giorno e chiude il
  pannello della prenotazione.
- Le date dal-al dell'header oggi si muovono insieme (cambiarne una cambia anche l'altra): il frontend chiede sempre un
  giorno solo e non manda `to`. Quando la sezione 4 c'è, manderà anche `to` con il giorno "al" e per ogni postazione
  mostrerà la **prima prenotazione** dell'intervallo: fra le prenotazioni (`kind` `reservation`) di `occupants` della
  postazione che contano per la parte del giorno scelta, quella che la occupa per prima nell'intervallo (il `from` più
  vecchio); nello stesso giorno, con la mattina e il pomeriggio di due prenotazioni, quella della mattina, come oggi. Il
  riquadro della postazione ha le date `from` - `to` di quella prenotazione.
- Mostra la parte del giorno scelta in una tendina della pagina: Giornata intera (all'inizio), Mattina o Pomeriggio,
  in base a `dayPart` di `occupants`; la tendina non cambia la chiamata. Con Mattina o Pomeriggio contano le
  prenotazioni (`kind` `reservation`) di giornata intera e quelle di quella mezza giornata; con Giornata intera tutte
  quelle del giorno (con la mattina e il pomeriggio di due prenotazioni, quella della mattina). Una postazione con una di queste prenotazioni mostra, al posto della sua
  icona, un riquadro con tre righe: il numero della postazione (`label` di `GET /api/catalog/map`, centrato, con a sinistra l'icona della nota se `hasNote` è vero e a destra M o P nella lingua scelta se la prenotazione è di mezza giornata, `dayPart` `morning` o `afternoon`), il nome
  del cliente (`customerName`) e le date `from` - `to`, giorno e mese come si usano nella lingua scelta (in italiano
  `01/07 - 31/07`). Le altre postazioni, le riserve (`hold`) e le aree mostrano l'icona "libera".
- Il riquadro ha in alto una barra con il pagamento (`paymentStatus`: verde pagata, gialla pagata in parte, rossa da
  pagare) e a sinistra una barra con il tipo di prenotazione: azzurra se giornaliera (non stagionale e con tutte le
  righe della prenotazione, `lines` della sua voce di `reservations`, nello stesso giorno: una prenotazione di più
  giorni spostata per un giorno su un'altra postazione non è giornaliera; servizi e tavoli non contano), viola se
  stagionale (`isSeasonal`), nessuna per le altre; se `channel` è `customer` la metà bassa è arancione. Finché
  `reservations` manca, giornaliera se `isFirstDay` e `isLastDay` sono veri insieme. Finché `channel` non c'è, niente
  arancione. Se la prenotazione è stagionale anche le date `from` - `to` sono su fondo blu, senza spazi intorno al
  trattino (`01/06-30/09`).
- Se la riga della postazione (`lineId`) in `reservations` ha `agreementPartnerId`, il riquadro ha in basso a sinistra
  l'etichetta "Hotel" (nella lingua scelta). Finché `reservations` manca, l'etichetta non c'è.
- Se `isCheckedIn` è falso, il riquadro ha in basso a destra un pallino rosso.
- Se `isFirstDay` è vero (la prenotazione arriva quel giorno), la data `from` del riquadro ha intorno una cornice
  sottile; se `isLastDay` è vero (parte quel giorno), la stessa cornice va intorno alla data `to`, rossa e
  lampeggiante se `paymentStatus` è `unpaid` o `partial`.
- Finché `from` e `to` non ci sono, la riga delle date resta vuota.
- Il clic su una postazione prenotata apre il pannello della prenotazione senza altre chiamate: prende tutto dal dettaglio
  breve della prenotazione cliccata (la voce di `reservations` con il `reservationId` della postazione, la riga
  `lineId`), con la strada A della sezione 3; il nome della convenzione è `agreementPartnerName` della riga. Finché
  `reservations` manca il clic apre solo il menu delle azioni della postazione, non il pannello. Il frontend potrà
  tenere la risposta nel browser per mostrare mappa e pannelli senza rete.
- Sotto le note, quando `noteUpdatedAt` c'è, il pannello mostra "Ultima modifica: 02/06/2026, ore 15:30, Luca Verdi":
  data e ora di `noteUpdatedAt` nel fuso del browser e `noteUpdatedByName`. Senza `noteUpdatedByName` (se è `null`)
  mostra solo data e ora.
- Il pannello non modifica mai la prenotazione: mostra i dati dell'ultima lettura della mappa. Per vederla completa e
  modificarla c'è "Apri prenotazione", che apre la prenotazione intera (letta in quel momento). La mappa oggi si
  rilegge a ogni ingresso nella pagina, le prenotazioni anche a ogni giorno scelto.

## Verifica

Con un token che ha `bookings.read`:

1. Con una prenotazione di una postazione dal 2026-07-01 al 2026-07-31, `GET /api/booking/map?date=2026-07-15`
   risponde 200 e l'elemento di `occupants` di quella postazione ha `from` `"2026-07-01"` e `to` `"2026-07-31"`.
2. Con una prenotazione di due postazioni, una dal 2026-07-01 al 2026-07-10 e l'altra dal 2026-07-05 al 2026-07-20,
   `GET /api/booking/map?date=2026-07-07` ha per ognuna le date della sua riga.
3. Con `date` uguale a `from` `isFirstDay` è vero, con `date` uguale a `to` `isLastDay` è vero; negli altri giorni
   tutti e due sono falsi.
4. Con una riserva dal 2026-07-15 al 2026-07-16, `GET /api/booking/map?date=2026-07-15` ha `kind` `hold`, `from`
   `"2026-07-15"` e `to` `"2026-07-16"`.
5. Gli altri campi della risposta hanno gli stessi valori di prima della modifica; senza `bookings.read` la risposta è
   403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated`.
6. Un utente con nome "Luca" e cognome "Verdi" cambia le note di una prenotazione: `GET /api/booking/reservations/{id}`
   ha `noteUpdatedBy` uguale al suo id e `noteUpdatedByName` `"Luca Verdi"`.
7. Con un utente senza nome e cognome `noteUpdatedByName` è il suo username o, senza username, la sua email: lo stesso
   valore di `actorName` nelle voci del registro di quell'utente.
8. Una prenotazione con le note mai cambiate da un utente (`noteUpdatedBy` `null`) ha `noteUpdatedByName` `null`; se
   l'account che le ha cambiate non esiste più, `noteUpdatedBy` resta com'è e `noteUpdatedByName` è `null`.
9. Le altre risposte con un `ReservationDto` (per esempio il salvataggio della prenotazione) hanno lo stesso
   `noteUpdatedByName` della lettura; tutti gli altri campi hanno gli stessi valori di prima della modifica.
10. Sezione 3, con un giorno che ha prenotazioni (strada A: `GET /api/booking/map?date=`; strada B:
    `GET /api/booking/map/reservations?date=`): c'è una voce di `reservations` per ogni `reservationId` diverso degli
    elementi di `occupants` con `kind` `reservation`, e nessun'altra; una prenotazione con due postazioni occupate quel
    giorno ha una voce sola.
11. Per ogni voce, confrontata con `GET /api/booking/reservations/{id}` della stessa prenotazione chiamata subito dopo
    con lo stesso utente: tutti i campi della tabella della sezione 3 hanno gli stessi valori, `lines` e `services`
    hanno le stesse voci nello stesso ordine (anche le righe di altri giorni o di altre postazioni).
12. Una riga con una convenzione ha in `agreementPartnerName` il nome della struttura di `catalog.agreement_partners`,
    anche dopo che la struttura è stata eliminata; una riga senza convenzione ha `agreementPartnerId` e
    `agreementPartnerName` `null`.
13. Con un utente senza `bookings.amounts` `amounts` è `null` e `amount` delle righe, degli articoli aggiunti e dei
    servizi è `null`; tutto il resto c'è.
14. Un giorno senza prenotazioni (solo riserve o nessuno) ha `reservations` vuoto (`[]`). Con la strada A gli altri
    campi di `GET /api/booking/map` hanno gli stessi valori di prima della modifica; senza `bookings.read` la risposta
    è 403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated` (strada B: lo stesso per la nuova API).
15. Sezione 4, `GET /api/booking/map?date=2026-07-15` e `GET /api/booking/map?date=2026-07-15&to=2026-07-15` danno la
    stessa risposta di prima della modifica, con in più `to` `"2026-07-15"` e `date` `"2026-07-15"` in ogni elemento di
    `released`.
16. Con una riga dal 2026-07-01 al 2026-07-15 e un'altra della stessa postazione dal 2026-07-16 al 2026-07-20,
    `GET /api/booking/map?date=2026-07-15&to=2026-07-16` ha tutte e due le righe, una volta ciascuna, con le loro `from`
    e `to`; la prima ha `isLastDay` vero, la seconda `isFirstDay` vero. Una riga dal 2026-07-01 al 2026-07-31 compare
    una volta sola.
17. Una riga liberata con un check-out anticipato in tutti i giorni dell'intervallo non compare; liberata solo in uno
    dei due giorni compare.
18. Un'offerta di rivendita del 2026-07-16 compare in `released` con `date` `"2026-07-16"` chiedendo dal 2026-07-15 al
    2026-07-16, e non chiedendo il solo 2026-07-15.
19. `to` prima di `date`, o un intervallo oltre il massimo concordato, risponde 422 `validation.out_of_range` con
    `maxDays`; senza `bookings.read` 403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated`.
20. Sezione 5: una prenotazione creata dal gestionale ha in `occupants` `channel` `"manager"`, una prenotazione fatta
    online `"customer"`; tutte le righe della stessa prenotazione hanno lo stesso `channel`.
21. Una riserva (`kind` `hold`) ha `channel` `null`; gli altri campi di `occupants` hanno gli stessi valori di prima
    della modifica.
