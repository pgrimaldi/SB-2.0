# Prenotazioni

Rotta `/bookings/reservations`, prima pagina della sezione Prenotazioni (vedi "Sezione Prenotazioni" in
`routing-e-autenticazione.md`), vista `views/bookings/reservations/` (`Reservations`).

## Struttura

- Titolo della pagina (`app-page-title`, come le altre pagine con tabella) e sotto `app-table`.
- Nella riga della ricerca, da sinistra: la scelta del periodo, il bottone "Filtri", la ricerca e, in fondo a destra,
  "Esporta" e "Stampa" (`app-button` chiari con il bordo blu, alti quanto la ricerca, come nel Log di Gestione utenti).
- Colonne: Cognome e nome, Dal, al, Stato (del pagamento), Postazione, Totale, Da incassare. Oggi si ordinano Cognome e
  nome, Dal e al; le altre quando il backend farà `booking-list`. Cognome e nome e Stato hanno più spazio (18%
  ciascuna), perché "In attesa di pagamento" stia intero a 1280px.
- Bottoni di ogni riga: il cestino (`standardRowActions`) e la freccia "Apri prenotazione", spenta finché non c'è la
  pagina della prenotazione. In arabo la freccia punta a sinistra.
- Caselle delle righe: con più righe scelte compaiono "Cancella selezioni" ed elimina, senza duplica
  (`[isDuplicateSelectedHidden]="true"`).
- Il paginatore è solo sotto la tabella, come in tutte le pagine.
- La pagina scrive le date (giorni a mezzanotte UTC, mostrati in UTC nel formato della lingua), gli importi in euro nel
  formato della lingua e lo stato del pagamento tradotto (`PaymentStatus`: `paid` "Pagato totalmente", `partial` "Pagato
  parzialmente", `unpaid` "In attesa di pagamento"). Dove il backend non manda un valore mostra «—» (`NO_VALUE`): il
  nome che il ruolo non può vedere, gli importi senza il permesso `bookings.amounts`, una prenotazione senza postazioni.
  Più postazioni si scrivono separate da virgola.
- Errore di caricamento in `app-read-error-popup`: il messaggio del `code`, con Riprova tranne per 404 e 403.

## Permessi

- Lettura con `bookings.list`: chi non ce l'ha non vede la voce nel pannello e la rotta lo porta alla prima pagina della
  sezione che può leggere (`bookingsPageGuard`).
- Eliminazione con `bookings.delete`: senza, il cestino delle righe e quello delle righe scelte sono spenti.
- Cognome e nome si ordina solo con `customers.read`: senza, il backend non manda i nomi e a quell'ordinamento risponde
  403.

## Periodo

- La stessa scelta del periodo della pagina Database (`app-date-range-select`, nello spazio `appTableHeadingAction`):
  Tutte le date, Oggi, Questa settimana, Prossimi sette giorni, Prossimo mese, Prossimi sei mesi, oppure un intervallo
  dal calendario con "Conferma".
- Il periodo va in `filters` come `datetimeFrom` / `datetimeTo` (giorni UTC, `dateRangeFilters`); "Tutte le date" manda
  `[]`.

## Filtri, Esporta e Stampa

- "Filtri" apre `app-reservation-filters-popup` (`components/management/bookings/`), con la grafica del popup Filtri
  di Database: titolo, otto tendine a più scelte su due colonne (una sul telefono) e "Annulla" / "Applica". Le tendine
  sono Stato pagamento, Prenotazioni stagionali, Prenotazioni con convenzioni, Gruppo, In scadenza, Online,
  Prenotazioni con voucher e Tipologia prenotazioni.
- Stato pagamento ha le voci dell'enum `PaymentStatusFilter` (lo stesso della tendina di Database): In attesa di
  pagamento, Pagato totalmente, Pagato parzialmente, con i testi della colonna Stato
  (`management.bookings.reservations.payment_status`).
- Prenotazioni stagionali ha Sì e No: l'enum `AgreementBookingFilter` (lo stesso di "Prenotazioni con convenzioni" di
  Database), con i testi `management.bookings.reservations.filters.yes_no`.
- Prenotazioni con convenzioni ha gli hotel convenzionati dello stabilimento:
  `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`ReservationsService.agreementPartnerCombobox`),
  letta con `DropdownList` a ogni apertura del popup. Se la lettura fallisce, sotto la tendina compare l'errore e
  aprendola si rilegge.
- Le altre tendine sono ancora vuote e la tabella non riceve filtri: "Annulla", "Applica", la X ed Esc chiudono soltanto
  il popup, e le scelte si perdono. Valori, scelta singola o multipla e filtri mandati all'API si decidono tendina per
  tendina.
- "Esporta" e "Stampa" ci sono ma sono spenti: il backend non ha ancora le API, chieste nel documento delle richieste
  della pagina.

## Eliminazione

- Il cestino di una riga e quello delle righe scelte chiamano la stessa API, con gli id: prima chiedono conferma con
  `app-delete-items-popup` ("Elimina prenotazione" con il nome del cliente, "Elimina prenotazioni" con quante sono; il
  testo dice che finiranno nel cestino). Con più di 300 righe scelte il popup mostra l'avviso e non chiama l'API.
- Le prenotazioni vanno nel cestino della pagina Database, senza rimborsi e senza annullare gli scontrini (`refund` e
  `voidReceipts` sempre `false`).
- Spinner su tutta la pagina fino alla risposta, poi la tabella si ricarica e gli id dell'azione escono dalla selezione.
- La risposta dice quali prenotazioni non sono andate nel cestino (`failed` di `BulkResult`, per esempio
  `booking.reservation_not_found` se un altro utente l'ha già eliminata): il primo motivo compare in "Operazione non
  riuscita" (`app-alert-popup`).
- Se la chiamata fallisce il popup mostra l'errore; la pagina ricarica la tabella e toglie gli id dalla selezione, perché
  alcune prenotazioni potrebbero essere già nel cestino.

## Telefono

- Sotto 48rem la pagina ha solo 1rem sopra il titolo; sotto il titolo tre righe intere: periodo (si allarga) con Filtri,
  la ricerca, "Esporta" e "Stampa" a metà ciascuno.

## API

In `ReservationsService` (`services/api/booking/reservations.service.ts`; lo stabilimento lo prende il backend dal token):

- `POST /api/booking/reservations/booking-list` (`bookingList`): corpo `PageRequest` come tutte le tabelle, risposta
  `Page<ReservationItem>` (`entities/bookings/reservation-item.ts`). È l'API della sola pagina Prenotazioni, con il suo
  oggetto di risposta (la pagina Database ha la sua `reservation-list`), chiesta al backend
  (`shared documentation/Modifiche per il backend/prenotazioni/Prenotazioni - Frontend requests.md`, sezione 1): finché
  non c'è, con il backend vero la tabella mostra l'errore di caricamento. Il mock è in
  `services/mocks/booking/reservations.mock.ts`.
- `POST /api/booking/reservations/bulk-delete` (`deleteReservations`): corpo `DeleteReservationsRequest`
  (`{ ids, refund: false, voidReceipts: false }`), risposta `BulkResult`.
- `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`agreementPartnerCombobox`): senza corpo, risposta
  `ComboboxItem[]` con gli hotel convenzionati, per la tendina Prenotazioni con convenzioni dei Filtri (permesso
  `catalog.read`). È l'API del backend così com'è.

Nei mock le eliminate finiscono nello stesso cestino della pagina Database, fino al ricaricamento della pagina.
