# Tabella `booking_reservation_extras`

> **Dominio**: C1 — `booking` · **sottoarea**: — (nucleo) · **schema**: `booking` · **nome flat**:
> `booking_reservation_extras` · **forma canonica**: `booking.reservation_extras`.
>
> Tabella nuova (nessuna legacy diretta), aggiunta il 2026-12-15 (migration ReservationExtras) su decisione
> del committente. Catalogo delle API: [`progettazione/90-api-booking.md`](../../../progettazione/90-api-booking.md).

---

## Descrizione

**Una riga per extra di una prenotazione**: voce scritta dal gestore che **aumenta il dovuto** della
prenotazione (non è un incasso), con la sua aliquota IVA. Una prenotazione può averne più d'uno.

- Il totale degli extra non eliminati sta in
  [`booking_reservations.extras_total`](booking_reservations.md) ed è già compreso in `total`, anche
  quando il prezzo è scritto a mano (`price_override`): gli extra si aggiungono sempre sopra.
- Alla creazione il gestore può segnarlo **pagato subito** scegliendo il metodo: si registra un incasso
  in Payment (`IReservationPayments.RecordAsync`, saldo e non acconto, nota = descrizione) e il suo id
  resta in `payment_entry_id`.
- La «spunta Pagato» della prenotazione incassa il residuo, che comprende gli extra.
- Cancellazione **logica** (`deleted_at`): l'extra non conta più nel totale; l'eventuale incasso fatto
  alla creazione resta (il gestore lo annulla o rimborsa da Payment se serve).

## Indici e vincoli

| Indice / vincolo | Colonne | Tipo | Motivo |
|---|---|---|---|
| `pk_booking_reservation_extras` | `id` | PK | — |
| `uq_booking_reservation_extras_public_id` | `public_id` | UNIQUE | id pubblico nelle API |
| `ix_booking_reservation_extras_reservation` | `(reservation_id) WHERE deleted_at IS NULL` | parziale | extra di una prenotazione (dettaglio) |
| `ck_booking_reservation_extras_amount` | `amount > 0` | CHECK | l'extra aumenta il dovuto |
| `ck_booking_reservation_extras_vat_rate` | `vat_rate IN (22, 10, 4, 0)` | CHECK | aliquote che il gestore può scegliere |

## Campi

### id
- **Legacy**: —
- **Descrizione**: PK tecnica.
- **Tipo**: `bigint`, `GENERATED ALWAYS AS IDENTITY`.
- **Default**: identità.
- **Nullabile**: No.
- **Relazioni**: PK.

### public_id
- **Legacy**: —
- **Descrizione**: id pubblico dell'extra nelle API (`/reservations/{id}/extras/{extraId}`).
- **Tipo**: `uuid`.
- **Default**: `gen_random_uuid()` (l'applicazione lo genera v7).
- **Nullabile**: No.
- **Relazioni**: UNIQUE.

### reservation_id
- **Legacy**: —
- **Descrizione**: prenotazione a cui l'extra si aggiunge.
- **Tipo**: `bigint`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: **FK** → [`booking_reservations.id`](booking_reservations.md) `ON DELETE CASCADE`.

### property_id
- **Legacy**: —
- **Descrizione**: stabilimento della prenotazione.
- **Tipo**: `uuid` (= `public_id` di `catalog_properties`).
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: `public_id` copiato, nessuna FK cross-schema.

### description
- **Legacy**: —
- **Descrizione**: descrizione dell'extra scritta dal gestore.
- **Tipo**: `varchar(200)`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: —

### amount
- **Legacy**: —
- **Descrizione**: importo IVA compresa che si aggiunge al totale della prenotazione.
- **Tipo**: `numeric(12,2)`, `> 0`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: sommato in `booking_reservations.extras_total`.

### vat_rate
- **Legacy**: —
- **Descrizione**: aliquota IVA % scelta dal gestore fra 22, 10, 4 e 0 (l'API mette 22 se non indicata).
- **Tipo**: `numeric(5,2)`.
- **Default**: nessuno a schema (un default 22 farebbe sparire lo 0 scelto dal gestore).
- **Nullabile**: No.
- **Relazioni**: —

### extra_date
- **Legacy**: —
- **Descrizione**: giorno dell'extra; se l'API non lo riceve, oggi in ora italiana.
- **Tipo**: `date`.
- **Default**: nessuno.
- **Nullabile**: No.
- **Relazioni**: —

### note
- **Legacy**: —
- **Descrizione**: nota libera del gestore.
- **Tipo**: `varchar(500)`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: —

### payment_entry_id
- **Legacy**: —
- **Descrizione**: movimento di Payment registrato quando l'extra è stato segnato pagato alla creazione;
  `NULL` = non pagato a parte (si incassa con il resto della prenotazione).
- **Tipo**: `uuid`.
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: id del movimento di Payment copiato, nessuna FK cross-schema.

### created_by_user_id / updated_by_user_id
- **Legacy**: —
- **Descrizione**: chi ha aggiunto l'extra / chi l'ha modificato per ultimo.
- **Tipo**: `uuid` (= `public_id` di `identity_access_users`).
- **Default**: `NULL`.
- **Nullabile**: Sì.
- **Relazioni**: `public_id` copiato, nessuna FK cross-schema.

### created_at / updated_at / deleted_at
- **Legacy**: —
- **Descrizione**: creazione / modifica / soft-delete (extra tolto dal gestore).
- **Tipo**: `timestamptz` ciascuno.
- **Default**: `now()` / `now()` / `NULL`.
- **Nullabile**: No / No / Sì.
- **Relazioni**: Global Query Filter EF su `deleted_at`.

## Valutazione JSON

Nessun JSON.

## Suggerimenti per le prestazioni

Poche righe per prenotazione; il dettaglio legge gli extra di più prenotazioni in una query sola
sull'indice parziale `(reservation_id) WHERE deleted_at IS NULL`. Gli elenchi non li leggono: usano
`booking_reservations.total` / `extras_total`.

## Implementazione .NET

`BookingExtra` (modulo `Module.Booking`, `Domain/Entities/BookingExtra.cs`), `IAuditable` e
`ISoftDeletable`; configurazione `BookingExtraConfiguration`; repository `IExtraRepository` /
`ExtraRepository`; servizio `ExtraService` (blocca la prenotazione come la «spunta Pagato», aggiorna
`Reservation.SetExtrasTotal`, scrive il registro `booking.reservation_extra_added/updated/deleted`).
Una modifica dell'extra fa risultare cambiata la prenotazione (`ReservationTouchInterceptor`). Nessun enum
proprio.
