# Tabella `payment_customer_gateway_profiles`

> **Dominio**: C3 — `payment` · **sottoarea**: `gateway` · **schema**: `payment` · **nome flat**:
> `payment_customer_gateway_profiles` · **forma canonica**: `payment.customer_gateway_profiles`.
>
> Ricostruisce da zero [`user_stripe_card_details`](../../../analisi-pre/db/user_stripe_card_details.md)
> (0 righe, feature non operativa end-to-end) e assorbe [`users.stripeCustomerId`](../../../analisi-pre/db/users.md)
> (C5 → C3, [`docs/03-gestione-dati.md` §6](../../../progettazione/03-gestione-dati.md)). Fonti:
> [`analisi-pre/db/user_stripe_card_details.md`](../../../analisi-pre/db/user_stripe_card_details.md),
> [`analisi-pre/db/users.md` §stripeCustomerId](../../../analisi-pre/db/users.md),
> [`docs/03-gestione-dati.md` §2.4ter, §6](../../../progettazione/03-gestione-dati.md),
> [`docs/80-retention.md` §3.2](../../../progettazione/80-retention.md).

---

## Descrizione

**Una riga per account cliente registrato (2026-12-15)**: la mappatura `account del cliente → Stripe
Customer` (`cus_…`) **sulla piattaforma** di Summer Booking. Le carte salvate del cliente valgono quindi
per **tutti gli stabilimenti**; `connected_account_id` resta sempre `NULL`. Contiene
**solo** id/oggetti Stripe — **mai** PAN/CVC/scadenza ([`docs/11-modulo-privacy.md`](../../../progettazione/11-modulo-privacy.md)).

Correzioni rispetto al legacy:

- **Model disallineato dallo schema** (`propertyId` nel model, assente a DB) → colonna reale
  `connected_account_id` (FK interna).
- **Nome fuorviante** `stripeCustomerCardId` (è un *Customer*, non una carta) → `stripe_customer_id`.
- **`token` colonna morta** (solo `...2` senza chiamanti) → non migrata.
- **`users.stripeCustomerId`** (che per errore conteneva anche id `acct_` Connect) → qui, solo `cus_…`
  validati.
- **Nessun `UNIQUE`** → un solo Customer Stripe per account cliente (`UNIQUE(customer_public_id)` parziale).
- **Alternativa**: se si delega interamente la gestione carte a Stripe (Customer creato al volo dal
  PaymentElement), questa tabella si può **eliminare** — vedi [D-34](../_domande-committente.md).

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_customer_gateway_profiles` | `id` | PK | — |
| `uq_..._customer_platform` | `(customer_public_id) WHERE deleted_at IS NULL AND connected_account_id IS NULL` | UNIQUE parziale | un solo Customer Stripe della piattaforma per account cliente |
| `uq_..._stripe_customer` | `(stripe_customer_id)` | UNIQUE | id Stripe non riusabile |
| `ix_..._account` | `(connected_account_id)` | btree | resta dallo schema precedente (colonna sempre `NULL`) |

## Campi

### id
- **Legacy**: `user_stripe_card_details.id`
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK.

### customer_public_id
- **Legacy**: `user_stripe_card_details.userId` (`int`, id `users`) / `users.id`
- **Descrizione**: account del cliente registrato sulla piattaforma, titolare del Customer Stripe della
  piattaforma con le carte salvate valide per tutti gli stabilimenti. **Riferimento vivo** a identity.
- **Tipo**: `uuid` (= `public_id` dell'account del cliente registrato in identity).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **`public_id` (uuid) copiato** da identity — nessuna FK cross-schema; `UNIQUE` parziale.

### connected_account_id
- **Legacy**: `user_stripe_card_details.propertyId` (nel model, **assente** a schema → tutti i percorsi rompevano)
- **Descrizione**: **sempre `NULL`**: il Customer Stripe e le carte salvate vivono sulla piattaforma, non
  sul conto dello stabilimento.
- **Tipo**: `bigint`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: **FK interna** → [`payment_gateway_connected_accounts.id`](payment_gateway_connected_accounts.md) (stesso schema `payment`).

### stripe_customer_id
- **Legacy**: `user_stripe_card_details.stripeCustomerCardId` (`varchar(255)`)
- **Descrizione**: id del Customer Stripe (`cus_…`) sulla piattaforma. Identificativo esterno opaco.
- **Tipo**: `varchar(255)`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: `UNIQUE`; passato a `paymentMethods.list({ customer })` / `attach`; copiato in
  `payment_transaction_charges.stripe_customer_id`.

### default_payment_method_id
- **Legacy**: nessuno (il legacy elencava sempre tutte le carte, nessun default)
- **Descrizione**: id del PaymentMethod Stripe (`pm_…`) marcato come predefinito dal cliente.
- **Tipo**: `varchar(40)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: pre-selezione al checkout; il dettaglio carta (brand, last4, exp) **non** si persiste,
  si legge da Stripe on-demand.

