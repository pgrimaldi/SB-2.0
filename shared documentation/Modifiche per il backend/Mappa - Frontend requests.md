# Mappa - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Mappa** del gestionale funzioni come la vuole il frontend. Il
documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con richiesta, risposta,
regole ed errori attesi.

La pagina è `/beachmap`, la prima voce del menu e quella dove si arriva dopo l'accesso. Mostra la mappa impostata in
Configurazione (`GET /api/catalog/map`) con le prenotazioni del giorno (`GET /api/booking/map?date=`) e, letto in
parallelo, il dettaglio breve di quelle prenotazioni (`GET /api/booking/map/reservations?date=`). Il clic su una
postazione prenotata apre accanto alla mappa il pannello della prenotazione, solo da consultare, con i dati del
dettaglio breve, fra cui il nome della convenzione di ogni riga.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/booking/map/reservations` | `agreementPartnerName` di ogni riga anche quando la convenzione è stata eliminata: oggi in quel caso è `null` |
| 2 | Tutti | Ogni rotta sotto `/api` | Header `Cache-Control: no-store` in ogni risposta, errori compresi: oggi le risposte non hanno header di cache |

Nessuna colonna nuova: una convenzione eliminata resta in `catalog.agreement_partners`, con `deleted_at` valorizzato.

## Scelte che l'agente chiede allo sviluppatore

- Il valore è fisso (vedi sezione 1). Come leggere il nome anche delle convenzioni eliminate (per esempio un metodo di
  `IBookingCatalog` che non applica il filtro del cestino, o un parametro in più di `ListAgreementPartnerNamesAsync`) lo
  decide lo sviluppatore backend: l'agente glielo chiede prima di scrivere codice.
- Se cambiare allo stesso modo anche le altre risposte che danno il nome della convenzione (per esempio quelle della
  pagina Database) lo decide lo sviluppatore backend: l'agente glielo chiede. Alla Mappa serve solo la sezione 1.
- Per la sezione 2 l'header nelle risposte è fisso. Dove metterlo (per esempio un middleware in `Boot/Program.cs` che
  vale per tutte le risposte sotto `/api`) lo decide lo sviluppatore backend: l'agente glielo chiede prima di scrivere
  codice.
- Se gli snapshot (`GET /api/catalog/snapshots/{kind}`, `GET /api/catalog/public/bathhouses/{slug}/snapshots/{kind}`,
  `GET /api/catalog/public/media-origins`) tengono il loro `Cache-Control: no-cache` con `ETag`, pensato perché il
  client li riusi, lo decide lo sviluppatore backend: l'agente glielo chiede. Il gestionale non li usa.

## Come è oggi

- `GET /api/booking/map/reservations?date=&to=` (`Module.Booking/Endpoints/Endpoints.cs:409`,
  `MapService.ReservationsAsync` in `Module.Booking/Application/Services/MapService.cs:88`) prende il nome della
  convenzione di ogni riga da `IBookingCatalog.ListAgreementPartnerNamesAsync` (`MapService.cs:102-105`), che legge
  `AgreementRepository.FindPartnersAsync` (`Module.Catalog/Application/Services/BookingCatalog.cs:53-59`,
  `Module.Catalog/Infrastructure/Repositories/AgreementRepository.cs:38-39`).
- Una convenzione si elimina nel cestino (`ISoftDeletable`, `DeletedAt` in
  `Module.Catalog/Domain/Entities/AgreementPartner.cs:26`) e il contesto di Catalog filtra le righe eliminate
  (`ApplySoftDeleteQueryFilter`, `Module.Catalog/Infrastructure/DbContext.cs:186`). Per una convenzione eliminata il
  nome quindi manca e `agreementPartnerName` è `null` (`MapService.cs:116`), anche se `agreementPartnerId` c'è. Lo
  dicono anche i commenti di `ListAgreementPartnerNamesAsync` (`Shared/Contracts/Catalog/IBookingCatalog.cs:51`) e di
  `MapReservationLineDto` (`Module.Booking/Application/Dtos/ReservationDtos.cs:266`).
- Le risposte delle API non hanno header di cache: nella pipeline (`Boot/Program.cs:144-153`) nessun middleware lo
  mette, e l'unico `Cache-Control` del backend è il `no-cache` degli snapshot (`SnapshotEndpoints.Respond`,
  `Module.Catalog/Endpoints/SnapshotEndpoints.cs:49-56`). Senza header il browser può salvare le risposte delle GET
  nella sua cache su disco, dove restano anche dopo il logout.

## 1. GET `/api/booking/map/reservations`: nome delle convenzioni eliminate

### Cosa ci serve

- In ogni riga (`lines`) di ogni voce, `agreementPartnerName` è il `name` della struttura convenzionata con id
  `agreementPartnerId` in `catalog.agreement_partners` dello stesso stabilimento, **anche se è stata eliminata**
  (`deleted_at` valorizzato). È `null` solo quando `agreementPartnerId` è `null`.
- Tutto il resto della risposta resta com'è: rotta, parametri `date` e `to`, permesso `bookings.read`, gli altri campi
  con gli stessi valori, errori (401 `auth.unauthenticated` senza token valido, 403 `auth.forbidden` senza
  `bookings.read`, 422 `validation.out_of_range` con `maxDays` per un intervallo non valido).

Perché: la riga di una prenotazione fatta con una convenzione poi eliminata ha ancora `agreementPartnerId`, quindi sulla
mappa la postazione ha l'etichetta "Hotel", ma nel pannello il campo Convenzioni non può mostrare il nome: oggi mostra
"Convenzione eliminata".

Esempio di una riga con una convenzione eliminata:

```json
{
  "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5f00",
  "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
  "spotLabel": "91",
  "sectorName": "Fila 4",
  "from": "2026-08-07",
  "to": "2026-08-09",
  "packageName": "Ombrellone e 2 lettini",
  "amount": 45,
  "agreementPartnerId": "4b8e1f30-2a6d-4c9e-9f1a-7e3d2c1b0a90",
  "agreementPartnerName": "Hotel Miramare",
  "additionals": []
}
```

## 2. Tutte le API: `Cache-Control: no-store`

### Cosa ci serve

- Ogni risposta delle rotte sotto `/api` ha l'header `Cache-Control: no-store`: le risposte riuscite, i file scaricati
  (per esempio `export-booking-list`) e gli errori (400, 401, 403, 404, 409, 422, 429, 500, compresi quelli scritti da
  `UseExceptionHandler`). Gli snapshot seguono la scelta dello sviluppatore (vedi "Scelte che l'agente chiede allo
  sviluppatore").
- Tutto il resto resta com'è: rotte, corpi, status e gli altri header (`ETag`, `Content-Disposition`, `Retry-After`,
  `Idempotent-Replayed`).

Perché: le note delle prenotazioni (`Note` di `MapReservationDto` in `GET /api/booking/map/reservations` e di
`ReservationDto` in `GET /api/booking/reservations/{id}`, `ReservationDtos.cs:256` e `:195`) possono contenere dati
delicati, e il committente chiede che i dati salvati sul dispositivo si cancellino all'uscita. Il frontend tiene già le
sue chiamate fuori dalla cache del browser (vedi "Cosa fa il frontend"); l'header le tiene fuori anche quando la
chiamata non passa dal frontend (per esempio un indirizzo `/api` aperto direttamente nel browser), come chiede OWASP
ASVS 4.0.3 (V8.2.1, header anti-cache per i dati sensibili).

Esempio degli header di una risposta:

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Cache-Control: no-store
```

