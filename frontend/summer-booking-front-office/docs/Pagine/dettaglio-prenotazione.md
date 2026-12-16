# Dettaglio prenotazione

Rotta `/bookings/reservations/:idReservation`, pagina figlia di Prenotazioni nella sezione Prenotazioni (con il pannello
a sinistra), vista `views/bookings/reservations/reservation-detail/` (`ReservationDetail`), riquadri in
`components/management/bookings/reservation-detail/`. La aprono la freccia "Apri prenotazione" della tabella
Prenotazioni e "Apri prenotazione" della Mappa (pannello della prenotazione e menu della postazione).

## Provenienza

- Chi apre la pagina mette nello `state` della navigazione `reservationOrigin` (`RESERVATION_ORIGIN_STATE` in
  `views/bookings/bookings-pages.ts`), con un valore dell'enum `ReservationDetailOrigin` (`reservations`, `beachmap`),
  mai nell'indirizzo. Resta con ricarica e avanti/indietro; senza (link copiato o aperto in un'altra tab) vale
  `reservations`.
- La freccia in alto a sinistra torna alla pagina di provenienza: `/bookings/reservations` o `/beachmap`. In arabo punta
  a destra.
- Dalla Mappa i bottoni in fondo sono "Torna alla mappa" al posto di "Esci senza salvare" e "Salva e torna alla mappa"
  al posto di "Salva ed esci" (`LEAVE_TEXTS`, testi `management.bookings.reservation_detail.back_to_map` e
  `save_and_back_to_map`); fanno le stesse cose.

## Struttura

