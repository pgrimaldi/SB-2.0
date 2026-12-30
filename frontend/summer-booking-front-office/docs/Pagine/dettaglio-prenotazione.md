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
- I bottoni in fondo hanno sempre lo stesso nome: "Esci senza salvare", "Salva ed esci" e, in una prenotazione nuova,
  "Salva e invia link di pagamento" tornano da soli alla pagina di provenienza, senza dire quale. "Salva" resta sulla
  prenotazione.

## Com'è divisa

- La pagina (`ReservationDetail`) legge la prenotazione, tiene il form con i suoi controlli e Salva, e gestisce le
  uscite. Tutto il resto è nei componenti, ognuno con la sua chiamata, il suo spinner e i suoi errori.
- `ReservationDetailBehaviour` (`behaviours/bookings/reservation-detail.behaviour.ts`), fornito dalla pagina, tiene solo
  quello che è comune: la prenotazione aperta, le modifiche non salvate, una chiamata alla volta, la rilettura dopo un
  404 o un 409, le tendine e i listini delle postazioni, i dati dello stabilimento. Accanto, `reservation-draft.ts` crea
  il form dalla lettura e `reservation-request.ts` il corpo della PUT.
- Le postazioni del form sono `draft().spots`; ognuna dice con `line` a quale riga di `lines()` appartiene: quelle della
  prenotazione letta e, dopo, quelle che ha solo il form (`addedLines`, senza `id`), create da Aggiungi postazione, da
  Prenotazione ripetuta e da Impostazioni stagionale.
- Quando la pagina rilegge la prenotazione dopo un errore il form riparte da quello letto: le modifiche non salvate si
  perdono. Ogni sezione dice con quali errori la rilegge.
- `app-reservation-actions` è "Cosa vuoi fare?": le voci, quando sono spente e i popup delle azioni, uno per componente.
- `app-reservation-spot-box` (con le assenze, la prenotazione ripetuta, le mappe e gli spostamenti di
  `app-reservation-moves`), `app-reservation-services` (con un componente per ogni tipo di servizio, vedi Aggiungi
  servizi), `app-reservation-summary` (con il prezzo stimato), `app-reservation-payments` (con gli extra e le stampe),
  `app-reservation-last-entrance` (con tutti gli ingressi), `app-reservation-attachments` (i file allegati) e
  `app-reservation-prepaid-card` (la tessera del cliente) sono i riquadri.
- Rinnovo e cancellazione sono gli stessi componenti della tabella Prenotazioni (`app-reservation-renew-popup`,
  `app-reservation-cancel-popup`).

## Struttura

- La pagina si apre già in modifica, da qualunque pagina si arrivi, se l'utente può cambiare la prenotazione (vedi
  Permessi): campi, caselle, interruttori, tendine e icone del cliente sono attivi, tranne Check-in e Check-out (sempre
  in sola lettura), i dati del cliente di una prenotazione che ne ha già uno (vedi Modifica e salvataggio) e
  Giornaliero di una prenotazione salvata. I bottoni che aprono popup o chiamano API che la pagina non ha ancora
  ("Scheda cliente") restano spenti. L'header del gestionale resta com'è.
- In alto: la freccia, Check-in e Check-out, "Cosa vuoi fare?" (wrapper `app-button-menu`, un menu a tendina) e "Nuova
  prenotazione". Quando non stanno tutti in una riga (`appRowOrStack`) i due bottoni vanno sotto, larghi uguali:
  affiancati, o uno per riga sul telefono. Le due caselle (`app-readonly-checkbox`) sono sempre in sola lettura, ma con
  l'aspetto di quelle attive (bianche, spunta blu): il clic non le cambia. Mostrano `checkedInAt` e `checkedOutAt` del
  backend, non sono nel form e cambiano solo con Check-In e Check-Out di "Cosa vuoi fare?".
- Le voci di "Cosa vuoi fare?", in ordine (enum `ReservationDetailAction`, testi `actions_menu`): Check-In, Check-Out,
  Segnala ingresso, Vedi codice prenotazione, Invia riepilogo prenotazione, Invia pagamento, Dividi conto, Applica
  codice sconto, Applica sconto, Aggiungi incremento, Stampa, Storico, Rinnova prenotazione, Cancella prenotazione.
  Ognuna ha la sua icona azzurra (`GeneralIcon_Calendar`, `ReservationDetail_Clipboard`, `ReservationDetail_Payment`,
  `Beachmap_Print`, `GeneralIcon_Renew`, `ReservationDetail_Cancel`). Senza il loro permesso le voci sono spente (vedi
  Permessi). Per le prenotazioni annullate o nel cestino restano attive solo Vedi codice prenotazione, Storico e, se non
  è già nel cestino, Cancella prenotazione. In più Check-In è spenta quando il check-in è già fatto, Segnala ingresso
  nei casi sotto, Dividi conto con meno di due postazioni diverse (`lines[].spotId`; il backend ne vuole due, 422
  `booking.split_needs_two_spots`), Storico senza postazioni e Invia pagamento quando non resta niente da pagare
  (`amounts.balanceDue`).
- Colonna di sinistra:
  - Informazioni cliente (`app-reservation-customer-box`): Marketing (spuntata solo con `marketingConsent`
    `granted`), Nome e cognome, Cellulare (prefisso e numero), Email; Utente generico (acceso senza `customer`),
    Giornaliero (vedi sotto), Stagionale (`isSeasonal`, uno per prenotazione); "Aggiungi ospiti" e "Scheda cliente"; la
    lista degli ospiti (vedi Ospiti). I campi stanno in una riga; se il riquadro è più stretto di 44rem sono due righe,
    come nel popup degli ospiti: Nome e cognome ed Email, sotto Prefisso e Cellulare. Sul telefono uno per riga, solo
    il Prefisso resta accanto al Cellulare.
  - Aggiungi, con il solo bottone Aggiungi postazione (vedi sotto): accanto al titolo, sotto dove non ci sta.
  - Un riquadro per postazione (`app-reservation-spot-box`): "Postazione …" con il cestino (vedi Togliere una
    postazione); date, giorni (sotto, i posti di un'area), parte del giorno e "Configura postazioni diverse per periodo
    stagionale" (vedi Impostazioni stagionale); Convenzioni con il Voucher, Pacchetto e articoli aggiuntivi
    (`app-reservation-spot-prices`, vedi Convenzioni e voucher, Pacchetto e Articoli aggiuntivi); Aggiungi assenze
    programmate, Prenotazione ripetuta e Sposta prenotazione (vedi sotto), tutti in una riga o tutti uno sotto l'altro
    (`appRowOrStack`); "Spostamenti effettuati" (i `moves` che arrivano su quella postazione nei giorni del form) con il
    cestino (vedi Annulla uno spostamento).
  - Aggiungi (`app-reservation-services`: Servizi bar, Servizi, Servizi orari; vedi Aggiungi servizi) e Note.
- Colonna di destra (18rem):
  - Riepilogo (`app-reservation-summary`): Totale giorni; una scheda per postazione (Dal, al, giorni, Convenzione con
    quello che copre il voucher, Pacchetto con il prezzo pieno, aggiuntivi, Voucher con i suoi articoli); le schede dei
    servizi per tipo, con quantità e giorno dei servizi bar e dei servizi da cambiare (vedi Aggiungi servizi); le 11
    icone del cliente (accese quelle di `customerTags`, `CUSTOMER_TAG_ICONS` del pannello della Mappa); Prezzo
    applicato, Pagato (`app-reservation-paid-toggle`) e Metodo di pagamento, in sola lettura; Saldo finale, Acconto,
    Pagamenti e Resta da pagare (vedi Totali del Riepilogo). `lines[].amount` è quello che il cliente paga per il
    pacchetto, senza gli aggiuntivi. Le prenotazioni salvate dal backend nuovo oggi li hanno dentro: è chiesto di
    toglierli (sezione 9 di `Dettaglio prenotazione - Frontend requests.md`), e fino ad allora lì gli aggiuntivi si
    vedono due volte.
  - Movimenti e Riepilogo scontrini emessi (`app-reservation-payments`) con Aggiungi extra, Aggiungi acconto, Stampa
    preconto e Stampa scontrino; gli scontrini annullati sono barrati con "Annullato". I Movimenti sono i pagamenti e
    gli extra insieme, dal giorno più vecchio (vedi Aggiungi extra e Aggiungi acconto), con Importo, Tipo, Data e
    Metodo: la tabella scorre di lato e i due bottoni di ogni riga restano fermi.
  - Ultimo ingresso (`app-reservation-last-entrance`) con "Vedi tutti", che apre il popup degli ingressi
    (`app-reservation-entrances-popup`: Giorno, Ora, Postazione); spento senza ingressi.
  - Gestisci allegati (`app-reservation-attachments`), Tessera (`app-reservation-prepaid-card`), Esci senza salvare,
    Salva, Salva ed esci e "Ultima modifica" (giorno, ora e `updatedByName`).
- Sotto 64rem le due colonne stanno una sotto l'altra; sotto 48rem i campi del cliente (il Prefisso con il Cellulare) e
  i bottoni di Aggiungi vanno uno per riga.
- Importi in euro e date nel formato della lingua; «—» (`NO_VALUE`) dove manca un valore, per esempio gli importi senza
  `bookings.amounts`.

## Nuova prenotazione

- "Nuova prenotazione" apre `/bookings/reservations/new` (`NEW_RESERVATION`): la stessa pagina, vuota, per un'altra
  prenotazione dello stesso cliente. Niente si crea al clic. Prima chiede delle modifiche non salvate, come per ogni
  uscita. È spento senza `bookings.write`, durante una chiamata e nella pagina nuova.
- Nello `state` della navigazione passa solo l'id della prenotazione di partenza (`RESERVATION_SOURCE_STATE`), mai i
  dati del cliente. Nome, prefisso, cellulare ed email sono quelli salvati della prenotazione ancora aperta; con la
  ricarica si rilegge con `GET /api/booking/reservations/{id}`. Quel cliente non si cambia: i suoi dati, Utente generico
  e Giornaliero sono spenti, come in una prenotazione salvata. Per un altro cliente si parte dalla Mappa o da
  Prenotazioni. Una prenotazione senza cliente parte con Utente generico, che si può spegnere per inserirne uno;
  l'indirizzo aperto a mano parte senza cliente. Si copia anche la spunta Marketing; icone del cliente, ospiti e note
  no.
- Dalla Mappa si apre con "Nuova prenotazione" del menu di una postazione libera: cliente vuoto e quella postazione già
  scelta, nel giorno e nella parte del giorno mostrati lì (`RESERVATION_SPOT_STATE`). Resta anche ricaricando la
  pagina. Se intanto la postazione non è più libera compare l'errore e Salva è spento. Di un'area (Ticket compreso)
  mancano i posti: la mappa di "Scegli postazione" si apre da sola con l'area già scelta e li chiede.
- Da "Nuova prenotazione" della pagina Prenotazioni parte tutta vuota: cliente e postazione si inseriscono qui.
- Dal Dettaglio e da Prenotazioni parte con una postazione da scegliere, Dal e al di oggi, Giornata intera e gli importi
  a 0,00 €. Non ci sono Movimenti, scontrini, Ultimo ingresso e "Ultima modifica"; "Cosa vuoi fare?" è spento. Il
  Riepilogo segue il form: postazione («—» finché manca), giorni e il Pacchetto con il suo prezzo stimato (vedi Prezzo
  stimato).
- "Scegli postazione", nella testata del riquadro, apre la mappa in un popup (`app-map-spots-popup`, lo stesso di "Vedi
  postazioni" di Prenotazioni online) con `[isSingleChoice]` e `[stay]` (Dal, al, parte del giorno). Legge insieme
  `GET /api/catalog/map` e `GET /api/booking/availability`: si sceglie una postazione sola fra le libere e le riserve;
  quelle occupate restano visibili, sbiadite e spente. È spento finché manca una data. La postazione scelta conta
  come modifica non salvata. Per un'area il popup chiede i posti (vedi Aggiungi postazione). La postazione è
  obbligatoria: l'errore compare se la mappa si chiude senza sceglierla.
- Oltre a Salva e Salva ed esci c'è "Salva e invia link di pagamento" (vedi sotto). Si accendono quando c'è tutto
  quello che il backend vuole e i controlli passano (vedi Modifica e salvataggio): Nome e cognome, oppure Utente
  generico; la postazione; Dal e al; il Pacchetto. Cellulare ed Email sono facoltativi.
- Chiama `POST /api/booking/reservations` (`createReservation`). Dopo Salva compare "La prenotazione è stata creata" e
  la pagina passa all'indirizzo della prenotazione creata, senza rileggerla: da lì è una prenotazione salvata, con
  tutti i suoi bottoni, e la freccia torna alla pagina di provenienza.
- "Salva e invia link di pagamento" (`AfterSave.SendLink`) salva allo stesso modo e apre subito il popup di Invia
  pagamento, che in alto dice "La prenotazione è stata creata". Inviata l'email, l'Ok del messaggio torna alla pagina di
  provenienza. Chiudendo il popup senza inviare si resta sulla prenotazione creata: il link si manda anche dopo, da
  Invia pagamento.
  - Il link va al cliente per email: senza (anche con Utente generico) il bottone è spento e una riga sotto lo dice. È
    spento anche senza `payments.links`.
  - Se non c'è niente da pagare, per esempio con il solo voucher di un hotel, il popup non si apre: "Prenotazione
    salvata" dice che il link non serve.
  - La chiamata manda `atBookingCreation` `true`: la prenotazione si trova in Prenotazioni con il filtro Online → "Link
    di pagamento".

## Lettura

- All'apertura, e con Riprova, legge insieme la prenotazione e i movimenti, con lo spinner della pagina; senza
  `bookings.amounts` non legge i movimenti. Rilegge anche con `DATA_RELOAD`.
- Se la lettura fallisce, sotto la barra in alto compaiono il messaggio del `code` e Riprova, tranne per 404 e 403 (come
  Sharing).
- La tendina Convenzioni legge `agreement-partner-combobox` e `agreement-price-list-combobox`, la tendina Pacchetto
  `package-combobox` e gli articoli aggiuntivi `additional-item-combobox`, una volta sola per tutte le postazioni
  (`DropdownList`: errore sotto il campo, si rilegge aprendola o con Riprova).

## Modifica e salvataggio

- Il form è `detailForm` (Signal Forms) su `ReservationDetailDraft` (`entities/bookings/reservation-detail-draft.ts`),
  costruito dalla lettura (`draftOf`). Le modifiche sono i valori diversi da quelli letti: uscendo dalla pagina con
  modifiche (anche con Esci senza salvare) compare la domanda delle modifiche non salvate.
- I dati obbligatori per il backend hanno l'asterisco rosso: Nome e cognome di un contatto nuovo, le date, il Pacchetto
  (`needsPackage`, vedi Pacchetto), il Pacchetto voucher e la postazione di "Nuova prenotazione". Lo hanno anche i campi
  obbligatori dei popup della pagina.
- Controlli, con l'errore sotto il campo e Salva spento finché non passano: Nome e cognome obbligatorio per un contatto
  nuovo e al massimo 200 caratteri; Cellulare e Email come negli altri form; Dal e Al obbligatori (Al non prima di Dal);
  due periodi della stessa postazione senza giorni in comune (`invalidate.bookings.spots.overlap` sotto le date: il
  backend li rifiuta); al massimo 366 giorni dal primo Dal all'ultimo Al (`MAX_RESERVATION_DAYS`,
  `invalidate.bookings.spots.max_days` sotto la data cambiata, o sotto Al se la prenotazione è già oltre quando si apre:
  il backend risponderebbe `validation.end_before_start`, lo stesso codice delle date al contrario); quantità e giorni
  degli articoli aggiuntivi e giorni minimi del voucher (vedi sotto); Prezzo applicato da 0 a 1.000.000; Note al massimo
  4000 caratteri.
- La postazione deve essere libera nei suoi giorni. Quando cambiano i giorni o la parte del giorno la pagina lo chiede a
  `GET /api/booking/availability` (`stayToCheck`): se è occupata l'errore `invalidate.bookings.spots.occupied` compare
  in cima al riquadro e Salva è spento. Non lo chiede per i giorni già salvati, né per una postazione appena scelta fra
  le libere (mappa, Aggiungi postazione, Prenotazione ripetuta). Se la chiamata fallisce decide Salva.
- Salva è spento anche quando il preventivo rifiuta il prezzo (vedi Prezzo stimato).
- Con un cliente in lista nera il backend risponde 409 `booking.customer_blacklisted`: un popup chiede "Vuoi salvare lo
  stesso?" e, con "Salva lo stesso", la chiamata si ripete con `confirmBlacklisted` `true`. Le conferme già date (questa
  e quella dei limiti dei servizi) restano per la chiamata ripetuta.