## API usate così come sono

- `GET /api/catalog/map` e `GET /api/booking/map?date=`: la mappa e le postazioni occupate del giorno, lette insieme a
  `GET /api/booking/map/reservations?date=`.

## Cosa fa il frontend

- `BookingMapService.day` legge in parallelo `GET /api/booking/map?date=` e `GET /api/booking/map/reservations?date=`
  con il giorno mostrato. Il clic su una postazione prenotata apre il pannello con la voce che ha il `reservationId`
  della postazione e con la sua riga `lineId`, senza altre chiamate.
- Se la riga ha `agreementPartnerId`, il riquadro della postazione ha l'etichetta "Hotel" e il campo Convenzioni del
  pannello mostra `agreementPartnerName`. Senza convenzione mostra "-"; con `agreementPartnerId` e
  `agreementPartnerName` `null` mostra "Convenzione eliminata".
- `HttpClient` usa `fetch` (`withFetch()` in `app.config.ts`) e `noStoreInterceptor`
  (`services/api/no-store.interceptor.ts`) chiede ogni chiamata all'API con `cache: 'no-store'`: il browser non salva
  le risposte nella sua cache. Il codice dell'app, le immagini e le traduzioni restano in cache.

## Verifica

Con un token che ha `bookings.read` e un giorno con una prenotazione la cui riga ha una convenzione:

1. `GET /api/booking/map/reservations?date=` ha in quella riga `agreementPartnerId` e in `agreementPartnerName` il nome
   della struttura.
2. Dopo l'eliminazione della struttura, la stessa chiamata ha in quella riga lo stesso `agreementPartnerId` e lo stesso
   `agreementPartnerName`.
3. Una riga senza convenzione ha `agreementPartnerId` e `agreementPartnerName` `null`.
4. Tutti gli altri campi hanno gli stessi valori di prima della modifica e gli errori sono quelli di prima.

Per la sezione 2, con `curl -i`:

5. `GET /api/booking/map/reservations?date=` con lo stesso token ha `Cache-Control: no-store`; lo hanno anche la stessa
   chiamata senza token (401), con un intervallo oltre il massimo (422 `validation.out_of_range`) e con un token senza
   `bookings.read` (403).
6. `POST /api/booking/reservations/booking-list` ed `export-booking-list`, con un token che ha `bookings.list`, hanno
   `Cache-Control: no-store`; il file di `export-booking-list` ha ancora il suo `Content-Disposition`.
7. Corpi, status e gli altri header delle risposte sono quelli di prima della modifica.
