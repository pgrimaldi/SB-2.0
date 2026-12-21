# Tabella `payment_transaction_charges`

> **Dominio**: C3 — `payment` · **sottoarea**: `transaction` · **schema**: `payment` · **nome flat**:
> `payment_transaction_charges` · **forma canonica**: `payment.transaction_charges`.
>
> Sostituisce [`online_transaction_details`](../../../analisi-pre/db/online_transaction_details.md)
> (38.240 righe reali; nome file/ORM con refuso "Taransaction"). Fonti:
> [`analisi-pre/db/online_transaction_details.md`](../../../analisi-pre/db/online_transaction_details.md),
> [`docs/03-gestione-dati.md` §2.4bis, §3.7, §4](../../../progettazione/03-gestione-dati.md),
> [`docs/01-criticita-e-indicazioni-backend.md` §6](../../../progettazione/01-criticita-e-indicazioni-backend.md),
> [`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md).

---

## Descrizione

**Una riga = un PaymentIntent Stripe** (o una registrazione "paga in struttura"). Traccia il livello
**gateway** dell'incasso online: importo pagato / trattenuto (hold, cattura manuale) / residuo,
commissione di piattaforma, stato Stripe grezzo + stato interno derivato. È l'ancora dei webhook e dei
rimborsi ([`payment_transaction_refunds`](payment_transaction_refunds.md)); il *movimento contabile*
corrispondente è una riga di [`payment_ledger_entries`](payment_ledger_entries.md) (`source =
online_gateway`).

**Pagamenti online su Stripe (2026-12-15).** Una riga è un PaymentIntent (incasso o blocco dell'importo)
oppure, per la carta a garanzia, la carta salvata in attesa del blocco. Il cliente paga `amount` +
`application_fee_amount`; allo stabilimento va `amount`. `routing` dice su quale conto Stripe è passato il
denaro, `channel` quale commissione si è applicata. Webhook e gestionale possono toccare la stessa riga:
controllo delle modifiche contemporanee con `xmin`.

Correzioni rispetto al legacy:

- **Tutti gli importi come `varchar`** (`paid_payment`, `hold_payment`, `pending_payment`,
  `application_fee_amount`) → `numeric(12,2)` ([`docs/03 §3.7`](../../../progettazione/03-gestione-dati.md)).
- **`propertyId` / `booking_id` / `reservation_id` come `varchar`**, `reservation_id = ""` invece di
  `NULL` → `uuid` copiati, `NULL` reale.
- **`status` passthrough Stripe con casing incoerente** (`succeeded` / `Uncaptured`) → `status` enum
  **interno** + `stripe_status` grezzo in colonna dedicata ([`docs/03 §2.4bis`](../../../progettazione/03-gestione-dati.md)).
- **`booking_type` non documentato** (`"1"` / `"2"` / `NULL`) → `subject_kind` enum allineato a
  `reservation_kind` di C1.
- **`payment_type`** (`pay_now` / `advance_balance` / `pay_at_property`) → **enum** (valori esclusivi).
- **`isIframe` int** → `sales_channel` enum (guida la scelta del tasso commissione, [`payment_gateway_commission_settings`](payment_gateway_commission_settings.md)).
- **`sync({ alter: true })` all'avvio** su tabella di produzione → migrazioni versionate.
- **Nessun indice** su `stripe_transaction_id` / `booking_id` / `reservation_id` (letti a ogni
  webhook/refund → full scan) → indici dedicati ([`docs/01 §6`](../../../progettazione/01-criticita-e-indicazioni-backend.md)).
- **~10 `create` quasi identiche in `stripe.controller.js`** → un solo percorso di creazione.

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_transaction_charges` | `id` | PK | — |
| `uq_..._public_id` | `(public_id)` | UNIQUE | referenziato da C4 (autoreceipt) e in URL gestionale |
| `uq_..._payment_intent` | `(stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL` | UNIQUE parziale | idempotenza webhook / lookup rimborso |
| `ix_..._reservation` | `(reservation_public_id)` | btree | pagamenti di una prenotazione |
| `ix_..._property_date` | `(property_id, created_at DESC)` | btree | lista "transazioni online" del gestionale |
| `ix_..._status` | `(property_id, status) WHERE status IN ('pending','authorized')` | btree parziale | riconciliazione / hold da catturare o scadere |
| `ix_..._connected_account` | `(connected_account_id)` | btree | estratto per connected account |
| `ix_..._hold_due` | `(hold_at) WHERE hold_at IS NOT NULL` | btree parziale | job dei blocchi della carta a garanzia |
| `ix_..._release_due` | `(release_at) WHERE status = 'authorized'` | btree parziale | job che libera i blocchi non trattenuti |
| `uq_..._setup_intent` | `(stripe_setup_intent_id) WHERE stripe_setup_intent_id IS NOT NULL` | UNIQUE parziale | webhook del salvataggio della carta |
| `ix_..._commission_report` | `(created_at, property_id) WHERE status IN ('succeeded','partially_refunded','refunded')` | btree parziale | riepilogo delle commissioni |
| `ix_..._request_link` | `(request_link_id)` | btree | pagamenti di un link |


> ### ✅ Applicato nel backend (2026-09-21)
>
> La colonna **`gross_amount`** è ora `GENERATED ALWAYS AS (paid_amount + pending_amount + hold_amount) STORED` ([`docs/05-ottimizzazioni-db.md`](../../../progettazione/05-ottimizzazioni-db.md) §5.1),
> migration `AddDbOptimizationsPropertyIdAndGeneratedColumns`.
>
> **È un cambio di contratto, non solo di schema**: PostgreSQL *rifiuta* un `INSERT`/`UPDATE` che
> valorizzi esplicitamente la colonna. Il codice applicativo che oggi la scrive va rimosso, non
> adattato. Verificato: la tabella è append/stato e non si soft-elimina; i rimborsi sono righe separate in [`payment_transaction_refunds`](payment_transaction_refunds.md), non modifiche di questa riga.

## Campi

### id
- **Legacy**: `online_transaction_details.id`
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK; referenziata (FK interna) da `payment_transaction_refunds.charge_id` e
  `payment_ledger_entries.gateway_charge_id`.

### public_id
- **Legacy**: nessuno
- **Descrizione**: id pubblico stabile, **copiato cross-modulo** (C4 per l'emissione automatica dello
  scontrino dopo il pagamento Stripe; gestionale in URL).
- **Tipo**: `uuid` (UUIDv7).
- **Default**: generato.
- **Nullabile**: No.
- **Relazioni**: `UNIQUE`; copiato da C4.

### property_id
- **Legacy**: `online_transaction_details.propertyId` (`varchar`)
- **Descrizione**: stabilimento che incassa.
- **Tipo**: `uuid` (= `public_id` di `catalog_properties`).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **`public_id` (uuid) copiato** da C2 [`catalog_properties`](../catalog/catalog_properties.md); [D-01](../_domande-committente.md).

### connected_account_id
- **Legacy**: `online_transaction_details.stripe_connected_id` (`varchar`, = `sellerStripeConnectId`)
- **Descrizione**: connected account su cui è avvenuto l'incasso.
- **Tipo**: `bigint`.
- **Default**: nessuno.
- **Nullabile**: Sì (`NULL` per le righe "paga in struttura", che non passano da Stripe).
- **Relazioni**: **FK interna** → [`payment_gateway_connected_accounts.id`](payment_gateway_connected_accounts.md).
- **Stato dopo la migrazione (2026-10-01)**: **non è più vuota** dal 2026-10-01: la popola il passo `payment_transaction_charges_connected_account` agganciando `stripe_account_id_snapshot` all'account Stripe migrato (28.724 righe su 29.387; le altre hanno uno snapshot che non corrisponde a nessun account a catalogo e restano NULL correttamente). Era NULL perché la sorgente legacy è l'id Stripe *testuale* e il lookup standard risolve solo per id legacy numerico. Voce M6 di `analisi-pre/db-no-copied/_mancanti-da-sistemare.md`.

### stripe_account_id_snapshot
- **Legacy**: `online_transaction_details.stripe_connected_id`
- **Descrizione**: id `acct_…` **congelato** al momento dell'incasso — regola `_snapshot`: identificativo
  copiato da un'entità mutabile ([`payment_gateway_connected_accounts`](payment_gateway_connected_accounts.md),
  la cui riga può essere sostituita con un nuovo `acct_` a un ricollegamento) con la FK viva
  `connected_account_id` accanto ([`_feature-tabelle.md` → C1-7](../_feature-tabelle.md)). Serve a sapere
  **su quale account Stripe** è finito il denaro anche dopo un ricollegamento, e a correlare con la
  dashboard Stripe.