- Un articolo aggiuntivo fuori listino (`priceListId` `null`, importato dal vecchio gestionale) si vede con nome,
  quantità e giorni, ma è in sola lettura (`unlisted`) e nella PUT non va. Che il backend lo
  tenga com'era a ogni salvataggio è chiesto nella sezione 6 di `Dettaglio prenotazione - Frontend requests.md`: oggi lo
  toglie quando la sua postazione cambia, e per gli articoli di magazzino manda come `priceListId` il codice del
  magazzino, che poi rifiuta.
- Una postazione importata che non cambia tiene il prezzo di prima, anche se si salva altro. Una che cambia prende il
  listino di oggi e vuole un pacchetto (vedi Pacchetto).
- Utente generico spegne i campi del cliente. La parte del giorno è una per tutta la prenotazione: la tendina è la
  stessa in ogni riquadro Postazione.
- Salva e Salva ed esci chiamano `PUT /api/booking/reservations/{id}` con tutta la prenotazione letta, le modifiche
  dell'utente e il resto com'era (`requestOf`): il bottone premuto mostra lo spinner e i campi sono bloccati. Salva
  resta sulla pagina con il popup "Prenotazione salvata"; Salva ed esci torna alla pagina di provenienza.
- Il cliente di una prenotazione salvata, o di una nuova aperta da questa, non cambia mai: nome, prefisso, cellulare,
  email e Utente generico sono in sola lettura (`isCustomerFixed`) e va sempre il suo `customerId`. Un errore del
  backend su quei campi va sotto i bottoni, perché sotto un campo spento non si vede. I suoi dati si correggeranno solo
  dalla Scheda cliente, che non c'è ancora; se la persona è sbagliata la prenotazione si annulla e si rifà.
- Una prenotazione senza cliente ha Utente generico acceso: spento, si inserisce il cliente, che va senza id. Il backend
  cerca il contatto per email o cellulare o ne crea uno nuovo; dopo il salvataggio anche quel cliente è in sola lettura.
- Pagato e Metodo di pagamento non fanno parte del form: vedi Pagato.
- Marketing si può cambiare ma non si salva: la PUT non ha questo campo, e dopo il salvataggio torna al valore letto.
  I servizi vanno solo quando cambiano (vedi Aggiungi servizi); i tavoli non si mandano mai (per il backend restano
  com'erano).
- Errori: quelli dei campi di primo livello (nome, email, cellulare, prezzo applicato, nota, anche
  `booking.customer_name_required`) vanno sotto il campo; gli altri in un messaggio sotto i bottoni, anche quelli dei
  campi senza un posto per il loro errore (`HIDDEN_FIELDS`: postazioni, servizi, fascia del giorno, stagionale,
  etichette, prefisso), così Salva resta acceso. Con `booking.spot_unavailable` sotto il messaggio c'è una riga per ogni
  postazione occupata con i suoi giorni, quelli di fila insieme (`busySpotsOf`: «B1: 10/08/2026 – 14/08/2026»); senza
  dettagli del backend resta solo il messaggio. Con `booking.version_conflict` o `resource.version_conflict`
  (`isVersionConflict`) la pagina rilegge la prenotazione e mostra `app-version-conflict-popup`.

## Giornaliero

- È una scorciatoia della pagina per il cliente di passaggio: il backend non ha un campo per Giornaliero, che non si
  manda.
- In "Nuova prenotazione" è spento quando c'è già il cliente della prenotazione di partenza. Altrimenti, acceso: accende
  Utente generico, spegne Stagionale e porta Dal e al di tutte le postazioni a oggi. Spento a mano, lascia tutto com'è.
  Si spegne da solo se poi si spegne Utente generico, si spunta Stagionale o si cambia una data. Se la stessa postazione
  era presa in giorni diversi, sotto le date compare l'errore delle postazioni ripetute.
- In una prenotazione salvata è in sola lettura: acceso se non è stagionale e tutte le sue postazioni sono nello stesso
  giorno, con le date del form; servizi e tavoli non contano, come sulla Mappa.

## Ospiti

- "Aggiungi ospiti" apre `app-reservation-guest-popup` (32rem): sopra Nome e cognome (obbligatorio, al massimo 160
  caratteri) ed Email, sotto Prefisso e Cellulare, con gli stessi controlli del cliente, e in fondo a destra il bottone.
  Sotto 30rem ogni campo ha la sua riga, solo il Prefisso resta accanto al Cellulare. Aggiungi mette l'ospite nella
  lista e chiude il popup; la X con qualcosa di scritto chiede prima di perderlo.
- Con almeno un ospite, sotto il bottone c'è quanti sono ("1 ospite aggiunto") e sotto il cliente la lista "Ospiti
  aggiunti" con nome, cellulare ed email. La matita riapre il popup con i dati dell'ospite ("Modifica ospite",
  Conferma), il cestino lo toglie dalla lista. Sotto 48rem i tre dati stanno uno sotto l'altro.
- Gli ospiti sono nel form (`ReservationDetailDraft.guests`): aggiunte, modifiche e cancellazioni sono modifiche non
  salvate e vanno al backend solo con Salva, che manda la lista intera. Per questo il cestino non chiede conferma.
- Bottone, matite e cestini sono spenti quando lo sono i campi della pagina; il bottone anche con 50 ospiti
  (`MAX_GUESTS`). Un errore del backend sulla lista va sotto la lista.
- Il backend oggi tiene solo i nomi degli ospiti. Gli oggetti con cellulare ed email (`ReservationGuest`) sono chiesti
  nella sezione 16 di `Dettaglio prenotazione - Frontend requests.md`. La lettura accetta anche i nomi soli (`guestOf`
  in `reservations.service.ts`); il salvataggio con almeno un ospite funziona solo con i mock.

## Aggiungi postazione

- Il bottone apre `app-reservation-add-spot-popup` (testi `add_spot_popup`): Dal e al, la postazione da scegliere con
  "Scegli sulla mappa" e Aggiungi, spento finché manca qualcosa. Vale anche per "Nuova prenotazione".
- Aggiungi chiude il popup e mette nella pagina un riquadro Postazione in più, in fondo. È una modifica non salvata: la
  postazione si prenota con Salva e si toglie con il suo cestino. Parte senza pacchetto, da scegliere nel riquadro
  (obbligatorio), e senza convenzione, voucher e articoli aggiuntivi. La parte del giorno è quella della prenotazione,
  o giornata intera se non ha ancora postazioni.
- Nei calendari sono spenti i giorni prima di oggi e quelli che porterebbero la prenotazione oltre i 366 giorni dal
  primo all'ultimo. I giorni delle altre postazioni si possono scegliere: postazioni diverse possono stare negli stessi
  giorni.
- La mappa è `app-map-spots-popup`, come "Scegli postazione": una postazione alla volta, fra quelle libere e le riserve
  nei giorni scelti. I giorni della prenotazione aperta non contano come occupati (`excludeReservationId`): una
  postazione tolta e non ancora salvata si può scegliere di nuovo. Quelle che il form ha già in almeno uno dei giorni
  scelti sono spente (`takenSpotIds`, da `spotIdsTakenOn`): il backend rifiuta la stessa postazione due volte nello
  stesso giorno, anche un'area con posti liberi. Vale anche per "Scegli postazione".
- Per un'area (Ticket compreso) nella mappa, accanto a Scegli, compare Posti, obbligatorio: da 1 ai posti dell'area
  (`areaSeatCount`, al massimo 500, `MAX_SEATS`). Il numero scelto si vede nel popup e nel riquadro e va in
  `spots[].seats`. Il backend non dice quanti posti sono ancora liberi: se non bastano, Salva mostra
  `booking.area_full`.
- Cambiando le date dopo la scelta si chiede di nuovo la disponibilità, con lo spinner su Aggiungi e i campi bloccati:
  se la postazione non è libera, o la prenotazione l'ha già in quei giorni, la scelta si svuota e un messaggio lo
  spiega; se la chiamata fallisce si svuota e compare l'errore.
- La X con qualcosa di scelto chiede prima di perderlo. Il bottone è spento con i campi della pagina spenti e con 50
  postazioni (`MAX_RESERVATION_SPOTS`).

## Aggiungi servizi

- "Aggiungi" (`app-reservation-services`) è un titolo con tre bottoni: Servizi bar, Servizi e Servizi orari. Quello
  premuto diventa blu e sotto compaiono i suoi servizi; premendolo ancora si chiudono.
- Ogni tipo ha il suo componente, che legge la sua lista e dice quali servizi aggiungere: `app-reservation-bar-services`
  (`reservationBarServiceList`, con le categorie e le varianti), `app-reservation-standard-services`
  (`reservationStandardServiceList`) e `app-reservation-hourly-services` (`reservationHourlyServiceList`, con gli
  orari). `app-reservation-services` dà a tutti il giorno e i servizi già presi, e mette nella prenotazione quelli
  scelti.
- Le schede (`app-reservation-service-card`) sono le stesse per tutti, quante ne stanno in una riga da 13rem in su:
  immagine o icona, nome, prezzo, descrizione, "Aggiungi" e "Paga con tessera" (vedi sotto). Con le varianti il prezzo
  è "da 1,40 €"; per un servizio orario è quello della durata che costa meno, o "—" se quel giorno non si può prenotare.
  Il prezzo va sotto il nome quando accanto spezzerebbe la parola più lunga. La barra blu a sinistra dice che il
  servizio è già nella prenotazione. I servizi bar sono divisi per categoria (quelle del backend, `BarServiceCategory`;
  per ultimi quelli senza), gli altri sono un elenco solo.
- Ogni lista si legge alla prima apertura, con il prezzo del giorno in cui il servizio si aggiungerebbe: oggi, o il
  primo giorno della prenotazione se oggi non è fra i suoi. Chiusa e riaperta non si rilegge; si rilegge se quel giorno
  cambia. Mentre si legge c'è lo spinner; se la lettura fallisce compaiono il messaggio e Riprova; senza servizi c'è
  scritto che si creano in Impostazioni, Servizi (`app-reservation-service-list`, comune a tutte le liste).
- Senza varianti "Aggiungi" mette subito il servizio nella prenotazione, con quantità 1. Con le varianti apre "Scegli
  tra le varianti" (`app-reservation-variants-popup`): caselle, "Nessuna variante" che esclude le altre, quantità;
  Conferma è spento finché non si sceglie niente. Ogni variante scelta è una riga a parte, con la stessa quantità.
- Per un servizio orario "Aggiungi" apre sempre il suo popup (`app-reservation-hourly-popup`), con il nome del servizio
  come titolo:
  - "Data" è un giorno della prenotazione e parte da quello della lista. Per un altro giorno il popup legge la lista di
    quel giorno, perché orari e prezzi cambiano: intanto c'è lo spinner e i campi sono spenti, le durate scelte si
    tolgono, e se la lettura fallisce ci sono il messaggio e Riprova. Se quel giorno il servizio non si può prenotare,
    c'è scritto.
  - "Fasce orarie" ha una casella per ogni durata, con il suo prezzo. Con più disponibilità nello stesso giorno accanto
    alla durata ci sono anche le ore della sua.
  - Con gli orari fissi (`startTimes`) una durata scelta mostra un bottone per ogni orario ("09:00 - 10:00"), anche più
    di uno insieme. Con l'ora libera (`startTimes` `null`) mostra "Ora di inizio", una sola per volta, con le ore fra
    cui si può iniziare e l'ora in cui finisce; fuori da quelle il campo dà errore. Una fascia non può finire a
    mezzanotte, perché il backend vuole la fine dopo l'inizio (`ck_booking_service_time_slots_range`).
  - Conferma è spento finché ogni durata scelta non ha il suo orario. Ogni orario è una riga a parte, con la stessa
    quantità. Se gli orari sono tanti scorrono fra "Data" e Conferma. Chiudere il popup con qualcosa di scelto chiede
    conferma, come per le varianti.
- Lo stesso servizio con la stessa variante nello stesso giorno, e per i servizi orari alla stessa ora, resta una riga
  sola: aumenta la quantità.
- Nel Riepilogo ogni servizio ha − quantità + (`app-quantity-stepper`, da 1 a 500; a zero la riga sparisce) e il suo
  giorno. Per servizi bar e servizi il giorno si cambia fra quelli della prenotazione; per i servizi orari ora e giorno
  si leggono soltanto, perché gli orari dipendono dal giorno: per cambiarli si toglie il servizio e si aggiunge di
  nuovo. I prezzi automatici sono in sola lettura.
