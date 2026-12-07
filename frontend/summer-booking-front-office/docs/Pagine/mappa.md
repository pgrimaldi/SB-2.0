# Mappa

Rotta `/beachmap` · vista `views/beachmap/` (`Beachmap`, `app-beachmap`). È la prima voce del menu ("Mappa",
`management.menu.beachmap`) e la pagina dove si arriva dopo l'accesso.

## Struttura

- La pagina legge la mappa con `GET /api/catalog/map` a ogni ingresso e mostra quella impostata in Configurazione: lo
  sfondo scelto in Configura mappa e, in ogni casella del reticolo, l'icona e il nome della postazione (articolo o
  area) o dell'elemento spiaggia messi lì. Le caselle vuote restano vuote.
- Usa `app-configuration-grid` e `map-background.ts` di Configurazione (vedi `configurazione.md`), con `[disabled]`
  sempre acceso: non si scelgono caselle. Il clic su una postazione prenotata apre il pannello della prenotazione
  (vedi "Pannello della prenotazione"; solo se la lettura del giorno ha i suoi dati) e, come per la postazione libera, il menu delle azioni sul centro della casella
  (`[bookedSpotMenu]` e `[bookedSpotMenuIcons]` di `app-configuration-grid`): "Apri prenotazione" con il documento,
  "Aggiungi assenza programmata" con il "+", "Miniplanner" con il calendario e "Storico" con il documento
  (`BookedSpotMenuAction`, testi in `management.beachmap.booked_spot_menu`). Il menu resta sopra il pannello: il primo
  Esc chiude il menu, il secondo il pannello. Per ora le voci chiudono soltanto il menu.
- Dove il pannello è un popup (telefoni e schermi in verticale, `SIDE_PANEL_POPUP` di `side-panel-config.ts`) il clic
  su una postazione prenotata apre solo il menu, mai due popup uno sopra l'altro: in cima c'è "Info brevi prenotazione"
  con la "i" (`GeneralIcon_Info.svg`), che apre il popup della prenotazione (`(bookedSpotActionChosen)` di
  `app-configuration-grid`). Se lo schermo cambia (telefono girato) il menu si adegua al clic successivo.
- Il clic su una postazione libera (ombrellone, articolo o area senza il riquadro della prenotazione) apre, con l'angolo
  sul centro della casella, il menu delle azioni (`[spotMenu]` e `[spotMenuIcons]` di `app-configuration-grid`,
  wrapper `app-action-menu`): "Nuova prenotazione", "Prenota subito" e "Riserva" con il "+", "Storico" con il
  documento e "Miniplanner" con il calendario (`SpotMenuAction`, testi in `management.beachmap.spot_menu`, icone
  `Beachmap_Add.svg`, `Beachmap_History.svg` e `GeneralIcon_Calendar.svg`). Per ora le voci chiudono soltanto il menu.
  Il clic chiude il pannello della prenotazione, se è aperto (`(freeSpotChosen)` di `app-configuration-grid`).
- Le postazioni (ombrelloni, articoli e aree, libere o prenotate) sotto il mouse mostrano la manina, senza il grigio di
  Configurazione. Gli elementi spiaggia (passerelle, piante, docce...) si vedono, con le loro icone, ma non sono mai
  cliccabili né prenotabili: niente manina, come sulle caselle vuote.
- Gli elementi spiaggia sono grandi quanto la casella, così quelli vicini si toccano. Passerelle e prato
  (`isBeachElementSurface` di `beach-element-icon.ts`) la riempiono tutta, stirati (`object-fit: fill` e, nei loro SVG,
  `preserveAspectRatio="none"`), così sembrano continui; gli altri (piante, docce...) restano in proporzione.
- Le misure sono quelle della mappa di riferimento ridotte di un quarto (`[isBookingMap]`): caselle di 3.75rem ×
  4.25rem senza le linee del reticolo, icone di 3rem e nomi di 0.75rem sotto l'icona.
- Sfondo, mare e scorrimento come Configurazione: lo sfondo resta fermo, il reticolo scorre sotto il mare.
- Insieme alla mappa legge le prenotazioni del giorno mostrato (vedi "Barra dei giorni") con `GET /api/booking/map?date=AAAA-MM-GG` (`BookingMapService.day`, entità in `entities/beachmap/`): chi
  occupa ogni postazione (prenotazioni e riserve) e i giorni ceduti (assenze e sharing). La mappa compare quando sono
  arrivate tutte e due le risposte.