- **Tipo**: `varchar(32)`.
- **Default**: nessuno.
- **Nullabile**: Sì (`NULL` per "paga in struttura").
- **Relazioni**: snapshot di `payment_gateway_connected_accounts.stripe_account_id`.

### reservation_public_id
- **Legacy**: `online_transaction_details.booking_id` **o** `reservation_id` (`varchar`, alternativi)
- **Descrizione**: prenotazione pagata. C1 ha unificato testata postazioni + servizi in
  `booking_reservations` → un solo campo.
- **Tipo**: `uuid` (= `public_id` di `booking_reservations`).
- **Default**: nessuno.
- **Nullabile**: Sì (`NULL` finché il link/pagamento non è agganciato a una prenotazione).
- **Relazioni**: **`public_id` (uuid) copiato** da C1 [`booking_reservations`](../booking/booking_reservations.md).

### subject_kind
- **Legacy**: `online_transaction_details.booking_type` (`"1"` postazione / `"2"` servizi / `NULL`)
- **Descrizione**: cosa si sta pagando. Allineato a `PaymentSubjectType` / `booking_reservations.reservation_kind`.
- **Tipo**: `enum payment.transaction_subject` — valori: `reservation` (prenotazione con postazioni),
  `service_reservation` (prenotazione di soli servizi).
