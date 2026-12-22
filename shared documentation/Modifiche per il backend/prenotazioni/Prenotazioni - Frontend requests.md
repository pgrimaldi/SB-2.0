# Prenotazioni - Frontend requests

Le modifiche che il backend deve ancora fare perché la pagina **Prenotazioni** del gestionale funzioni come la vuole
il frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa fare, con richiesta,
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
| 1 | POST | `/api/booking/reservations/booking-list`, `/api/booking/reservations/export-booking-list` | I cinque filtri del popup Filtri che mancano: `paymentStatus`, `seasonalBooking`, `idAffiliatedHotel`, `idGroup` e `voucherBooking` |
| 4 | POST | `/api/booking/reservations/bulk-delete` | Un campo in più nella richiesta, `idVoucher`: il voucher scelto fra quelli esistenti, al posto di `voucherPercentage`. Uno in più nella risposta, `pendingRefunds`: quanto resta da restituire a mano di ogni prenotazione |
| 5 | POST | `/api/catalog/discounts/discount-combobox` | Nuova: gli sconti e i voucher della pagina Sconti e voucher, senza quelli dati con le cancellazioni, per la tendina del voucher nel popup del cestino |
| 6 | POST | `/api/booking/reservations/booking-list`, `/api/booking/reservations/export-booking-list` | Le prenotazioni annullate: un campo in più nella riga, `reservationStatus`, `balanceDue` `null`, il loro posto negli ordinamenti, il valore `cancelled` del filtro `paymentStatus`, "Annullata" nel file |

## Scelte che l'agente chiede allo sviluppatore

- I nomi delle classi nuove li sceglie lo sviluppatore. Rotte, corpo delle richieste e nomi dei campi della risposta
  sono fissi.