- Un servizio aggiunto o cambiato in un giorno fuori dalla prenotazione, per esempio dopo averne cambiato le date,
  spegne Salva con `invalidate.bookings.services.outside_stay` sotto il giorno; per un servizio orario, che non cambia
  giorno, è `hourly_outside_stay` e dice di toglierlo. Uno rimasto com'era tiene il suo giorno.
- È tutto una modifica non salvata: si salva con Salva. Il backend riscrive tutti i servizi con quelli che riceve,
  quindi vanno tutti (`serviceInputsOf`), o nessuno (`null`) se non è cambiato niente. Uno rimasto com'era va con
  `lineId` e il suo prezzo (`manualPrice`), così non prende il listino di oggi. I prezzi automatici non vanno: li rifà
  il backend.
- `from` e `to` della richiesta comprendono anche i giorni dei servizi, perché il backend rifiuta quelli fuori.
- Una prenotazione di soli servizi li manda sempre, perché il backend non accetta una prenotazione senza postazioni né
  servizi. Per lo stesso motivo l'ultimo servizio non si toglie.
- Se la prenotazione ha un servizio che non si può rimandare (`canSendServices`), i servizi restano tutti com'erano:
  "Aggiungi" delle schede è spento con la spiegazione sopra e il Riepilogo è in sola lettura. Succede con:
  - un servizio importato senza `serviceId`, o orario senza la sua durata (`timeSlotId`);
  - un servizio di tipo `automatic_price`: uno eliminato dalle impostazioni arriva così, uguale a un prezzo automatico
    vero come "Coperto", e nel dubbio la pagina non rischia di perderlo.

  Il resto della prenotazione si salva.
- Senza postazioni né servizi da mandare (`isSpotMissing`: servizi che restano com'erano, o nessun servizio) il backend
  rifiuta la prenotazione (400 `validation.failed`, `validation.required` su `spots`): Salva è spento e sotto i bottoni
  c'è `invalidate.bookings.spots.missing`, finché non si aggiunge una postazione. Si vede già all'apertura.
- Se i servizi superano un limite delle impostazioni, o gli articoli la disponibilità di magazzino (409
  `booking.service_capacity_exceeded`), `app-reservation-limits-popup` elenca servizio, giorno, limite e quantità
  (`ApiServiceLimit`, da `args.violations`, regole in `ServiceLimitRule`). "Salva lo stesso" ripete il salvataggio con
  `confirmCapacity: true`.
- Al massimo 200 servizi in una prenotazione (`MAX_RESERVATION_SERVICES`): poi "Aggiungi" delle schede è spento.

## Paga con tessera

- È su ogni servizio di Aggiungi. Un servizio con le varianti o con gli orari apre prima il suo popup, come "Aggiungi";
  poi `app-reservation-card-payment-popup` (testi `card_payment_popup`) legge la tessera del cliente e chiede "Sei
  sicuro di voler pagare questo servizio scalando il credito dalla tessera collegata?", con i servizi, quanto si scala e
  il credito.
- Con un servizio solo la quantità si cambia lì (`app-quantity-stepper`, da 1 a 500). Con più varianti o più orari
  insieme restano le quantità già scelte, con il Totale.
- No torna alla pagina. Sì chiama `POST /api/booking/reservations/{id}/card-services`: il servizio entra subito nella
  prenotazione già pagato, senza Salva, e le modifiche non salvate restano. Alla fine compare "Operazione completata".
- Si aggiornano il Riepilogo, i Movimenti (una riga "Tessera prepagata") e il credito della tessera. Saldo finale e
  Pagamenti salgono dello stesso importo, quindi Resta da pagare non cambia.
- Il popup spegne Sì, e dice perché, con il credito insufficiente e con un giorno che la prenotazione ha solo nelle
  modifiche non salvate. Senza tessera c'è solo Ok, con "Il cliente non ha ancora una tessera". Oltre i limiti dei
  servizi chiede conferma `app-reservation-limits-popup`, come Salva.
- Una prenotazione ha un cliente solo e un cliente ha al massimo una tessera: non c'è da scegliere quale usare.
- "Paga con tessera" è spento in una prenotazione nuova, senza cliente, quando non si può cambiare (vedi Permessi) e
  durante un'altra chiamata. Resta acceso anche quando "Aggiungi" è spento, perché gli altri servizi non si toccano.
- I servizi pagati con tessera hanno `isPaidWithCard`. Nel Riepilogo sono in sola lettura, con "Pagato con tessera" e un
  cestino. Non sono nel form: Salva non li manda e il backend li lascia com'erano.
- Il cestino (`app-reservation-card-service-delete-popup`, testi `delete_card_service_popup`) chiede conferma e chiama
  `DELETE …/card-services/{lineId}`: il servizio esce dalla prenotazione e il suo importo torna sulla tessera.
- Il prezzo è quello di listino del giorno: sconti, incremento e prezzi automatici non li contano.
- Le due API sono chieste nella sezione 29 di `Dettaglio prenotazione - Frontend requests.md`: finché non ci sono, con
  il backend vero il popup mostra l'errore e non cambia niente.

## Togliere una postazione

- Il cestino di "Postazione …" toglie il riquadro dalla pagina e la postazione dal Riepilogo, con date, giorni e prezzo
  di quelle rimaste (vedi Prezzo stimato). È una modifica non salvata: per questo non chiede conferma.
- La postazione si toglie davvero solo con Salva, che non la manda più in `spots`: il backend la libera e toglie i suoi
  articoli aggiuntivi. Servizi e tavoli restano, i servizi senza più quella postazione. Quanto pagato in più non viene
  rimborsato: "Resta da pagare" va sotto zero.
- Nel form resta al suo posto con `isRemoved` (`ReservationSpotDraft`); il suo campo è nascosto (`hidden`), quindi i
  suoi errori non bloccano Salva. Le azioni di "Cosa vuoi fare?" lavorano sulla prenotazione salvata, che ha ancora la
  postazione.
- Con una sola postazione rimasta il cestino è spento: per togliere anche quella c'è Cancella prenotazione. È spento
  anche quando lo sono i campi della pagina.

## Convenzioni e voucher

- L'hotel di Convenzioni decide da dove vengono le tendine della postazione (`usesAgreementPriceList`): con un suo
  listino, Pacchetto e articoli aggiuntivi sono i suoi; senza, restano quelli dello stabilimento. "Nessuna convenzione"
  toglie l'hotel.
- Cambiando hotel si tolgono voucher, pacchetto e articoli, da scegliere di nuovo. Restano pacchetto e articoli dello
  stabilimento se il nuovo hotel non ha un suo listino. Tornando all'hotel della prenotazione torna quello che aveva.
- La casella Voucher è accesa solo con un hotel che ha i voucher. Con Voucher compaiono "Pacchetto voucher" e, se ce ne
  sono, i suoi articoli, e in Pacchetto c'è anche "Nessun pacchetto":
  - solo il voucher: il cliente paga 0 € per la postazione;
  - voucher e un pacchetto: il cliente paga la differenza, mai meno di 0 €;
  - gli articoli del voucher li paga tutti l'hotel, quelli normali li paga il cliente.
- Nel Riepilogo la Convenzione ha in meno quello che paga l'hotel, il Pacchetto è a prezzo pieno e sotto Voucher ci sono
  il suo nome e i suoi articoli con il prezzo; quello del pacchetto del voucher si vede solo quando è da solo.
- "Pacchetto voucher" è obbligatorio, tranne quando c'è un pacchetto e si prende solo qualche articolo del voucher.
- Un voucher che vuole più giorni di quelli della prenotazione è spento nella tendina, con "(minimo N giorni)" accanto
  al nome (`missingVoucherDaysOf` in `spot-menus.ts`); un articolo del voucher ha la quantità spenta. Se i giorni si
  accorciano dopo, sotto compare `invalidate.bookings.spots.voucher_min_days` e Salva è spento. Contano i giorni di
  tutta la prenotazione. Quello che la prenotazione ha già resta valido finché i suoi giorni non cambiano.
- Finché i listini degli hotel non sono letti si può solo tenere o togliere l'hotel che c'è: con un altro non si
  saprebbe quali prezzi valgono. Sotto Convenzioni c'è l'errore e la tendina si rilegge aprendola.
- I listini degli hotel, il voucher da solo, i suoi articoli, il controllo dei giorni minimi e che le voci siano
  dell'hotel scelto sono chiesti nelle sezioni 32 e 33 di `Dettaglio prenotazione - Frontend requests.md`. Con il
  backend vero, finché manca la prima non si può scegliere un hotel.

## Articoli aggiuntivi

- Ogni riquadro elenca tutti gli articoli che valgono con il pacchetto della postazione
  (`app-reservation-additionals`): nome, quantità (0 finché non si sceglie) e "Seleziona solo per determinati giorni".
  Un articolo legato a dei pacchetti compare solo con quelli; uno scelto che non è più nel listino resta, con il suo
  nome.
- Nella PUT vanno solo quelli con una quantità. La quantità va da 1 a 100, o al massimo del pacchetto a cui l'articolo è
  legato; 0 toglie l'articolo e i suoi giorni.
- "Seleziona solo per determinati giorni" apre `app-reservation-additional-days-popup`, un calendario con i soli giorni
  della postazione: senza giorni l'articolo vale per tutto il soggiorno. Se poi un giorno scelto non è più della
  postazione compare `invalidate.bookings.spots.additional_days` e Salva è spento.
- Cambiando pacchetto si tolgono gli articoli che non valgono con il nuovo.
- La lista è chiesta nella sezione 31 di `Dettaglio prenotazione - Frontend requests.md`: finché non c'è, con il backend
  vero si vedono solo gli articoli già nella prenotazione, con l'errore e Riprova.

## Pacchetto

- La tendina di ogni riquadro Postazione ha tutti i pacchetti dello stabilimento (`PriceListService.packageCombobox`,
  la stessa API di Listino), più quello letto se non c'è più. La scelta va in `spots[].priceListId` con Salva; nome e
  prezzo nel Riepilogo cambiano subito (vedi Prezzo stimato).
- L'elenco non dice in quali settori vale un pacchetto né se si vende solo online. Scegliendone uno che non vale, il
  messaggio di `pricing.package_not_for_sector` o `pricing.package_online_only` compare subito nel Riepilogo, e con
  Salva sotto i bottoni, senza cambiare niente. Una tendina con i soli pacchetti validi è chiesta nella sezione 17 di
  `Dettaglio prenotazione - Frontend requests.md`.
- È obbligatorio: finché manca, Salva è spento e sotto la tendina c'è "Campo obbligatorio" (in "Nuova prenotazione" solo
  dopo aver toccato il campo). Non lo è con un voucher, né per una postazione importata senza pacchetto (`priceListId`
  `null`) che non cambia, perché il backend ne tiene il prezzo.
- Una postazione importata senza pacchetto mostra "Seleziona"; il nome di prima resta nel Riepilogo. Se la postazione,
  la parte del giorno o Stagionale cambiano, il pacchetto diventa obbligatorio. Scegliendolo si perde il prezzo
  concordato e vale il listino di oggi.
- Con un hotel che ha un suo listino la scelta va in `spots[].agreementPriceListId` e in `priceListId` va `null` (vedi
  Convenzioni e voucher).

## Prezzo stimato

- Quando cambia qualcosa che conta per il prezzo (pacchetto, giorni, parte del giorno, Stagionale, convenzione, voucher,
  quantità e giorni degli aggiuntivi, una postazione aggiunta, tolta o ripetuta, i servizi), il Riepilogo mostra il
  prezzo nuovo prima di Salva: lo chiede al backend con il preventivo, `POST /api/catalog/quotes`, che non salva niente.
  Vale anche per la nuova prenotazione.
- Parte 400 ms dopo l'ultima modifica (`QUOTE_DEBOUNCE`). Nella scheda dei totali, sopra Saldo finale, compare
  "Prezzo stimato": finché arriva la risposta con lo spinner e i prezzi «—», poi con i prezzi nuovi. Con Salva la
  scritta va via e valgono gli importi della risposta.
- Un errore del preventivo compare in rosso nello stesso posto, con i prezzi «—». Se è un rifiuto che farebbe anche
  Salva (404 o 422, per esempio un pacchetto che non vale per il settore) Salva è spento (`isPriceRefused`). Resta
  acceso quando il preventivo non risponde e quando c'è una postazione che non cambia, che può tenere il prezzo di
  prima.
- Il prezzo si mostra solo quando è di sicuro quello che farebbe Salva. Negli altri casi i prezzi sono «—» con la
  scritta "Il prezzo si vede dopo Salva":
  - una postazione con un pacchetto non cambia mentre ne cambia o se ne toglie un'altra (`isUncertain`): il backend al
    salvataggio ricalcola con il listino di oggi anche quella, tranne le righe importate con il prezzo concordato
    (`is_price_locked`), e la lettura non dice quali sono. Vale lo stesso togliendo il Prezzo applicato. Quando cambiano
    solo i servizi il preventivo comprende anche le postazioni: se costano quanto prima il totale è certo
    (`isTotalKnown`), altrimenti si vedono i prezzi dei servizi ma non il totale;
  - la stessa postazione è prenotata in più periodi separati con un pacchetto cumulativo (`repeatedPackages`; lo dice
    `get-package`);
  - un codice sconto che il preventivo non accetta (`pricing.discount_not_valid`, per esempio un voucher già usato da
    questa prenotazione) o un pacchetto solo online che la prenotazione ha già (`pricing.package_online_only`): Salva li
    accetta. Per un pacchetto solo online appena scelto c'è invece l'errore;
  - manca il permesso `catalog.read`.
- Un'API che dà il prezzo esatto di Salva senza salvare, per mostrarlo sempre, è chiesta nella sezione 18 di
  `Dettaglio prenotazione - Frontend requests.md`.
- Se manca il pacchetto o una data, o se le postazioni o i servizi hanno un errore, il preventivo non parte: i prezzi
  sono «—», nella nuova prenotazione i totali restano a 0,00 €. Senza `bookings.amounts` non parte mai. Scrivendo il
  Prezzo applicato, Saldo finale e Resta da pagare cambiano senza chiedere niente al backend, e restano numeri anche
  quando gli altri prezzi sono «—».
