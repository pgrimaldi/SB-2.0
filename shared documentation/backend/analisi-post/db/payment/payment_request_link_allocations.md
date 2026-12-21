# Tabella `payment_request_link_allocations`

> **Dominio**: C3 — `payment` · **sottoarea**: `request` · **schema**: `payment` · **nome flat**:
> `payment_request_link_allocations` · **forma canonica**: `payment.request_link_allocations`.
>
> Figlia di [`payment_request_links`](payment_request_links.md). Nessun legacy: il «pagamento di gruppo con un
> link unico» è una funzione nuova, decisa dal committente il 2026-12-16 (riprende l'idea mai realizzata di
> [`parent_bookings`](../../../analisi-pre/db/parent_bookings.md), D-37 in
> [`_domande-committente.md`](../_domande-committente.md)).

---

## Descrizione

**Una riga = la quota di una prenotazione in un link di pagamento di gruppo.** Il gestore manda un link solo
per più prenotazioni di un gruppo (Booking, «Gruppi»); una persona paga per tutte. L'importo del link è la
somma delle quote, divise come nel «Pagamento unico» del gruppo: ogni prenotazione il suo residuo se
l'importo li copre, altrimenti in proporzione ai residui (il centesimo dell'arrotondamento all'ultima).

A pagamento riuscito ogni quota diventa un incasso online della sua prenotazione in
[`payment_ledger_entries`](payment_ledger_entries.md) (chiave `charge:{pagamento}:{prenotazione}`,
`source_ref_id` = il pagamento di [`payment_transaction_charges`](payment_transaction_charges.md)). I
rimborsi si fanno per prenotazione, ognuna al massimo della sua quota ancora da rimborsare (incassi del
pagamento meno uscite collegate allo stesso pagamento); un rimborso fatto dalla dashboard di Stripe, che non
sa di quale prenotazione sia, va alle quote in ordine.

Un link di gruppo con una quota di una prenotazione si annulla tutto quando quella prenotazione viene
annullata, incassata in cassa o riceve un altro link.

Numero, postazioni, cliente e date sono copiati da Booking alla creazione: servono all'incasso e ai rimborsi
senza chiedere di nuovo a Booking.

## Indici

| Indice | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_payment_request_link_allocations` | `id` | PK | — |
| `uq_..._link_reservation` | `(link_id, reservation_public_id)` | UNIQUE | una quota per prenotazione nello stesso link |
| `ix_..._reservation` | `(reservation_public_id)` | btree | link di gruppo e pagamenti di una prenotazione (annullo dei link aperti, rimborsi) |

## Campi

### id
- **Legacy**: nessuno
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK. L'ordine degli `id` è l'ordine delle quote (incassi, rimborsi della dashboard).

### link_id
- **Legacy**: nessuno
- **Descrizione**: link di pagamento di gruppo a cui la quota appartiene.
- **Tipo**: `bigint`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **FK interna** → [`payment_request_links.id`](payment_request_links.md), `ON DELETE CASCADE`.

### reservation_public_id
- **Legacy**: nessuno
- **Descrizione**: prenotazione che riceve la quota.
- **Tipo**: `uuid` (= `public_id` di `booking_reservations`).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **`public_id` (uuid) copiato** da C1 [`booking_reservations`](../booking/booking_reservations.md), nessuna FK cross-schema.

### amount
- **Legacy**: nessuno
- **Descrizione**: parte dell'importo del link che va alla prenotazione; non oltre il suo residuo alla creazione.
- **Tipo**: `numeric(12,2)`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: `CHECK (amount > 0)`; la somma delle quote è `payment_request_links.amount`.

### booking_number_snapshot / spot_labels_snapshot / customer_name_snapshot / stay_from / stay_to
- **Legacy**: nessuno
- **Descrizione**: numero della prenotazione, postazioni, nome del cliente della prenotazione, primo e ultimo
  giorno, copiati da Booking: voci dell'incasso e dei rimborsi, elenco «Richieste di pagamento» e pagina
  pubblica del link.
- **Tipo**: `varchar(40)` / `varchar(500)` / `varchar(200)` / `date` / `date`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: copie, nessuna FK.

### customer_public_id
- **Legacy**: nessuno
- **Descrizione**: cliente a cui va l'incasso: chi paga, se il gestore l'ha indicato, altrimenti il cliente
  della prenotazione (come nel «Pagamento unico»).
- **Tipo**: `uuid` (identity, nessuna FK).
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: —.

### created_at
- **Legacy**: nessuno
- **Descrizione**: creazione della riga (insieme al link).
- **Tipo**: `timestamptz`.
- **Default**: `now()`.
- **Nullabile**: No.
- **Relazioni**: —.

## Valutazione JSON

Nessun JSON: le quote sono righe tipizzate, interrogate per prenotazione.

## Suggerimenti per le prestazioni

- Poche righe per link (le prenotazioni di un gruppo). L'indice su `reservation_public_id` serve alle due
  ricerche per prenotazione: link in attesa da annullare e pagamenti da rimborsare.

## Implementazione .NET

`PaymentRequestLinkAllocation` è un **owned type** di `PaymentRequestLink` (`OwnsMany`): arriva sempre con
il link e non ha un `DbSet` proprio.

- Entità: `Module.Payment/Domain/Entities/PaymentRequestLinkAllocation.cs`; il link di gruppo si crea con
  `PaymentRequestLink.CreateGroup`.
- Mapping: `Module.Payment/Infrastructure/Configurations/PaymentRequestLinkAllocationConfiguration.cs`
  (applicata da `PaymentRequestLinkConfiguration`, `WithOwner().HasForeignKey(x => x.LinkId)`).
- Creazione: `PaymentLinkService.CreateGroupAsync`, chiamata da Booking con il contratto
  `Shared.Contracts.Payment.IGroupPaymentLinks`.
- Incassi: `ChargeOutcomes` (un incasso per quota); rimborsi: `OnlineRefunds` (`RefundableForAsync`,
  `ImportAsync`).
- Migration `GroupPaymentLinks` di `Module.Payment`.
- API in [`progettazione/92-api-payment.md`](../../../progettazione/92-api-payment.md) e
  [`progettazione/90-api-booking.md`](../../../progettazione/90-api-booking.md).

### Relazioni

`link_id` referenzia [`payment_request_links`](payment_request_links.md), stesso schema: FK EF reale,
`ON DELETE CASCADE`. `reservation_public_id` e `customer_public_id` sono `uuid` copiati da C1/C5: solo
`.HasComment`, nessuna FK cross-schema.

Né `ISoftDeletable` né `IAuditable`: segue il ciclo di vita del link.

### Note di migrazione

Nessuna: tabella nuova, vuota alla migrazione.