- L'ombrellone qui è libero o occupato, mai lo slot di Configurazione. Una postazione senza prenotazioni mostra
  l'icona "libera" scelta in Configura mappa, come in Configurazione per gli altri articoli.
- La parte del giorno mostrata la sceglie la tendina dell'header a sinistra della ricerca, che c'è solo in questa
  pagina (`app-select` di `app-management-header`, `period` di `ManagementFiltersBehaviour`): Giornata intera
  all'inizio, Mattina o Pomeriggio. La scelta resta finché si resta nel gestionale, anche uscendo dalla pagina.
- Prima della tendina, solo in questa pagina, l'header ha il bottone "Oggi" / "Non oggi" (`management.header.today`):
  ha la grafica del bottone di oggi della barra dei giorni (colori e testi, senza icone, copiata in
  `management-header.scss`) con le misure dell'header, alto 2rem come la tendina, e fa la stessa cosa, sul giorno
  mostrato (`day` di `ManagementFiltersBehaviour`).
- Prima ancora, subito dopo il logo, le date dal-al (`app-datepicker`): tutte e due sono il giorno mostrato (`day`),
  così le frecce e il calendario di una spostano anche l'altra e la pagina legge sempre un giorno solo. L'intervallo
  vero è chiesto al backend nella sezione 4 di `Mappa - Frontend requests.md`.
- Quando il giorno cambia, dalle date, da "Non oggi" o dalla barra, la barra mostra il suo mese e il pannello della
  prenotazione si chiude.
- Con Mattina o Pomeriggio contano le prenotazioni (`kind` `reservation`) di giornata intera e quelle di quella mezza
  giornata; con Giornata intera tutte quelle del giorno, e se una postazione ha la mattina e il pomeriggio di due
  prenotazioni conta quella della mattina. Una postazione con una di queste prenotazioni ha, al posto dell'icona, il
  riquadro della prenotazione (`[bookings]` di `app-configuration-grid`): su tre righe il numero
  della postazione (`label`, centrato), il nome del cliente (`customerName`) e le date dal-al della postazione
  (`from` - `to`, giorno e mese scritti con `Intl` nella lingua scelta, in italiano `06/12 - 08/12`). Il riquadro è
  di 3.5rem; numero e date di 0.5rem, il nome di 0.625rem, maiuscolo e in grassetto. Testi più lunghi del riquadro
  finiscono con "…"; nome e date seguono la direzione del loro testo (`dir="auto"`, in arabo da destra).
- Una prenotazione di mezza giornata (`dayPart` `morning` o `afternoon` di `GET /api/booking/map`) ha sulla riga del
  numero, in fondo a destra, la sua lettera in grassetto blu (`--color__main__theme__one`): in italiano M o P, nelle
  altre lingue l'iniziale della loro parola (`management.beachmap.day_part`: en M/A, fr M/A, es M/T, de V/N,
  zh 上/下, ar ص/م). La pagina la passa già tradotta (`SpotBooking.dayPartLetter`, `null` per la giornata intera);
  il numero resta al centro.
- Una prenotazione con una nota (`hasNote` di `GET /api/booking/map`, vero quando la nota della prenotazione non è
  vuota) ha sulla riga del numero, in fondo a sinistra, l'icona della nota (`Beachmap_Note.svg`, larga 0.625rem,
  disegnata dal mockup, alzata di 0.125rem verso il bordo in alto); senza nota l'icona non c'è. `SpotBooking.hasNote`.
- Una postazione la cui riga di prenotazione ha una convenzione (`agreementPartnerId` della riga `lineId` in
  `reservations` di `GET /api/booking/map`) ha in basso a sinistra del riquadro un'etichetta blu
  (`--color__main__theme__one`, testo bianco in grassetto di 0.375rem, margine interno di 0.125rem ai lati): "Hotel" in
  italiano, inglese, spagnolo e tedesco, "Hôtel" in francese, 酒店 in cinese e فندق in arabo
  (`management.beachmap.agreement`). La pagina la passa già
  tradotta (`SpotBooking.agreementBadge`, `null` senza convenzione). Finché il backend non manda `reservations`
  l'etichetta non c'è.
