# Tabella `payment_gateway_connected_accounts`

> **Dominio**: C3 — `payment` · **sottoarea**: `gateway` · **schema**: `payment` · **nome flat**:
> `payment_gateway_connected_accounts` · **forma canonica**: `payment.gateway_connected_accounts`.
>
> Sostituisce [`stripe_configrations`](../../../analisi-pre/db/stripe_configrations.md) (44 righe reali,
> ~1 per stabilimento). Fonti:
> [`analisi-pre/db/stripe_configrations.md`](../../../analisi-pre/db/stripe_configrations.md),
> [`docs/03-gestione-dati.md` §2.4ter, §4](../../../progettazione/03-gestione-dati.md),
> [`docs/01-criticita-e-indicazioni-backend.md` §6](../../../progettazione/01-criticita-e-indicazioni-backend.md),
> [`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md).

---

## Descrizione

**Una riga per stabilimento**: l'account **Stripe Connect (connected account)** del venditore, con cui la
piattaforma incassa per suo conto i pagamenti online (`Stripe-Account` / `destination` nelle chiamate
Stripe). La presenza di una riga attiva è la pre-condizione della prenotazione online con pagamento;
alla cessazione del contratto la riga si soft-elimina e il collegamento Connect si revoca
([`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md)).

**Conto condiviso fra stabilimenti (2026-12-15).** Il conto è uno Stripe Standard collegato con OAuth
(stato in [`payment_stripe_connect_states`](payment_stripe_connect_states.md)). Lo stesso conto Stripe può
servire più stabilimenti **dello stesso titolare** (`owner_user_id`): resta una riga per stabilimento, ma
`stripe_account_id` non è più unico. Un nuovo collegamento riusa la riga dello stabilimento (riparte da
`pending`, `revoked_at` torna `NULL`).

Correzioni rispetto al legacy:

- **Nome con refuso** (`stripe_configrations`) + `camelCase` → `snake_case`.
- **Nessun `UNIQUE(propertyId)`** (garantito solo da `findOne` prima della `create`; al login si
  prendeva `stripe_configrations[0]`) → `UNIQUE(property_id)` parziale.
- **Bug `update` con `where: { id: req.body.userId }`** (la ri-connessione non aggiornava nulla) →
  upsert per `property_id`.
- **Accoppiamento implicito** `deleteStripeAccount` → `properties.serviceOnlineBooking = 0` in due
  tabelle → l'effetto sul canale online resta in C2, guidato da un **evento** `ConnectedAccountRevoked`.
