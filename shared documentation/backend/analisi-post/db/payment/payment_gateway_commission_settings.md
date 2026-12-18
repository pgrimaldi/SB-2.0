# Tabella `payment_gateway_commission_settings`

> **Dominio**: C3 — `payment` · **sottoarea**: `gateway` · **schema**: `payment` · **nome flat**:
> `payment_gateway_commission_settings` · **forma canonica**: `payment.gateway_commission_settings`.
>
> Sostituisce il JSON [`properties.commissionAmount`](../../../analisi-pre/db/properties.md)
> (`{onlineCommission, iframeCommission}`, default `{6,6}`) **e** le due liste hardcoded nel frontend
> `COMMISSION_FREE_PROPERTY_IDS` / `CONNECTED_AND_PLATFORM_ACCOUNT_PROPERTIES`
> ([`properties.md` §commissionAmount](../../../analisi-pre/db/properties.md)). Campo cross-dominio
> C2 → C3 ([`docs/03-gestione-dati.md` §6](../../../progettazione/03-gestione-dati.md),
> [`_feature-tabelle.md` → "Campi che escono da C2"](../_feature-tabelle.md)). Fonti:
> [`analisi-pre/db/properties.md`](../../../analisi-pre/db/properties.md),
> [`docs/03-gestione-dati.md` §6](../../../progettazione/03-gestione-dati.md),
> [`docs/01-criticita-e-indicazioni-backend.md` §6](../../../progettazione/01-criticita-e-indicazioni-backend.md).

---

## Descrizione

**Una riga per stabilimento**: il **tasso di commissione** che la piattaforma trattiene sugli incassi
online (`application_fee_amount` di Stripe Connect), differenziato per canale (sito pubblico vs widget
iframe su sito terzo) più la fee fissa per transazione. Oggi il calcolo è **tutto lato client**
(`ArithmaticService.calculateBookingTotal`) e il backend non ricalcola: nella riscrittura la commissione
si calcola **server-side** in C3 al momento della creazione del PaymentIntent
([`payment_transaction_charges`](payment_transaction_charges.md)).

Correzioni rispetto al legacy:

- **JSON `{onlineCommission, iframeCommission}`** (a volte una stringa `"2"`, a volte JSON malformato) →
  due colonne `numeric(5,2)`.
- **Fee fissa `+ 0.5`** cablata nella formula frontend → colonna `fixed_fee_amount` (default `0.50`).
- **Esenzioni via liste di `propertyId` hardcoded nel bundle** (5 "commission free via iframe" + 1
  "connected and platform account") → `exemption` **enum** (verifica di esclusività: un solo motivo di
  esenzione per stabilimento, [`docs/03 §3.10`](../../../progettazione/03-gestione-dati.md)).
- **Nessun `UNIQUE`** → `UNIQUE(property_id)`.
- **`onlineCommission`/`iframeCommission` non esclusivi** (canali diversi, entrambi applicabili) →
  restano **due colonne**, non un enum.

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_gateway_commission_settings` | `id` | PK | — |
| `uq_..._property` | `(property_id) WHERE deleted_at IS NULL` | UNIQUE parziale | 1 riga per stabilimento |

## Campi

### id
- **Legacy**: nessuno (era un campo su `properties`)
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK.

### property_id
- **Legacy**: `properties.id` (la riga possiede `commissionAmount`)
- **Descrizione**: stabilimento.
- **Tipo**: `uuid` (= `public_id` di `catalog_properties`).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **`public_id` (uuid) copiato** da C2 [`catalog_properties`](../catalog/catalog_properties.md); `UNIQUE`. Tipo soggetto a [D-01](../_domande-committente.md).

### beach_site_* / beach_iframe_* / services_site_* / services_iframe_* / payment_link_*
- **Legacy**: `properties.commissionAmount` (`onlineCommission`, `iframeCommission`) + la costante `+ 0.5` della formula
  frontend; le liste di esenti del bundle **non** si portano (decisione del committente: nessuno esente dal 2027).
- **Descrizione**: commissione di Summer Booking per **canale** (2026-12-14, sostituisce `online_rate`, `iframe_rate`,
  `fixed_fee_amount`, `exemption`):
  - `beach_site`: postazioni dal sito e dall'app;
  - `beach_iframe`: postazioni dall'iframe sul sito dello stabilimento;
  - `services_site`, `services_iframe`: servizi;
  - `payment_link`: link di pagamento e tavoli.

  Per ognuno:
  - `<canale>_rate`: percentuale;
  - `<canale>_fixed_fee`: fisso in euro;
  - `<canale>_exempt`: Summer Booking non prende niente, il cliente paga il prezzo e lo stabilimento i costi di Stripe.
- **Tipo**: `numeric(5,2)` / `numeric(12,2)` / `boolean`.
- **Default**: `6.00` / `0.50` / `false`.
- **Nullabile**: No.
- **Relazioni**: in .NET un *complex type* `ChannelCommission(Rate, FixedFee, Exempt)` per canale; versione per il
  controllo delle modifiche dal `xmin` della riga.
- **Migrazione dei dati esistenti**: sito, app e link dalla percentuale `online_rate`, i due iframe da `iframe_rate`, il
  fisso da `fixed_fee_amount`; nessuno esente. Utility 01 allineata.

### created_at / updated_at / deleted_at
- **Legacy**: `properties.createdAt` / `updatedAt` / —
- **Descrizione**: creazione / modifica / soft-delete (cessazione stabilimento).
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `now()` / `now()` / `NULL`.
- **Nullabile**: No / No / Sì.
- **Relazioni**: Global Query Filter EF su `deleted_at`.

## Valutazione JSON

Il JSON legacy `commissionAmount` (2 chiavi) → 2 colonne `numeric`. Nessun JSON nel nuovo schema.

## Suggerimenti per le prestazioni

- ~1 riga per stabilimento; letta al calcolo del totale di ogni checkout online. Candidata a **cache**
  per `property_id`.
- Nessun indice oltre a PK + `UNIQUE(property_id)`.
- La sostituzione delle liste hardcoded con `exemption` elimina un deploy del frontend per ogni nuova
  property esente.

## Implementazione .NET

Entità `Module.Payment/Domain/Entities/GatewayCommissionSetting.cs` (cinque `ChannelCommission` e il calcolo
`ChannelCommission.On(importo)`, arrotondato al centesimo), mapping in
`Infrastructure/Configurations/GatewayCommissionSettingConfiguration.cs` (colonne `<canale>_rate`, `_fixed_fee`,
`_exempt`). Il vecchio enum `payment.commission_exemption` è stato eliminato; il tipo .NET `CommissionExemption` resta
solo perché lo citano le migration già applicate. API del systemadmin in
[`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).