- **Default**: `reservation`.
- **Nullabile**: Sì (`NULL` sulle righe "paga in struttura" legacy che non lo valorizzano).
- **Relazioni**: —.

### payment_type
- **Legacy**: `online_transaction_details.payment_type` (`pay_now` / `advance_balance` / `pay_at_property`)
- **Descrizione**: perché si paga online. Valori **esclusivi** → enum.
- **Tipo**: `enum payment.online_payment_type` — valori: `pay_now` (tutto l'importo, dal sito o dall'app),
  `advance_balance` (acconto dal sito o dall'app, il resto in spiaggia), `pay_at_property` (nelle righe
  legacy: paga in struttura, nessun incasso online; nelle nuove: carta a garanzia — carta salvata e importo
  bloccato prima dell'arrivo, trattenuto solo se il gestore lo chiede), `payment_link` (link di pagamento
  mandato dal gestore), `off_session_charge` (addebito della carta salvata chiesto dal gestore, «Richiedi
  pagamento», senza il cliente presente), `confirmation_hold` (prenotazione da confermare: importo bloccato
  alla richiesta, incassato alla conferma del gestore).
- **Default**: `pay_now`.
- **Nullabile**: No.
- **Relazioni**: i rimborsi sono ammessi solo per `pay_now` / `advance_balance` (come nel legacy).

### sales_channel
- **Legacy**: `online_transaction_details.isIframe` (`int` 0/1)
- **Descrizione**: canale da cui è partito il pagamento — determina quale tasso commissione applicare.
- **Tipo**: `enum payment.sales_channel` — valori: `redirect_checkout` (sito pubblico / Checkout),
  `iframe` (widget imbottito su sito terzo).
- **Default**: `redirect_checkout`.
- **Nullabile**: No.
- **Relazioni**: usato con [`payment_gateway_commission_settings`](payment_gateway_commission_settings.md)
  (`online_rate` vs `iframe_rate`, `exemption = iframe_only`).