- Una prenotazione senza check-in (`isCheckedIn` falso in `GET /api/booking/map`, cioè senza la data del check-in) ha
  in basso a destra del riquadro un pallino rosso di 0.375rem (`--color__layout__error`, lo stesso rosso di "da
  pagare"); con il check-in fatto il pallino non c'è. `SpotBooking.isCheckedIn`.
- Una prenotazione in arrivo, cioè con il primo giorno della postazione nel giorno mostrato (`isFirstDay` di
  `GET /api/booking/map`), ha la data di inizio in una cornice sottile; una in partenza, con l'ultimo giorno nel
  giorno mostrato (`isLastDay`), ha la data di fine nella stessa cornice; una prenotazione di un giorno solo le ha
  tutte e due. La cornice è di 1px del colore del testo, con angoli di 0.125rem e senza margine interno, e prende 1px
  dello spazio accanto al trattino, così la riga resta larga quasi come senza (anche "07/12 - 07/12" con due cornici
  ci sta). `SpotBooking.startDate`, `endDate`, `isArrival` e `isDeparture`.
- Una prenotazione in partenza non ancora pagata del tutto (`paymentStatus` `unpaid` o `partial`) ha la data di fine
  rossa, testo e cornice (`--color__layout__error`), e lampeggiante: si vede mezzo secondo e sparisce mezzo secondo,
  di continuo (animazione di 1s a scatti sull'opacità). `SpotBooking.isUnpaidDeparture`.
- La barra in alto del riquadro dice il pagamento (`paymentStatus` di `GET /api/booking/map`, `paymentStatus` di
  `SpotBooking`): spessa 0.1875rem, verde se pagata (`paid`, `--color__layout__success` del tema), gialla se pagata
  in parte (`partial`, `#ffc107`) e rossa se da pagare (`unpaid`, `--color__layout__error`); gli altri lati hanno il
  bordo grigio sottile. Il margine interno in alto si riduce di quanto cresce la barra, così i testi restano al loro
  posto.
- La barra a sinistra del riquadro (0.1875rem, sopra il bordo sottile e sotto la barra del pagamento) dice il tipo di
  prenotazione: azzurra (`#5bc0f0`) se giornaliera, cioè non stagionale, viola (`#8a3ffc`) se stagionale (`isSeasonal`
  di `GET /api/booking/map`); se la prenotazione è online (`channel` `customer`, enum `BookingChannel`) la metà bassa
  è arancione (`#f59e0b`). `SpotBooking.isSeasonal` e `isOnline`, classi `configuration__grid__booking__seasonal` e
  `__online`. `channel` il backend non lo manda ancora: è chiesto nella sezione 5 di `Mappa - Frontend requests.md` e
  fino ad allora non c'è arancione (nei mock alcune prenotazioni sono online).
- `from` e `to` il backend non li manda ancora: sono chiesti nel documento `Mappa - Frontend requests.md` di
  `shared documentation/Modifiche per il backend/`. Fino ad allora la riga delle date resta vuota.
- Con Mattina o Pomeriggio una prenotazione solo dell'altra mezza giornata non cambia la postazione; le riserve
  (`hold`), i giorni ceduti e le aree non la cambiano mai (vedi "Pagina Mappa" in `docs/TODO.md`).
- Lettura fallita (di una delle due): `app-read-error-popup`, con Riprova che rifà solo quella fallita (senza per 403 e
  404). Finché le prenotazioni del giorno scelto non arrivano, la mappa non c'è: mai le prenotazioni di un altro giorno.

## Barra dei giorni

- Sotto l'header, sopra la mappa, il wrapper `app-day-bar` (vedi `docs/WRAPPER_COMPONENTS.docx`), in tre pillole
  bianche: a sinistra il calendario e il mese fra due frecce, al centro i giorni del mese con il giorno della
  settimana, a destra il bottone di oggi (testi in `management.beachmap.day_bar`). Icone `GeneralIcon_Calendar.svg`,
  `GeneralIcon_ArrowLeft.svg` e `GeneralIcon_ArrowRight.svg`.
- La fascia della barra non ha uno sfondo suo: fra le tre pillole si vede lo sfondo della mappa, che sta fermo sotto
  la barra e il reticolo. La fascia è alta almeno quanto il mare dello sfondo, così il reticolo scorre sempre sotto il mare.
- La barra occupa due terzi della fascia, centrata (`beachmap__day__bar`); dove due terzi sarebbero meno di 40rem
  prende 40rem, o tutta la fascia se è più stretta (telefoni), così i giorni hanno sempre spazio. Pillole alte
  1.75rem, testi piccoli (0.6875rem, giorni di 0.5625rem) e spazi stretti: a 1280×720 i 31 giorni ci stanno senza
  scorrere in tutte le lingue.
- In fondo a destra della fascia, sulla stessa linea della barra e centrati in altezza con lei, quattro bottoni tondi
  bianchi di 1.75rem, alti quanto la barra, con l'ombra (`app-icon-button`, `beachmap__tools`), a 1rem l'uno
  dall'altro: Stampa, Legenda, Zoom avanti e Zoom indietro (tooltip in `management.beachmap.tools`, icone
  `Beachmap_Print.svg`, `Beachmap_Legend.svg`, `Beachmap_ZoomIn.svg` e `Beachmap_ZoomOut.svg`, di 1.25rem). Per ora
  non fanno niente.
- La barra resta centrata dove lo spazio accanto basta per i bottoni (da circa 1150px); altrimenti si sposta verso
  sinistra e resta larga come senza bottoni. Dove resterebbe sotto i 40rem (telefoni, finestre strette, pannello
  aperto) i bottoni vanno sotto la barra, a destra. In arabo stanno a sinistra, come il resto della pagina.
- In verticale (tablet e smartphone tenuti dritti, `orientation: portrait`) la barra si divide: i giorni su una riga
  tutta per loro, larga quanto la fascia, e sotto il mese, il bottone di oggi e, in fondo, i quattro bottoni (a
  0.375rem l'uno dall'altro). La pagina mostra `app-day-bar` con `display: contents` e mette le sue pillole nella
  griglia della fascia, ognuna nell'area con il nome della sua classe (`day__bar__days`, `day__bar__month`,
  `day__bar__today`). Dove mese, il bottone di oggi più lungo (il francese) e i bottoni non stanno su una riga (sotto
  circa 390px di larghezza) i bottoni vanno su una terza riga, in fondo.