### last_used_at
- **Legacy**: nessuno
- **Descrizione**: ultimo utilizzo di una carta salvata di questo profilo — guida la retention.
  **Deciso dal titolare (2026-09-17, D-34 in [`_domande-committente.md`](../_domande-committente.md),
  risolta)**: eliminazione **solo** dopo 24 mesi di inattività — la chiusura dell'account **non**
  anticipa la cancellazione, il profilo permane fino allo scadere del timer anche se l'account chiude
  prima ([`docs/05-ottimizzazioni-db.md` §1](../../../progettazione/05-ottimizzazioni-db.md),
  [`docs/82-retention-data.md` §3.2](../../../progettazione/82-retention-data.md)). Il job di cleanup deve
  quindi scattare solo sul timer di inattività, mai sull'evento "chiusura account".
- **Tipo**: `timestamptz`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: aggiornato dopo un pagamento andato a buon fine con carta salvata.

### created_at / updated_at / deleted_at
- **Legacy**: `user_stripe_card_details.createdAt` / `updatedAt` / —
- **Descrizione**: creazione / modifica / soft-delete (retention per inattività — non la chiusura
  account, vedi `last_used_at` sopra).
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `now()` / `now()` / `NULL`.
- **Nullabile**: No / No / Sì.
- **Relazioni**: Global Query Filter EF su `deleted_at`; hard-delete a valle su richiesta GDPR (nessun
  vincolo fiscale su questo dato).

## Valutazione JSON

Nessun JSON. Il dettaglio carta (PAN/brand/last4/exp) **non** si conserva: vive su Stripe, letto
on-demand.

## Suggerimenti per le prestazioni

- Volume basso (≈ clienti registrati con carta salvata). Lettura puntuale per `customer_public_id` su
  indice unico.
- Nessuna aggregazione. `last_used_at` serve solo al job di retention.

## Implementazione .NET

`CustomerGatewayProfile` è un'**entità semplice** dell'area `Gateway` in `Module.Payment`, schema
`payment`: 1 riga per account cliente registrato, nessun evento di dominio. Contiene solo id/oggetti Stripe —
mai PAN/CVC/scadenza; la tokenizzazione carte avviene **solo client-side**, il backend riceve al più `pm_…`.

- Entità: `Module.Payment/Domain/Entities/CustomerGatewayProfile.cs`.
- Mapping: `Module.Payment/Infrastructure/Configurations/CustomerGatewayProfileConfiguration.cs`.
- API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

### Relazioni

`customer_public_id` è un `uuid` copiato da identity: solo `.HasComment`, nessuna FK — riferimento vivo
ma cross-modulo. `connected_account_id` resta FK EF verso
[`payment_gateway_connected_accounts`](payment_gateway_connected_accounts.md) (`Restrict`), ma è sempre
`NULL`.

`ISoftDeletable` + `IAuditable`: implementati.

### Note di migrazione

- `user_stripe_card_details` è vuota (0 righe) → nessun dato da importare da lì.
- `users.stripeCustomerId`: importare solo i valori `cus_…` sintatticamente validi, scartando gli
  `acct_…` finiti lì per errore; `connected_account_id` resta `NULL`.
- Job di retention `PurgeInactiveGatewayProfiles` (24 mesi `last_used_at` senza uso / chiusura account)
  → detach dei PaymentMethod su Stripe seguito da hard-delete della riga (nessun vincolo fiscale su
  questo dato, GDPR-friendly).
- [D-34](../_domande-committente.md) resta aperta: valutare se eliminare del tutto la tabella e delegare
  interamente a Stripe (Customer creato al volo dal PaymentElement).