### status
- **Legacy**: `online_transaction_details.status` (passthrough Stripe, casing misto)
- **Descrizione**: stato **interno** della transazione, derivato dallo stato Stripe.
- **Tipo**: `enum payment.charge_status` — valori: `pending`, `authorized` (hold attivo, non catturato —
  ex `"Uncaptured"`), `succeeded`, `failed`, `canceled`, `refunded`, `partially_refunded`, `card_saved`
  (carta a garanzia salvata: il blocco dell'importo parte a `hold_at`).
- **Default**: `pending`.
- **Nullabile**: No.
- **Relazioni**: `authorized` → cattura porta a `succeeded` spostando `hold_amount` in `paid_amount`;
  scadenza hold o blocco liberato → `canceled`; `card_saved` → `authorized` quando parte il blocco.

### stripe_status
- **Legacy**: `online_transaction_details.status` (valore grezzo)
- **Descrizione**: stato **grezzo** del PaymentIntent Stripe conservato verbatim (`requires_capture`,
  `succeeded`, `processing`, …) — snapshot per diagnostica/riconciliazione, mai normalizzato.
- **Tipo**: `varchar(40)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: da `status` interno separato ([`docs/03 §2.4bis`](../../../progettazione/03-gestione-dati.md)).

### stripe_payment_intent_id
- **Legacy**: `online_transaction_details.stripe_transaction_id` (`pi_…`; usato come `charge` nel refund — bug)
- **Descrizione**: id del PaymentIntent Stripe.
- **Tipo**: `varchar(255)` (progettato `varchar(40)`, allargato il 2026-09-15 dalla migration
  `WidenStripeIdColumns`: il legacy ha dimostrato che qui può finire anche un id di Checkout Session
  `cs_live_…` di 66+ caratteri invece di un `pi_…` — 190 righe venivano scartate a `NULL` dalla
  migrazione perché il `varchar(40)` le rifiutava).
- **Default**: nessuno.
- **Nullabile**: Sì (`NULL` per "paga in struttura").
- **Relazioni**: `UNIQUE` parziale; il rimborso usa l'id del **Charge** (`ch_…`, vedi sotto), non
  questo.
- **Migrazione**: il campo legacy mescola id di tipo diverso (19.826 `pi_`, 9.590 `ch_`, 951 `plink_`,
  186 `cs_`). Qui resta solo il `pi_`; `ch_` va in `stripe_charge_id`, `plink_` e `cs_` in
  `stripe_legacy_reference`, e in entrambi i casi questa colonna resta `NULL`.

### stripe_charge_id
- **Legacy**: nessuno (il legacy passava per errore il `pi_…` dove Stripe voleva un `ch_…`)
- **Descrizione**: id del Charge Stripe (`ch_…`) associato al PaymentIntent — il valore corretto per
  `stripe.refunds.create({ charge })`.
- **Tipo**: `varchar(255)` (allargato insieme a `stripe_payment_intent_id`, stessa famiglia di id Stripe).
- **Default**: `NULL`.
- **Nullabile**: Sì (valorizzato dal webhook `charge.succeeded` / `payment_intent.succeeded`).
- **Relazioni**: usato da `payment_transaction_refunds`.
- **Migrazione**: valorizzato sui pagamenti legacy il cui `stripe_transaction_id` è un `ch_…` (9.590
  righe, pagamenti precedenti ai PaymentIntent; `stripe_payment_intent_id` resta `NULL`). Nessun indice
  univoco; nei dati migrati nessun doppione.

### stripe_legacy_reference
- **Legacy**: `online_transaction_details.stripe_transaction_id` quando non è né `pi_…` né `ch_…`
- **Descrizione**: solo pagamenti migrati: riferimento Stripe che non è un PaymentIntent (link di
  pagamento `plink_…` o Checkout Session `cs_…`). Il rimborso di questi pagamenti si fa a mano.
- **Tipo**: `varchar(255)`.
- **Default**: `NULL`.
- **Nullabile**: Sì (sempre `NULL` sui pagamenti nuovi).
- **Relazioni**: nessuna; 1.137 righe migrate (951 `plink_`, 186 `cs_`).

### gross_amount
- **Legacy**: derivato (`paid_payment` + `application_fee_amount` in alcuni rami)
- **Descrizione**: importo lordo dell'operazione (quanto paga il cliente).
- **Tipo**: `numeric(12,2)`, `GENERATED ALWAYS AS (paid_amount + pending_amount + hold_amount) STORED`.
- **Default**: — (colonna generata; il `DEFAULT 0` progettato non è ammesso su una colonna generata).
- **Nullabile**: No.
- **Relazioni**: `gross = paid_amount + pending_amount + hold_amount`, calcolata dal DB (riquadro in
  «Indici»): un `INSERT`/`UPDATE` che la valorizzi viene rifiutato.

### paid_amount
- **Legacy**: `online_transaction_details.paid_payment` (`varchar`)
- **Descrizione**: importo effettivamente **incassato** (catturato).
- **Tipo**: `numeric(12,2)`.
- **Default**: `0`.
- **Nullabile**: No.
- **Relazioni**: alla cattura, `hold_amount` → `paid_amount`.

### hold_amount
- **Legacy**: `online_transaction_details.hold_payment` (`varchar`)
- **Descrizione**: importo **autorizzato con cattura manuale** (fondi bloccati sulla carta, non ancora
  incassati). Casi: acconto+saldo, garanzia.
- **Tipo**: `numeric(12,2)`.
- **Default**: `0`.
- **Nullabile**: No.
- **Relazioni**: se l'hold scade/annulla, i fondi tornano al cliente senza movimento contabile.
- **Migrazione**: sugli acconti legacy (`payment_type = advance_balance`) il legacy scrive la stessa
  metà in `paid_payment`, `pending_payment` e `hold_payment`, e `gross_amount` la triplicherebbe. Nulla
  è mai stato bloccato: `hold_amount = 0` su tutti gli acconti (4.589 righe), e `pending_amount = 0`
  quando `paid_amount > 0` (4.399 incassati; sui 190 `pending` resta il da pagare).

### pending_amount
- **Legacy**: `online_transaction_details.pending_payment` (`varchar`)
- **Descrizione**: residuo ancora **da pagare** (senza fondi bloccati). Distinto da `hold_amount`.
- **Tipo**: `numeric(12,2)`.
- **Default**: `0`.
- **Nullabile**: No.
- **Relazioni**: per "paga in struttura" contiene `req.body.pending_amount`.

### application_fee_amount
- **Legacy**: `online_transaction_details.application_fee_amount` (`varchar`)
- **Descrizione**: commissione di Summer Booking, pagata dal cliente **in aggiunta** a `amount`.
  **Calcolata server-side** da [`payment_gateway_commission_settings`](payment_gateway_commission_settings.md);
  `0` con `routing = direct`.
- **Tipo**: `numeric(12,2)`.
- **Default**: `0`.
- **Nullabile**: No.
- **Relazioni**: `= gross * rate/100 + fixed_fee_amount` (per acconto su `gross/2`); `0` se `exemption`
  copre il canale.

### currency
- **Legacy**: nessuno (implicito `EUR`)
- **Descrizione**: valuta ISO 4217 dell'operazione.
- **Tipo**: `char(3)`.
- **Default**: `'EUR'`.
- **Nullabile**: No.
- **Relazioni**: insieme chiuso condiviso (`SharedKernel`, [`docs/03 §2.4ter`](../../../progettazione/03-gestione-dati.md)).

### customer_public_id
- **Legacy**: nessuno (il legacy non lega la transazione al cliente)
- **Descrizione**: cliente pagante (per estratti conto e antifrode).
- **Tipo**: `uuid` (= `public_id` di `identity_customer_customers`).
- **Default**: nessuno.
- **Nullabile**: Sì.
- **Relazioni**: **`public_id` (uuid) copiato** da C5 [`identity_customer_customers`](../identity/identity_customer_customers.md).
- **Stato dopo la migrazione (2026-10-01)**: **interamente NULL** sulle 29.387 righe storiche, con un **segnaposto dichiarato** nella mapping spec. Il motivo si legge nella riga «Legacy» qui sopra: se indica una fonte, il dato **esiste** nel legacy e la conversione non è stata fatta (tipicamente un parsing rinviato); se indica «—», non c'è nulla da migrare e la colonna va popolata dal nuovo backend. Censita fra le colonne vuote di `analisi-pre/db-no-copied/_colonne-vuote.md` (Parte 1); la voce M13 che ha prodotto questa nota e' nella Parte C di `analisi-pre/db-no-copied/_mancanti-da-sistemare.md`.

### occurred_at
- **Legacy**: `online_transaction_details.transaction_date` (`new Date()` alla creazione)
- **Descrizione**: data/ora dell'evento gateway (creazione PaymentIntent).
- **Tipo**: `timestamptz`.
- **Default**: `now()`.
- **Nullabile**: No.
- **Relazioni**: decorrenza per la retention (24 mesi online → archivio, [`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md)).