- Il giorno mostrato è oggi la prima volta; poi resta l'ultimo scelto finché si resta nel gestionale, anche uscendo
  dalla pagina (`day` di `ManagementFiltersBehaviour`, come la parte del giorno). All'ingresso la barra mostra il mese
  di quel giorno. Le frecce vanno da gennaio a dicembre dell'anno corrente e cambiano solo il mese mostrato, non il
  giorno scelto.
- Un clic su un giorno lo sceglie: il pannello della prenotazione si chiude e la pagina rilegge `GET /api/booking/map`
  di quel giorno (la disposizione di `GET /api/catalog/map` no). Fino alla risposta c'è lo spinner sulla mappa e i
  giorni sono spenti. Un clic sul giorno già scelto non fa niente.
- Il bottone di oggi: finché il giorno mostrato è oggi è bianco con "Oggi" e non si clicca; con un altro giorno è blu
  con "Non oggi" e un clic riporta a oggi, nel suo mese, come un clic sul giorno (anche lui spento durante la lettura).
  È largo quanto il più lungo dei due testi.
- Il bottone del calendario per ora non fa niente (vedi "Pagina Mappa" in `docs/TODO.md`).
- Con il pannello aperto la fascia finisce dove inizia il pannello, come la mappa. Quando i giorni non ci stanno
  scorrono di lato. In arabo i giorni della settimana sono le iniziali, come nel calendario di Material; le
  abbreviazioni perdono il punto finale (in francese "mer", non "mer.").

## Pannello della prenotazione

- Componente `app-booking-panel` (`BookingPanel`, `components/management/beachmap/booking-panel/`), sul wrapper
  `app-detail-side-panel`: la pagina gli passa la prenotazione (la voce di `reservations` con il `reservationId` della
  postazione cliccata), la riga e l'icona della postazione (`(bookingChosen)` di `app-configuration-grid`) e lo apre
  con `[(open)]`.
- Si apre sul lato finale (a sinistra in arabo), largo `max(25vw, 24rem)` (`BOOKING_PANEL_WIDTH_PERCENT`,
  `BOOKING_PANEL_MIN_WIDTH_REM`), senza velo: la mappa resta usabile e si restringe come in Configurazione
  (`--beachmap-panel-width` sul `main`, margine finale di `beachmap__viewport`). Dove il pannello è un popup
  (`breakpoints.$side-panel-popup`) la mappa non si restringe e il pannello si apre da "Info brevi prenotazione" del
  menu. Un clic su un'altra postazione prenotata lo mostra su quella (e apre lì il menu); si chiude con la X, con Esc o
  con un clic su una postazione libera.
