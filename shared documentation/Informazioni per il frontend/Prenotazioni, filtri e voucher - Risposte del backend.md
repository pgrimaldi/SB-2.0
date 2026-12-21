# Prenotazioni, filtri e voucher: risposte del backend

Risposta alle parti di `Modifiche per il backend/prenotazioni/Prenotazioni - Frontend requests.md` arrivate il 14
dicembre pomeriggio: i filtri nuovi di `booking-list` (sezione 1), `group-combobox` (sezione 3), il voucher e l'annullo
dei link di pagamento in `bulk-delete` (sezione 4). Gli errori hanno il solito formato Problem Details con `code`.

Le modifiche sono nel codice del backend; su sb-dev arrivano con il prossimo rilascio. Vi avvisiamo quando c'è.

---

## 1. Filtri nuovi di `booking-list` (ed `export-booking-list`)

Fatti come chiesti: `expiring`, `online` e `reservationKind`, con i valori, le regole e gli errori della richiesta.
Valgono insieme al periodo e alla ricerca, e `export-booking-list` dà le stesse righe con gli stessi filtri.
`reservation-list` non li accetta (400, come prima).

**`online` `payment_link`: cosa vuol dire «link nato con la prenotazione».** Il backend non può dedurlo da solo: oggi
dal gestionale il link si manda sempre con `POST /api/payment/reservations/{id}/payment-links`, anche subito dopo
aver creato la prenotazione. Per questo la richiesta del link ha un campo nuovo, facoltativo:

```json
{ "amount": 100.0, "cancelReservationOnExpiry": true, "sendEmail": true, "atBookingCreation": true }
```

- `atBookingCreation: true`: il link è mandato insieme alla prenotazione appena creata. La prenotazione entra in
  `payment_link` e ci resta anche se il link scade, si annulla o viene pagato.
- `false` o assente (com'è oggi): link mandato dopo, dal dettaglio; la prenotazione resta in `no`.

**Cosa deve fare il frontend:** mandare `atBookingCreation: true` solo dal flusso di creazione della prenotazione
(quando il gestore sceglie di mandare il link alla fine della creazione), mai dal dettaglio.

**Le prenotazioni che ci sono già** (anche quelle migrate dal vecchio gestionale) sono tutte in `no` o in `yes`: la voce
`payment_link` si riempie con le prenotazioni create da adesso in poi.

## 2. `POST /api/booking/groups/group-combobox`

Fatta come chiesta: nessun corpo, array di `{ id, value }` con tutti i gruppi che l'utente vede (stessa regola di
`GET /api/booking/groups` per chi ha le postazioni limitate), in ordine di nome; `[]` senza gruppi. Permesso
`bookings.read`.

## 3. Link di pagamento: si annullano con l'eliminazione

Fatto come chiesto. Quando una prenotazione va nel cestino, i suoi link di pagamento ancora da pagare diventano
`canceled` e non si possono più pagare; i pagamenti online aperti si chiudono e le carte bloccate a garanzia si
sbloccano. Vale con o senza rimborso e voucher, e anche per «Cancella dati» di Impostazioni › Database.

Al ripristino dal cestino i link non tornano: se serve, il gestore ne manda uno nuovo dal dettaglio.

**Cosa deve fare il frontend:** niente. Il testo del popup («Verranno annullate anche le rispettive richieste di
pagamento in attesa») ora è vero.

## 4. Il voucher

### Come funziona

- Con `voucherPercentage` ogni prenotazione scelta **con un incasso** riceve un voucher che vale quella percentuale del
  **prezzo** della prenotazione (`total`), arrotondata al centesimo. Esempio: prezzo 29,00 €, 15,5% → 4,50 €. Le
  prenotazioni senza incassi vanno nel cestino senza voucher.
- Il voucher è al posto del rimborso: non si rimborsa niente e non si annullano scontrini.
- È un **codice sconto** dello stabilimento (codice tipo `V-FUT449PW`), a importo fisso, usabile **una volta sola**,
  digitando il codice, sia dal gestionale sia online. Vale per le prenotazioni con i giorni **da oggi al 31 dicembre**
  dell'anno in corso. Compare in Impostazioni › Sconti e voucher come gli altri codici (nome «Voucher prenotazione
  <numero>»).
- Il codice arriva al cliente **per email**. Se la scheda del cliente non ha l'email (e non c'è nemmeno il contatto
  lasciato online), l'indirizzo lo deve dare il gestore (vedi sotto).
