# Dettaglio prenotazione

Rotta `/bookings/reservations/:idReservation`, pagina figlia di Prenotazioni nella sezione Prenotazioni (con il pannello
a sinistra), vista `views/bookings/reservations/reservation-detail/` (`ReservationDetail`), riquadri in
`components/management/bookings/reservation-detail/`. La apre la freccia "Apri prenotazione" della tabella Prenotazioni;
più avanti la aprirà anche la Mappa.

## Provenienza

- Chi apre la pagina mette nello `state` della navigazione `reservationOrigin` (`RESERVATION_ORIGIN_STATE` in
  `views/bookings/bookings-pages.ts`), con un valore dell'enum `ReservationDetailOrigin` (`reservations`, `beachmap`),
  mai nell'indirizzo. Resta con ricarica e avanti/indietro; senza (link copiato o aperto in un'altra tab) vale
  `reservations`.
- La freccia in alto a sinistra torna alla pagina di provenienza: `/bookings/reservations` o `/beachmap`. In arabo punta
  a destra.

## Struttura

- Per ora la pagina solo legge: campi grigi (readonly), bottoni, caselle, interruttori e tendine spenti. Modifica,
  salvataggio e azioni arriveranno una alla volta. L'header del gestionale resta com'è.
- In alto: la freccia, Check-in e Check-out (spuntate con `checkedInAt` e `checkedOutAt`), "Cosa vuoi fare?" e "Nuova
  prenotazione".
- Colonna di sinistra:
  - Informazioni cliente (`app-reservation-customer-box`): matita, Marketing (spuntata solo con `marketingConsent`
    `granted`), Nome e cognome, Cellulare (prefisso e numero), Email; Utente generico (acceso senza `customer`),
    Giornaliero (non stagionale e primo giorno uguale all'ultimo, la regola del backend), Stagionale (`isSeasonal`, uno
    per prenotazione); "Aggiungi ospiti" e "Scheda cliente".
  - Un riquadro per postazione (`app-reservation-spot-box`): "Postazione …" con il cestino; date, giorni, parte del
    giorno e "Configura postazioni diverse per periodo stagionale"; Convenzioni (gli hotel di
    `agreement-partner-combobox`) e Voucher; Pacchetto; gli articoli aggiuntivi della postazione con quantità e giorni;
    Aggiungi postazione, Aggiungi assenze programmate, Prenotazione ripetuta e Sposta prenotazione; "Spostamenti
    effettuati" (i `moves` che arrivano su quella postazione nei suoi giorni) con il cestino.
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

## Permessi

- La rotta vuole `bookings.read` (`bookingsPageGuard`); senza, la freccia della tabella Prenotazioni è spenta.
- `bookings.amounts` per importi e movimenti; nomi e contatti del cliente arrivano null senza i loro permessi.

## API

In `ReservationsService` (`services/api/booking/reservations.service.ts`):

- `GET /api/booking/reservations/{id}` (`reservation`): risposta `Reservation` (`entities/bookings/reservation.ts`); il
  frontend tiene i giorni a mezzanotte UTC e le ore senza i secondi. Il backend trova anche le prenotazioni nel cestino.
  `receipts`, `entrances`, `updatedByName`, `customer.marketingConsent` e `moves` sono chiesti al backend (`shared
  documentation/Modifiche per il backend/prenotazioni/Dettaglio prenotazione - Frontend requests.md`): finché non ci
  sono, la pagina li mostra vuoti.
- `GET /api/payment/reservations/{id}/entries` (`paymentEntries`): risposta `LedgerEntry[]`
  (`entities/payment/ledger-entry.ts`).
- I mock sono in `services/mocks/booking/reservation-detail.mock.ts`, costruiti dalle righe della tabella Prenotazioni
  con valori inventati.
