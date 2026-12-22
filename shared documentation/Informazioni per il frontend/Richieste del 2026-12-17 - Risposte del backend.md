# Richieste del 2026-12-17: risposte del backend

Le risposte alle richieste arrivate fino al 18 dicembre: Dettaglio prenotazione, la nuova versione di Prenotazioni
(voucher e filtri), Configura mappa, Configurazione Mappa e Servizi (immagini), Mappa e Prenotazioni online. Per ogni
punto: cosa abbiamo fatto e cosa cambia per voi. Gli errori hanno il solito formato Problem Details con `code`.

Le modifiche sono nel codice del backend; su sb-dev arrivano con il prossimo rilascio, insieme alle immagini. Vi
avvisiamo quando c'è.

---

## 1. Prenotazioni: voucher, tendine e filtri

### 1.1 Voucher: usiamo i vostri nomi

`POST /api/booking/reservations/bulk-delete` ha ora i nomi della vostra pagina. Corpo:

```json
{ "ids": ["..."], "refund": false, "voidReceipts": false, "deletePayments": false,
  "isVoucher": true, "voucherPercentageValue": 20, "idVoucher": null,
  "voucherReservationIds": null, "voucherEmails": { "<idPrenotazione>": "cliente@example.com" }, "refundMode": null }
```

- `voucherPercentage` non c'è più: al suo posto `isVoucher` + `voucherPercentageValue` (da più di 0 a 100, al massimo
  due decimali). Il voucher creato è **monouso e vale per tutto**, gestionale e online, fino al 31/12.
