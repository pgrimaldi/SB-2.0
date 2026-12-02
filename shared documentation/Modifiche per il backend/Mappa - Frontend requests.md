# Mappa - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Mappa** del gestionale funzioni come la vuole il frontend. Il
documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con richiesta, risposta,
regole ed errori attesi.

La pagina è `/beachmap`, la prima voce del menu e quella dove si arriva dopo l'accesso. Mostra la mappa impostata in
Configurazione (`GET /api/catalog/map`) con le prenotazioni del giorno (`GET /api/booking/map?date=`): su ogni
postazione prenotata, al posto dell'icona, un piccolo riquadro con il numero della postazione, il nome del cliente e le
date dal-al della prenotazione su quella postazione.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/booking/map` | Due campi in più in ogni elemento di `occupants`, `from` e `to`: il primo e l'ultimo giorno della postazione nella prenotazione (o nella riserva) |

Nessuna rotta nuova, nessuna colonna nuova: le date ci sono già in `booking.booking_lines` e nelle riserve.

## Scelte che l'agente chiede allo sviluppatore

Nessuna: il contratto della sezione 1 è fisso e i dati esistono già. Se lo sviluppatore preferisce nomi diversi da
`from` e `to`, l'agente glielo chiede prima di scrivere codice e il frontend si allinea.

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

## API esistenti usate così come sono

- `GET /api/catalog/map`: la mappa (reticolo, postazioni con il loro numero `label`, icone, sfondo), letta insieme a
  `GET /api/booking/map` a ogni ingresso nella pagina.

## Cosa fa il frontend

- A ogni ingresso legge `GET /api/catalog/map` e `GET /api/booking/map?date=` con il giorno di oggi, insieme.
- Mostra la mattina dalle 00:00 alle 13:59 e il pomeriggio dalle 14:00 alle 23:59 (ora del browser). Una postazione con
  una prenotazione (`kind` `reservation`) di giornata intera o di quella mezza giornata mostra, al posto della sua
  icona, un riquadro con tre righe: il numero della postazione (`label` di `GET /api/catalog/map`, centrato), il nome
  del cliente (`customerName`) e le date `from` - `to`, giorno e mese come si usano nella lingua scelta (in italiano
  `01/07 - 31/07`). Le postazioni con una prenotazione solo dell'altra mezza giornata, le riserve (`hold`) e le aree
  mostrano l'icona "libera".
- Finché `from` e `to` non ci sono, la riga delle date resta vuota.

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