### captured_at / canceled_at
- **Legacy**: nessuno (si desumeva da `status`)
- **Descrizione**: quando l'hold è stato catturato / la transazione annullata.
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `NULL`.
- **Nullabile**: Sì / Sì.
- **Relazioni**: —.
- **Stato dopo la migrazione (2026-10-01)**: **interamente NULL** sulle 29.387 righe storiche, con un **segnaposto dichiarato** nella mapping spec. Il motivo si legge nella riga «Legacy» qui sopra: se indica una fonte, il dato **esiste** nel legacy e la conversione non è stata fatta (tipicamente un parsing rinviato); se indica «—», non c'è nulla da migrare e la colonna va popolata dal nuovo backend. Censita fra le colonne vuote di `analisi-pre/db-no-copied/_colonne-vuote.md` (Parte 1); la voce M13 che ha prodotto questa nota e' nella Parte C di `analisi-pre/db-no-copied/_mancanti-da-sistemare.md`.

### amount
- **Legacy**: derivato (vedi «Note di migrazione»)
- **Descrizione**: importo che spetta allo stabilimento, senza la commissione di Summer Booking. Il
  cliente paga `amount + application_fee_amount`.
- **Tipo**: `numeric(12,2)`.
- **Default**: `0`.
- **Nullabile**: No.
- **Relazioni**: base dei rimborsi: si rimborsa al massimo `amount - refunded_amount`.