- `reservation-estimate.ts` fa come il salvataggio del backend (`ReservationWriter`): un preventivo per ogni gruppo di
  postazioni con gli stessi giorni, il codice sconto solo nel primo; una postazione importata senza pacchetto che non
  cambia tiene il suo prezzo (`manualPrice`); extra, sconto manuale e incremento li somma il frontend, perché nel
  preventivo non ci sono. I servizi vanno nel primo preventivo, tutti, solo quando cambiano: quelli rimasti com'erano
  tengono il loro prezzo e i prezzi automatici sono quelli della risposta. I servizi pagati con tessera non vanno nel
  preventivo: il loro importo si somma al totale come gli extra, anche con un Prezzo applicato. I giorni liberati con il
  ricalcolo del prezzo vanno in `absences`.
- Chi passa da una postazione all'altra senza giorni in mezzo, con lo stesso pacchetto, paga il prezzo del soggiorno
  intero (`stay`): c'è un preventivo in più per ogni postazione, su tutti i giorni, e ognuna ne prende la parte dei suoi
  giorni.
- Conta sugli articoli fuori listino che restano con il loro prezzo (sezione 6 di `Dettaglio prenotazione - Frontend
  requests.md`).

## Check-In e Check-Out

- Le due voci di "Cosa vuoi fare?" chiamano ognuna la sua API, separata da Salva. Check-In è spenta quando il
  check-in è già fatto; Check-Out resta attiva anche dopo il check-out (il backend aggiorna l'ora e i giorni da oggi
  sono già liberi). Tutte e due sono spente senza `bookings.checkin` e per
  le prenotazioni nel cestino o cancellate. Il check-out vale anche prima dell'ultimo giorno: il backend libera le
  postazioni da oggi, senza rimborso, e segna anche il check-in se mancava.
- Il check-out nell'app non si annulla, quindi prima chiede conferma (`app-confirm-popup` con Conferma rossa, testi
  `check_out_popup`). Durante la chiamata Conferma mostra lo spinner; un errore resta nel popup, che si chiude solo
  quando il check-out è fatto.
- Durante la chiamata "Cosa vuoi fare?" mostra lo spinner e campi e Salva sono spenti. La risposta è la prenotazione
  con la nuova `version`: le caselle Check-in e Check-out mostrano i suoi valori e le modifiche non ancora salvate
  restano, così Salva le manda poi con la nuova versione.
- Errori del check-in in `app-alert-popup`, quelli del check-out nel suo popup di conferma; con
  `booking.reservation_not_found` (404) o `booking.reservation_cancelled` (409) la pagina rilegge anche la
  prenotazione.

## Totali del Riepilogo

- Saldo finale meno Acconto meno Pagamenti fa Resta da pagare, come nel backend (`balanceDue` = `total` − `paid`). Resta
  da pagare è quello letto, non ricalcolato: in poche prenotazioni il valore salvato nel database non corrisponde, e lì
  i conti non tornano finché il backend non lo ricalcola. Acconto (`deposit`) sono solo i movimenti di tipo Acconto;
  Pagamenti è il resto di `paid`, per esempio un extra già pagato o Pagato.
- La riga Pagamenti c'è solo quando non è zero. Se è stato restituito più di quanto pagato oltre l'acconto diventa
  "Rimborsi", con il segno meno.
- La stessa riga (`otherPaymentsOf` in `behaviours/bookings/other-payments.ts`) è nel pannello della prenotazione della
  Mappa e nel messaggio di "Invia riepilogo prenotazione".

## Pagato

- L'interruttore Pagato del Riepilogo (`app-reservation-paid-toggle`) registra o toglie il pagamento subito, separato da
  Salva, e solo dopo la conferma. Finché il popup è aperto mostra la scelta; con Annulla o la X torna com'era.
- Acceso: "Segna come pagata" (testi `paid_popup`) dice quanto resta da pagare e chiede il Metodo di pagamento fra
  quelli che si scelgono a mano (`MANUAL_PAYMENT_MODES`: Contanti, Carta di credito, Bonifico, Altro). Il metodo è
  facoltativo, come nel backend. Conferma chiama `POST …/mark-paid`: il backend registra tutto il residuo con la data di
  oggi e annulla il link di pagamento ancora aperto.
- L'importo è quello della prenotazione salvata: le modifiche non salvate, che cambiano solo il prezzo stimato, non
  contano.
- Spento: "Togli Pagato" (testi `unpaid_popup`, Conferma rossa) avvisa che il pagamento registrato con Pagato si elimina
  (`DELETE …/mark-paid`). Se c'è uno scontrino non annullato ricorda che va annullato a parte: il backend non lo fa.
- Durante la chiamata Conferma mostra lo spinner, il popup non si chiude e i campi della pagina sono bloccati. Poi
  importi e Movimenti sono quelli nuovi (`runPayment`) e le modifiche non salvate restano. Se dopo il pagamento i
  Movimenti non si leggono, il loro riquadro mostra l'errore e Riprova, e le stampe sono spente.
- È spento senza `payments.record`, senza gli importi (`bookings.amounts`), per una prenotazione nuova, cancellata o nel
  cestino, durante una chiamata e quando non resta niente da pagare, se il pagamento non è stato registrato da qui.
- Gli errori restano nel popup: `booking.already_marked_paid`, `booking.not_marked_paid`, `booking.nothing_to_pay` e,
  togliendolo, `payment.entry_not_found`, `payment.entry_not_voidable`, `payment.entry_already_voided`. Con un 404 o un
  409 la pagina rilegge anche la prenotazione.
- Metodo di pagamento mostra `prevalentPaymentMode`, che il backend ricava dai pagamenti: uno dei quattro qui sopra o
  Tessera prepagata, Carta online, PayPal, Klarna, Satispay. Sono i codici fissi di `PaymentModeCodes`, in
  `PaymentMode`, con i testi `payment_modes` usati anche da Movimenti.

## Aggiungi extra

- Un extra è una spesa in più sul prezzo della prenotazione (es. un telo mare perso). "Aggiungi extra", sotto i
  Movimenti, apre `app-reservation-extra-popup`; il salvataggio è immediato, separato da Salva, e le modifiche non
  salvate della pagina restano.
- Campi (testi `extra_popup`): dettagli, importo, IVA e data obbligatori, note facoltative. Limiti del backend: 200
  caratteri per i dettagli, 500 per le note, importo da 0,01 a 1.000.000 € con due decimali.
- IVA è una tendina con le sole aliquote che il backend accetta per un extra (`EXTRA_VAT_RATES`: 22%, 10%, 4% e
  "Esente"), uguali per tutti gli stabilimenti, anche fuori dall'Italia; un nuovo extra parte da 22%.
- Pagato, solo per un extra nuovo, registra anche il suo pagamento, con la data di oggi e il Metodo di pagamento, che
  compare solo allora ed è facoltativo (`MANUAL_PAYMENT_MODES`). È spento senza `payments.record`. Dopo il salvataggio i
  Movimenti si rileggono (`runPayment`).
- Nei Movimenti l'extra ha Tipo "Extra", con i dettagli sotto più piccoli, la sua data e nessun metodo; il suo
  pagamento è una riga a parte. Nel Riepilogo non ha una riga: sale il Saldo finale, e con lui Resta da pagare o, se è
  già pagato, Pagamenti.
- La matita apre "Modifica extra" con tutti i campi tranne Pagato e Metodo: il pagamento registrato con l'extra non
  cambia. La X chiede conferma ("Togli extra", testi `delete_extra_popup`, Conferma rossa) e toglie l'extra dal totale;
  se era pagato avvisa che il pagamento, se c'è ancora, resta nei Movimenti.
- Durante la chiamata il bottone mostra lo spinner, i campi sono bloccati e il popup non si chiude. Con dati scritti e
  non salvati il popup chiede prima di chiudersi.
- Bottone, matita e X sono spenti senza `bookings.write` o `bookings.amounts`, per una prenotazione cancellata o nel
  cestino e durante un'altra chiamata. Nuova prenotazione non ha i Movimenti: gli extra si aggiungono dopo averla
  salvata.
- Gli errori sui campi sono sotto i campi, gli altri nel popup: `booking.payment_forbidden` (Pagato senza il permesso),
  `booking.extra_not_found`, `booking.reservation_not_found`, `booking.reservation_cancelled`. Con un 404 o un 409 la
  pagina rilegge anche la prenotazione.

## Aggiungi acconto

- "Aggiungi acconto", sotto i Movimenti, apre `app-reservation-payment-popup`; il salvataggio è immediato, separato da
  Salva, e le modifiche non salvate della pagina restano. Chiama `POST …/payments` con `isDeposit` `true`, poi i
  Movimenti si rileggono (`runPayment`): c'è una riga in più con Tipo "Acconto", sale Acconto e scende Resta da pagare.
- Campi (testi `payment_popup`): acconto e data obbligatori, note facoltative. La data parte da oggi. Limiti del
  backend: importo da 0,01 a 1.000.000 € con due decimali, 500 caratteri per le note.
- Il Metodo di pagamento sono quattro caselle (`MANUAL_PAYMENT_MODES`), una sola alla volta o nessuna: è facoltativo.
- Con un importo più alto di quanto resta da pagare Salva chiede prima "Vuoi registrarlo lo stesso?" (testi
  `payment_popup.over_balance`), e con "Salva lo stesso" manda `confirmOverBalance` `true`. Resta da pagare diventa
  allora negativo, come nel backend. La stessa domanda compare se il backend risponde 409
  `booking.payment_exceeds_balance`, perché intanto qualcun altro ha registrato un pagamento: dice il residuo dato dal
  backend, e la pagina non rilegge la prenotazione.
- Durante la chiamata il bottone mostra lo spinner, i campi sono bloccati e il popup non si chiude. Con dati scritti e
  non salvati il popup chiede prima di chiudersi.
- Il bottone è spento senza `payments.record` o `bookings.amounts`, per una prenotazione cancellata o nel cestino e
  durante un'altra chiamata.
- Gli errori sui campi sono sotto i campi, gli altri nel popup: `booking.reservation_not_found` e
  `booking.reservation_cancelled`, dopo i quali la pagina rilegge anche la prenotazione.

## Matita e X dei pagamenti

- Nei Movimenti ogni pagamento ha la X ("Elimina movimento") e la matita ("Modifica movimento"), attive solo per quello
  che il backend lascia cambiare (`PaymentRules.IsEditable`): acconti e pagamenti (`type`) registrati a mano, online o
  con un link (`source`). Restano spente per rimborsi, spostamenti di "Dividi conto", tessera e incassi del vecchio
  gestionale.
- Sono spente anche senza `payments.void` o `bookings.amounts`, per una prenotazione cancellata o nel cestino e durante
  un'altra chiamata. Al cassiere giornaliero la matita resta spenta sui pagamenti dei giorni prima: il backend non
  glieli lascia modificare.
- La matita apre lo stesso popup di Aggiungi acconto, già compilato, e chiama `PUT /api/payment/entries/{id}` con tutti
  i campi. Il Tipo resta com'era. Per un pagamento online il metodo si vede soltanto (il backend lo tiene) e il popup
  dice che cambia solo la registrazione, non i soldi incassati.
- Alzando un pagamento oltre quanto resterebbe da pagare senza di lui, Salva dice prima di quanto la prenotazione
  risulta pagata in più e chiede "Vuoi salvarlo lo stesso?" (`payment_popup.over_balance`, `edit_title` ed `edit_text`);
  "Salva lo stesso" manda `confirmOverBalance` `true`. Un importo uguale o più basso non chiede niente, anche su una
  prenotazione già pagata in più. Lo stesso controllo è chiesto al backend nella sezione 27 di `Dettaglio prenotazione -
  Frontend requests.md`, con il 409 `booking.payment_exceeds_balance` di Aggiungi acconto, che il popup sa già gestire:
  oggi il backend ignora il campo e salva qualunque importo.
- La X chiede conferma (testi `delete_entry_popup`) e chiama `DELETE /api/payment/entries/{id}`. La domanda avvisa che
  un pagamento online non viene rimborsato e, se la prenotazione ha uno scontrino non annullato, che va annullato a
  parte.
- Le due API non rispondono con la prenotazione: subito dopo il frontend la rilegge insieme ai Movimenti (`runEntry`), e
  le modifiche non salvate della pagina restano. Se questa lettura fallisce il cambiamento è comunque fatto, e la pagina
  si rilegge da capo.
- Eliminando o abbassando un pagamento il backend spegne anche Pagato.
- Gli errori sui campi sono sotto i campi, gli altri nel popup: `payment.entry_not_found`,
  `payment.entry_already_voided`, `payment.entry_not_voidable` e `payment.refund_not_voidable`, dopo i quali la pagina
  rilegge la prenotazione.

## Gestisci allegati

- "Gestisci allegati" apre `app-file-upload-popup` con la lista dei file della prenotazione, dal più vecchio, e sotto il
  riquadro per caricarne un altro. I file si leggono quando il popup si apre e non fanno parte di Salva: ognuno si
  carica o si elimina subito, e le modifiche non salvate della pagina restano.
- Mentre legge c'è lo spinner; se la lettura fallisce compaiono l'errore e Riprova, e finché non riesce il riquadro è
  spento. Senza file la lista dice "Nessun allegato"; con tanti file scorre e il popup resta nello schermo.
- Ogni file ha due icone:
  - la freccia lo scarica: il link del backend dura 15 minuti, quindi il clic rilegge la lista e usa il link nuovo
    (`FileDownloadBehaviour.saveLink`), solo se https o del nostro dominio. Il file sta su un altro dominio, dove il
    browser salva solo se la risposta lo chiede (`Content-Disposition: attachment`, sezione 28 delle richieste al
    backend); senza, lo apre in una nuova scheda. Se intanto il file non c'è più lo dice `app-alert-popup`;
  - la X lo elimina, dopo la conferma (testi `attachments.delete`), con `DELETE …/attachments/{attachmentId}`.
- Dal 1° gennaio il backend cancella i file degli anni passati e lascia il nome (`url` `null`): la riga dice "File non
  più disponibile" e ha solo la X.
- "Carica" chiama `POST …/attachments`, un file alla volta, ed è spento finché non c'è un file valido. Poi il file
  compare in fondo alla lista e il popup resta aperto. Con un file scelto e non caricato il popup chiede prima di
  chiudersi. Durante il caricamento "Carica" mostra lo spinner e il popup non si chiude.
- Limiti del backend (`entities/bookings/reservation-attachment-limits.ts`): PDF, JPEG o PNG, non vuoto, al massimo 2 MB
  e 10 file per prenotazione. Tipo e peso si controllano appena il file è scelto, con i messaggi di
  `booking.attachment_type` e `booking.attachment_too_large`; con 10 file il riquadro è spento e sotto la lista c'è il
  messaggio di `booking.attachment_limit`.