- **`sellerStripeConnectId` referenziato per valore** da `online_transaction_details.stripe_connected_id`
  → qui è FK interna allo schema `payment` ([`payment_transaction_charges`](payment_transaction_charges.md)).

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_gateway_connected_accounts` | `id` | PK | — |
| `uq_..._property` | `(property_id) WHERE deleted_at IS NULL` | UNIQUE parziale | 1 account attivo per stabilimento (mancava) |
| `ix_..._stripe_account` | `(stripe_account_id) WHERE deleted_at IS NULL AND revoked_at IS NULL` | btree parziale | stabilimenti serviti da un conto (webhook `account.updated`, conto condiviso); non più UNIQUE |
| `ix_..._onboarding` | `(onboarding_state) WHERE deleted_at IS NULL` | btree parziale | cruscotto "account incompleti / da riconciliare" |

## Campi

### id
- **Legacy**: `stripe_configrations.id`
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK; referenziata (FK interna) da `payment_transaction_charges.connected_account_id`.

### property_id
- **Legacy**: `stripe_configrations.propertyId` (`int`, impostato dal parametro `state` dell'OAuth Connect)
- **Descrizione**: stabilimento proprietario dell'account.
- **Tipo**: `uuid` (= `public_id` di `catalog_properties`).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **`public_id` (uuid) copiato** da C2 [`catalog_properties`](../catalog/catalog_properties.md) — nessuna FK cross-schema; `UNIQUE` parziale. Tipo `uuid`/`bigint` soggetto a [D-01](../_domande-committente.md).

### stripe_account_id
- **Legacy**: `stripe_configrations.sellerStripeConnectId` (`varchar(255)`, indice non-unico)
- **Descrizione**: id del connected account Stripe (`acct_…`), da `response.stripe_user_id` dello scambio
  OAuth `authorization_code`. Identificativo esterno **opaco** ([`docs/03 §2.4ter`](../../../progettazione/03-gestione-dati.md)).
- **Tipo**: `varchar(32)` (formato `acct_` + 16 alfanumerici; margine).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **non unico**: lo stesso conto può stare su più righe, solo fra stabilimenti dello stesso
  `owner_user_id`. Usato come `Stripe-Account` in tutte le operazioni per conto del venditore; congelato in
  `payment_transaction_charges.stripe_account_id_snapshot` per audit. Colonna **propria** di questa
  entità → nessun suffisso `_snapshot` qui.

### onboarding_state
- **Legacy**: nessuno (il legacy non traccia lo stato di onboarding Connect)
- **Descrizione**: stato di completamento del connected account lato Stripe.
- **Tipo**: `enum payment.connect_onboarding_state` — valori: `pending` (link creato, onboarding non
  concluso), `restricted` (Stripe richiede altri dati / capability non attive), `active`
  (charges + payouts abilitati), `rejected`, `disabled`.
- **Default**: `pending`.
- **Nullabile**: No.
- **Relazioni**: aggiornato dal webhook `account.updated`; `active` è la condizione perché C2 tenga
  acceso il canale "prenotazione online con pagamento".

### charges_enabled / payouts_enabled
- **Legacy**: nessuno
- **Descrizione**: copia degli omonimi flag Stripe `account.charges_enabled` / `payouts_enabled`
  (comodità di lettura senza chiamare l'API).
- **Tipo**: `boolean` ciascuno.
- **Default**: `false` / `false`.
- **Nullabile**: No / No.
- **Relazioni**: mantenuti dal webhook `account.updated`.

### connected_at
- **Legacy**: `stripe_configrations.createdAt` (di fatto = data di connessione)
- **Descrizione**: quando l'account è stato collegato.
- **Tipo**: `timestamptz`.
- **Default**: `now()`.
- **Nullabile**: No.
- **Relazioni**: —.

### revoked_at
- **Legacy**: nessuno (il legacy fa `destroy` della riga)
- **Descrizione**: quando il collegamento Connect è stato revocato (cessazione contratto / cambio
  account). Distinto da `deleted_at` per conservare la storia della revoca.
- **Tipo**: `timestamptz`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: valorizzato insieme all'evento `ConnectedAccountRevoked` verso C2.
- **Stato dopo la migrazione (2026-10-01)**: **interamente NULL** sulle 44 righe storiche, con un **segnaposto dichiarato** nella mapping spec. Il motivo si legge nella riga «Legacy» qui sopra: se indica una fonte, il dato **esiste** nel legacy e la conversione non è stata fatta (tipicamente un parsing rinviato); se indica «—», non c'è nulla da migrare e la colonna va popolata dal nuovo backend. Censita fra le colonne vuote di `analisi-pre/db-no-copied/_colonne-vuote.md` (Parte 1); la voce M13 che ha prodotto questa nota e' nella Parte C di `analisi-pre/db-no-copied/_mancanti-da-sistemare.md`.

### owner_user_id
- **Legacy**: nessuno
- **Descrizione**: titolare dello stabilimento al momento del collegamento. Lo stesso conto Stripe si
  condivide solo fra stabilimenti dello stesso titolare.
- **Tipo**: `uuid` (utente di identity, nessuna FK).
- **Default**: `NULL`.
- **Nullabile**: Sì (righe migrate).
- **Relazioni**: —.

### connected_by_user_id
- **Legacy**: nessuno
- **Descrizione**: utente che ha collegato il conto.
- **Tipo**: `uuid` (utente di identity, nessuna FK).
- **Default**: `NULL`.
- **Nullabile**: Sì (righe migrate).
- **Relazioni**: —.

### created_at / updated_at / deleted_at
- **Legacy**: `stripe_configrations.createdAt` / `updatedAt` / —
- **Descrizione**: creazione / modifica / soft-delete (alla cessazione dello stabilimento).
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `now()` / `now()` / `NULL`.
- **Nullabile**: No / No / Sì.
- **Relazioni**: Global Query Filter EF su `deleted_at`.

## Valutazione JSON

Nessun JSON. Il legacy non ne aveva; i pochi campi sono scalari tipizzati.

## Suggerimenti per le prestazioni

- ~50 righe totali: tabella minuscola, letta all'inizio di ogni flusso di pagamento online. Candidata a
  **cache applicativa** (per `property_id`, invalidata dal webhook `account.updated`).
- `UNIQUE(property_id)` parziale rende la `findOne` per property un lookup su indice, non uno scan.
- Nessun indice oltre a PK + `UNIQUE(property_id)` parziale + `stripe_account_id` + `onboarding_state`.

## Implementazione .NET

`ConnectedAccount` è l'**aggregate root** dell'area `Gateway` in `Module.Payment`, schema `payment`: 1
riga per stabilimento (il conto Stripe può ripetersi), solleva gli eventi di dominio `ConnectedAccountActivated` / `ConnectedAccountRevoked`
consumati (via outbox) da C2. Interagisce con Stripe tramite `Stripe.net` dietro `IPaymentGateway`, mai
direttamente dal dominio.

- Entità: `Module.Payment/Domain/Entities/ConnectedAccount.cs` (collegamento, nuovo collegamento, stato letto
  da Stripe, scollegamento).
- Mapping: `Module.Payment/Infrastructure/Configurations/ConnectedAccountConfiguration.cs`.
- Enum: `Domain/Enums/ConnectOnboardingState.cs` (tipo PostgreSQL `payment.connect_onboarding_state`).
- API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

### Relazioni

`property_id`, `owner_user_id`, `connected_by_user_id` sono `uuid` copiati da C2/identity: solo `.HasComment`, nessuna FK
cross-schema. Referenziata da FK interne allo schema `payment`: `payment_customer_gateway_profiles.connected_account_id`
e `payment_transaction_charges.connected_account_id` (definite sulle rispettive Configuration con
`HasOne(...).WithMany(...)`).

`ISoftDeletable` + `IAuditable`: implementati (soft-delete alla cessazione dello stabilimento).

### Note di migrazione

- 1:1 da `stripe_configrations` per `propertyId` (mappa `legacy_propertyId → public_id` via C2).
- `onboarding_state = Active`, `charges_enabled = true` per le righe esistenti (hanno già incassato in
  produzione); `payouts_enabled` da verificare via API Stripe in fase di import, non assunto.
- Nessun segreto persistito in tabella: l'OAuth Connect non conserva refresh token qui (si usa
  l'access token della piattaforma); un eventuale `stripe_publishable_key` del connected account resta
  derivato/`appsettings`, non colonna.