- La pagina si apre sempre in modifica, da qualunque pagina si arrivi: campi, caselle, interruttori, tendine e icone del
  cliente sono attivi, tranne i giorni degli articoli aggiuntivi (non c'è ancora un calendario a più giorni). I bottoni
  che aprono popup o chiamano API che la pagina non ha ancora (matita, cestini, "Cosa vuoi fare?", "Nuova prenotazione",
  Aggiungi …, Allega file, Tessera, Aggiungi extra e acconto, Stampa, i link) restano spenti. L'header del gestionale
  resta com'è.
- In alto: la freccia, Check-in e Check-out (spuntate con `checkedInAt` e `checkedOutAt`), "Cosa vuoi fare?" e "Nuova
  prenotazione".
- Colonna di sinistra:
  - Informazioni cliente (`app-reservation-customer-box`): matita, Marketing (spuntata solo con `marketingConsent`
    `granted`), Nome e cognome, Cellulare (prefisso e numero), Email; Utente generico (acceso senza `customer`),
    Giornaliero (non stagionale e con tutte le postazioni, `lines`, nello stesso giorno; servizi e tavoli non contano,
    come sulla Mappa), Stagionale (`isSeasonal`, uno per prenotazione); "Aggiungi ospiti" e "Scheda cliente".
  - Un riquadro per postazione (`app-reservation-spot-box`): "Postazione …" con il cestino; date, giorni, parte del
    giorno e "Configura postazioni diverse per periodo stagionale"; Convenzioni (gli hotel di
    `agreement-partner-combobox`) e Voucher; Pacchetto (per ora la tendina ha solo il pacchetto letto); gli articoli
    aggiuntivi della postazione con quantità e giorni; Aggiungi postazione, Aggiungi assenze programmate,
    Prenotazione ripetuta e Sposta prenotazione; "Spostamenti effettuati" (i `moves` che arrivano su quella
    postazione nei suoi giorni) con il cestino.
  - Aggiungi (Servizi bar, Servizi, Servizi orari) e Note.
- Colonna di destra (18rem):
  - Riepilogo (`app-reservation-summary`): Totale giorni; una scheda per postazione (Dal, al, giorni, Convenzione,
    Pacchetto con il prezzo, aggiuntivi); le schede dei servizi per tipo; le 11 icone del cliente (accese quelle di
    `customerTags`, `CUSTOMER_TAG_ICONS` del pannello della Mappa); Prezzo applicato, Pagato e Metodo di pagamento;
    Saldo finale, Acconto e Resta da pagare.
  - Movimenti e Riepilogo scontrini emessi (`app-reservation-payments`) con Aggiungi extra, Aggiungi acconto, Stampa
    preconto e Stampa scontrino; gli scontrini annullati sono barrati con "Annullato".
  - Ultimo ingresso con "Vedi tutti", che apre il popup degli ingressi (`app-reservation-entrances-popup`: Giorno, Ora,
    Postazione); spento senza ingressi.
  - Allega file, Tessera, Esci senza salvare, Salva, Salva ed esci e "Ultima modifica" (giorno, ora e `updatedByName`).
- Sotto 64rem le due colonne stanno una sotto l'altra; sotto 48rem i campi del cliente e i bottoni di Aggiungi vanno uno
  per riga.
- Importi in euro e date nel formato della lingua; «—» (`NO_VALUE`) dove manca un valore, per esempio gli importi senza
  `bookings.amounts`.
- La Convenzione del Riepilogo mostra un importo finto dei mock (`agreementDiscount`, campo solo del frontend, null con
  il backend vero), in attesa di sapere cosa sia.

## Lettura

- All'apertura, e con Riprova, legge insieme la prenotazione e i movimenti, con lo spinner della pagina; senza
  `bookings.amounts` non legge i movimenti. Rilegge anche con `DATA_RELOAD`.
- Se la lettura fallisce, sotto la barra in alto compaiono il messaggio del `code` e Riprova, tranne per 404 e 403 (come
  Sharing).
- La tendina Convenzioni legge `agreement-partner-combobox` (`DropdownList`: errore sotto il campo, si rilegge
  aprendola).

## Modifica e salvataggio

- Il form è `detailForm` (Signal Forms) su `ReservationDetailDraft` (`entities/bookings/reservation-detail-draft.ts`),
  costruito dalla lettura (`draftOf`). Le modifiche sono i valori diversi da quelli letti: uscendo dalla pagina con
  modifiche (anche con Esci senza salvare) compare la domanda delle modifiche non salvate.
- Controlli, con l'errore sotto il campo e Salva spento finché non passano: Nome e cognome obbligatorio per un contatto
  nuovo e al massimo 200 caratteri; Cellulare e Email come negli altri form; Dal e Al obbligatori (Al non prima di Dal);
  quantità degli articoli aggiuntivi da 1 a 100; Prezzo applicato da 0 a 1.000.000; Note al massimo 4000 caratteri.
- Utente generico spegne i campi del cliente. La parte del giorno è una per tutta la prenotazione: la tendina è la
  stessa in ogni riquadro Postazione. Cambiare la struttura di Convenzioni toglie il listino della convenzione e il
  voucher letti.
- Salva e Salva ed esci chiamano `PUT /api/booking/reservations/{id}` con tutta la prenotazione letta, le modifiche
  dell'utente e il resto com'era (`requestOf`): il bottone premuto mostra lo spinner e i campi sono bloccati. Salva
  resta sulla pagina con il popup "Prenotazione salvata"; Salva ed esci torna alla pagina di provenienza.
- Il cliente: se nome, email e cellulare sono quelli letti va il suo `customerId`; se cambiano va senza id e il backend
  cerca il contatto per email o cellulare o ne crea uno nuovo (quello letto non cambia); con Utente generico la
  prenotazione resta senza cliente.
- Check-in, Check-out, Pagato, Metodo di pagamento, Marketing e Giornaliero si possono cambiare ma non si salvano: la
  PUT non ha questi campi, e dopo il salvataggio tornano ai valori letti. Servizi e tavoli non si mandano (per il
  backend restano com'erano).
- Errori: quelli dei campi di primo livello (nome, email, cellulare, prefisso, prezzo applicato, nota, anche
  `booking.customer_name_required`) vanno sotto il campo; gli altri in un messaggio sotto i bottoni. Con
  `booking.version_conflict` (412, o 409) la pagina rilegge la prenotazione e mostra `app-version-conflict-popup`.

## Permessi

- La rotta vuole `bookings.read` (`bookingsPageGuard`); senza, la freccia della tabella Prenotazioni è spenta.
- `bookings.amounts` per importi e movimenti; nomi e contatti del cliente arrivano null senza i loro permessi.
- Salva, Salva ed esci e tutti i campi sono spenti senza `bookings.write`, senza `bookings.amounts` (il backend
  toglierebbe i prezzi scritti a mano, che senza quel permesso non si leggono) e per le prenotazioni nel cestino o
  cancellate. Prezzo applicato è spento senza `bookings.pricing`.

## API

In `ReservationsService` (`services/api/booking/reservations.service.ts`):

- `GET /api/booking/reservations/{id}` (`reservation`): risposta `Reservation` (`entities/bookings/reservation.ts`); il
  frontend tiene i giorni a mezzanotte UTC e le ore senza i secondi. Il backend trova anche le prenotazioni nel cestino.
  `receipts`, `entrances`, `updatedByName`, `customer.marketingConsent` e `moves` sono chiesti al backend (`shared
  documentation/Modifiche per il backend/prenotazioni/Dettaglio prenotazione - Frontend requests.md`): finché non ci
  sono, la pagina li mostra vuoti.
- `PUT /api/booking/reservations/{id}` (`saveReservation`): corpo `SaveReservationRequest`
  (`entities/bookings/save-reservation-request.ts`), con i giorni come `AAAA-MM-GG` e l'header `If-Match` con la
  `version` letta; risposta `Reservation`, con la nuova `version` nel corpo (nessun `ETag`).
- `GET /api/payment/reservations/{id}/entries` (`paymentEntries`): risposta `LedgerEntry[]`
  (`entities/payment/ledger-entry.ts`).
- I mock sono in `services/mocks/booking/reservation-detail.mock.ts`, costruiti dalle righe della tabella Prenotazioni
  con valori inventati. La PUT dei mock tiene in memoria la prenotazione salvata e risponde come il backend: 412 con un
  `If-Match` diverso, 409 per una prenotazione cancellata, 400 con i campi non validi, 422 per un contatto nuovo senza
  nome.