- Senza `bookings.write` il popup si apre lo stesso, per vedere e scaricare: riquadro e X sono spenti. "Gestisci
  allegati" è spento durante un'altra chiamata e per una prenotazione non ancora salvata; resta attivo per le
  prenotazioni cancellate o nel cestino, come nel backend.
- Gli errori del caricamento e dell'eliminazione sono nel loro popup. Dopo `booking.attachment_limit` e
  `booking.attachment_not_found` si rilegge la lista; solo dopo `booking.reservation_not_found` la pagina rilegge la
  prenotazione.

## Tessera

- "Tessera" apre `app-reservation-prepaid-card-popup` con la tessera prepagata del cliente: è del cliente, non della
  prenotazione, e ne ha una per stabilimento. Si legge quando il popup si apre, con lo spinner; se la lettura fallisce
  compaiono l'errore e Riprova. Tutto si fa subito, separato da Salva, e la prenotazione non si rilegge mai: le
  modifiche non salvate della pagina restano.
- Senza tessera il popup dice "Il cliente non ha ancora una tessera" e ha "Crea tessera": la tessera nasce con credito
  0,00 € e compare al suo posto. Se intanto l'ha creata un altro (`payment.prepaid_card_exists`) la si rilegge.
- Con la tessera mostra Saldo e Identificativo: il numero è scritto anche come codice a barre Code 128, disegnato in SVG
  da `code128Of` (`code-128.ts`), senza librerie, con le barre nere su bianco e larghe almeno un pixel.
- "Invia email" chiama `POST …/send`: il testo lo scrive il backend. È spento se il cliente non ha un'email. "Invia
  Whatsapp" apre in una nuova scheda la chat del cliente (`whatsappChatOf` in `whatsapp-chat.ts`, la stessa di Invia
  riepilogo prenotazione) con stabilimento, numero e credito (testo `prepaid_card.whatsapp_message`, nella lingua
  dell'app): lo invia il gestore. È spento senza un cellulare valido.
- "Movimenti" e "Aggiungi credito" cambiano la schermata dello stesso popup, con la freccia per tornare:
  - i movimenti (`app-reservation-prepaid-card-movements`) arrivano già con la tessera, dal più recente, al massimo 200.
    C'è una riga per ogni cosa comprata, con quantità e nome; gli altri si chiamano come la loro origine
    (`PrepaidCardMovementSource`: Ricarica, Addebito, Storno…). Importo con il segno e giorno; con tanti movimenti la
    lista scorre;
  - il credito (`app-reservation-prepaid-card-credit`) vuole Importo, più di 0 e fino a 1.000.000, e il Metodo di
    pagamento, facoltativo, fra `MANUAL_PAYMENT_MODES`. Il backend lo registra anche come incasso di oggi. Freccia e X
    chiedono prima di perdere quello che è scritto.
- "Elimina tessera" chiede conferma: No bianco a sinistra, Sì blu a destra. Se c'è credito il popup dice quanto se ne
  perde e la chiamata va con `confirm=true`. Se il credito è arrivato intanto (`payment.prepaid_card_has_credit`) il
  popup mostra quello nuovo e chiede ancora.
- Dopo Aggiungi credito, Elimina tessera e Invia email compare "Operazione completata" (`app-centered-message-popup`).
- Gli errori di Aggiungi credito sono sotto i campi, quelli di Elimina tessera e di Crea tessera nel loro popup, quelli
  dell'email in `app-alert-popup`. Se la tessera non c'è più (`payment.prepaid_card_not_found`) lo dice
  `app-alert-popup` e il popup si rilegge.
- È spento per una prenotazione nuova, senza cliente, senza `wallet.use` e durante un'altra chiamata.

## Segnala ingresso

- Segna che il cliente è entrato oggi su una postazione: `POST /api/booking/reservations/{id}/entrances` con
  `{ lineId }`, una chiamata per postazione (`ReservationsService.reportEntrance`). Vale solo per oggi.
- Una postazione è valida quando oggi è fra i suoi giorni (`from` e `to` della riga, lo stesso controllo del backend).
  Tre casi:
  - nessuna postazione valida oggi (prenotazione futura o finita): "Segnala ingresso", spenta;
  - postazioni valide con l'ingresso di oggi ancora da segnare: "Segnala ingresso", attiva, e nella domanda solo
    quelle (le postazioni con `enteredToday` già vero non compaiono);
  - tutte le postazioni valide hanno già l'ingresso di oggi: "Ingresso segnalato" (`actions_menu.entrance_done`),
    spenta.
- Lo calcola il frontend dalla lettura della prenotazione e dalla risposta di ogni segnalazione, senza altre
  chiamate. "Oggi" è la data del computer dell'utente, il backend usa l'ora italiana (vedi `docs/TODO.md`).
- La voce apre sempre la domanda (`app-confirm-popup` con dentro `app-filled-select`, testi `entrance_popup`): "In
  quale postazione segnalare l'ingresso?", con "Tutte" già scelta e poi "Postazione A1 - Fila 1" per ognuna delle
  postazioni possibili. Conferma segnala l'ingresso sulla postazione scelta, o su tutte una dopo l'altra; durante le
  chiamate ha lo spinner e la tendina è spenta, poi la domanda si chiude e la prenotazione mostrata è quella della
  risposta (le modifiche non ancora salvate restano). Un errore resta nella domanda; con un 404 o un 409 la pagina
  rilegge anche la prenotazione.
- Spenta, come Check-In e Check-Out, senza `bookings.checkin` e per le prenotazioni nel cestino o cancellate.

## Aggiungi assenze programmate

- Il bottone di ogni postazione apre il popup con lo stesso titolo (`app-reservation-absences-popup`, testi
  `absences_popup`): i giorni in cui il cliente non viene, che tornano in vendita. Vale per la postazione com'è salvata:
  le date cambiate e non ancora salvate non contano.
- Giorno (`app-filled-date-field`): da oggi, o dal primo giorno della postazione se è dopo, all'ultimo. Sono spenti i
  giorni già scelti, quelli già liberati e quelli liberati dal check-out (`freedDates` della riga). Se ne sceglie uno
  alla volta e finisce in "Giorni scelti", dove il cestino lo toglie senza domande.
- Sotto, i giorni già liberati (`releasedDays` della riga): "Sharing" (`kind` `sharing`) e "Assenze programmate"
  (`absence`), ognuno solo se ha giorni. Il backend dà `sharing` quando in Impostazioni › Sharing è attiva "Imposta
  assenze programmate come Sharing". Un giorno liberato per una parte della giornata diversa da quella della
  postazione la mostra sotto la data.
- I tre bottoni sono tutti in una riga o tutti in colonna (`appRowOrStack`); le due conferme sono blu, con l'icona
  dell'euro la prima e dell'euro barrato la seconda (`ReservationDetail_EuroWhite.svg`, `…_EuroOffWhite.svg`):
  - Annulla chiude, e con giorni scelti chiede prima, come la X;
  - Conferma e ricalcola prezzo toglie i giorni dal prezzo: il backend ricalcola la prenotazione con il listino di oggi;
  - Conferma e non ricalcolare il prezzo lascia il prezzo com'è.
- Conferma salva subito tutti i giorni scelti, separata da Salva: `POST …/released-days` con `kind` `absence`, la riga
  (`lineId`), i giorni e `recalculatePrice`. Poi il popup si chiude e la pagina mostra la prenotazione della risposta;
  le modifiche non ancora salvate restano.
- Il cestino di un giorno già liberato chiede conferma (`app-confirm-popup`, Togli rosso) e lo toglie subito: `POST
  …/released-days/withdraw` con il suo `offerId`. La domanda dice se il prezzo viene ricalcolato (`excludesFromPrice`) o
  non cambia. Il popup resta aperto con l'elenco aggiornato. Se il giorno è già di un altro cliente (`state`
  `reassigned`) il cestino è spento e sotto la data c'è "Preso da un altro cliente".
- Gli errori restano nel popup o nella domanda; con un 404 o un 409 la pagina rilegge anche la prenotazione. Ricalcolare
  una prenotazione importata con una postazione senza pacchetto è rifiutato (`booking.package_required`): prima si
  sceglie il pacchetto e si salva.
- Se poi si cambiano date o parte del giorno di una postazione, con Salva il backend toglie le sue assenze non ancora
  prese da altri.
- Il bottone è spento finché la postazione non è scelta, per le aree, per una postazione finita prima di oggi e quando
  sono spenti i campi della pagina. Dopo il check-out resta acceso, con i giorni da oggi in poi spenti nel calendario:
  `freedDates` è chiesto al collega nella sezione 19 di `Dettaglio prenotazione - Frontend requests.md`. Finché non c'è,
  quei giorni si possono scegliere e il backend li rifiuta (`booking.day_not_releasable`).
- Nella pagina nuova, quando la postazione è scelta, e sulle postazioni aggiunte o ripetute non ancora salvate il Giorno
  segue le date del form. La riga non ha ancora un `id`, quindi Conferma non chiama l'API e il popup dice di
  salvare prima la prenotazione (`save_first`).

## Prenotazione ripetuta

- Il bottone di ogni postazione apre il popup "Crea una prenotazione ripetuta" (`app-reservation-repeat-popup`, testi
  `repeat_popup`): sette caselle con la lettera del giorno sotto, da lunedì, nella lingua dell'app. Il periodo è Dal e
  Al della postazione nel form; i giorni della settimana che non ci cadono sono spenti.
- Crea prenotazione, spento finché non c'è almeno un giorno, chiede i periodi al backend con `POST …/repeat-plan`, che
  non salva niente. Poi il riquadro della postazione diventa uno per periodo (i giorni di fila insieme, per esempio
  sabato e domenica), con lo stesso pacchetto, la stessa convenzione, il voucher e gli stessi articoli aggiuntivi. Se il
  periodo è uno solo cambiano solo le date.
- Sono modifiche non salvate: il Riepilogo mostra i periodi e il prezzo stimato, Salva li conferma e Esci senza salvare
  li scarta. Un periodo si può togliere con il suo cestino.
- I giorni già occupati da altri (`busyDays`) compaiono nel popup e si saltano; Crea prenotazione, premuto di nuovo,
  conferma. Se sono tutti occupati il bottone si spegne con il suo messaggio. Lo stesso quando la prenotazione avrebbe
  più di 50 postazioni (`MAX_RESERVATION_SPOTS`).
- Gli articoli aggiuntivi con giorni precisi vanno solo nei periodi che li contengono; quelli fuori listino restano solo
  nel primo. Il prezzo concordato di una postazione importata si perde e, con Salva, anche le sue assenze programmate,
  come quando se ne cambiano le date.
- La X con dei giorni spuntati chiede prima di perderli. Durante la chiamata le caselle sono bloccate e il bottone
  mostra lo spinner; l'errore resta nel popup, che si può riprovare.
- Il bottone è spento senza postazione, con le date non valide e quando sono spenti i campi della pagina.

## Impostazioni stagionale

- "Configura postazioni diverse per periodo stagionale" di una postazione apre `app-reservation-seasonal-popup` (testi
  `seasonal_popup`), per il cliente stagionale che in alcuni giorni cambia postazione. È acceso solo con Stagionale
  spuntato, postazione e date valide, almeno un giorno da oggi in poi e i campi della pagina attivi. Il popup sta nella
  pagina e non nel riquadro, che può sparire con le modifiche.
- Si scelgono Dal e al, la postazione con "Scegli sulla mappa" e Aggiungi. La postazione di partenza lascia quei giorni:
  A1 dal 01/06 al 15/09 con B3 a luglio diventa A1 dal 01/06 al 30/06, B3 dal 01/07 al 31/07 e A1 dal 01/08 al 15/09.
  Pacchetto, convenzione, voucher e articoli aggiuntivi si copiano, con le stesse regole di Prenotazione ripetuta per
  gli articoli con giorni precisi e per quelli fuori listino.
- La mappa (`app-reservation-season-map`) è uguale a quella di Sposta prenotazione, di cui usa gli stili e i testi:
  sfondo su tutto il popup, "Clicca dove desideri spostarla", "Attuale" sulla postazione di partenza, che non si clicca,
  e l'anello blu su quella cliccata. Mostra le postazioni libere nei giorni scelti; se una è già scelta si apre su
  quella.
- Accanto alla postazione cliccata un riquadro (`app-reservation-season-choice`) mostra nome e giorni e la conferma con
  Scegli. Per un'area (Ticket compreso) chiede anche i Posti, con i limiti di Aggiungi postazione.
- Una postazione libera solo in alcuni dei giorni scelti ha le strisce verdi e si può scegliere: il cambio vale solo per
  i giorni liberi, uno per ogni periodo di giorni di fila, e negli altri il cliente resta sulla postazione di partenza.
  Il riquadro e il popup dicono quali sono. I giorni in cui la prenotazione ha già quella postazione valgono come
  occupati.
- "Postazioni aggiunte" elenca i cambi, con matita e cestino. La matita porta il cambio nei campi, con Aggiorna e
  Annulla; il cestino rende subito i suoi giorni alla postazione di partenza, che torna un riquadro solo se quello prima
  e quello dopo hanno pacchetto, convenzione, voucher e articoli uguali (`season-periods.ts`).
- Ogni Aggiungi, Aggiorna e cestino cambia subito i riquadri e il Riepilogo sotto il popup (`arrangeSpots`); la X chiude
  soltanto e chiede conferma se nei campi c'è qualcosa di non aggiunto. Sono modifiche non salvate: si prenotano con
  Salva. Un riquadro rimasto o tornato come nella prenotazione salvata tiene tutti i suoi dati; gli altri perdono prezzo
  concordato e assenze programmate, come quando se ne cambiano le date.
- I cambi non hanno un campo del backend: il popup li ricava dalle postazioni del form che si seguono senza un giorno in
  mezzo, e si ritrovano anche dopo Salva. La postazione di partenza è quella del riquadro da cui si apre. Se per i
  giorni dopo ci sono due postazioni possibili, l'elenco si ferma lì.
- Nei calendari ci sono i giorni della stagione da oggi in poi (con la matita, dal primo giorno di un cambio già
  iniziato), senza quelli degli altri cambi.
- Cambiando le date dopo la scelta si chiede di nuovo la disponibilità, con lo spinner su Aggiungi e i campi bloccati:
  la postazione resta per i giorni in cui è libera; se non lo è in nessuno la scelta si svuota e un messaggio lo spiega.
  Se la chiamata fallisce si svuota e compare l'errore. Con più di 50 postazioni (`MAX_RESERVATION_SPOTS`) Aggiungi è
  spento e un messaggio lo dice.
