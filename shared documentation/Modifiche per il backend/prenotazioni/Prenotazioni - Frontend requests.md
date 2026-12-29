# Prenotazioni - Frontend requests

Le modifiche che il backend deve ancora fare perché la pagina **Prenotazioni** del gestionale funzioni come la vuole
il frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa fare, con richiesta,
risposta, regole ed errori attesi.

La pagina è `/bookings/reservations`, la prima della sezione Prenotazioni del gestionale, visibile con il permesso
`bookings.list`. È una tabella: per ogni prenotazione dello stabilimento cognome e nome del cliente, primo e ultimo
giorno, stato del pagamento, postazioni, totale e importo da incassare; sopra la tabella il periodo, il bottone Filtri
(un popup con tendine), la ricerca, "Vai al cestino" e i bottoni Esporta e Stampa; su ogni riga il cestino, "Rinnova
prenotazione" e la freccia "Apri prenotazione".

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 4 | POST | `/api/booking/reservations/bulk-delete` | Un campo in più nella risposta, `pendingRefunds`: quanto resta da restituire a mano di ogni prenotazione |
| 5 | POST | `/api/catalog/discounts/discount-combobox` | Senza i voucher dati con le cancellazioni, che non si possono scegliere nemmeno in `idVoucher` di `bulk-delete` |
| 6 | POST | `/api/booking/reservations/booking-list`, `/api/booking/reservations/export-booking-list` | Le prenotazioni annullate: un campo in più nella riga, `reservationStatus`, `balanceDue` `null`, il loro posto negli ordinamenti, il valore `cancelled` del filtro `paymentStatus`, "Annullata" nel file |

## Scelte che l'agente chiede allo sviluppatore

- I nomi delle classi nuove li sceglie lo sviluppatore. Rotte, corpo delle richieste e nomi dei campi della risposta
  sono fissi.
- Per la sezione 6: `ReservationTableFilter` e `FilterTable` servono sia `booking-list` sia `reservation-list`. Come far
  valere solo per `booking-list` il valore `cancelled` del filtro `paymentStatus` e la regola degli altri tre lo decide
  lo sviluppatore; `reservation-list` resta com'è.

L'agente chiede allo sviluppatore anche ogni altra cosa interna al backend che questo documento non fissa.

## 4. POST `/api/booking/reservations/bulk-delete`

### Com'è oggi

- Con `refund` `true` la risposta (`DeleteResultDto`, `Module.Booking/Application/Dtos/ReservationDtos.cs:328-330`) dà
  solo i totali di tutta la richiesta, `refundPendingOnline` e `refundPendingManual`
  (`Module.Booking/Application/Services/TrashService.cs:141-142` e `:184`): annullandone più di una, il gestore non sa a
  quali clienti deve i soldi.
- Il dato c'è già per ogni prenotazione: `ReservationRefundResult`
  (`Shared/Contracts/Payment/IReservationPayments.cs:32`), letto a `TrashService.cs:139`.

### Cosa ci serve

Un campo in più nella risposta, `pendingRefunds`. La richiesta e il resto della risposta non cambiano, compresi i due
totali. `DELETE /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:338-345`), che risponde con lo
stesso `DeleteResultDto`, ha così lo stesso campo.

### Risposta

Per esempio, annullando con il rimborso due prenotazioni, una con 410 € incassati senza un metodo e una con 97,50 €
incassati online che Stripe non ha potuto rimborsare:

```json
{
  "succeeded": ["5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81", "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82"],
  "failed": [],
  "refunded": 0,
  "refundPendingOnline": 97.5,
  "receiptsVoided": 0,
  "receiptsVoidPending": 0,
  "vouchers": [],
  "refundPendingManual": 410,
  "pendingRefunds": [
    { "reservationId": "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81", "amount": 410 },
    { "reservationId": "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82", "amount": 97.5 }
  ]
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `pendingRefunds` | array di oggetti | Nuovo. Una voce per ogni prenotazione di `succeeded` con qualcosa da restituire a mano, nell'ordine di `succeeded`; `[]` se non resta niente o senza `refund`, mai `null` |
| `pendingRefunds[].reservationId` | string (UUID) | La prenotazione |
| `pendingRefunds[].amount` | number | Euro con 2 decimali, maggiore di 0: `PendingOnline` più `PendingManual` di quella prenotazione. La somma delle voci è `refundPendingOnline` più `refundPendingManual` |

### Errori

Quelli di oggi: nessuno in più.

## 5. POST `/api/catalog/discounts/discount-combobox`

### Com'è oggi

La tendina "Voucher e sconti esistenti" del popup del cestino dà gli sconti che un cliente può usare
(`DiscountsService.VoucherComboboxAsync`, `Module.Catalog/Application/Services/DiscountsService.cs:157-166`, con
`DiscountRules.IsUsableAsVoucher`, `Module.Catalog/Domain/Pricing/QuoteRules.cs:81-84`). Fra questi ci sono anche i
voucher dati con una cancellazione (`Discount.IssueForCancellation`, `Module.Catalog/Domain/Entities/Discount.cs:63`):
hanno un codice, sono attivi e hanno un utilizzo rimasto finché il cliente non li usa.

### Cosa ci serve

- Nella tendina ci sono solo gli sconti creati dal gestore, cioè quelli con `IssuedForReservationId` `null`
  (`Discount.cs:33`). Gli altri valgono una volta sola per un cliente, e aumentano a ogni cancellazione.
- Lo stesso per `idVoucher` di `bulk-delete`, che controlla lo sconto con la stessa regola
  (`CancellationVouchers.RequireUsableAsync`, `Module.Catalog/Application/Services/CancellationVouchers.cs:64-72`): il
  voucher di un'altra cancellazione dà 422 `pricing.discount_not_usable`, come gli altri che non si possono dare.
- Il resto della tendina (campi, ordine, permesso) resta com'è, e nella tabella della pagina Sconti e voucher questi
  voucher si vedono come oggi.

### Errori

Quelli di oggi: nessuno in più.

## 6. Prenotazioni annullate in `booking-list` ed `export-booking-list`

### Com'è oggi

- Una prenotazione annullata dal gestore va nel cestino e dalla tabella sparisce. Le altre annullate restano nella
  tabella: `FilterTable` parte da `_db.Reservations`
  (`Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:492-497`), che esclude solo quelle con
  `DeletedAt`. Sono quelle passate da `Reservation.Cancel` (`Module.Booking/Domain/Entities/Reservation.cs:194-205`):
  annullate dal cliente (`Module.Booking/Application/Services/CustomerArea.cs:219`), rifiutate, scadute o non pagate
  (`Module.Booking/Application/Services/OnlineBookingService.cs:329`, `:361`, `:441`, `:458` e `:476`), annullate
  perché la postazione è stata tolta dalla mappa (`Module.Booking/Application/Services/MapResetHandler.cs:50`). Più
  quelle importate già annullate dal vecchio gestionale.
- La riga non lo dice: `BookingListRowDto` (`Module.Booking/Application/Dtos/ReservationDtos.cs:188-190`) ha lo stato
  del pagamento ma non quello della prenotazione, che `reservation-list` ha già in `reservationStatus`
  (`ReservationRowDto`, `ReservationDtos.cs:178-180`).
- Il gestore le vede quindi "In attesa di pagamento", con un importo da incassare: per esempio una prenotazione
  annullata da 1.800 € mai pagata ha `paymentStatus` `unpaid` e `balanceDue` 1800, ed esce così anche nei file di
  "Esporta" e "Stampa".
- Il filtro `paymentStatus` accetta solo `unpaid`, `partial` e `paid` (`PaymentStatuses`,
  `Module.Booking/Domain/BookingCodes.cs:53-60`; `ReservationTableFilters.AreValid`,
  `Module.Booking/Application/Validators/ReservationValidators.cs:461`) e tiene anche le annullate, secondo quanto è
  stato pagato (`ReservationRepository.cs:560-568`). `cancelled` dà 400 `validation.invalid` su `filters`: nel popup
  Filtri la voce "Annullata" di "Stato pagamento" dà l'errore di caricamento della tabella.

### Cosa ci serve

- Le annullate **restano nella tabella** e si riconoscono: la colonna Stato scrive "Annullata" al posto dello stato del
  pagamento e Da incassare resta vuota.
- `reservationStatus`: campo nuovo in ogni riga di `booking-list`, con lo stesso nome e gli stessi valori di
  `reservation-list` (`Codes.Of(r.Status)`, come in `Module.Booking/Application/Services/ReservationService.cs:258`).
- `balanceDue` `null` per le annullate: non c'è niente da incassare. Il totale resta. La riga nasce in
  `BookingListService.Row` (`Module.Booking/Application/Services/BookingListService.cs:118-126`), usata sia dalla
  tabella (`:58`) sia dal file (`:82`).
- `paymentStatus` resta com'è, **anche per le annullate**: dice quanto è stato pagato, e il popup del cestino lo usa per
  proporre il rimborso o il voucher.
- **Filtro** `paymentStatus`: segue quello che si legge nella colonna Stato, così ogni prenotazione ha uno solo dei
  quattro valori. Un'annullata esce solo con il valore nuovo `cancelled`. Con più valori la lista ha le prenotazioni di
  ognuno; senza il filtro, o con tutti e quattro i valori, le ha tutte.

| Valore | Voce della tendina | Prenotazioni |
|---|---|---|
| `unpaid` | In attesa di pagamento | Non annullate, niente pagato e totale maggiore di 0 |
| `partial` | Pagato parzialmente | Non annullate, qualcosa pagato e ancora qualcosa da incassare |
| `paid` | Pagato totalmente | Non annullate, niente da incassare, comprese quelle con totale 0 |
| `cancelled` | Annullata | Annullate (`Status` `Cancelled`), pagate o no |

- La regola del filtro vale solo per `booking-list` ed `export-booking-list`. `reservation-list`, che ha lo stesso
  filtro e la sua colonna con lo stato della prenotazione, resta com'è, e così `GET /api/booking/reservations`: tutte e
  due continuano a rifiutare `cancelled`. Oggi i loro controlli usano lo stesso elenco, `PaymentStatuses.All`
  (`ReservationValidators.cs:29` e `:461`).
- **Ordinamento** per `paymentStatus` (`SortTable`, `ReservationRepository.cs:623-625`): da pagare, in parte, pagate,
  annullate; in ordine decrescente il contrario, con le annullate per prime.
- **Ordinamento** per `balanceDue` (`ReservationRepository.cs:630`): le annullate in fondo in tutte e due le direzioni,
  come i valori mancanti delle altre colonne.
- **File** di `export-booking-list` (`Module.Booking/Infrastructure/Infras/BookingListExportWriter.cs:33-37`): nella
  colonna dello stato del pagamento le annullate hanno "Annullata" nella lingua della richiesta, e Da incassare è una
  cella vuota. Serve un testo nuovo nei sette `Module.Booking/Resources/BookingListExport*.resx`, con le parole della
  tabella:

| Lingua | Testo |
|---|---|
| it | Annullata |
| en | Cancelled |
| fr | Annulée |
| es | Cancelada |
| de | Storniert |
| zh | 已取消 |
| ar | ملغى |

- Il resto non cambia: ricerca, periodo e gli altri filtri trovano le annullate come oggi, e le prenotazioni del cestino
  restano fuori dalla tabella.

### Richiesta

Quella di oggi, con un valore in più per `paymentStatus`:

```json
{
  "page": 1,
  "pageSize": 10,
  "search": null,
  "filters": [{ "field": "paymentStatus", "value": ["unpaid", "cancelled"] }],
  "sortField": "dateFrom",
  "sortDirection": "ascending"
}
```

### Risposta

```json
{
  "total": 2,
  "rows": [
    {
      "idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "customerName": "Mario Rossi",
      "dateFrom": "2026-07-05T00:00:00.000Z",
      "dateTo": "2026-07-12T00:00:00.000Z",
      "paymentStatus": "unpaid",
      "reservationStatus": "confirmed",
      "spotLabels": ["A4", "B4"],
      "total": 200.0,
      "balanceDue": 200.0
    },
    {
      "idBooking": "8a2b4c6d-1e3f-4a5b-9c7d-0e1f2a3b4c5d",
      "customerName": "Sara Neri",
      "dateFrom": "2026-07-15T00:00:00.000Z",
      "dateTo": "2026-07-15T00:00:00.000Z",
      "paymentStatus": "unpaid",
      "reservationStatus": "cancelled",
      "spotLabels": ["A7"],
      "total": 45.0,
      "balanceDue": null
    }
  ]
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `reservationStatus` | string, mai `null` | Nuovo. `pending`, `confirmed` o `cancelled` (`ReservationStatus`, `Module.Booking/Domain/Enums/ReservationStatus.cs:7-12`), lo stato della prenotazione |
| `balanceDue` | number o `null` | `null` anche per le annullate, oltre che senza `bookings.amounts` |

Gli altri campi restano come oggi.

### Errori

Quelli di oggi: nessuno in più. In `paymentStatus` un valore diverso dai quattro o ripetuto dà ancora 400
`validation.invalid` su `filters`.

## Cosa fa il frontend

- Nella colonna Stato scrive "Annullata" se `reservationStatus` è `cancelled`, altrimenti lo stato del pagamento; in Da
  incassare mostra «—» quando `balanceDue` è `null`. Finché manca la sezione 6, le annullate compaiono ancora con lo
  stato del pagamento e il loro importo.
- Il popup Filtri manda `paymentStatus` con i valori scelti, senza doppioni, `cancelled` compreso.
- Dopo un annullo con il rimborso, se `refundPendingOnline` più `refundPendingManual` è maggiore di 0, il popup
  "Rimborso da completare" dice quanto restituire a mano: con una prenotazione l'importo, con più di una nome, date e
  importo di ogni voce di `pendingRefunds`. Finché il campo non c'è, con più di una mostra solo il totale.
- La tendina "Voucher e sconti esistenti" mostra le voci di `discount-combobox` così come arrivano.

## Verifica

Con un token che ha `bookings.list`, `bookings.amounts` e `customers.read`:

1. Con quattro prenotazioni fuori dal cestino, una da pagare, una pagata in parte, una pagata tutta e una annullata dal
   cliente di totale 45 e senza incassi, `booking-list` senza filtri le dà tutte e quattro: l'annullata ha
   `reservationStatus` `cancelled`, `paymentStatus` `unpaid`, `total` 45 e `balanceDue` `null`; le altre
   `reservationStatus` `confirmed` e il loro `balanceDue`.
2. Con le stesse quattro, `paymentStatus` `["cancelled"]` dà solo l'annullata, `["unpaid"]` solo quella da pagare,
   `["unpaid", "cancelled"]` tutte e due, `["unpaid", "partial", "paid"]` le tre non annullate e tutti e quattro i
   valori tutte e quattro. `reservation-list` con `paymentStatus` `["unpaid"]` dà ancora anche l'annullata e con
   `["cancelled"]` dà 400 `validation.failed` con `validation.invalid` su `filters`.
3. Con le stesse quattro, `sortField` `paymentStatus` in ordine crescente mette l'annullata per ultima e in ordine
   decrescente per prima; `sortField` `balanceDue` la mette per ultima in tutte e due le direzioni.
4. `export-booking-list` con le stesse quattro dà nella riga dell'annullata "Annullata" nella colonna dello stato del
   pagamento e la cella di Da incassare vuota, in `xlsx`, `csv` e `pdf`; con `Accept-Language` `en` c'è "Cancelled".
5. Con un token che ha anche `bookings.delete` e `payments.refund` e tre prenotazioni, una con 50 € registrati senza
   metodo (`POST /api/booking/reservations/{id}/payments` con `mode` `null`), una con 30 € in contanti e una senza
   incassi, `bulk-delete` con `refund` e `voidReceipts` `true` dà `refunded` 30, `refundPendingManual` 50 e in
   `pendingRefunds` la sola voce della prima, con `amount` 50. Le stesse prenotazioni con `refund` `false` danno
   `pendingRefunds` `[]`.
6. Dopo una `bulk-delete` con `isVoucher` `true` e `voucherPercentageValue` 50 il voucher `V-…` appena creato è in
   `voucher-list` ma non in `discount-combobox`. Il suo id in `idVoucher` di un'altra `bulk-delete` dà 422
   `pricing.discount_not_usable` e nessuna prenotazione va nel cestino.
