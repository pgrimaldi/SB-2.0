# Tabella `payment_request_links`

> **Dominio**: C3 — `payment` · **sottoarea**: `request` · **schema**: `payment` · **nome flat**:
> `payment_request_links` · **forma canonica**: `payment.request_links`.
>
> Sostituisce la **fetta C3** di
> [`bookings_send_payment_summaries`](../../../analisi-pre/db/bookings_send_payment_summaries.md)
> (1.392 righe reali; feature "link di pagamento Stripe" da fine maggio 2026). La fetta **canale/esito
> invio** (`method_flag`, `email_sent`) va in **C6** ([`docs/03-gestione-dati.md` §4](../../../progettazione/03-gestione-dati.md)).
> Fonti:
> [`analisi-pre/db/bookings_send_payment_summaries.md`](../../../analisi-pre/db/bookings_send_payment_summaries.md),
> [`docs/03-gestione-dati.md` §2.4bis, §3.7, §4](../../../progettazione/03-gestione-dati.md),
> [`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md).
>
> *La sottoarea `request` non era in [`docs/03-gestione-dati.md` §3.1bis](../../../progettazione/03-gestione-dati.md)
> (che elenca `gateway` / `transaction` / `ledger` / `wallet` / `pos`): emerge da questa scheda — il
> "fatto" richiesta di pagamento è a sé rispetto alla transazione che ne nasce. Da recepire in §3.1bis.*

---

## Descrizione

**Una riga = un link di pagamento Stripe** ("riepilogo pagamento") inviato al cliente per saldare o far
confermare una prenotazione. Tiene il *fatto* "pagamento richiesto: importo X, scadenza Y, esito Z" e
il collegamento alla prenotazione e (una volta pagato) alla transazione
([`payment_transaction_charges`](payment_transaction_charges.md)). Il *fatto* "il link è stato inviato
via email/WhatsApp" è un log di messaggistica **C6**.

**Pagina di pagamento nostra (2026-12-15).** Il link non è più un Payment Link Stripe: porta alla pagina di
pagamento di Summer Booking `/pay/{public_id}`, che apre il pagamento su Stripe al momento. La scadenza è
quindi la nostra (`expires_at`). Il pagamento nato dal link è una riga di
[`payment_transaction_charges`](payment_transaction_charges.md) con `request_link_id` = questo link.
`purpose` distingue il pagamento del residuo dalla nuova carta a garanzia. Pagamento, scadenza e gestore
possono arrivare insieme: controllo delle modifiche contemporanee con `xmin`.

**Link di gruppo (2026-12-16).** Un link può pagare più prenotazioni di un gruppo di Booking, pagato da una
persona per tutte: `group_public_id` e `group_name_snapshot` sono valorizzati e le quote delle prenotazioni
stanno in [`payment_request_link_allocations`](payment_request_link_allocations.md); `amount` è la loro
somma. `reservation_public_id` resta una sola prenotazione, quella di chi paga (da lì numero, nome ed
email del link), così il resto del flusso dei link non cambia; le postazioni sono quelle di tutte le
prenotazioni. Un link di gruppo non annulla mai le prenotazioni alla scadenza
(`cancel_reservation_on_expiry = false`). Si annulla tutto quando una prenotazione con una quota viene
annullata, incassata in cassa o riceve un altro link.

Correzioni rispetto al legacy:

- **`amount` intero (euro)** — nessun centesimo, ×100 su Stripe → `numeric(12,2)`
  ([`docs/03 §3.7`](../../../progettazione/03-gestione-dati.md)).
- **Stato spalmato su 3 campi** (`payment_status` `unpaid`/`paid`, `cancel_payment_flag`,
  `end_date_time` scaduto) → un solo `status` enum
  `pending → paid | canceled | expired | failed` ([scheda legacy §payment_status](../../../analisi-pre/db/bookings_send_payment_summaries.md)).
- **`payment_status` stringa libera** con storia di significati (`0/1/2` → `unpaid/paid`) → enum.
- **`method_flag` / `email_sent`** (canale ed esito invio) → **C6** (log messaggio).
- **`booking_cancel_flag`** → `cancel_reservation_on_expiry` (config della richiesta, **non** stato del
  link).
- **`isCallingFromBookingDetail`** (`NULL` sul 50%) → `origin` enum.
- **Riga creata in due passi** (prima `stripe_session_id = ""`, poi update) → `stripe_payment_link_id`
  nullable finché Stripe non risponde, nessun `""`.
- **`booking_id` nullable agganciato a posteriori** → resta nullable (il link può precedere la
  prenotazione), ma con indice per la ricongiunzione.

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_request_links` | `id` | PK | — |
| `uq_..._public_id` | `(public_id)` | UNIQUE | usato nell'URL della pagina di pagamento `/pay/{public_id}` |
| `uq_..._stripe_link` | `(stripe_payment_link_id) WHERE stripe_payment_link_id IS NOT NULL` | UNIQUE parziale | dedup webhook |
| `ix_..._reservation` | `(reservation_public_id)` | btree | link di una prenotazione / ricongiunzione |
| `ix_..._property_status` | `(property_id, status)` | btree | cruscotto "link inviati / pagati / scaduti" |
| `ix_..._property_list` | `(property_id, created_at) WHERE deleted_at IS NULL` | btree parziale | elenco «Richieste di pagamento» del gestore |
| `ix_..._expiry` | `(expires_at) WHERE status = 'pending'` | btree parziale | job di scadenza link + (opz.) cancellazione prenotazione |

I link di gruppo di una prenotazione si trovano dall'indice `ix_payment_request_link_allocations_reservation`
della tabella figlia.

## Campi

### id
- **Legacy**: `bookings_send_payment_summaries.id`
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK.

### public_id
- **Legacy**: `bookings_send_payment_summaries.id` (usato **in chiaro** nell'URL di redirect)
- **Descrizione**: id pubblico stabile, esposto nell'URL della pagina di pagamento (`/pay/{public_id}`) e
  nel messaggio al cliente.
- **Tipo**: `uuid` (UUIDv7).
- **Default**: generato.
- **Nullabile**: No.
- **Relazioni**: `UNIQUE`; sostituisce l'id sequenziale enumerabile.

### property_id
- **Legacy**: derivato dalla prenotazione
- **Descrizione**: stabilimento.
- **Tipo**: `uuid` (= `public_id` di `catalog_properties`).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **`public_id` (uuid) copiato** da C2 [`catalog_properties`](../catalog/catalog_properties.md); [D-01](../_domande-committente.md).

### reservation_public_id
- **Legacy**: `bookings_send_payment_summaries.booking_id` (`int`, agganciato anche **dopo** dalla `updatePaymentSummary`)
- **Descrizione**: prenotazione da saldare/confermare. Per un link di gruppo: la prenotazione di chi paga
  (le prenotazioni pagate sono nelle quote).
- **Tipo**: `uuid` (= `public_id` di `booking_reservations`).
- **Default**: nessuno.
- **Nullabile**: Sì (il link può essere generato **prima** che la prenotazione esista).
- **Relazioni**: **`public_id` (uuid) copiato** da C1 [`booking_reservations`](../booking/booking_reservations.md).

### status
- **Legacy**: `payment_status` (`unpaid`/`paid`) + `cancel_payment_flag` + `end_date_time` (scaduto)
- **Descrizione**: stato del link. Un solo enum, nessuna combinazione contraddittoria.
- **Tipo**: `enum payment.payment_request_status` — valori: `pending` (creato/inviato, non pagato),
  `paid`, `canceled` (revocato), `expired` (scaduto non pagato), `failed` (fallimento Stripe).
- **Default**: `pending`.
- **Nullabile**: No.
- **Relazioni**: `paid` quando riesce il pagamento aperto dalla pagina (anche dopo scadenza o
  annullamento, se il cliente era già sulla pagina); `expired` dal job su `expires_at`; `canceled` dal
  gestore.

### origin
- **Legacy**: `bookings_send_payment_summaries.isCallingFromBookingDetail` (`1`/`0`/`NULL`)
- **Descrizione**: da dove è stato generato il link (cambia testi/redirect).
- **Tipo**: `enum payment.payment_request_origin` — valori: `booking_detail` (saldo di una prenotazione
  esistente), `booking_creation` (creazione con richiesta di pagamento), `unknown` (righe legacy con
  `NULL`).
- **Default**: `booking_detail`.
- **Nullabile**: No.
- **Relazioni**: —.

### amount
- **Legacy**: `bookings_send_payment_summaries.amount` (`int`, euro interi; ×100 su Stripe)
- **Descrizione**: importo richiesto dal link.
- **Tipo**: `numeric(12,2)`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: `CHECK (amount > 0)`.

### currency
- **Legacy**: nessuno
- **Descrizione**: valuta ISO 4217.
- **Tipo**: `char(3)`.
- **Default**: `'EUR'`.
- **Nullabile**: No.
- **Relazioni**: —.

### cancel_reservation_on_expiry
- **Legacy**: `bookings_send_payment_summaries.booking_cancel_flag` (`tinyint` 0/1)
- **Descrizione**: alla scadenza/annullamento del link va cancellata **anche** la prenotazione
  associata (usato dal cron). È **configurazione** della richiesta, non stato del link.
- **Tipo**: `boolean`.
- **Default**: `false`.
- **Nullabile**: No.
- **Relazioni**: se `true` e `status → expired`, emette `PaymentRequestExpired` con richiesta di
  cancellazione a C1.

### stripe_payment_link_id
- **Legacy**: `bookings_send_payment_summaries.stripe_session_id` (`plink_…` / sessione; `""` prima della creazione)
- **Descrizione**: id del Payment Link / Checkout Session Stripe. Solo righe legacy: i nuovi link usano la
  pagina `/pay/{public_id}` e lo lasciano `NULL`.
- **Tipo**: `varchar(40)`.
- **Default**: `NULL`.
- **Nullabile**: Sì (finché `paymentLinks.create` non risponde).
- **Relazioni**: `UNIQUE` parziale; correla il webhook al link.

### charge_id
- **Legacy**: nessuno (il legacy non collegava il link alla transazione)
- **Descrizione**: ultimo pagamento aperto dalla pagina del link (il collegamento inverso è
  `payment_transaction_charges.request_link_id`).
- **Tipo**: `bigint`.
- **Default**: `NULL`.
- **Nullabile**: Sì (valorizzata all'apertura del pagamento dalla pagina).
- **Relazioni**: **FK interna** → [`payment_transaction_charges.id`](payment_transaction_charges.md).
- **Stato dopo la migrazione (2026-10-01)**: **interamente NULL** sulle 1.390 righe storiche, con un **segnaposto dichiarato** nella mapping spec. Il motivo si legge nella riga «Legacy» qui sopra: se indica una fonte, il dato **esiste** nel legacy e la conversione non è stata fatta (tipicamente un parsing rinviato); se indica «—», non c'è nulla da migrare e la colonna va popolata dal nuovo backend. Censita fra le colonne vuote di `analisi-pre/db-no-copied/_colonne-vuote.md` (Parte 1); la voce M13 che ha prodotto questa nota e' nella Parte C di `analisi-pre/db-no-copied/_mancanti-da-sistemare.md`.

### expires_at
- **Legacy**: `bookings_send_payment_summaries.end_date_time` (`datetime`)
- **Descrizione**: scadenza del link.
- **Tipo**: `timestamptz`.
- **Default**: nessuno.
- **Nullabile**: Sì (link senza scadenza).
- **Relazioni**: il job confronta `now()` con questo valore per le righe `pending`.

### paid_at / canceled_at
- **Legacy**: desunti da `payment_status` / `cancel_payment_flag`
- **Descrizione**: quando il link è stato pagato / revocato.
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `NULL`.
- **Nullabile**: Sì / Sì.
- **Relazioni**: —.

### purpose
- **Legacy**: nessuno (righe legacy = `payment`)
- **Descrizione**: a cosa serve il link.
- **Tipo**: `enum payment.payment_request_purpose` — valori: `payment` (pagare il residuo o una parte),
  `guarantee` (dare una nuova carta a garanzia dopo che la banca ha rifiutato il blocco: l'importo si
  blocca soltanto).
- **Default**: `'payment'`.
- **Nullabile**: No.
- **Relazioni**: —.

### is_deposit
- **Legacy**: nessuno
- **Descrizione**: chiede meno del residuo: il pagamento vale come acconto.
- **Tipo**: `boolean`.
- **Default**: `false`.
- **Nullabile**: No.
- **Relazioni**: si ritrova in `payment_transaction_charges.is_deposit`.

### last_sent_at / reminder_sent_at
- **Legacy**: nessuno
- **Descrizione**: ultimo invio dell'email con il link / promemoria al cliente mandato prima della scadenza.
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `NULL`.
- **Nullabile**: Sì / Sì.
- **Relazioni**: `reminder_sent_at` evita di mandare il promemoria due volte.

### customer_public_id / recipient_email / language
- **Legacy**: nessuno
- **Descrizione**: cliente dello stabilimento, indirizzo a cui è stato mandato il link, lingua dell'email e
  della pagina di pagamento (codice di due lettere).
- **Tipo**: `uuid` (identity, nessuna FK) / `varchar(254)` / `varchar(5)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: —.

### booking_number_snapshot / spot_labels_snapshot / customer_name_snapshot / stay_from / stay_to
- **Legacy**: nessuno
- **Descrizione**: numero della prenotazione, postazioni, nome del cliente, primo e ultimo giorno, copiati
  da Booking per l'elenco «Richieste di pagamento».
- **Tipo**: `varchar(40)` / `varchar(500)` / `varchar(200)` / `date` / `date`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: copie, nessuna FK.

### group_public_id / group_name_snapshot
- **Legacy**: nessuno
- **Descrizione**: gruppo di prenotazioni pagato con il link e il suo nome, copiato da Booking per l'elenco
  «Richieste di pagamento» (anche cercabile) e per la pagina pubblica. Valorizzati solo per i link di
  gruppo.
- **Tipo**: `uuid` (= `public_id` di `booking_groups`) / `varchar(160)`.
- **Default**: `NULL`.
- **Nullabile**: Sì / Sì.
- **Relazioni**: copie, nessuna FK cross-schema; le quote sono in
  [`payment_request_link_allocations`](payment_request_link_allocations.md).

### xmin
- **Descrizione**: colonna di sistema PostgreSQL usata come versione della riga. Non si crea.

### created_by_user_id
- **Legacy**: nessuno
- **Descrizione**: operatore che ha generato il link (audit).
- **Tipo**: `uuid` (= `public_id` di `identity_access_users`).
- **Default**: nessuno.
- **Nullabile**: Sì.
- **Relazioni**: **`public_id` (uuid) copiato** da C5 [`identity_access_users`](../identity/identity_access_users.md).
- **Stato dopo la migrazione (2026-10-01)**: **interamente NULL** sulle 1.390 righe storiche, con un **segnaposto dichiarato** nella mapping spec. Il motivo si legge nella riga «Legacy» qui sopra: se indica una fonte, il dato **esiste** nel legacy e la conversione non è stata fatta (tipicamente un parsing rinviato); se indica «—», non c'è nulla da migrare e la colonna va popolata dal nuovo backend. Censita fra le colonne vuote di `analisi-pre/db-no-copied/_colonne-vuote.md` (Parte 1); la voce M13 che ha prodotto questa nota e' nella Parte C di `analisi-pre/db-no-copied/_mancanti-da-sistemare.md`.

### created_at / updated_at / deleted_at
- **Legacy**: `bookings_send_payment_summaries.createdAt` / `updatedAt` / —
- **Descrizione**: creazione / modifica / tolto dall'elenco del gestore («Elimina» su un link pagato,
  annullato o scaduto; un link ancora aperto prima si annulla). La riga resta per la contabilità: il
  *fatto* segue la transazione (retention 10 anni), il *payload di invio* → C6 (12 mesi) —
  [`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md).
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `now()` / `now()` / `NULL`.
- **Nullabile**: No / No / Sì.
- **Relazioni**: Global Query Filter EF su `deleted_at`.

## Valutazione JSON

Nessun JSON. Il legacy non ne aveva; i flag multipli si consolidano in `status` + 1 boolean di config.

## Suggerimenti per le prestazioni

- ~1.400 righe, crescita moderata. Indice parziale su `expires_at WHERE status = 'pending'` mantiene
  piccolo l'insieme che il job di scadenza deve scandire.
- Indice `(property_id, status)` per i cruscotti; nessuna aggregazione onerosa.
- Indice parziale `(property_id, created_at) WHERE deleted_at IS NULL` per l'elenco del gestore.

## Implementazione .NET

`PaymentRequestLink` è l'**aggregate root** dell'area `Request` in `Module.Payment`, schema `payment`:
1 riga per link di pagamento inviato al cliente. Solleva `PaymentRequestPaid` /
`PaymentRequestExpired` (outbox), consumati da C1 (cancellazione condizionata) e C4. Il canale di invio
(email/WhatsApp) resta fuori: delegato a C6 (`INotificationService`), nessuna colonna qui.

- Entità: `Module.Payment/Domain/Entities/PaymentRequestLink.cs` (creazione, link di gruppo con le quote,
  invio, promemoria, pagato, annullato, scaduto, tolto dall'elenco).
- Mapping: `Module.Payment/Infrastructure/Configurations/PaymentRequestLinkConfiguration.cs`.
- Enum: `Domain/Enums/` — `PaymentRequestStatus`, `PaymentRequestOrigin`, `PaymentRequestPurpose` (tipi
  PostgreSQL `payment.payment_request_status`, `payment.payment_request_origin`,
  `payment.payment_request_purpose`).
- API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

### Relazioni

`property_id`, `reservation_public_id`, `customer_public_id`, `created_by_user_id` sono `uuid` copiati da C2/C1/C5: solo
`.HasComment`, nessuna FK cross-schema. `charge_id` referenzia
[`payment_transaction_charges`](payment_transaction_charges.md), stesso schema `payment`: FK EF reale,
nullable (`Restrict`). Referenziata da `payment_transaction_charges.request_link_id` (FK interna, `Restrict`)
e da [`payment_request_link_allocations.link_id`](payment_request_link_allocations.md) (owned, `Cascade`).
`group_public_id` è un `uuid` copiato da C1 (`booking_groups`): solo `.HasComment`.

`ISoftDeletable` + `IAuditable`: implementati.

### Note di migrazione

- `amount` (int euro) → `numeric(12,2)`.
- `payment_status` + `cancel_payment_flag` + `end_date_time` → un solo `status`: `paid` → `Paid`;
  `cancel_payment_flag = 1` → `Canceled`; `unpaid` con `end_date_time < now()` → `Expired`; resto →
  `Pending`.
- `isCallingFromBookingDetail` (`1`/`0`/`NULL`) → `origin` (`NULL` legacy → `Unknown`).
- `method_flag`/`email_sent` (canale ed esito invio) esportati verso il log messaggi C6, non migrati qui.
- Righe legacy: `purpose = payment`, `is_deposit = false`, nuove colonne a `NULL`; `stripe_payment_link_id`
  conserva l'id del vecchio Payment Link.
- Job di scadenza: porta a `Expired` + eventuale `PaymentRequestExpired`.
