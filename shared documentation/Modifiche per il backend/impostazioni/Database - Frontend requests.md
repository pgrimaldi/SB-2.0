# Database - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Database** del gestionale funzioni come la vuole il frontend:
tre dettagli della tabella delle prenotazioni (nomi delle prenotazioni già salvate, ricerca senza tetti, ricerca della
postazione) e il codice d'errore oltre 300 prenotazioni. Il documento è pensato per chi li implementa (anche un agente).

La pagina è `/settings/database`: la tabella delle prenotazioni da cancellare ("Cancella dati") e, su
`/settings/database/trash`, la stessa tabella con le prenotazioni del cestino (Ripristina, Elimina definitivamente,
Svuota cestino).

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | POST | `/api/booking/reservations/reservation-list`, `/api/booking/trash/trash-list` | Nomi di cliente e convenzione anche nelle prenotazioni già salvate; ricerca senza tetti e sul nome attuale della postazione |
| 5 | POST | `/api/booking/cleanup/move-to-trash`, `/api/booking/trash/restore`, `/api/booking/trash/purge` | Con più di 300 id `validation.max_items` con `args.max`, come le operazioni in blocco del Catalog |

## 1. Tabella delle prenotazioni e del cestino

Le due tabelle (`ReservationService.TableAsync`, `Module.Booking/Application/Services/ReservationService.cs:220-242`)
leggono, ordinano e cercano sulla copia dei nomi nella prenotazione, come ha scelto lo sviluppatore. Restano tre punti.

### Nomi delle prenotazioni già salvate

`customerName` e `agreementName` vengono da `customer_name_snapshot` e `agreement_name_snapshot`
(`ReservationService.cs:240`); `customerName` arriva solo a chi ha il permesso `customers.read`, agli altri è sempre
`null` (`BookingSupport.VisibleName`, `Module.Booking/Application/Services/BookingSupport.cs:73`). La migration
`20261201154139_DatabasePageSnapshots` aggiunge le colonne senza riempirle, e
`ReservationRepository.RefreshNameSnapshotsAsync` (`Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:379-402`)
le scrive solo per le prenotazioni nuove o a cui cambiano cliente o convenzione. Le prenotazioni salvate prima escono
quindi con `customerName` e `agreementName` `null`: finiscono in fondo quando si ordina per nome e non si trovano
cercando il nome.

**Cosa ci serve**: ogni prenotazione, anche già salvata, ha la copia dei nomi, come quelle nuove. Come riempirla (nella
migration, nel travaso dei dati o all'avvio) lo decide lo sviluppatore: l'agente glielo chiede.

### Ricerca senza tetti

La ricerca trova le prenotazioni anche per email e telefono del cliente con `CustomerRepository.SearchIdsAsync`
(`Module.Identity/Infrastructure/Repositories/CustomerRepository.cs:37-47`), che si ferma ai 10.000 clienti con
l'attività più recente (`TableCustomerSearchMax`, `ReservationService.cs:214` e `:225`): oltre quel numero mancano righe
e `total` è sbagliato, proprio per le prenotazioni vecchie che questa pagina serve a ripulire.

**Cosa ci serve**: la ricerca trova tutte le prenotazioni dei clienti che corrispondono, senza tetto. Come farlo (per
esempio con una sottoquery invece della lista di id) lo decide lo sviluppatore.

### Ricerca della postazione

La tabella cerca la postazione solo sul nome salvato nella riga della prenotazione (`SpotLabelSnapshot`,
`ReservationRepository.cs:471`), che non cambia quando la postazione si rinomina. `GET /api/booking/reservations` cerca
invece sul nome attuale della mappa (`ReservationService.cs:198-199`).

**Cosa ci serve**: la ricerca trova la prenotazione sia con il nome attuale della postazione sia con quello salvato nella
prenotazione (per le postazioni tolte dalla mappa).

## 5. Più di 300 prenotazioni: `validation.max_items`

API che esistono già ("Cancella dati", "Ripristina" ed "Elimina definitivamente"): cambia solo il codice di un errore.

**Oggi** con più di 300 id rispondono `validation.invalid` su `ids` (`CleanupMoveValidator` e `BulkIdsValidator`,
`Module.Booking/Application/Validators/ReservationValidators.cs:147-160`), mentre le operazioni in blocco del Catalog, con lo
stesso tetto (`BulkIdsRequest.MaxIds`), rispondono `validation.max_items` con `args.max` (`CommonRules.BulkIds`,
`BuildingBlocks.Application/Validation/CommonRules.cs:23-27`).

**Cosa ci serve**: più di 300 id danno `errors[]` con `field` `ids`, `code` `validation.max_items` e `args` `{ "max": 300 }`; il
resto resta com'è. Se usare `BulkIds` (che conta una volta gli id ripetuti e rifiuta l'UUID vuoto) o cambiare solo il codice, e se
farlo anche per le altre API di Booking con lo stesso tetto, lo decide lo sviluppatore: l'agente glielo chiede.

Il frontend non manda più di 300 id (mostra un avviso); il codice ha già il suo testo, `error.validation.max_items`.

## Verifica

1. Con un utente che ha `customers.read`, una prenotazione salvata prima della migration ha in `reservation-list` il nome
   del cliente e della convenzione; si ordina per nome insieme alle altre e si trova cercando il nome.
2. Con più di 10.000 clienti che corrispondono alla ricerca (per esempio una parte comune delle email), `total` conta
   tutte le prenotazioni e nessuna manca.
3. Una postazione rinominata dopo la prenotazione: la prenotazione si trova sia con il nome nuovo sia con quello vecchio;
   una postazione tolta dalla mappa si trova con il nome salvato.
4. `cleanup/move-to-trash`, `trash/restore` e `trash/purge` con 301 id: 400 con `errors[]` `[{ "field": "ids", "code":
   "validation.max_items", "args": { "max": 300 } }]`; con 300 id come oggi.
