# Tabella `payment_stripe_connect_states`

> **Dominio**: C3 — `payment` · **sottoarea**: `gateway` · **schema**: `payment` · **nome flat**:
> `payment_stripe_connect_states` · **forma canonica**: `payment.stripe_connect_states`.
>
> Nuova (2026-12-15). Nel legacy non esiste: lo `state` dell'OAuth Connect era il `propertyId` in chiaro.
> API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

---

## Descrizione

Valori `state` del collegamento OAuth di uno stabilimento al suo conto Stripe
([`payment_gateway_connected_accounts`](payment_gateway_connected_accounts.md)).

- Li **crea il server** all'avvio del collegamento: valore casuale, legato a utente e stabilimento.
- Il front lo riceve, Stripe lo rimanda al ritorno e il front lo ripassa insieme al codice.
- Vale **10 minuti** e **una volta sola**: al ritorno si segna `used_at` con un solo `UPDATE` condizionato
  (stesso utente, stesso stabilimento, non usato, non scaduto); se non tocca nessuna riga il collegamento
  si rifiuta.

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_stripe_connect_states` | `id` | PK | — |
| `uq_payment_stripe_connect_states_state` | `state` | UNIQUE | lettura al ritorno da Stripe |
| `ix_payment_stripe_connect_states_expires` | `expires_at` | btree | pulizia delle righe scadute |

## Campi

| Colonna | Tipo | Null | Default | Descrizione |
|---|---|---|---|---|
| `id` | `bigint` identity | No | identità | PK tecnica |
| `state` | `varchar(64)` | No | — | valore casuale restituito al front e rimandato da Stripe |
| `user_id` | `uuid` | No | — | utente che ha avviato il collegamento (identity, nessuna FK) |
| `property_id` | `uuid` | No | — | stabilimento da collegare (`public_id` di `catalog.properties`, nessuna FK) |
| `expires_at` | `timestamptz` | No | — | oltre questo momento non vale più (creazione + 10 minuti) |
| `used_at` | `timestamptz` | Sì | `NULL` | usato: non vale più |
| `created_at` | `timestamptz` | No | `now()` | creazione della riga |

Niente `updated_at` / `deleted_at`: la riga si scrive una volta e si segna usata.

## Implementazione .NET

`Module.Payment/Domain/Entities/StripeConnectState.cs` (durata in `StripeConnectState.Lifetime`),
`Infrastructure/Configurations/StripeConnectStateConfiguration.cs`; uso in
`Infrastructure/Repositories/OnlinePaymentRepository.cs`.
