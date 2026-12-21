# Tabella `payment_due_reminders`

> **Dominio**: C3 — `payment` · **sottoarea**: `reminders` · **schema**: `payment` · **nome flat**:
> `payment_due_reminders` · **forma canonica**: `payment.due_reminders`.
>
> Nuova (2026-12-14): lo «Scadenziario» del nuovo gestionale. Nel legacy non esiste. API in
> [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md).

---

## Descrizione

Promemoria liberi di importi che lo stabilimento deve **ricevere** o **pagare** (fornitori), con una scadenza.

- **Nessun legame** con prenotazioni e incassi: segnarlo «Pagato» cambia solo il suo stato.
- **Ripetizione**: una scadenza che si ripete crea la successiva quando viene segnata pagata.
- **Avvisi in campanella** a titolare, amministratore e manager: uno prima della scadenza, poi uno al giorno per 7
  giorni dopo la scadenza, finché non è pagato.

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_due_reminders` | `id` | PK | — |
| `uq_payment_due_reminders_public_id` | `public_id` | UNIQUE | id pubblico |
| `ix_payment_due_reminders_property_due` | `(property_id, due_date) WHERE deleted_at IS NULL` | btree parziale | elenco dello stabilimento |
| `ix_payment_due_reminders_unpaid_due` | `due_date WHERE deleted_at IS NULL AND status = 'unpaid'` | btree parziale | job degli avvisi |

## Campi

| Colonna | Tipo | Null | Default | Descrizione |
|---|---|---|---|---|
| `id` | `bigint` identity | No | identità | PK tecnica |
| `public_id` | `uuid` | No | — | id pubblico |
| `property_id` | `uuid` | No | — | stabilimento (`public_id` di `catalog.properties`, nessuna FK) |
| `kind` | `enum payment.due_reminder_kind` (`receivable`, `payable`) | No | — | da ricevere o da pagare |
| `status` | `enum payment.due_reminder_status` (`unpaid`, `paid`) | No | — | lo cambia solo il gestore |
| `customer_id` | `uuid` | Sì | `NULL` | cliente dello stabilimento, facoltativo |
| `counterparty_name` | `varchar(160)` | No | — | con chi è il conto, come lo ha scritto il gestore |
| `description` | `varchar(500)` | Sì | `NULL` | per cosa è il pagamento |
| `amount` | `numeric(12,2)` | No | — | importo; CHECK `amount > 0` |
| `due_date` | `date` | No | — | giorno di scadenza (calendario italiano) |
| `repeat_every_days` | `smallint` | Sì | `NULL` | scadenza che si ripete; CHECK `> 0` |
| `note` | `varchar(1000)` | Sì | `NULL` | nota libera |
| `paid_at` | `timestamptz` | Sì | `NULL` | quando è stato segnato pagato |
| `due_soon_notified_at` | `timestamptz` | Sì | `NULL` | avviso di scadenza vicina mandato; si azzera cambiando la data |
| `overdue_notifications` | `smallint` | No | — | avvisi di scadenza superata mandati per la data attuale |
| `last_overdue_notified_at` | `timestamptz` | Sì | `NULL` | ultimo avviso di scadenza superata |
| `created_by_user_id` | `uuid` | Sì | `NULL` | chi l'ha creato |
| `created_at` / `updated_at` / `deleted_at` | `timestamptz` | No / No / Sì | `now()` / `now()` / `NULL` | `deleted_at` = eliminato dal gestore |

Controllo delle modifiche contemporanee con `xmin` (colonna di sistema).

## Implementazione .NET

`Module.Payment/Domain/Entities/DueReminder.cs`, `Infrastructure/Configurations/DueReminderConfiguration.cs`; job
`ReminderJob` (`Payment:Jobs`).