- Non fa chiamate: mostra i dati della lettura del giorno, `reservations` di `GET /api/booking/map` (entità
  `MapReservation` in `entities/beachmap/`, giorni a mezzanotte UTC e orari senza secondi come li dà
  `BookingMapService`), così potrà funzionare anche senza rete. `reservations` è chiesto nella sezione 3 di
  `Mappa - Frontend requests.md`: finché il backend non lo manda (elenco vuoto) il clic su una postazione prenotata apre
  solo il menu e "Info brevi prenotazione" non apre niente; con i mock i dati sono inventati. Se la prenotazione non c'è
  più nella lettura successiva del giorno, o quella lettura fallisce, il pannello si chiude.
- Il pannello è solo da consultare: non modifica mai la prenotazione, che si apre completa (e si modifica) con "Apri
  prenotazione". Mostra i dati dell'ultima lettura della mappa.
- In cima, della riga cliccata: icona della postazione (in grigio), settore - numero, i giorni ("Prenotazione - 3
  giorni") e lo stato del pagamento (Pagato in verde, Pagato in parte in arancio, Da pagare in rosso).
- Poi, in ordine: "Cosa vuoi fare?" (bordo blu), "Apri prenotazione →", il cliente con "Scheda cliente →", "Segnala
  ingresso" (bordo blu); un riquadro per ogni riga della prenotazione (`lines`), con Dal / al e il calendario, le
  Convenzioni in un campo in sola lettura, "Postazione: 91" e il Pacchetto con gli articoli aggiunti ("+ 1 sdraio");
  un riquadro per ogni tipo di servizio che ha righe (Servizi bar; Servizi, anche quelli a prezzo automatico; Servizi
  orari con durata e fascia, come "1h - 14:00 / 15:00"), con il giorno sotto ogni servizio; le note (in sola lettura)
  con sotto, a fine riga, "Ultima modifica: 02/06/2026, ore 15:30, Luca Verdi" (`noteUpdatedAt`, nel fuso del browser,
  e `noteUpdatedByName`, chiesto nel documento `Mappa - Frontend requests.md`: finché manca solo data e ora); fra due
  linee Saldo finale (`total`), Acconto (`deposit`) e Resta da pagare (`balanceDue`); il Gruppo con il nome e sotto il
  numero di prenotazioni; dopo una linea le icone informative. Importi in euro e date scritti con `Intl` nella lingua
  scelta.
- Il nome della convenzione è `agreementPartnerName` della riga; senza convenzione c'è "-".
- Le icone informative sono l'enum `CustomerTag` (`entities/enums/`), dal nome del disegno (animali, carrozzina,
  bambino, fumatore, lucchetto, punto interrogativo, punto esclamativo, spunta, croce, freccia in su, auto; icone
  dell'utente `beach_booking_dog`, `_disabled`, `_baby`, `_smoking`, `_lock`, `_question`, `_exclamation`, `_check`,
  `_cross`, `_arrow_up` e `_parking.svg`): ci sono sempre tutte, accese quelle di `customerTags` della prenotazione.
- "Cosa vuoi fare?", "Apri prenotazione", "Scheda cliente", "Segnala ingresso", le matite di Dal, al e Saldo finale e
  le icone per ora non fanno niente (vedi "Pagina Mappa" in `docs/TODO.md`).
- Testi `management.beachmap.booking_panel.*`; icone dei riquadri `Beachmap_Customer`, `_Package`, `_Bar`,
  `_Services`, `_Hourly`, `_Agreement` e `_Group.svg`.

## Permessi

- La voce del menu e la rotta non chiedono permessi. `GET /api/catalog/map` vuole `catalog.read` e
  `GET /api/booking/map` vuole `bookings.read`: chi non li ha vede il messaggio di `auth.forbidden`, senza Riprova. Il
  saldo da pagare (`balanceDue`) e gli importi del pannello (`amounts` e `amount` di righe, articoli e servizi)
  arrivano solo a chi ha anche `bookings.amounts`.