### routing
- **Legacy**: derivato (vedi «Note di migrazione»)
- **Descrizione**: su quale conto Stripe è passato il pagamento. Serve per rimborsare nel modo giusto.
- **Tipo**: `enum payment.charge_routing` — valori: `destination` (sul conto di Summer Booking, girato allo
  stabilimento meno la commissione; i costi di Stripe sono di Summer Booking), `direct` (direttamente sul
  conto dello stabilimento, senza commissione: stabilimento esente su quel canale).
- **Default**: `'destination'`.
- **Nullabile**: No.
- **Relazioni**: —.

### channel
- **Legacy**: derivato da `booking_type` + `isIframe` (vedi «Note di migrazione»)
- **Descrizione**: da dove arriva il pagamento, per la commissione di Summer Booking. I tavoli usano il
  link di pagamento, l'app usa il sito.
- **Tipo**: `enum payment.commission_channel` — valori: `beach_site`, `beach_iframe`, `services_site`,
  `services_iframe`, `payment_link`.
- **Default**: `'beach_site'`.
- **Nullabile**: No.
- **Relazioni**: sceglie il tasso in [`payment_gateway_commission_settings`](payment_gateway_commission_settings.md).

### is_deposit
- **Legacy**: nessuno
- **Descrizione**: acconto della prenotazione invece di saldo.
- **Tipo**: `boolean`.
- **Default**: `false`.
- **Nullabile**: No.
- **Relazioni**: —.

### payment_method_type
- **Legacy**: nessuno
- **Descrizione**: metodo usato dal cliente come lo chiama Stripe: `card`, `paypal`, `klarna`, `satispay`.
- **Tipo**: `varchar(40)`.
- **Default**: `NULL`.
- **Nullabile**: Sì (noto solo a pagamento avvenuto).
- **Relazioni**: —.

### stripe_customer_id / stripe_payment_method_id / stripe_setup_intent_id
- **Legacy**: nessuno
- **Descrizione**: carta salvata. `stripe_customer_id` = cliente Stripe della piattaforma che possiede la
  carta; `stripe_payment_method_id` = carta usata per il blocco della garanzia e per «Richiedi pagamento»;
  `stripe_setup_intent_id` = SetupIntent del salvataggio della carta a garanzia.
- **Tipo**: `varchar(255)` ciascuno.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: `stripe_customer_id` = [`payment_customer_gateway_profiles.stripe_customer_id`](payment_customer_gateway_profiles.md);
  `stripe_setup_intent_id` UNIQUE parziale.