- Per la sezione 4: come arriva al cliente il voucher scelto (per esempio con la stessa email del voucher in percentuale
  e con `voucherEmails` per chi non ha l'indirizzo), cosa c'è per lui in `vouchers` della risposta e se
  `DELETE /api/booking/reservations/{id}` (`Endpoints.cs:338`) deve avere `idVoucher` li decide lo sviluppatore. Il
  frontend usa solo `bulk-delete` e mostra il messaggio del `code` di ogni errore.
- Per la sezione 6: `ReservationTableFilter` e `FilterTable` servono sia `booking-list` sia `reservation-list`. Come far
  valere solo per `booking-list` il valore `cancelled` del filtro `paymentStatus` e la regola degli altri tre lo decide
  lo sviluppatore; `reservation-list` resta com'è.

L'agente chiede allo sviluppatore anche ogni altra cosa interna al backend che questo documento non fissa.

## Come è oggi

- `booking-list` ed `export-booking-list` (`Module.Booking/Endpoints/Endpoints.cs:298-309`) accettano in `filters`
  `datetimeFrom`, `datetimeTo`, `expiring`, `online` e `reservationKind` (`BookingListFields.Filters`,
  `Module.Booking/Application/Dtos/ReservationDtos.cs:48`): ogni altro filtro dà 400 `validation.invalid` su `filters`
  (`BookingListQueryValidator` e `BookingListExportValidator`,
  `Module.Booking/Application/Validators/ReservationValidators.cs:399-430`).
- I dati dei cinque filtri che mancano ci sono già:
  - stato del pagamento e hotel convenzionati sono filtri di `reservation-list`, `paymentStatus` e `idAffiliatedHotel`
    (`ReservationDtos.cs:19-20`), validati in `ReservationTableFilters.AreValid` (`ReservationValidators.cs:446-447`) e
    applicati in `Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:515-529`. `booking-list` passa
    dallo stesso `ReservationTableFilter`, ma con i due elenchi vuoti (`BookingListService.FilterAsync`,
    `Module.Booking/Application/Services/BookingListService.cs:96-100`);
  - la prenotazione stagionale è `Reservation.HasSeasonalPass` (`Module.Booking/Domain/Entities/Reservation.cs:31`,
    colonna `booking.reservations.has_seasonal_pass`), già filtro `Seasonal` di `GET /api/booking/reservations`
    (`ReservationRepository.cs:77-78`);
  - i gruppi di una prenotazione stanno in `booking.group_members` (`BookingGroupMember`,
    `Module.Booking/Domain/Entities/BookingGroupMember.cs:6-12`: una prenotazione è in al più un gruppo);
  - i codici della pagina Sconti e voucher applicati a una prenotazione stanno in `booking.discounts`
    (`BookingDiscount`, `Module.Booking/Domain/Entities/BookingDiscount.cs:36-43`), con `Origin` `CodeEntered` se il
    codice è stato digitato e `AutoApplied` se lo sconto è entrato da solo
    (`Module.Booking/Domain/Enums/DiscountOrigin.cs:6-10`,
    `Module.Booking/Application/Services/ReservationWriter.cs:247-249`).
- Nessuna API dà gli sconti e i voucher della pagina Sconti e voucher (`catalog.pricing_discounts`, entità `Discount`,
  `Module.Catalog/Domain/Entities/Discount.cs:12`) nel formato delle tendine. Le API del gruppo `/api/catalog/discounts`
  (`Module.Catalog/Endpoints/DiscountEndpoints.cs:19`, letture con il permesso `catalog.read`,
  `DiscountEndpoints.cs:17`) sono quelle della pagina: `GET /api/catalog/discounts` (`DiscountEndpoints.cs:21-23`) è
  paginata (`DiscountQuery`, 50 per pagina se non si chiede altro, `Module.Catalog/Application/Dtos/DiscountDtos.cs:3`)
  con `DiscountDto`, e `POST /api/catalog/discounts/voucher-list` (`DiscountEndpoints.cs:53-55`) è la tabella della
  pagina, paginata, con `VoucherRowDto`. Il frontend non le usa per la tendina.

## 1. Filtri di `booking-list` ed `export-booking-list`

### Cosa ci serve

- `booking-list` accetta in `filters`, insieme a quelli di oggi, i cinque filtri delle altre tendine del popup Filtri,
  con le regole qui sotto. Il resto dell'API (gli altri filtri, righe, ricerca, ordinamento, pagine, permessi) resta
  com'è.
- `export-booking-list` accetta gli stessi filtri e dà le stesse righe di `booking-list`, tutte le pagine insieme.

### Richiesta

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "rossi",
  "filters": [
    { "field": "datetimeFrom", "value": ["2026-07-01T00:00:00.000Z"] },
    { "field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"] },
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
| `filters` | array | Oltre a quelli di oggi, `paymentStatus`, `seasonalBooking`, `idAffiliatedHotel`, `idGroup` e `voucherBooking`, ognuno al massimo una volta e senza valori ripetuti. Un solo valore per `seasonalBooking` e `voucherBooking`, `yes` o `no`; da uno a quattro per `paymentStatus`: `unpaid`, `partial`, `paid` e/o `cancelled`; uno o più UUID per `idAffiliatedHotel` e `idGroup` (regole qui sotto). I filtri valgono tutti insieme, e insieme al periodo e alla ricerca |

Il filtro `paymentStatus` è la tendina "Stato pagamento" del popup Filtri, a più scelte, con le stesse voci della
colonna Stato. `cancelled` tiene le prenotazioni annullate, qualunque sia il pagamento (sezione 6). Gli altri tre
tengono solo le non annullate, con la stessa regola del campo `paymentStatus` della risposta (`PaymentStatusOf`,
`Module.Booking/Application/Services/ReservationService.cs:549-550`) e del filtro `paymentStatus` di `reservation-list`
(`ReservationRepository.cs:521-529`). Ogni prenotazione ha così uno solo dei quattro valori. Con più valori la lista ha
le prenotazioni di ognuno; senza il filtro, o con tutti e quattro i valori, ha tutte le prenotazioni.

| Valore | Voce della tendina | Prenotazioni |
|---|---|---|
| `unpaid` | In attesa di pagamento | Non annullate, niente pagato e totale maggiore di 0 |
| `partial` | Pagato parzialmente | Non annullate, qualcosa pagato e ancora qualcosa da incassare |
| `paid` | Pagato totalmente | Non annullate, niente da incassare, comprese quelle con totale 0 |
| `cancelled` | Annullata | Annullate (`Status` `Cancelled`), pagate o no |

I valori sono quelli che il frontend ha nell'enum `BookingPaymentFilter`: i tre di `reservation-list`
(`PaymentStatuses`, `Module.Booking/Domain/BookingCodes.cs:53-60`) più `cancelled`, che vale solo per `booking-list` ed
`export-booking-list`. Oggi `ReservationTableFilters.AreValid` controlla i filtri delle due tabelle e del cestino con lo
stesso elenco, `PaymentStatuses.All` (`ReservationValidators.cs:447`), che serve anche a `GET /api/booking/reservations`
(`ReservationValidators.cs:29`): queste altre API devono continuare a rifiutare `cancelled`. Un valore diverso da questi
quattro o ripetuto dà 400 `validation.invalid` su `filters`.

Il filtro `seasonalBooking` è la tendina "Prenotazioni stagionali" del popup Filtri, a scelta singola: `yes` tiene le
prenotazioni stagionali (`Reservation.HasSeasonalPass` `true`, `Reservation.cs:31`), `no` le altre, comprese quelle di
soli servizi, che non sono mai stagionali (commento della colonna `has_seasonal_pass`,
`Module.Booking/Infrastructure/Configurations/ReservationConfiguration.cs:92-96`). È la stessa condizione del filtro
`Seasonal` di `GET /api/booking/reservations` (`ReservationRepository.cs:77-78`). Senza il filtro la lista ha tutte le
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
`idAffiliatedHotel` di `reservation-list` (stesso nome, `ReservationDtos.cs:19`; `ReservationRepository.cs:515-520`). Un
valore che non è un UUID o è ripetuto dà 400 `validation.invalid` su `filters`; un UUID che non è un hotel dello
stabilimento non dà errore e non tiene nessuna prenotazione, come in `reservation-list`.

Il filtro `idGroup` è la tendina "Gruppo" del popup Filtri, a più scelte: i valori sono gli `id` di
`POST /api/booking/groups/group-combobox`, cioè il `PublicId` dei gruppi. Tiene le prenotazioni che sono in uno dei
gruppi scelti, con un legame non eliminato in `booking.group_members`. Un valore che non è un UUID o è ripetuto dà 400
`validation.invalid` su `filters`; un UUID che non è un gruppo dello stabilimento non dà errore e non tiene nessuna
prenotazione, come `idAffiliatedHotel`.

### Errori

Quelli di oggi. Un filtro non valido dà 400 `validation.failed` con `validation.invalid` su `filters`: campo ripetuto,
senza un valore, con un valore ripetuto o non ammesso, `seasonalBooking` o `voucherBooking` con più di un valore,
`idAffiliatedHotel` o `idGroup` con un valore che non è un UUID.

## 4. POST `/api/booking/reservations/bulk-delete`

### Cosa ci serve

- La rotta c'è (`Endpoints.cs:347`, permesso `bookings.delete`, `TrashService.DeleteAsync`, `TrashService.cs:76`) e ha
  già il voucher in percentuale: con `voucherPercentage` (`DeleteReservationsRequest`, `ReservationDtos.cs:201`) crea
  per ogni prenotazione con un incasso un codice sconto monouso (`TrashService.cs:115-130`) e lo manda per email. Il
  frontend lo usa così com'è.
- Manca il **voucher scelto fra quelli esistenti**. Nel popup del cestino, con "Genera voucher", il gestore può scrivere
  la percentuale oppure scegliere uno sconto nella tendina "Voucher e sconti esistenti" (sezione 5), mai tutti e due.
  Lo sconto scelto arriva in un campo nuovo, `idVoucher`.
- Con `idVoucher` valgono le stesse regole di `voucherPercentage`: è al posto del rimborso (non si rimborsa niente e non
  si annullano scontrini), riguarda solo le prenotazioni con un incasso (`Paid` maggiore di 0; le altre vanno nel
  cestino senza voucher) e serve `payments.refund`, altrimenti 403 `booking.voucher_forbidden` (`TrashService.cs:90`).
- Il backend **non cambia mai lo sconto scelto**: la sua riga di `catalog.pricing_discounts` (codice, valore, usi, date
  e il resto) e le sue finestre di validità restano come sono. Uno sconto si cambia solo da Impostazioni → Sconti e
  voucher.
- Manca anche **quanto resta da restituire a mano di ogni prenotazione**. Con `refund` `true` la risposta dà solo i
  totali di tutta la richiesta, `refundPendingOnline` e `refundPendingManual` (`TrashService.cs:100` e `:136-137`):
  annullandone più di una, il gestore non sa a quali clienti deve i soldi. Il dato c'è già per ogni prenotazione,
  `ReservationRefundResult` (`Shared/Contracts/Payment/IReservationPayments.cs:32`), a `TrashService.cs:134`. Serve
  nella risposta, in `pendingRefunds`.
- Il resto non cambia: i due totali restano come sono.

### Richiesta

```json
{
  "ids": ["5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81", "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82"],
  "refund": false,
  "voidReceipts": false,
  "voucherPercentage": null,
  "voucherEmails": null,
  "idVoucher": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e13"
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `idVoucher` | string (UUID) o `null` | Nuovo. `null`: nessuno sconto scelto. Altrimenti l'`id` di una voce di `discount-combobox` (sezione 5); solo con `refund` e `deletePayments` `false` e `voucherPercentage` `null` |

Gli altri campi restano come oggi. Il frontend manda sempre questi sei, con `refund` e `voidReceipts` sempre uguali;
senza voucher `voucherPercentage` e `idVoucher` sono `null` tutti e due.

### Risposta

Come oggi, 200 con `DeleteResultDto` (`ReservationDtos.cs:274`), più `pendingRefunds`. Per esempio, annullando con il
rimborso due prenotazioni, una con 410 € incassati senza un metodo e una con 97,50 € incassati online che Stripe non ha
potuto rimborsare:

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

Quelli di oggi più quelli di `idVoucher`, nell'ordine comune (punto 2.12).

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | `validation.invalid` su `idVoucher`: non è un UUID, o insieme a `refund` `true`, `deletePayments` `true` o `voucherPercentage` |
| 403 | `booking.voucher_forbidden` | Come per `voucherPercentage`: `idVoucher` senza `payments.refund` |
| 404 | `pricing.discount_not_found` | `idVoucher` non è una voce di `discount-combobox`: non è uno sconto dello stabilimento, è eliminato o è un voucher dato con una cancellazione (`CatalogErrors.DiscountNotFound`, `Module.Catalog/Domain/CatalogErrors.cs:65`, come in `DiscountsService.cs:313-314`); nessuna prenotazione va nel cestino |

## 5. POST `/api/catalog/discounts/discount-combobox`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/catalog/discounts` (`DiscountEndpoints.cs:19`), con il permesso `catalog.read` come
  le altre letture del gruppo (`DiscountEndpoints.cs:17`) e come
  `POST /api/catalog/agreement-partners/agreement-partner-combobox`
  (`Module.Catalog/Endpoints/AgreementEndpoints.cs:30-33`). Lo stabilimento è quello del token (`CurrentProperty`,
  `Module.Catalog/Application/Services/CurrentProperty.cs:23` e `:34`, come in `DiscountsService.TableAsync`,
  `Module.Catalog/Application/Services/DiscountsService.cs:138`): il frontend non lo manda mai.
- È la tendina "Voucher e sconti esistenti" del popup del cestino (sezione 4), che si accende quando si spunta "Genera
  voucher": come le altre tendine del backend non ha corpo né paginazione e risponde con tutte le sue voci in
  `ComboboxItem` (`Shared/Dtos/TableQuery.cs:41`).
- Le voci sono le righe della tabella della pagina Sconti e voucher (`voucher-list`, `DiscountsService.cs:136-145`):
  quelle dello stabilimento (`DiscountRepository.ListPageAsync`,
  `Module.Catalog/Infrastructure/Repositories/DiscountRepository.cs:46`), non eliminate (il filtro globale di
  `ISoftDeletable`, `Discount.cs:12`, `BuildingBlocks.Infrastructure/Persistence/ModuleDbContextConventions.cs:20-32`),
  anche quelle non attive o fuori dalle date di validità, come nella tabella.
- **Tranne i voucher dati con una cancellazione**: nella tendina ci sono solo gli sconti creati dal gestore, cioè quelli
  con `IssuedForReservationId` `null` (`Discount.cs:33`). Gli altri li crea `Discount.IssueForCancellation`
  (`Discount.cs:63`), valgono una volta sola per un cliente e aumentano a ogni cancellazione. Nella tabella della pagina
  Sconti e voucher restano come oggi.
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
| `value` | string | Il nome come nella tabella della pagina: `Name` se c'è, altrimenti `Code` (`DiscountRepository.cs:55`); al massimo 120 caratteri (`Discount.NameMaxLength`, `Discount.cs:47`) |

### Errori

Nell'ordine comune (punto 2.12):

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento (`CurrentProperty.cs:23`) |
| 404 | `catalog.property_not_found` | Lo stabilimento del token non c'è più (`CurrentProperty.cs:34`) |

## 6. Prenotazioni annullate in `booking-list` ed `export-booking-list`

### Com'è oggi

- Una prenotazione annullata dal gestore va nel cestino e dalla tabella sparisce. Le altre annullate restano nella
  tabella: `FilterTable` parte da `_db.Reservations` (`ReservationRepository.cs:465-470`), che esclude solo quelle con
  `DeletedAt`. Sono quelle passate da `Reservation.Cancel` (`Reservation.cs:193-206`): annullate dal cliente
  (`CustomerArea.cs:205`), rifiutate, scadute o non pagate (`OnlineBookingService.cs:329`, `:361`, `:441`, `:458` e
  `:476`), annullate perché la postazione è stata tolta dalla mappa (`MapResetHandler.cs:50`). Più quelle importate già
  annullate dal vecchio gestionale.
- La riga non lo dice: `BookingListRowDto` (`ReservationDtos.cs:178-180`) ha lo stato del pagamento ma non quello della
  prenotazione, che `reservation-list` ha già in `reservationStatus` (`ReservationRowDto`,
  `ReservationDtos.cs:168-170`).
- Il gestore le vede quindi "In attesa di pagamento", con un importo da incassare: per esempio una prenotazione
  annullata da 1.800 € mai pagata ha `paymentStatus` `unpaid` e `balanceDue` 1800, ed esce così anche nei file di
  "Esporta" e "Stampa".

### Cosa ci serve

- Le annullate **restano nella tabella** e si riconoscono: la colonna Stato scrive "Annullata" al posto dello stato del
  pagamento e Da incassare resta vuota.
- `reservationStatus`: campo nuovo in ogni riga di `booking-list`, con lo stesso nome e gli stessi valori di
  `reservation-list` (`Codes.Of(r.Status)`, come in `ReservationService.cs:247`).
- `balanceDue` `null` per le annullate: non c'è niente da incassare. Il totale resta. La riga nasce in
  `BookingListService.Row` (`BookingListService.cs:113-121`), usata sia dalla tabella (`:58`) sia dal file (`:82`).
- `paymentStatus` resta com'è, **anche per le annullate**: dice quanto è stato pagato, e il popup del cestino lo usa per
  proporre il rimborso o il voucher.
- **Filtro** `paymentStatus` (sezione 1): segue quello che si legge nella colonna Stato. Un'annullata esce solo con il
  valore nuovo `cancelled`, mai con `unpaid`, `partial` o `paid`. La regola vale solo per `booking-list` ed
  `export-booking-list`: `reservation-list`, che ha lo stesso filtro e la sua colonna con lo stato della prenotazione,
  resta com'è.
- **Ordinamento** per `paymentStatus` (`SortTable`, `ReservationRepository.cs:584-586`): da pagare, in parte, pagate,
  annullate; in ordine decrescente il contrario, con le annullate per prime.
- **Ordinamento** per `balanceDue` (`ReservationRepository.cs:591`): le annullate in fondo in tutte e due le direzioni,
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

Quella di oggi, con i filtri della sezione 1.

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
      "paymentStatus": "partial",
      "reservationStatus": "confirmed",
      "spotLabels": ["A4", "B4"],
      "total": 200.0,
      "balanceDue": 100.0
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

Quelli di oggi: nessuno in più.

## API esistenti usate così come sono

- `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`AgreementEndpoints.cs:30-33`, permesso
  `catalog.read`, `AgreementsService.ComboboxPartnersAsync`,
  `Module.Catalog/Application/Services/AgreementsService.cs:109-110`): gli hotel convenzionati della tendina
  "Prenotazioni con convenzioni" del popup Filtri. I loro `id` vanno nel filtro `idAffiliatedHotel` di `booking-list`
  (sezione 1).
- `POST /api/booking/groups/group-combobox` (`Endpoints.cs:81-83`, permesso `bookings.read`,
  `GroupService.ComboboxAsync`, `Module.Booking/Application/Services/GroupService.cs:62`): i gruppi della tendina
  "Gruppo" del popup Filtri. I loro `id` vanno nel filtro `idGroup` di `booking-list` (sezione 1).

## Cosa fa il frontend

- Nella colonna Stato scrive "Annullata" se `reservationStatus` è `cancelled`, altrimenti lo stato del pagamento; in Da
  incassare mostra «—» quando `balanceDue` è `null`. Finché manca la sezione 6, le annullate compaiono ancora con lo
  stato del pagamento e il loro importo.
- Il cestino guarda `paymentStatus` delle prenotazioni scelte, anche annullate: se almeno una è `paid` o `partial`
  mostra il popup della sezione 4, con "Annulla le transazioni" e "Genera voucher" spente per chi non ha
  `payments.refund`; se no lo stesso popup, senza caselle, chiede solo la conferma e manda `refund` e `voidReceipts`
  `false`, `voucherPercentage`, `voucherEmails` e `idVoucher` `null`. Dopo la risposta rilegge la tabella e mostra il
  primo motivo di `failed`.
- Per le prenotazioni in `failed` con `booking.voucher_email_required` chiede l'indirizzo e richiama `bulk-delete` con
  le sole prenotazioni che ne hanno uno, in `ids` e in `voucherEmails`. Alla fine mostra i `vouchers` delle risposte:
  `code`, `amount`, `validUntil`, `email` e, se `emailSent` è `false`, l'invito a comunicare il codice al cliente.
- Dopo un annullo con il rimborso, se `refundPendingOnline` più `refundPendingManual` è maggiore di 0, il popup
  "Rimborso da completare" dice quanto restituire a mano: con una prenotazione l'importo, con più di una nome, date e
  importo di ogni voce di `pendingRefunds`. Finché il campo non c'è, con più di una mostra solo il totale.
- Il popup Filtri legge a ogni apertura gli hotel (`agreement-partner-combobox`) e i gruppi (`group-combobox`): ogni
  tendina mostra le voci con `value` e tiene l'`id`. Se una lettura fallisce, sotto la tendina compare il messaggio del
  `code` e aprendola la si rilegge. Con "Applica", ogni tendina con almeno una scelta manda in `filters`, insieme al
  periodo, il suo filtro. "Prenotazioni stagionali" e "Prenotazioni con voucher" (`seasonalBooking`, `voucherBooking`)
  con il solo valore scelto; "Stato pagamento", "Prenotazioni con convenzioni" e "Gruppo" (`paymentStatus`,
  `idAffiliatedHotel`, `idGroup`) con i valori scelti, senza doppioni. Finché manca la sezione 1, una scelta in una di
  queste cinque tendine fa comparire l'errore di caricamento della tabella.
- Spuntando "Genera voucher" nel popup del cestino si accendono, sotto le caselle, il campo "Valore voucher (%)" e,
  accanto, la tendina "Voucher e sconti esistenti", che legge `discount-combobox` (sezione 5): mostra le voci con
  `value` e tiene l'`id`; la prima voce, "Nessun voucher", toglie la scelta. I due sono uno o l'altro: scrivere una
  percentuale spegne e svuota la tendina, scegliere uno sconto spegne e svuota la percentuale; togliendo la spunta a
  "Genera voucher" si svuotano tutti e due. "Conferma" resta spento finché uno dei due non è pieno e lo manda in
  `voucherPercentage` o in `idVoucher`, l'altro `null`. Se la lettura della tendina fallisce, sotto compare il messaggio
  del `code` e aprendola la si rilegge.

## Verifica

Con un token che ha `bookings.list`, `bookings.amounts` e `customers.read`:

1. Con tre prenotazioni, una senza incassi, una di totale 200 con 100 pagati e una pagata tutta, `paymentStatus`
   `["unpaid"]` dà solo la prima, `["unpaid", "partial"]` le prime due e `["unpaid", "partial", "paid"]` tutte e
   tre, come senza il filtro; `["paid", "paid"]` o `["late"]` danno 400 `validation.failed` con `validation.invalid`
   su `filters`.
2. Con una prenotazione stagionale e una giornaliera, `seasonalBooking` `["yes"]` dà solo la prima e `["no"]` solo la
   seconda; `["yes", "no"]` dà 400 `validation.failed` con `validation.invalid` su `filters`.
3. Con una prenotazione con un codice di Sconti e voucher digitato, una con uno sconto entrato da solo e una con il
   prezzo voucher di un hotel convenzionato, `voucherBooking` `["yes"]` dà solo la prima e `["no"]` le altre due.
4. Con due prenotazioni convenzionate con due hotel diversi e una senza convenzione, `idAffiliatedHotel` con l'id del
   primo hotel dà solo la sua prenotazione, con tutti e due gli id le prime due; un id che non è un UUID dà 400
   `validation.failed` con `validation.invalid` su `filters`, un UUID sconosciuto nessuna riga.
5. Con una prenotazione nel gruppo "Famiglia Bianchi", una in "Hotel 5 Stelle" e una senza gruppo, `idGroup` con l'id
   di "Famiglia Bianchi" dà solo la prima, con tutti e due gli id le prime due; tolta la prima dal gruppo, non c'è
   più. `export-booking-list` con gli stessi filtri dà le stesse righe di `booking-list`.
6. Con un token che ha anche `catalog.read` e nello stabilimento lo sconto "PROMO10" senza nome, lo sconto "Estate
   2026" e il voucher "Voucher fedeltà", `discount-combobox` dà i tre `{ id, value }` in ordine di nome
   (`Estate 2026`, `PROMO10`, `Voucher fedeltà`), con gli stessi id e nomi di `voucher-list`; uno non attivo c'è, uno
   eliminato o di un altro stabilimento non c'è mai, e senza sconti né voucher la risposta è `[]`. Dopo una
   `bulk-delete` con `voucherPercentage` il voucher `V-…` appena creato è in `voucher-list` ma non in
   `discount-combobox`.
7. Con un token senza `catalog.read` `discount-combobox` dà 403 `auth.forbidden`, senza token valido 401
   `auth.unauthenticated`.
8. Con un token che ha anche `bookings.delete` e `payments.refund` e due prenotazioni, una di totale 200 con 100 pagati
   e una senza incassi, `bulk-delete` con l'`id` di uno sconto di `discount-combobox` in `idVoucher` le mette tutte e
   due nel cestino e non rimborsa niente; lo sconto, letto con `GET /api/catalog/discounts/{id}`, è identico a prima.
9. `idVoucher` che non è un UUID, insieme a `voucherPercentage` `10` o a `refund` `true`, dà 400 `validation.failed`
   con `validation.invalid` su `idVoucher`; un UUID sconosciuto, di uno sconto eliminato, di un altro stabilimento o di
   un voucher `V-…` dato con una cancellazione dà 404 `pricing.discount_not_found`; con un token senza `payments.refund`
   dà 403 `booking.voucher_forbidden`. In tutti i casi nessuna prenotazione va nel cestino.
10. Con tre prenotazioni, una con 50 € registrati senza metodo (`POST /api/booking/reservations/{id}/payments` con
    `mode` `null`), una con 30 € in contanti e una senza incassi, `bulk-delete` con `refund` e `voidReceipts` `true` dà
    `refunded` 30, `refundPendingManual` 50 e in `pendingRefunds` la sola voce della prima, con `amount` 50. Le stesse
    prenotazioni con `refund` `false` danno `pendingRefunds` `[]`.
11. Con quattro prenotazioni fuori dal cestino, una da pagare, una pagata in parte, una pagata tutta e una annullata dal
    cliente di totale 45 e senza incassi, `booking-list` senza filtri le dà tutte e quattro: l'annullata ha
    `reservationStatus` `cancelled`, `paymentStatus` `unpaid`, `total` 45 e `balanceDue` `null`; le altre
    `reservationStatus` `confirmed` e il loro `balanceDue`.
12. Con le stesse quattro, `paymentStatus` `["cancelled"]` dà solo l'annullata, `["unpaid"]` solo quella da pagare,
    `["unpaid", "cancelled"]` tutte e due, `["unpaid", "partial", "paid"]` le tre non annullate e tutti e quattro i
    valori tutte e quattro. `reservation-list` con `paymentStatus` `["unpaid"]` dà ancora anche l'annullata e con
    `["cancelled"]` dà 400 `validation.failed` con `validation.invalid` su `filters`.
13. Con le stesse quattro, `sortField` `paymentStatus` in ordine crescente mette l'annullata per ultima e in ordine
    decrescente per prima; `sortField` `balanceDue` la mette per ultima in tutte e due le direzioni.
14. `export-booking-list` con le stesse quattro dà nella riga dell'annullata "Annullata" nella colonna dello stato del
    pagamento e la cella di Da incassare vuota, in `xlsx`, `csv` e `pdf`; con `Accept-Language` `en` c'è "Cancelled".