- Se la lettura della mappa fallisce compaiono il messaggio del `code` e Riprova, tranne con 403. La X della mappa e
  quella del riquadro chiedono conferma solo con dei Posti scritti e non confermati.

## Sposta prenotazione

- Il bottone di ogni postazione apre `app-reservation-move-popup` (testi `move_popup`): la mappa con lo sfondo su tutto
  il popup, senza le righe del reticolo, e in alto al centro la X accanto a "Clicca dove desideri spostarla".
- A ogni apertura legge insieme `GET /api/catalog/map` e `GET /api/booking/availability` con i giorni e la parte del
  giorno della postazione com'è salvata: le date cambiate e non ancora salvate non contano.
- Si clicca una postazione libera o in riserva almeno in uno di quei giorni. Quelle libere solo in alcuni giorni
  (`busyDays`) hanno l'icona di quelle occupate con strisce diagonali verdi (`[partlyFreeSpotIds]`). Le altre restano
  visibili, sbiadite e spente; i giorni in cui la prenotazione ha già una postazione valgono come occupati (un'area con
  posti liberi risulta libera, ma non si prenota due volte).
- La postazione attuale ha l'icona di quelle occupate, non sbiadita, sotto un fumetto blu "Attuale", e non si clicca
  (`[currentSpot]` di `app-configuration-grid`). Una mappa più grande del popup si apre su quella postazione.
- La postazione cliccata ha intorno un anello blu che pulsa e il nome bianco su blu. Se ne sceglie una sola: cliccandone
  un'altra l'anello passa a quella, cliccando di nuovo la stessa si toglie.
- Accanto alla postazione cliccata si apre il riquadro "Da quando vuoi spostare la prenotazione?"
  (`app-reservation-move-days`), sotto o sopra quando di lato non c'è posto:
  - Intera prenotazione: tutti i giorni della postazione;
  - Giorno corrente e Giorno successivo: da oggi, o da domani, all'ultimo giorno; spenti se quel giorno non è della
    postazione;
  - Personalizzato: un calendario (`app-day-calendar`) con i soli giorni della postazione, dove si scelgono anche giorni
    non di fila; Indietro torna alle scelte, Sposta conferma.
- Una scelta con dentro un giorno occupato sulla nuova postazione è spenta; nel calendario quei giorni non si scelgono.
- Il clic su una delle prime tre scelte, o su Sposta, chiede prima "Sei sicuro di voler effettuare lo spostamento?"
  (`app-confirm-popup`, testi `move_popup.ask`). No, la X, Esc o un clic fuori non spostano niente: la postazione e i
  giorni scelti si tolgono e la mappa resta aperta.
- Sì sposta e salva subito, senza Salva: il backend ricalcola il prezzo con il listino. Le modifiche della pagina
  non ancora salvate si perdono, e il riquadro lo dice.
- Spostati tutti i giorni scelti, sopra la mappa compare il popup "La postazione è stata spostata con successo."
  (`app-centered-message-popup`, testi `move_popup.moved`). Chiudi, la X, Esc o un clic fuori chiudono anche la mappa, e
  la pagina mostra la prenotazione della risposta.
- Ogni periodo di giorni di fila è una chiamata a `POST …/move`; i periodi si spostano uno dopo l'altro. Il backend
  divide la riga, quindi dal secondo periodo l'id della riga si cerca nell'ultima risposta.
- Se un periodo non si sposta gli altri vanno avanti lo stesso. Alla fine un popup (`app-failure-popup`) elenca i
  periodi non spostati, ognuno con il messaggio del suo `code` e, con `booking.spot_unavailable`, i giorni occupati.
  Chiuso il popup, la mappa resta aperta per scegliere un'altra postazione. La prenotazione si rilegge se qualcosa si è
  spostato o dopo un 404, un 409 o `booking.move_outside_line`; poi si rilegge anche la mappa, sulla riga che ha ancora
  i giorni non spostati (`lineToMove`: il primo di quei giorni, sulla postazione di partenza).
- Con Personalizzato la prenotazione non può arrivare a più di 50 postazioni (`MAX_RESERVATION_SPOTS`, il limite di
  Salva): il riquadro lo dice e Sposta è spento.
- Esc e la X del riquadro tolgono la scelta della postazione, la X e Esc della mappa chiudono il popup; con dei giorni
  scelti nel calendario chiedono prima di perderli. Durante lo spostamento mappa, riquadro e X sono bloccati e la scelta
  cliccata mostra lo spinner.
- Sulla parte spostata il prezzo scritto a mano si perde; le assenze programmate della riga, non ancora prese da altri,
  si tolgono anche nei giorni che restano, perché il backend rifà tutta la riga.
- Un articolo aggiuntivo comprato solo per certi giorni oggi va su tutti i periodi, e dove non ci sono i suoi giorni
  vale per tutto il periodo: è chiesto al backend di lasciarlo solo sui periodi che li hanno (sezione 20 di `Dettaglio
  prenotazione - Frontend requests.md`).
- Se la lettura fallisce, nel popup compaiono il messaggio del `code` e Riprova, tranne con 403.
- Il bottone è spento senza `bookings.move`, per una postazione non ancora salvata (il backend sposta solo quelle che
  ha), per le prenotazioni annullate o nel cestino e durante una chiamata.

## Annulla uno spostamento

- Il cestino di ogni riga di "Spostamenti effettuati" (`app-reservation-moves`, testi `undo_move_popup`) chiede "Vuoi
  annullare lo spostamento?", con i giorni e la postazione dove tornano (`app-confirm-popup`). No, la X, Esc o un clic
  fuori non cambiano niente.
- Sì chiama `DELETE …/moves/{moveId}` e salva subito, senza Salva: i giorni tornano sulla postazione di partenza, che il
  backend riunisce in un riquadro solo, e il prezzo si ricalcola con il listino. Le modifiche della pagina non ancora
  salvate si perdono, e il popup lo dice.
- Alla fine compare "Lo spostamento è stato annullato." (`app-centered-message-popup`): chiuso quello, la pagina mostra
  la prenotazione della risposta.
- Se non si può, il messaggio del `code` resta nel popup, che si può riprovare; con `booking.spot_unavailable` ci sono
  anche i giorni occupati. Dopo `booking.move_not_found`, `booking.move_not_reversible` o se la prenotazione non c'è più
  la pagina la rilegge, ma solo quando si chiude il popup, per far leggere il messaggio.
- Con gli stessi giorni spostati due volte si annulla prima lo spostamento più recente: lo decide il backend, e il
  messaggio lo spiega.
- Il cestino è spento come Sposta prenotazione: senza `bookings.move`, per le prenotazioni annullate o nel cestino e
  durante una chiamata.
- L'API è chiesta al backend (sezione 30 di `Dettaglio prenotazione - Frontend requests.md`): oggi funziona con i mock,
  con il backend vero mostra l'errore.

## Vedi codice prenotazione

- Apre "Codice prenotazione" (`app-reservation-code-popup`, testi `booking_code_popup`): il codice della prenotazione
  (`reservationCode`) in grande e il bottone Copia, che lo mette negli appunti (`Clipboard` di Angular CDK) e diventa
  "Copiato". Se il browser non lo copia, il popup dice di selezionarlo a mano: un clic sul codice lo seleziona tutto.
- Non chiama nessuna API: il codice arriva con la prenotazione. Lo crea il backend con la prenotazione, 8 lettere e
  cifre casuali e uniche, e non cambia più. È diverso dal numero di prenotazione (`bookingNumber`), che è progressivo e
  si trova con la ricerca di Prenotazioni.
- La voce è sempre attiva, anche per le prenotazioni annullate o nel cestino.

## Invia riepilogo prenotazione

- Apre il popup omonimo (`app-reservation-send-summary-popup`, testi `send_summary_popup`) con il messaggio per il
  cliente, scritto nella lingua dell'app. Non c'è un'API per il messaggio: lo compone il frontend
  (`summaryMessageOf` in `summary-message.ts`) con la prenotazione letta e i dati dello stabilimento, gli stessi di
  "Stampa preconto", letti una volta sola. Se la lettura fallisce compare `app-read-error-popup` con Riprova.
- Il messaggio "Default" è quello del mockup: saluto con il nome dello stabilimento, Dal e al, postazioni, pacchetti
  (uno per postazione), importi, telefono, nome e indirizzo dello stabilimento.
  - Totale è il prezzo prima di sconti e incrementi (`amounts.subtotal`), Saldo finale quello dopo (`amounts.total`),
    come nel Riepilogo della pagina. Alcune prenotazioni importate hanno `subtotal` 0: Totale è allora il saldo finale.
    Sotto Acconto c'è Pagamenti, o Rimborsi, con le stesse regole del Riepilogo.
  - Quello che manca non lascia righe vuote: senza postazioni, pacchetti o telefono dello stabilimento la loro parte non
    c'è, e chi non vede gli importi (`amounts` null) ha il messaggio senza importi.
- Vale la prenotazione salvata: con modifiche non salvate una riga lo dice.
- Stampa usa la stampa del browser, come "Stampa preconto": sulla carta resta solo il messaggio.
- Invia Whatsapp apre in una nuova scheda la chat del cliente (`https://wa.me/<numero>?text=…`, `whatsappUrlOf`) con il
  messaggio già scritto e il grassetto di WhatsApp (`*…*`): lo invia il gestore. Il numero è prefisso e cellulare, solo
  cifre; un cellulare salvato con il suo prefisso (`+` o `00`, come alcuni importati) resta com'è. Sotto le 7 o sopra le
  15 cifre non è un numero di telefono: il bottone è spento e una riga lo dice.
- La tendina dei modelli legge `POST /api/notification/templates/summary-template-combobox`
  (`NotificationService.summaryTemplateCombobox`, `DropdownList`) a ogni apertura del popup e parte dalla prima voce: il
  modello predefinito dello stabilimento o "Default", quello di Summer Booking. È chiesta al collega (sezione 10 di
  `Dettaglio prenotazione - Frontend requests.md`): fino ad allora, con il backend vero, sotto c'è l'errore. Il
  modello scelto nella tendina vale solo per quel messaggio e non si salva: si salva solo il predefinito.
- Per ora il testo è sempre quello "Default" del frontend, qualunque modello si scelga. Il messaggio già scritto con i
  dati della prenotazione, per ogni modello e anche per "Default", è chiesto al backend nella sezione 34: quando c'è il
  popup mostra quello, e quello del frontend si toglie. Invia email è acceso ma il clic
  non fa ancora niente: cosa deve fare, come Stampa e Invia Whatsapp, lo decide il committente. Vedi `docs/TODO.md`.

### Imposta modelli

- Il bottone cambia la schermata dello stesso popup (`app-reservation-summary-templates`, testi `summary_templates`): in
  alto la lista dei modelli dello stabilimento, sotto un form solo, per un modello nuovo o per quello della matita. La
  sua riga è evidenziata e al posto della matita ha "Annulla" (`ReservationDetail_CancelEdit.svg`), che svuota il form;
  intanto le altre righe non hanno la matita. La freccia torna al messaggio e rilegge la tendina.
- Le cinque API sono in `NotificationService` (`summaryTemplates`, `addSummaryTemplate`, `updateSummaryTemplate`,
  `deleteSummaryTemplate`, `setDefaultSummaryTemplate`), chieste al collega nelle sezioni da 11 a 15 di `Dettaglio
  prenotazione - Frontend requests.md`: fino ad allora, con il backend vero, la lista mostra l'errore con Riprova.
- "Default", il modello di Summer Booking, non è nella lista: non si cambia e non si elimina.
- Titolo (160 caratteri), Oggetto (255) e Testo (4000) sono obbligatori. Il testo è semplice: le 14 parole elencate
  sotto il campo (`SUMMARY_TEMPLATE_PLACEHOLDERS`, per esempio `@fullname`) diventano i dati della prenotazione
  quando il messaggio si compone, e sono uguali in tutte le lingue. Ogni altra `@` resta testo.
- Dopo Salva si resta lì: il form si svuota, la lista si rilegge e compare "Modello salvato con successo". Il titolo già
  usato va sotto il campo; se intanto un altro utente ha cambiato il modello (`If-Match`) compare l'avviso e la lista si
  rilegge.
- "Imposta predefinito" si salva al clic, uno alla volta; togliendo la spunta non ce n'è nessuno e la tendina parte da
  "Default". Se nel form c'è un altro modello, i campi si svuotano. Il cestino chiede conferma.
- Matita, "Imposta predefinito" di un altro modello, freccia, X e Annulla chiedono prima di perdere un testo non
  salvato. Senza `catalog.settings` la lista si vede ma non si cambia niente.

## Invia pagamento

- Apre "Invia il link di pagamento" (`app-reservation-payment-link-popup`, testi `payment_link_popup`), con cui il
  gestore chiede al cliente di pagare online: `POST /api/payment/reservations/{id}/payment-links`
  (`ReservationsService.createPaymentLink`).
- In alto Totale prenotazione e Resta da pagare, poi:
  - Importo da richiedere: vuoto all'apertura, obbligatorio, da 0,01 a quanto resta da pagare (scelta dell'utente, è
    anche il massimo del backend); meno del residuo è un acconto;
  - Link valido fino al: da oggi a 59 giorni dopo (il backend accetta 60 giorni esatti), all'apertura domani. Il
    backend vuole un istante: parte il giorno scelto alle 23:59, nell'ora del computer;
  - Cancella prenotazione se non pagata entro la scadenza: spento all'apertura.
- La scadenza la gestisce tutta il backend: promemoria al cliente 12 ore prima, email quando il link è scaduto e, se
  chiesto, prenotazione annullata, anche con un acconto già pagato. Un link nuovo annulla quello ancora aperto.
- Invia email è spento senza un'email nella prenotazione salvata, e una riga lo dice. L'indirizzo non si manda: il
  backend usa quello del cliente. Se il link è creato ma l'email non è partita (`lastSentAt` null) il popup resta
  aperto e lo dice; riprovando nasce un link nuovo. Quando è partita il popup si chiude e compare il messaggio.
- Invia Whatsapp è sempre spento: vedi `docs/TODO.md`.
- Gli errori restano nel popup, per esempio `payment.online_unavailable` senza il conto Stripe collegato. Con 404, 409 e
  `payment.payment_link_over_balance` la pagina rilegge la prenotazione.
- Il link porta alla pagina di pagamento del cliente, che non è in questa app. Nei mock Stripe è collegato, e di
  qualche prenotazione l'email non parte.

## Stampa