### customer_account_id
- **Legacy**: nessuno
- **Descrizione**: account del cliente registrato, per le carte salvate.
- **Tipo**: `uuid` (`public_id` dell'account in identity, nessuna FK).
- **Default**: `NULL`.
- **Nullabile**: Sì (cliente non registrato).
- **Relazioni**: —.

### hold_at / capture_before / release_at
- **Legacy**: nessuno
- **Descrizione**: tempi del blocco sulla carta. `hold_at` = carta a garanzia: quando bloccare l'importo
  (2 giorni prima dell'inizio); `capture_before` = il blocco vale fino a questo momento (lo dice Stripe);
  `release_at` = il blocco si libera da solo dopo questo momento, se il gestore non lo trattiene.
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: indici `hold_due` e `release_due` per i job; si spostano se cambiano le date della prenotazione.

### refunded_amount
- **Legacy**: nessuno
- **Descrizione**: totale restituito al cliente con i rimborsi accettati.
- **Tipo**: `numeric(12,2)`.
- **Default**: `0`.
- **Nullabile**: No.
- **Relazioni**: somma dei rimborsi `succeeded` di [`payment_transaction_refunds`](payment_transaction_refunds.md);
  scende se un rimborso torna indietro.

### failure_code
- **Legacy**: nessuno
- **Descrizione**: codice del rifiuto della banca o di Stripe.
- **Tipo**: `varchar(100)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: —.

### request_link_id
- **Legacy**: nessuno
- **Descrizione**: link di pagamento da cui è partito il pagamento.
- **Tipo**: `bigint`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: **FK interna** → [`payment_request_links.id`](payment_request_links.md) (`Restrict`).

### booking_number_snapshot / spot_labels_snapshot / stay_from / stay_to
- **Legacy**: nessuno
- **Descrizione**: numero della prenotazione, postazioni, primo e ultimo giorno, copiati da Booking.
- **Tipo**: `varchar(40)` / `varchar(500)` / `date` / `date`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: copie, nessuna FK.

### customer_name_snapshot / customer_email_snapshot
- **Legacy**: nessuno
- **Descrizione**: nome del cliente (per il riepilogo delle commissioni) ed email (per la ricevuta e le
  email del pagamento).
- **Tipo**: `varchar(200)` / `varchar(254)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: copie, nessuna FK.

### property_name_snapshot / property_city_snapshot
- **Legacy**: nessuno
- **Descrizione**: nome e città dello stabilimento, copiati da Catalog per il riepilogo delle commissioni.
- **Tipo**: `varchar(200)` / `varchar(120)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: copie, nessuna FK.

### language
- **Legacy**: nessuno
- **Descrizione**: lingua del cliente per le email (codice di due lettere).
- **Tipo**: `varchar(5)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: —.

### xmin
- **Descrizione**: colonna di sistema PostgreSQL usata come versione della riga: webhook e gestionale
  possono toccare lo stesso pagamento. Non si crea.

### created_at / updated_at / deleted_at
- **Legacy**: `online_transaction_details.createdAt` / `updatedAt` / —
- **Descrizione**: creazione / modifica riga. `deleted_at` esposto per uniformità: la tabella è
  **append/stato**, non si soft-elimina (scrittura contabile, retention 10 anni).
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `now()` / `now()` / `NULL`.
- **Nullabile**: No / No / Sì.
- **Relazioni**: Global Query Filter EF su `deleted_at` (di fatto sempre `NULL`).

## Valutazione JSON

Nessun JSON. Gli importi-stringa legacy diventano `numeric`; lo stato Stripe grezzo è una colonna
dedicata, non un blob.

## Suggerimenti per le prestazioni

- ~38k righe e in crescita: la tabella "calda" del dominio. Gli indici su `stripe_payment_intent_id`
  (idempotenza webhook) e `reservation_public_id` (refund/conferma) eliminano i full scan del legacy
  ([`docs/01 §6`](../../../progettazione/01-criticita-e-indicazioni-backend.md)).
- **Idempotenza webhook** basata su `event.id` Stripe persistito in una tabella `payment` di supporto
  (outbox/inbox), **non** sullo stato derivato dell'entità (`status`): un redelivery dopo crash deve
  poter rieseguire ([`docs/01 §6`](../../../progettazione/01-criticita-e-indicazioni-backend.md)).
- Partizionamento per anno di `occurred_at` quando lo storico supera qualche milione di righe (retention
  24 mesi online + archivio S3).
- Indice parziale su `status IN ('pending','authorized')` mantiene piccolo l'insieme "hold da gestire".

## Implementazione .NET

`Charge` è l'**aggregate root** dell'area `Transaction` in `Module.Payment`, schema `payment`: ancora dei
webhook e dei rimborsi ([`payment_transaction_refunds`](payment_transaction_refunds.md)). Parla con Stripe
tramite `Stripe.net` dietro `IPaymentGateway`, mai direttamente dal dominio.

- Entità: `Module.Payment/Domain/Entities/Charge.cs` (apertura, blocco, incasso, rifiuto, annullamento,
  rimborsi, spostamento del blocco).
- Mapping: `Module.Payment/Infrastructure/Configurations/ChargeConfiguration.cs`.
- Enum: `Domain/Enums/` — `TransactionSubject`, `OnlinePaymentType`, `SalesChannel`, `ChargeStatus`,
  `ChargeRouting`, `CommissionChannel` (tipi PostgreSQL `payment.transaction_subject`,
  `payment.online_payment_type`, `payment.sales_channel`, `payment.charge_status`, `payment.charge_routing`,
  `payment.commission_channel`).
- API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

### Relazioni

`property_id`, `reservation_public_id`, `customer_public_id` sono `uuid` copiati da C2/C1/C5: solo
`.HasComment`, nessuna FK cross-schema. `connected_account_id` referenzia
[`payment_gateway_connected_accounts`](payment_gateway_connected_accounts.md), stesso schema `payment`:
FK EF reale, nullable (`Restrict`); così anche `request_link_id` →
[`payment_request_links`](payment_request_links.md). Referenziata (FK interna, definite sulle rispettive Configuration) da
`payment_transaction_refunds.charge_id` e `payment_ledger_entries.source_ref_id` (quando `source =
online_gateway`).

`ISoftDeletable` è implementato solo per uniformità (`deleted_at` sempre `NULL` in pratica, mai valorizzato
da comandi applicativi — append-only); `IAuditable` implementato.

### Note di migrazione

- `online_transaction_details` → cast `varchar` → `numeric` con bonifica sui 4 importi
  (`paid_payment`/`hold_payment`/`pending_payment`/`application_fee_amount`).
- `status` (casing Stripe misto) → `ChargeStatus` normalizzato (`"Uncaptured"` → `Authorized`) +
  `stripe_status` grezzo conservato verbatim nella colonna dedicata.
- `booking_id`/`reservation_id` (`int`/`""`/`varchar`, alternativi) → `reservation_public_id` unico via
  mappa C1; stringa vuota → `NULL` reale.
- `isIframe` (int 0/1) → `sales_channel` (`RedirectCheckout`/`Iframe`).
- Acconti (`advance_balance`): `hold_amount = 0` e, se `paid_amount > 0`, `pending_amount = 0` (il legacy
  ripete la stessa metà nei tre importi; vedi `hold_amount`).
- `stripe_transaction_id` diviso per prefisso: `pi_` → `stripe_payment_intent_id`, `ch_` →
  `stripe_charge_id`, `plink_`/`cs_` → `stripe_legacy_reference`.
- `connected_account_id` ricostruito da `stripe_connected_id` via lookup su
  `payment_gateway_connected_accounts.stripe_account_id`.
- Idempotenza webhook basata su `event.id` Stripe persistito in una tabella di supporto inbox/outbox del
  modulo, non sullo stato derivato `status` ([`docs/01 §6`](../../../progettazione/01-criticita-e-indicazioni-backend.md)).
- `amount`, `routing`, `channel` sulle righe legacy (applicato da utility 01,
  `custom_transforms/payment_transaction_charges.py`):
  - `amount = paid_amount - application_fee_amount` (minimo `0`);
  - `routing = destination` se `application_fee_amount > 0`, altrimenti `direct`;
  - `channel` da `subject_kind` + `sales_channel`: `beach_`/`services_` + `site`/`iframe`.

  È un'**approssimazione**: il legacy registrava di rado la commissione, quindi alcune righe possono avere
  il `routing` sbagliato. Un rimborso di un vecchio pagamento sul conto sbagliato semplicemente fallisce
  e si fa a mano.
