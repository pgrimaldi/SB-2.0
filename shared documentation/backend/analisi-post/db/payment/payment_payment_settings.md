# Tabella `payment_payment_settings`

> **Dominio**: C3 — `payment` · **sottoarea**: `settings` · **schema**: `payment` · **nome flat**:
> `payment_payment_settings` · **forma canonica**: `payment.payment_settings`.
>
> Nuova (2026-12-14). API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

---

## Descrizione

Impostazioni dei pagamenti dello stabilimento, una riga al massimo; senza riga valgono i predefiniti.

- **Metodi online spenti**: lo stabilimento spegne alcuni dei metodi online decisi da Summer Booking (configurazione
  `Payment:Online:Methods`).
- **Aliquota IVA dei consumi**: quella dei consumi che le casse esterne mandano senza aliquota.

## Campi

| Colonna | Tipo | Null | Default | Descrizione |
|---|---|---|---|---|
| `id` | `bigint` identity | No | identità | PK tecnica |
| `property_id` | `uuid` | No | — | stabilimento; UNIQUE `uq_payment_payment_settings_property` |
| `disabled_online_methods` | `payment.online_method[]` (`card`, `apple_pay`, `google_pay`, `paypal`, `klarna`, `satispay`) | No | `'{}'` | metodi online che lo stabilimento non offre |
| `consumption_vat_rate` | `numeric(5,2)` | No | `10` | aliquota IVA %; CHECK fra 0 e 100 |
| `created_at` / `updated_at` | `timestamptz` | No | `now()` | — |

Controllo delle modifiche contemporanee con `xmin` (colonna di sistema).

## Implementazione .NET

`Module.Payment/Domain/Entities/PaymentSettings.cs`, `Infrastructure/Configurations/PaymentSettingsConfiguration.cs`.