- Serve lo stesso permesso del rimborso, `payments.refund`.

### Richiesta

Rispetto a quanto chiesto c'è un campo in più, `voucherEmails`: l'indirizzo dato dal gestore per una prenotazione.

```json
{
  "ids": ["5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81", "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82"],
  "refund": false,
  "voidReceipts": false,
  "voucherPercentage": 15.5,
  "voucherEmails": [
    { "reservationId": "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82", "email": "cliente@example.com" }
  ]
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `voucherPercentage` | number o `null` | `null`: nessun voucher. Altrimenti maggiore di 0, al massimo 100, al massimo 2 decimali; solo con `refund` e `deletePayments` `false` |
| `voucherEmails` | array o `null` | Facoltativo, solo con `voucherPercentage`. Una voce per prenotazione, solo prenotazioni presenti in `ids`; `email` obbligatoria e valida. Se c'è, vince sull'email del cliente |

### Il cliente senza email

Se una prenotazione con un incasso non ha un'email (né nella scheda cliente né in `voucherEmails`), **non va nel
cestino**: finisce in `failed` con `booking.voucher_email_required`. Le altre della selezione vanno avanti.

**Cosa deve fare il frontend:** per le prenotazioni in `failed` con `booking.voucher_email_required`, chiedere
l'indirizzo al gestore e rimandare `bulk-delete` solo con quelle, con la stessa `voucherPercentage` e le email in
`voucherEmails`. Se preferite chiederlo prima, la lista delle prenotazioni vi dice già chi ha l'email del cliente.

### Risposta

Come prima, con il campo nuovo `vouchers` (sempre presente; vuoto senza voucher):

```json
{
  "succeeded": ["5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81"],
  "failed": [
    { "id": "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c82", "code": "booking.voucher_email_required", "args": null }
  ],
  "refunded": 0,
  "refundPendingOnline": 0,
  "receiptsVoided": 0,
  "receiptsVoidPending": 0,
  "vouchers": [
    {
      "reservationId": "5d3c2b1a-7e6f-4a1b-9c2d-3e4f5a6b7c81",
      "bookingNumber": "10611-0000018335",
      "code": "V-FUT449PW",
      "amount": 4.5,
      "validUntil": "2026-12-31",
      "email": "cliente@example.com",
      "emailSent": true
    }
  ]
}
```

`emailSent: false` vuol dire che l'invio non è riuscito: la prenotazione è comunque nel cestino e il voucher esiste.
**Cosa deve fare il frontend:** in quel caso mostrare il codice al gestore, che lo comunica al cliente. Mostrarlo
sempre nel messaggio di esito è comunque utile.

### Errori nuovi

| Stato | `code` | Quando |
|---|---|---|
| 400 | `validation.failed` | `validation.invalid` su `voucherPercentage` (0 o meno, più di 100, più di 2 decimali, insieme a `refund` o `deletePayments` `true`) o su `voucherEmails` (senza `voucherPercentage`, prenotazione ripetuta o non in `ids`); errore sull'`email` di una voce |
| 403 | `booking.voucher_forbidden` | voucher senza `payments.refund` |
| — | `booking.voucher_email_required` | in `failed`: prenotazione con un incasso, cliente senza email e nessuna voce in `voucherEmails` |

### Eliminazione di una sola prenotazione

Anche `DELETE /api/booking/reservations/{id}` ha il voucher, con due parametri in query: `voucherPercentage` e
`voucherEmail`. Stesse regole e stessa risposta. Voi usate solo `bulk-delete`, quindi non cambia niente.

## 5. Ripristino dal cestino di una prenotazione con voucher

`POST /api/booking/trash/restore`:
- se il voucher **non è stato usato**, la prenotazione torna come prima e il voucher si ritira (il codice sparisce da
  Sconti e voucher e non vale più);
- se il voucher **è già stato usato**, la prenotazione resta nel cestino e finisce in `failed` con
  `booking.voucher_already_used`. Il cliente ha già speso il valore: la prenotazione non può tornare anche pagata.

**Cosa deve fare il frontend:** mostrare il messaggio del nuovo `code` nell'esito del ripristino, come per gli altri.

## 6. Testi da aggiornare

I testi del popup «Vuoi annullare la prenotazione?» vanno bene così. Suggeriamo solo di dire, accanto a «Genera
voucher (%)», che il codice arriva al cliente per email e vale fino al 31 dicembre.

I messaggi dei tre `code` nuovi vanno aggiunti nei file delle lingue.