- `idVoucher`: uno sconto esistente (il `PublicId`, cioè l'`id` di `discount-combobox`). Lo sconto **non viene
  modificato**; il cliente riceve il codice per email, con la stessa regola di `voucherEmails`.
- **`voucherReservationIds`** (nuovo, solo con `idVoucher`): le prenotazioni, fra quelle di `ids`, a cui mandare lo
  sconto, scelte dal gestore. Le altre vanno nel cestino senza voucher. Senza il campo il codice va alle prenotazioni
  con un incasso. Il committente ha chiesto che il gestore possa scegliere, in particolare quando lo sconto si usa una
  sola volta: in quel caso **avvisate prima di confermare** se i destinatari sono più di `remainingUses` (vedi 1.2).
- Nella risposta `vouchers[]` ha in più `voucherId` e `discountType` (`percentage` o `fixed`); `amount` è il valore
  dello sconto; `validUntil` può essere `null` (sconto esistente senza scadenza).
- `DELETE /api/booking/reservations/{id}` accetta in query `isVoucher`, `voucherPercentageValue`, `idVoucher`,
  `voucherEmail`.

Errori, tutti controllati prima che qualcosa vada nel cestino:

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.invalid` su `isVoucher` | Senza percentuale e senza `idVoucher`, oppure insieme a `refund`, `voidReceipts` o `deletePayments` |
| 400 | `validation.invalid` su `voucherPercentageValue` | Fuori da (0, 100], più di due decimali, con `isVoucher` false o insieme a `idVoucher` |
| 400 | `validation.invalid` su `idVoucher` | Con `isVoucher` false o insieme alla percentuale |
| 400 | `validation.invalid` su `voucherReservationIds` | Senza `idVoucher`, vuoto, con doppioni o con id che non sono in `ids` |
| 404 | `pricing.discount_not_found` | Sconto sconosciuto, eliminato o di un altro stabilimento |
| 422 | **`pricing.discount_not_usable`** (nuovo) | Sconto senza codice, disattivato, scaduto o esaurito |
| 403 | `booking.voucher_forbidden` | Come prima |

Nuovo codice da tradurre: `pricing.discount_not_usable`, per esempio «Questo sconto non si può dare come voucher: deve
avere un codice ed essere attivo, valido e non esaurito».

### 1.2 `POST /api/catalog/discounts/discount-combobox`: solo gli sconti utilizzabili

Il documento chiedeva **tutti** gli sconti, anche disattivati, scaduti, esauriti o senza codice. Il committente ha
deciso di no: il voucher sostituisce il rimborso e il cliente lo deve poter usare. La tendina dà quindi solo gli sconti
**con codice, attivi, non esauriti e con una validità non già finita** (senza periodi non scadono). È la stessa regola
del 422 di 1.1.

```json
[ { "id": "5d8e2a10-...", "value": "Estate", "maxUses": 1, "usedCount": 0, "remainingUses": 1 } ]
```

`value` è il nome dello sconto, o il codice se il nome manca. `maxUses` e `remainingUses` sono `null` se lo sconto non
ha limite di utilizzi.

### 1.3 Cinque filtri nuovi

Su `booking-list` ed `export-booking-list`: `paymentStatus`, `seasonalBooking`, `idAffiliatedHotel`, `idGroup`,
`voucherBooking`, come nel documento. Un valore ripetuto in un filtro dà 400 `validation.invalid` su `filters`.

---

## 2. Dettaglio prenotazione

### 2.1 Cinque campi nuovi in `ReservationDto`

In `GET /api/booking/reservations/{id}` e in tutte le risposte che danno `ReservationDto`:

| Campo | Contenuto |
|---|---|
| `updatedByName` | Chi ha modificato per ultimo, subito dopo `updatedAt` |
| `receipts[]` | `{ id, issuedAt, amount, isCancelled }`: scontrini elettronici e della stampante fiscale. `isCancelled` è vero anche per uno scontrino il cui annullo è in corso |
| `entrances[]` | `{ enteredAt, spotLabel, sectorName }`: tutti gli ingressi, anche quelli di righe poi rifatte o spostate |
| `moves[]` | `{ id, from, to, fromSpotId, fromSpotLabel, fromSectorName, toSpotId, toSpotLabel, toSectorName, movedAt }` |
| `customer.marketingConsent` | Il consenso del cliente alle comunicazioni marketing |

Differenze rispetto al documento:

- `marketingConsent` è **`null`** quando il cliente non è fra i contatti (non `unknown`), e anche senza il permesso
  `customers.contacts`. Per la casella non cambia niente: la spuntate solo con `granted`.
- `moves` parte da questo rilascio. Gli spostamenti fatti prima non ci sono: il committente ha deciso che restano solo
  nel Log di Gestione utenti.

### 2.2 Prenotazioni arrivate dal vecchio gestionale

Il committente ha approvato questa soluzione:

- Le righe importate che hanno nello stabilimento **un solo pacchetto con quel nome** sono collegate a quel pacchetto:
  `lines[].priceListId` non è più `null` (in locale 281.097 righe).
- Le altre (pacchetto rinominato, eliminato o con più pacchetti con lo stesso nome) restano senza pacchetto. La
  prenotazione si salva lo stesso, **purché quelle righe non cambino**. Rimandatele come le avete lette, con
  `priceListId` `null`.
- Il **prezzo già concordato** delle righe importate non si ricalcola: finché una riga resta uguale tiene prezzo e
  aggiuntivi, e se nella prenotazione non cambia niente restano anche subtotale, sconto e totale. Quando il gestore
  cambia una riga (date, postazione, pacchetto…) quella riga vale il listino di oggi.
- Una riga **senza pacchetto che cambia** risponde 422 **`booking.package_required`** con `args.spotId` e `args.label`:
  il gestore deve scegliere il pacchetto. Prima era 400 `validation.required`; il nuovo codice esce anche nella
  creazione. Da tradurre, per esempio «Scegli il pacchetto della postazione {{label}}».
- Sposta, scambio e dividi conto rifanno le righe che toccano col listino. Su una riga senza pacchetto rispondono
  anch'essi `booking.package_required`.

### 2.3 `POST /api/catalog/discounts/discount-code-combobox`

Fatta come nella sezione 7 del documento: `[{ id, value }]` con `value` uguale al codice; sconti attivi con codice, in
ordine naturale del codice; `catalog.read`.

---

## 3. Mappa

- `agreementPartnerName` in `GET /api/booking/map/reservations` c'è anche se la convenzione è stata eliminata. Lo stesso
  vale per `agreementName` di `reservation-list` (Database).
- **`Cache-Control: no-store`** su tutte le risposte sotto `/api`. Fanno eccezione gli snapshot pubblici e
  `public/media-origins`, che restano `no-cache` con `ETag`: li usano anche il sito e l'app. Sugli errori l'intestazione
  è `no-cache,no-store` (la scrive ASP.NET), che comprende `no-store`.

---

## 4. Configura mappa

Fatte le sezioni 1-4 del documento, con gli elenchi dei nomi nuovi.

- `PUT /api/catalog/map/update-background`: corpo `{ backgroundName }`, `If-Match` con `backgroundVersion`, 204 con la
  versione nuova in `ETag`.
- `PUT /api/catalog/map/update-configuration`: corpo `{ rowQuantity, maxRowItemQuantity, tiltDegrees, umbrellaIcons: {
  freeIcon, occupiedIcon }, customArticleIcons: [{ variant, freeIcon, occupiedIcon }] }`, `If-Match` con
  `configurationVersion`, 204 con la versione nuova in `ETag`.
- Errori nell'ordine del documento: 403/404 sullo stabilimento, 400 `validation.failed` (un errore per campo), 428
  `resource.precondition_required`, 409 `resource.version_conflict`, 409 `map.spots_outside_grid`.
- Codice nuovo: 422 **`map.icon_not_found`** con `args.name`, quando il nome è valido ma l'immagine non è stata caricata
  in quell'ambiente. Non dovrebbe mai uscire dopo il caricamento, ma va tradotto.
- **`name`** è nuovo in `background` e in ogni icona, ovunque compaiano le impostazioni della mappa (anche `GET /map`,
  sito pubblico e snapshot). Vale `null` per uno sfondo caricato dal gestore e per un'icona non scelta (con `isDefault`
  true).

---

## 5. Immagini: Configurazione Mappa, Servizi, Configura mappa

Le 123 immagini sono caricate nel catalogo con una procedura nostra: le 87 di Configura mappa, i 10 elementi spiaggia e
le 26 icone di bar e servizi. Su sb-dev arrivano con il rilascio. Per voi non cambia niente: gli indirizzi escono nelle
risposte che già leggete.

Le icone `entrance.png` (Tabler Icons) e `tower.png` (UIX Icons) hanno licenza MIT. Autore e licenza sono in
`THIRD-PARTY-NOTICES.md`, nella radice del repository. Se aggiungete altre immagini con licenza, scrivetele lì.

---

## 6. Prenotazioni online: `connect-stripe`

Fatta con il modulo Payment. Il permesso è **`payments.stripe`**, non `catalog.settings`. Il committente ha deciso che
il conto Stripe lo collega **solo il titolare**: oggi ce l'ha solo il ruolo `superadmin`. Mostrate il pulsante
«Collega Stripe» solo con quel permesso. `get-stripe-information` resta su `catalog.settings`. Il catalogo completo è
in `progettazione/92-api-payment.md`.

---

## 7. Non ancora elaborati

Configurazione email, Fiscalizzazione e Assistenza e guide li facciamo quando lavoriamo ai moduli Notification, Fiskaly e
FiscalPrint.