- Mostra il riepilogo della prenotazione, un PDF fatto dal backend: `GET /api/booking/reservations/{id}/pdf`
  (`ReservationsService.reservationPdf`), chiesto al collega: cosa c'è sul foglio lo dice la sezione 8 di `Dettaglio
  prenotazione - Frontend requests.md`. Per ora il PDF è quello finto dei mock.
- Come "Stampa" della tabella Prenotazioni: al clic si apre una scheda vuota (`FileDownloadBehaviour.openTab`) e il PDF
  arriva lì; se il browser blocca la scheda, il file si scarica. Intanto "Cosa vuoi fare?" ha lo spinner.
- Il PDF è della prenotazione salvata: con modifiche non salvate prima compare una domanda (testi
  `summary_print_popup`), con "Stampa comunque". Le modifiche restano nella pagina.
- Se la chiamata fallisce la scheda si chiude e compare `app-alert-popup`; solo con `booking.reservation_not_found` la
  pagina rilegge la prenotazione, perché rileggendo si perdono le modifiche non salvate.

## Stampa preconto e Stampa scontrino

- I due bottoni sotto "Riepilogo scontrini emessi" aprono lo stesso popup (`app-reservation-print-popup`, testi
  `print_popup`) con il proprio titolo (`ReservationPrint`: `bill`, `receipt`). Sono spenti senza gli importi, quando i
  Movimenti non si leggono (vedi Pagato) e per le prenotazioni annullate o nel cestino. Non c'entrano con "Stampa" di
  "Cosa vuoi fare?", che stampa il riepilogo.
- Il backend non ha un'API per nessuno dei due documenti: il foglio lo compone il frontend con quello che ha già.
  - Nome, indirizzo, telefono ed email dello stabilimento: `GET
    /api/catalog/property-info/bathhouse-configuration-general` (permesso `catalog.read`), letta al primo popup che la
    mostra (questi due o "Invia riepilogo prenotazione"), con lo spinner sul bottone, e poi tenuta finché la pagina
    resta aperta. Se fallisce compare `app-read-error-popup` con Riprova.
  - Le righe (`printContentOf` in `print-content.ts`): Pacchetto con gli aggiuntivi (con più postazioni ogni pacchetto
    dice la sua), Servizi e Spese extra (`extras`), ognuna solo se c'è; poi Sconto (codice e manuale), Incremento e
    Adeguamento prezzo, quello che manca per arrivare a `amounts.total` (un prezzo applicato, un conto diviso o i totali
    delle prenotazioni importate, che non sempre corrispondono alle righe). Così le righe fanno sempre il totale.
  - Sotto il Totale quanto è stato pagato con ogni metodo, dai movimenti (`printPaymentsOf`), con "Pagato" per quello
    senza metodo; senza pagamenti non c'è niente.
  - Data e ora sono quelle dell'apertura del popup.
- Vale la prenotazione salvata: con modifiche non salvate una riga lo dice.
- Stampa del preconto usa la stampa del browser: gli stili `@media print` del popup lasciano sulla carta solo il foglio.
- Lo scontrino è fiscale: finché il backend non lo sa emettere Stampa è spenta e al posto del numero c'è «—».
- Invia email e Invia Whatsapp sono sempre spenti: vedi `docs/TODO.md`.

## Dividi conto

- Apre "Dividi conto" (`app-reservation-split-popup`, testi `split_popup`), che chiama
  `POST /api/booking/reservations/{id}/split` (`ReservationsService.splitReservation`): la prima postazione resta su
  questa prenotazione, con i servizi, e per ognuna delle altre ne nasce una nuova con lo stesso cliente. Il popup dice
  che non si può annullare.
- "Come dividere" ha due scelte: "In proporzione al prezzo" (`proportional`, quella iniziale) e "Importi a mano"
  (`manual`, spento senza `bookings.pricing`). La tabella ha una riga per postazione, con Totale e Già pagato:
  - in proporzione mostra gli importi che darà il backend, calcolati allo stesso modo (`splitPartsOf` in
    `split-parts.ts`: il totale secondo `lines[].amount`, il già pagato secondo i totali, il resto dei centesimi
    all'ultima);
  - a mano i campi partono da quegli importi. Dividi si accende solo quando le somme fanno `amounts.total` e
    `amounts.paid`; se no una riga rossa dice quanto devono fare e quanto fanno. Un campo vuoto vale 0. Senza niente di
    pagato il Già pagato non si scrive (`paid` `null`).
- Gli extra restano alla prenotazione di partenza, dentro la sua quota. Quando la superano il backend le dà un totale
  più alto della quota mostrata: è chiesto che gli extra in più passino alle altre prenotazioni (sezione 26 di
  `Dettaglio prenotazione - Frontend requests.md`), come fanno già i mock.
- Anche i servizi pagati con tessera restano alla prenotazione di partenza, insieme al loro incasso
  (`cardServicesAmountOf`). In proporzione si divide il resto; a mano Dividi è spento, con una riga rossa, se la quota
  della prima postazione è più bassa di quell'importo.
- Vale per la prenotazione salvata: con modifiche non ancora salvate il popup avvisa che andranno perse.
- Chi non vede gli importi (senza `bookings.amounts`) divide solo in proporzione, senza la tabella degli importi.
- Alla fine lo stesso popup diventa "Conto diviso", con numero, postazione, Totale e Già pagato di ogni prenotazione. La
  pagina mostra quella di partenza, con la sua postazione, e rilegge i movimenti: il già pagato passato alle altre è
  un'uscita, e nelle nuove un'entrata (`source` `reservation_split`).
- Gli errori restano nel popup. Con 404, 409, `booking.split_needs_two_spots` e `booking.split_shares_invalid` la pagina
  rilegge la prenotazione, e il popup riparte dai nuovi importi. La divisione rifà le righe con il listino: con una
  postazione importata senza pacchetto il messaggio di `booking.package_required` ne dice il nome e niente cambia.
- Nei mock le prenotazioni nuove compaiono in Prenotazioni, fino al ricaricamento della pagina.

## Storico

- Apre "Storico" (`app-spot-history-popup`, in `components/management/bookings/`, testi
  `management.bookings.spot_history`): tutte le prenotazioni di una postazione, passate, in corso e future, dalla più
  recente. Non è l'elenco delle modifiche di questa prenotazione, che stanno nei Log.
- Con più postazioni nella prenotazione in alto c'è la tendina "Postazione", che parte dalla prima: l'API ne accetta una
  per volta. Con una sola postazione la tendina non c'è.
- La tabella (`app-table`, 10 righe per pagina) ha Cognome e nome, Dal, Al, Postazione, Totale e Da pagare. Date e
  postazioni sono quelle di tutta la prenotazione; gli importi sono «—» senza `bookings.amounts`.
- "Apri" chiude il popup e apre quella prenotazione al posto di questa, con la stessa provenienza; con modifiche non
  salvate prima compare la domanda. Il bottone è blu e non c'è sulla riga della prenotazione già aperta
  (`idCurrentReservation`), dove resta il suo spazio.
- Le prenotazioni nel cestino, cioè quelle cancellate dal gestore, non ci sono. Quelle annullate dal cliente,
  rifiutate o scadute ci sono (`status` `cancelled`): in Da pagare hanno "Annullata" al posto dell'importo, anche per
  chi non vede gli importi. L'API non sa escluderle, perché accetta uno stato solo.
- Se la lettura fallisce il popup lascia il posto a `app-read-error-popup`; Riprova lo riapre e rilegge.

## Applica sconto

- Apre "Applica sconto manuale" (`app-reservation-manual-discount-popup`, testi `discount_popup`): Tipo di sconto
  (Sconto fisso = `amount`, Sconto in percentuale = `percentage`, due bottoni: quello scelto è pieno) e Valore
  sconto. Parte dallo sconto manuale che la prenotazione ha (`amounts.manualDiscount`); senza, nessun tipo scelto
  (nessun bottone ha il focus all'apertura) e Valore sconto vuoto e spento: si accende quando si sceglie il tipo.
  Applica è spento finché non c'è un tipo e il valore non è valido: da 0 (il campo non accetta numeri negativi), al
  massimo 100 in percentuale, due decimali; come importo al massimo 1.000.000, il limite del backend
  (`ReservationValidators.cs:113`).
- È lo sconto manuale della prenotazione (`manualDiscount`): uno solo, che si sovrascrive; il valore 0 lo toglie
  (`manualDiscount: null`). Non è uno sconto del catalogo: la tabella di Sconti e voucher non lo mostra, il backend lo
  tiene nelle colonne della prenotazione. Non tocca il codice sconto, l'incremento e il Prezzo applicato; con un
  Prezzo applicato il totale non cambia.
- Applica salva subito con `PUT /api/booking/reservations/{id}`: la prenotazione come era stata letta, con solo il
  nuovo `manualDiscount`, e la `version` letta. Le modifiche non ancora salvate restano nella pagina, per Salva.
  Durante la chiamata Applica ha lo spinner e il popup non si chiude; poi si chiude e la pagina mostra la
  prenotazione della risposta. Gli errori restano nel popup e le modifiche non ancora salvate restano nella
  pagina. La prenotazione si rilegge solo quando non c'è più o è stata annullata (`isReservationGone`:
  `booking.reservation_not_found`, `booking.reservation_cancelled`) e quando è cambiata nel frattempo
  (`booking.version_conflict`): allora compare `app-version-conflict-popup`, come con Salva.
- Spenta come Salva (senza `bookings.write` o `bookings.amounts`, nel cestino o cancellata) e senza
  `bookings.pricing`, che il backend vuole per cambiare lo sconto manuale (403 `booking.pricing_forbidden`).

## Applica codice sconto

- Apre "Applica codice sconto" (`app-reservation-discount-code-popup`, testi `code_popup`): una tendina
  (`app-filled-select`, "Seleziona codice sconto") con prima "Nessun codice" e poi i codici degli sconti attivi con un
  codice da digitare di Sconti e voucher, letti a ogni apertura con
  `POST /api/catalog/discounts/discount-code-combobox` (`ReservationsService.discountCodeCombobox`, `{ id, value }` con
  il codice come `value`). Se la lettura fallisce sotto la tendina compare l'errore e aprendola si rilegge.
- Sconti e voucher nel backend sono la stessa cosa (`Discount`): qui solo quelli con `RequiresCode` e attivi, perché il
  backend applica con un codice solo quelli. I voucher dati con una cancellazione oggi ci sono ancora: toglierli è
  chiesto nella sezione 7 di `Dettaglio prenotazione - Frontend requests.md`. Date, giorni e utilizzi del codice li
  controlla il salvataggio: 422 `pricing.discount_not_valid` o 409 `booking.discount_exhausted`, con il
  messaggio nel popup.
- Sotto, il campo "Oppure scrivi il codice" (`app-filled-text-field` con `isCodeField`, al massimo 60 caratteri come i
  codici di Sconti e voucher): serve per i codici che la tendina non ha, come il voucher `V-…` che un cliente ha avuto
  con una cancellazione. Quello che si scrive vince sulla tendina, che intanto è spenta e vuota; svuotando il campo
  torna alla scelta di prima. Si manda senza spazi ai lati; per il backend maiuscole e minuscole non contano e la
  prenotazione tiene il codice com'è in Sconti e voucher.
- La tendina parte dal codice della prenotazione (`amounts.discountCode`), che resta una voce anche se non è più attivo;
  il campo parte sempre vuoto. Senza una scelta né un codice scritto Applica è spento.
- Applica salva subito con `PUT /api/booking/reservations/{id}`, come Applica sconto: la prenotazione come era stata
  letta con solo il nuovo `discountCode` (`null` con "Nessun codice": il backend può rimettere da solo uno sconto
  automatico valido), la `version` letta, e le modifiche non ancora salvate restano nella pagina. Spinner su Applica,
  errori come in Applica sconto.
- Spenta come Salva (senza `bookings.write` o `bookings.amounts`, nel cestino o cancellata); la tendina vuole
  `catalog.read`.

## Aggiungi incremento

- Apre "Aggiungi incremento manuale" (`app-reservation-surcharge-popup`, testi `surcharge_popup`), copia del popup di
  Applica sconto con le stesse regole: Tipo di incremento (Incremento fisso = `amount`, Incremento in percentuale =
  `percentage`) e Valore incremento. Parte dall'incremento della prenotazione (`amounts.surcharge`); senza, nessun tipo
  scelto e Valore incremento vuoto e spento finché non si sceglie il tipo. Aggiungi è spento finché non c'è un tipo e
  il valore non è valido: da 0, al massimo 100 in percentuale, al massimo 1.000.000 come importo, due decimali (gli
  stessi limiti del backend, `AdjustmentValidator` in `ReservationValidators.cs:106-116`).
- È l'incremento della prenotazione (`surcharge`), l'opposto dello sconto manuale: uno solo, che si sovrascrive; il
  valore 0 lo toglie (`surcharge: null`). Si somma al totale e la percentuale si calcola sul subtotale, come lo sconto
  manuale (`ReservationPricing.cs:26-37`); con un Prezzo applicato il totale non cambia.
- È generico, senza nome: il popup non ha l'etichetta, che resta quella letta (`label`, `null` per un incremento
  nuovo). Il backend oggi la salva soltanto (colonna `surcharge_label`, al massimo 120 caratteri).
- Aggiungi salva subito con `PUT /api/booking/reservations/{id}`, come Applica sconto: la prenotazione come era stata
  letta con solo il nuovo `surcharge`, la `version` letta, e le modifiche non ancora salvate restano nella pagina.
  Spinner su Aggiungi, errori come in Applica sconto.
- Spenta come Applica sconto: come Salva e in più senza `bookings.pricing` (403 `booking.pricing_forbidden`).

## Rinnova prenotazione

- Come "Rinnova prenotazione" di una riga della tabella Prenotazioni (`docs/Pagine/prenotazioni.md`, «Rinnovo»), con lo
  stesso componente (`app-reservation-renew-popup`, testi `management.bookings.reservations`): chiede "Vuoi rinnovare
  per la stagione successiva?" (No e Sì) e solo con Sì chiama `POST /api/booking/reservations/renew` con l'id di
  questa prenotazione (`renewReservations`).
- Appena confermato il popup si chiude e lo spinner copre la pagina. Se il backend la rinnova compare "Rinnovo della
  prenotazione effettuato con successo" (`app-centered-message-popup`, Ok); se no "Impossibile effettuare il rinnovo
  della prenotazione" (`app-failure-popup`) con nome, date e motivo breve, o il messaggio del backend se fallisce
  tutta la chiamata. Con `booking.reservation_not_found` o `booking.reservation_cancelled` la pagina rilegge la
  prenotazione.
- La pagina resta su questa prenotazione, che il rinnovo non cambia: la prenotazione nuova si trova nella tabella.
- Spenta senza `bookings.move` e per le prenotazioni annullate o nel cestino, che il backend non rinnova.

## Cancella prenotazione

- Come il cestino di una riga della tabella Prenotazioni (`docs/Pagine/prenotazioni.md`, «Eliminazione»), con lo
  stesso popup (`app-reservation-cancel-popup`: "Vuoi annullare la prenotazione?", Annulla e Conferma; con un incasso
  anche "Annulla le transazioni" e "Genera voucher") e la stessa API, `POST /api/booking/reservations/bulk-delete`, con
  l'id di questa prenotazione (`deleteReservations`). Il popup sa se c'è un incasso dallo Stato del pagamento della
  prenotazione (`paymentStatus` diverso da `unpaid`).
- La prenotazione va nel cestino della pagina Database: annullata, con le postazioni liberate, e da lì si ripristina
  entro 30 giorni.
- Con un voucher, in percentuale o da uno sconto esistente, come nella tabella: se il cliente non ha un'email il popup
  chiede l'indirizzo (senza, la prenotazione non si annulla e si resta sulla pagina), e alla fine un messaggio mostra il
  codice del voucher. Se una parte del rimborso va restituita a mano compare "Rimborso da completare" con l'importo. La
  pagina si lascia solo quando si chiude il messaggio.
- Appena confermato il popup si chiude e lo spinner copre la pagina. Se riesce la pagina torna a quella da cui si è
  aperta (tabella Prenotazioni o Mappa), senza chiedere delle modifiche non salvate, che vanno con la prenotazione. Se
  il backend non la sposta (per esempio `booking.reservation_not_found`) o la chiamata fallisce, il popup mostra il
  motivo in "Operazione non riuscita" e la pagina rilegge la prenotazione.
- Spenta senza `bookings.delete` e per le prenotazioni già nel cestino; quelle annullate si possono spostare nel
  cestino.

## Permessi

- La rotta vuole `bookings.read` (`bookingsPageGuard`); senza, la freccia della tabella Prenotazioni è spenta.
- `bookings.amounts` per importi e movimenti; nomi e contatti del cliente arrivano null senza i loro permessi.
- Salva, Salva ed esci e tutti i campi sono spenti senza `bookings.write`, senza `bookings.amounts` (il backend
  toglierebbe i prezzi scritti a mano, che senza quel permesso non si leggono) e per le prenotazioni nel cestino o
  cancellate. Prezzo applicato è spento senza `bookings.pricing`.
- Check-In, Check-Out e Segnala ingresso di "Cosa vuoi fare?" sono spente senza `bookings.checkin`, Storico senza
  `bookings.list`, Invia pagamento senza `payments.links`, Rinnova prenotazione senza `bookings.move`, Cancella
  prenotazione senza `bookings.delete`, Dividi conto senza `bookings.write`. Anche Sposta prenotazione delle postazioni
  e il cestino degli spostamenti vogliono `bookings.move`.
- "Nuova prenotazione" è spento senza `bookings.write`, Pagato (nel Riepilogo e in Aggiungi extra) e Aggiungi acconto
  senza `payments.record`, la matita e la X dei pagamenti senza `payments.void`, il caricamento e la X degli allegati
  senza `bookings.write`; Imposta modelli è in sola lettura senza `catalog.settings`.
- Paga con tessera e il cestino dei servizi pagati così sono spenti come Salva e in più senza `wallet.use`.
- Tessera è spento senza `wallet.use`; senza `wallet.manage` si vede e si ricarica, ma Crea tessera, Elimina tessera e
  Invia email sono spenti.
- Applica sconto e Aggiungi incremento sono spente come Salva e in più senza `bookings.pricing`; Applica codice sconto
  come Salva, e la sua tendina vuole `catalog.read`.

## API

In `ReservationsService` (`services/api/booking/reservations.service.ts`):

- `GET /api/booking/reservations/{id}` (`reservation`): risposta `Reservation` (`entities/bookings/reservation.ts`); il
  frontend tiene i giorni a mezzanotte UTC e le ore senza i secondi. Il backend trova anche le prenotazioni nel cestino.
  `moves` ha solo gli spostamenti fatti con il backend nuovo; `customer.marketingConsent` è `null` anche per un cliente
  che non è fra i contatti marketing (la casella Marketing resta spenta).
- `PUT /api/booking/reservations/{id}` (`saveReservation`): corpo `SaveReservationRequest`
  (`entities/bookings/save-reservation-request.ts`), con i giorni come `AAAA-MM-GG` e l'header `If-Match` con la
  `version` letta; risposta `Reservation`, con la nuova `version` nel corpo (nessun `ETag`).
- `POST /api/booking/reservations/{id}/check-in` (`checkIn`) e `POST /api/booking/reservations/{id}/check-out`
  (`checkOut`): senza corpo; risposta `Reservation` con la nuova `version`.
- `POST /api/booking/reservations/{id}/entrances` (`reportEntrance`), `POST …/{id}/split` (`splitReservation`),
  `POST …/renew` (`renewReservations`) e `POST …/bulk-delete` (`deleteReservations`): vedi Segnala ingresso, Dividi
  conto, Rinnova prenotazione e Cancella prenotazione.
- Tendine: `agreement-partner-combobox` (`agreementPartnerCombobox`), `discount-code-combobox` (`discountCodeCombobox`)
  e `package-combobox` di `PriceListService` (`packageCombobox`).
- `POST /api/booking/reservations/{id}/mark-paid` (`markPaid`): corpo `{ mode }`, anche `null`; `DELETE` sullo stesso
  indirizzo (`unmarkPaid`), senza corpo. Risposta `Reservation` con i nuovi importi. Vogliono `payments.record`.
- `POST /api/booking/reservations/{id}/payments` (`recordPayment`): corpo `RecordPaymentRequest`
  (`entities/bookings/record-payment-request.ts`), per Aggiungi acconto con `isDeposit` `true`. Risposta `Reservation`
  con i nuovi importi. Vuole `payments.record`.
- `POST /api/booking/reservations/{id}/extras` (`addExtra`): corpo `CreateExtraRequest`
  (`entities/bookings/create-extra-request.ts`); `PUT …/extras/{extraId}` (`updateExtra`): corpo `UpdateExtraRequest`
  (`entities/bookings/update-extra-request.ts`), tutto l'extra; `DELETE …/extras/{extraId}` (`deleteExtra`), senza
  corpo. La data va come `AAAA-MM-GG`; risposta `Reservation` con il nuovo totale. Vogliono `bookings.write` e
  `bookings.amounts`; con `paid` anche `payments.record`.
- `POST /api/booking/reservations/{id}/card-services` (`payServicesWithCard`): corpo `PayServicesWithCardRequest`
  (`entities/bookings/pay-services-with-card-request.ts`), con i giorni come `AAAA-MM-GG` e le ore con i secondi;
  `DELETE …/card-services/{lineId}` (`deleteCardService`), senza corpo. Risposta `Reservation`. Vogliono
  `bookings.write`, `bookings.amounts` e `wallet.use`. I mock sono in `services/mocks/booking/card-services.mock.ts`.
- `GET /api/booking/reservations/{id}/attachments` (`attachments`): risposta `ReservationAttachment[]`
  (`entities/bookings/reservation-attachment.ts`), con i soli campi che la pagina usa; vuole `bookings.read`. `POST`
  sullo stesso indirizzo (`uploadAttachment`): `multipart/form-data` con il campo `file`, risposta il file allegato;
  `DELETE …/attachments/{attachmentId}` (`deleteAttachment`), senza corpo né risposta. Vogliono `bookings.write`.
- `POST /api/booking/reservations/{id}/released-days` (`releaseDays`): corpo `ReleaseDaysRequest`
  (`entities/bookings/release-days-request.ts`), con i giorni come `AAAA-MM-GG`; `POST …/released-days/withdraw`
  (`withdrawReleasedDays`): corpo `{ offerIds }`. Risposta `Reservation`.
- `POST /api/booking/reservations/repeat-plan` (`repeatPlan`): i periodi di Prenotazione ripetuta; corpo
  `RepeatPlanRequest`, risposta `{ blocks }`, da cui il servizio dà `RepeatBlock[]`
  (`entities/bookings/repeat-plan-request.ts` e `repeat-block.ts`).
  Calcola e basta. Vuole `bookings.write`.
- `POST /api/booking/reservations/{id}/move` (`moveReservation`): corpo `MoveReservationRequest`
  (`entities/bookings/move-reservation-request.ts`), con i giorni come `AAAA-MM-GG`; risposta `Reservation`. Vuole
  `bookings.move`.
- `DELETE /api/booking/reservations/{id}/moves/{moveId}` (`deleteMove`): annulla uno spostamento, senza corpo; risposta
  `Reservation`. Vuole `bookings.move`. È chiesta nella sezione 30 di `Dettaglio prenotazione - Frontend requests.md`.
- `GET /api/booking/reservations/{id}/pdf` (`reservationPdf`): il PDF di "Stampa", chiesto al backend.
- `POST /api/catalog/quotes` (`PriceListService.quote`): il prezzo stimato; corpo `QuoteRequest`, risposta `Quote`
  (`entities/bookings/quote-request.ts` e `quote.ts`), con i soli campi che la pagina usa. Vuole `catalog.read`.
- `POST /api/catalog/price-lists/additional-item-combobox` (`PriceListService.additionalItemCombobox`): gli articoli
  aggiuntivi dello stabilimento, risposta `PriceListAdditional[]` (`entities/bookings/price-list-additional.ts`). Vuole
  `catalog.read`. È chiesta nella sezione 31 di `Dettaglio prenotazione - Frontend requests.md`.
- `POST /api/catalog/agreement-partners/agreement-price-list-combobox` (`PriceListService.agreementPriceListCombobox`):
  i listini e i voucher degli hotel, risposta `AgreementPriceLists[]` (`entities/bookings/agreement-price-lists.ts`).
  Vuole `catalog.read`. È chiesta nella sezione 32. I mock sono in
  `services/mocks/catalog/agreement-price-lists.mock.ts`: Hotel Miramare ha listino e voucher, Hotel 5 stelle solo i
  voucher, Hotel Sun solo il listino, Beach Hotel niente.
- `POST /api/catalog/services/reservation-bar-service-list` (`CatalogService.reservationBarServiceList`): i servizi bar
  da aggiungere; corpo `{ date }`, risposta `ReservationBarServiceItem[]`
  (`entities/bookings/reservation-bar-service-item.ts`). È chiesta nella sezione 22 di `Dettaglio prenotazione -
  Frontend requests.md`: finché non c'è, con il backend vero al posto delle schede c'è l'errore con Riprova.
- `POST /api/catalog/services/reservation-standard-service-list` (`CatalogService.reservationStandardServiceList`): i
  servizi da aggiungere; corpo `{ date }`, risposta `ReservationStandardServiceItem[]`
  (`entities/bookings/reservation-standard-service-item.ts`). È chiesta nella sezione 24: vale lo stesso.
- `POST /api/catalog/services/reservation-hourly-service-list` (`CatalogService.reservationHourlyServiceList`): i
  servizi orari da aggiungere, con gli orari e i prezzi di un giorno; corpo `{ date }`, risposta
  `ReservationHourlyServiceItem[]` (`entities/bookings/reservation-hourly-service-item.ts`), con le ore senza i secondi.
  È chiesta nella sezione 25: vale lo stesso.
- `GET /api/catalog/price-lists/get-package` (`PriceListService.selectedPackage`): solo per sapere se un pacchetto
  prenotato in più periodi separati è cumulativo (`isCumulative`).
- `GET /api/booking/reservations?spotId=…` (`spotHistory`): una pagina delle prenotazioni della postazione, risposta
  `SpotHistoryItem` (`entities/bookings/spot-history-item.ts`), con i soli campi che la tabella mostra.
- `POST /api/payment/reservations/{id}/payment-links` (`createPaymentLink`): corpo `CreatePaymentLinkRequest`
  (`entities/payment/create-payment-link-request.ts`); della risposta il frontend legge solo se l'email è partita.
  `atBookingCreation` è `true` solo da "Salva e invia link di pagamento".
- `PUT /api/payment/entries/{id}` (`updatePaymentEntry`): corpo `UpdateEntryRequest`
  (`entities/payment/update-entry-request.ts`), risposta `LedgerEntry` con un `id` nuovo; `DELETE` sullo stesso
  indirizzo (`deletePaymentEntry`), senza corpo né risposta. Vogliono `payments.void`.
- `GET /api/payment/reservations/{id}/entries` (`paymentEntries`): risposta `LedgerEntry[]`
  (`entities/payment/ledger-entry.ts`), senza i movimenti annullati o sostituiti.
- Tessera, in `PaymentService` (`services/api/payment/payment.service.ts`), sotto `/api/payment/prepaid-cards`:
  `GET …/by-customer/{customerId}` (`prepaidCardOf`), `POST` (`createPrepaidCard`, corpo `{ customerId }`),
  `POST …/{id}/top-ups` (`topUpPrepaidCard`, corpo `TopUpPrepaidCardRequest`), `POST …/{id}/send` (`sendPrepaidCard`) e
  `DELETE …/{id}?confirm=` (`deletePrepaidCard`). Lettura, creazione e ricarica rispondono `PrepaidCard`
  (`entities/payment/prepaid-card.ts`) con i soli campi che la pagina usa; la lettura dà 204, cioè `null`, senza
  tessera. Lettura e ricarica vogliono `wallet.use`, le altre `wallet.manage`. I mock sono in
  `services/mocks/payment/prepaid-cards.mock.ts`: ha la tessera solo Nora Pervinca.
- I mock sono in `services/mocks/booking/reservation-detail.mock.ts`, costruiti dalle righe della tabella Prenotazioni
  con valori inventati. La PUT dei mock tiene in memoria la prenotazione salvata e risponde come il backend: 412 con un
  `If-Match` diverso, 409 per una prenotazione cancellata, 400 con i campi non validi, 422 per un contatto nuovo senza
  nome. Check-in e check-out dei mock aggiornano la stessa prenotazione in memoria, con 404 per una prenotazione che non
  c'è o è nel cestino e 409 per una cancellata; così anche Pagato, gli extra, gli acconti e la modifica dei pagamenti,
  che cambiano anche i movimenti. Nora Pervinca è sempre in corso (da tre giorni fa a dieci giorni da oggi), con due
  postazioni e metà da pagare: serve a provare le azioni che dipendono da oggi, come assenze e ingressi. È anche la sola
  con dei file allegati, uno dei quali non più disponibile; quelli caricati restano in memoria.
