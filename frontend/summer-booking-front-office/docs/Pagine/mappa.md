# Mappa

Rotta `/beachmap` · vista `views/beachmap/` (`Beachmap`, `app-beachmap`). È la prima voce del menu ("Mappa",
`management.menu.beachmap`) e la pagina dove si arriva dopo l'accesso.

## Struttura

- La pagina legge la mappa con `GET /api/catalog/map` a ogni ingresso e mostra quella impostata in Configurazione: lo
  sfondo scelto in Configura mappa e, in ogni casella del reticolo, l'icona e il nome della postazione (articolo o
  area) o dell'elemento spiaggia messi lì. Le caselle vuote restano vuote.
- Usa `app-configuration-grid` e `map-background.ts` di Configurazione (vedi `configurazione.md`), con `[disabled]`
  sempre acceso: non si scelgono caselle. Il clic su una postazione prenotata apre il pannello della prenotazione (vedi
  "Pannello della prenotazione"; solo se la lettura del giorno ha i suoi dati) e, come per la postazione libera, il menu
  delle azioni sul centro della casella (`[bookedSpotMenu]` e `[bookedSpotMenuIcons]` di `app-configuration-grid`):
  "Apri prenotazione" con il documento, "Aggiungi assenza programmata" con il "+", "Miniplanner" con il calendario e
  "Storico" con il documento (`BookedSpotMenuAction`, testi in `management.beachmap.booked_spot_menu`). Il menu resta
  sopra il pannello: il primo Esc chiude il menu, il secondo il pannello. "Apri prenotazione" apre la pagina della
  prenotazione (`reservationDetailUrl`, `docs/Pagine/dettaglio-prenotazione.md`) con la provenienza `beachmap` nello
  `state` (`RESERVATION_ORIGIN_STATE`); le altre voci per ora chiudono soltanto il menu.
- Dove il pannello è un popup (telefoni e schermi in verticale, `SIDE_PANEL_POPUP` di `side-panel-config.ts`) il clic
  su una postazione prenotata apre solo il menu, mai due popup uno sopra l'altro: in cima c'è "Info brevi prenotazione"
  con la "i" (`GeneralIcon_Info.svg`), che apre il popup della prenotazione (`(bookedSpotActionChosen)` di
  `app-configuration-grid`). Se lo schermo cambia (telefono girato) il menu si adegua al clic successivo.
- Il clic su una postazione libera (ombrellone, articolo o area senza il riquadro della prenotazione) apre, con l'angolo
  sul centro della casella, il menu delle azioni (`[spotMenu]` e `[spotMenuIcons]` di `app-configuration-grid`,
  wrapper `app-action-menu`): "Nuova prenotazione", "Prenota subito" e "Riserva" con il "+", "Storico" con il
  documento e "Miniplanner" con il calendario (`SpotMenuAction`, testi in `management.beachmap.spot_menu`, icone
  `Beachmap_Add.svg`, `Beachmap_History.svg` e `GeneralIcon_Calendar.svg`). Il clic chiude il pannello della
  prenotazione, se è aperto (`(freeSpotChosen)` di `app-configuration-grid`, con l'id della postazione).
- "Nuova prenotazione" (`(freeSpotActionChosen)`, spenta senza `bookings.write`) apre la pagina di una prenotazione
  nuova (vedi "Nuova prenotazione" in `docs/Pagine/dettaglio-prenotazione.md`) con quella postazione già scelta, nel
  giorno mostrato e nella parte del giorno dell'header. Nello `state` passano la provenienza `beachmap` e la postazione
  (`RESERVATION_SPOT_STATE`), mai nell'indirizzo. La pagina torna alla mappa, che resta su quel giorno. Le altre voci
  per ora chiudono soltanto il menu.
- Le postazioni (ombrelloni, articoli e aree, libere o prenotate) sotto il mouse mostrano la manina, senza il grigio di
  Configurazione. Gli elementi spiaggia (passerelle, piante, docce...) si vedono, con le loro icone, ma non sono mai
  cliccabili né prenotabili: niente manina, come sulle caselle vuote.
- Gli elementi spiaggia sono grandi quanto la casella, così quelli vicini si toccano. Passerelle e prato
  (`isBeachElementSurface` di `beach-element-icon.ts`) la riempiono tutta, stirati (`object-fit: fill` e, nei loro SVG,
  `preserveAspectRatio="none"`), così sembrano continui; gli altri (piante, docce...) restano in proporzione.
- Le misure sono quelle della mappa di riferimento ridotte di un quarto (`[isBookingMap]`): caselle di 3.75rem ×
  4.25rem senza le linee del reticolo, icone di 3rem e nomi di 0.75rem sotto l'icona.
- Sfondo, mare e scorrimento come Configurazione: lo sfondo resta fermo, il reticolo scorre sotto il mare.
- Insieme alla mappa legge le prenotazioni del giorno mostrato (vedi "Barra dei giorni") con due chiamate in parallelo
  (`BookingMapService.day`, entità in `entities/beachmap/`): `GET /api/booking/map?date=AAAA-MM-GG`, chi occupa ogni
  postazione (prenotazioni e riserve), i giorni ceduti (assenze e sharing) e le postazioni libere (`freeSpots`), e
  `GET /api/booking/map/reservations?date=AAAA-MM-GG`, i dati del pannello di ogni prenotazione (`reservations` di
  `MapDay`). La mappa compare quando sono arrivate tutte le risposte; se una fallisce la lettura del giorno fallisce.
- L'ombrellone qui è libero o occupato, mai lo slot di Configurazione. Una postazione senza prenotazioni mostra
  l'icona "libera" scelta in Configura mappa, come in Configurazione per gli altri articoli.
- Sotto una postazione libera che una prenotazione occuperà più avanti, il nome e quel giorno (`nextOccupiedDate` di
  `freeSpots`) stanno in un riquadro bianco (`[freeSpotDays]` di `app-configuration-grid`, classe
  `configuration__grid__spot__days`): giorno e mese come nei riquadri delle prenotazioni (`02/07`), con l'anno solo se
  non è quello del giorno mostrato (`10/06/27`). Vale per ogni tipo di postazione e anche con le prenotazioni
  nascoste; le aree non l'hanno. Il riquadro copre il piede dell'icona e prende il posto del solo nome, così le icone
  della fila restano allineate e il riquadro finisce dove comincia l'icona della fila sotto. Senza giorno resta il solo
  nome. Con "Nascondi data in cui una postazione libera sarà occupata in futuro" acceso nel popup Account
  (`futureOccupationDateHidden` di `/me`) i giorni non si vedono; il cambio vale subito dopo il salvataggio del popup.
- La parte del giorno mostrata la sceglie la tendina dell'header a sinistra della ricerca, che c'è solo in questa
  pagina (`app-select` di `app-management-header`, `period` di `ManagementFiltersBehaviour`): Giornata intera
  all'inizio, Mattina o Pomeriggio. La scelta resta finché si resta nel gestionale, anche uscendo dalla pagina.
- Prima della tendina, solo in questa pagina, l'header ha il bottone "Oggi" / "Non oggi" (`management.header.today`):
  ha la grafica del bottone di oggi della barra dei giorni (colori e testi, senza icone, copiata in
  `management-header.scss`) con le misure dell'header, alto 2rem come la tendina, e fa la stessa cosa, sul giorno
  mostrato (`day` di `ManagementFiltersBehaviour`).
- Prima ancora, subito dopo il logo, le date dal-al (`app-datepicker`): tutte e due sono il giorno mostrato (`day`),
  così le frecce e il calendario di una spostano anche l'altra e la pagina legge sempre un giorno solo. Il backend
  accetta anche un intervallo (`to`, fino a 62 giorni), ma la pagina per ora manda solo il giorno.
- Quando il giorno cambia, dalle date, da "Non oggi" o dalla barra, la barra mostra il suo mese e il pannello della
  prenotazione si chiude.
- Con Mattina o Pomeriggio contano le prenotazioni (`kind` `reservation`) di giornata intera e quelle di quella mezza
  giornata; con Giornata intera tutte quelle del giorno, e se una postazione ha la mattina e il pomeriggio di due
  prenotazioni conta quella della mattina. Una postazione con una di queste prenotazioni ha, al posto dell'icona, il
  riquadro della prenotazione (`[bookings]` di `app-configuration-grid`, disegnato da `app-booking-box`, `BookingBox` in
  `components/management/beachmap/booking-box/`, con i dati di `BookingBoxContent`): su tre righe il numero della
  postazione (`label`, centrato), il nome del cliente (`customerName`, «—» quando il backend non lo manda: prenotazione
  senza cliente o ruolo che non può vederlo, `NO_VALUE` di `components/shared/ui/texts/no-value.ts`) e le date dal-al
  della postazione (`from` - `to`, giorno e mese scritti con `Intl` nella lingua scelta, in italiano `06/12 - 08/12`).
  Il riquadro è di 3.5rem; numero e date di 0.5rem, il nome di 0.625rem, maiuscolo e in grassetto. Testi più lunghi del
  riquadro finiscono con "…"; nome e date seguono la direzione del loro testo (`dir="auto"`, in arabo da destra).
- Una prenotazione di mezza giornata (`dayPart` `morning` o `afternoon` di `GET /api/booking/map`) ha sulla riga del
  numero, in fondo a destra, la sua lettera in grassetto blu (`--color__main__theme__one`): in italiano M o P, nelle
  altre lingue l'iniziale della loro parola (`management.beachmap.day_part`: en M/A, fr M/A, es M/T, de V/N,
  zh 上/下, ar ص/م). La pagina la passa già tradotta (`SpotBooking.dayPartLetter`, `null` per la giornata intera);
  il numero resta al centro.
- Una prenotazione con una nota (`hasNote` di `GET /api/booking/map`, vero quando la nota della prenotazione non è
  vuota) ha sulla riga del numero, in fondo a sinistra, l'icona della nota (`Beachmap_Note.svg`, larga 0.625rem,
  disegnata dal mockup, alzata di 0.125rem verso il bordo in alto); senza nota l'icona non c'è. `SpotBooking.hasNote`.
- Una postazione la cui riga di prenotazione ha una convenzione (`agreementPartnerId` della riga `lineId` in
  `GET /api/booking/map/reservations`) ha in basso a sinistra del riquadro un'etichetta blu
  (`--color__main__theme__one`, testo bianco in grassetto di 0.375rem, margine interno di 0.125rem ai lati): "Hotel" in
  italiano, inglese, spagnolo e tedesco, "Hôtel" in francese, 酒店 in cinese e فندق in arabo
  (`management.beachmap.agreement`). La pagina la passa già tradotta (`SpotBooking.agreementBadge`, `null` senza
  convenzione).
- Una prenotazione nel suo primo giorno senza check-in (`isFirstDay` vero e `isCheckedIn` falso in
  `GET /api/booking/map`, cioè senza la data del check-in) ha in basso a destra del riquadro un pallino rosso di
  0.375rem (`--color__layout__error`, lo stesso rosso di "da pagare"); con il check-in fatto, o negli altri giorni, il
  pallino non c'è. `SpotBooking.awaitsCheckIn`.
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
  prenotazione: azzurra (`--color__booking__daily` del tema) se giornaliera, cioè non stagionale e di un giorno solo
  (tutte le postazioni della prenotazione, le `lines` della sua voce di `reservations`, nello stesso giorno; senza la
  voce, `isFirstDay` e `isLastDay` insieme; i servizi e i tavoli non contano), viola (`--color__booking__seasonal`) se
  stagionale (`isSeasonal` di `GET /api/booking/map`), nessun colore per le altre (non stagionali di più giorni); se la
  prenotazione è online (`channel` `customer`, enum `BookingChannel`) la metà bassa è arancione
  (`--color__booking__online`), anche senza il colore del tipo. `SpotBooking.isDaily`, `isSeasonal` e `isOnline`, classi
  `booking__box__daily`, `__seasonal` e `__online`. Una prenotazione stagionale ha anche le date su fondo blu
  (`--color__main__theme__one`, testo bianco, angoli di 0.125rem), larghe quanto il testo, senza spazi intorno al
  trattino come nel mockup (`01/06-30/09`): così le date di una stagione intera stanno nella riga in tutte le lingue (il
  tedesco `01.06.-30.09.` è il più largo); il blu prende 1px del margine a sinistra, accanto alla barra, e tutto il
  margine a destra. Le cornici di arrivo e partenza sono bianche; la partenza non pagata ha il fondo bianco, perché il
  rosso si legga. Le due date sono isolate per il bidi (`unicode-bidi: isolate`): senza spazi il trattino le unirebbe in
  un numero e in arabo uscirebbero in ordine sbagliato. Nei mock alcune prenotazioni sono online.
- Con Mattina o Pomeriggio una prenotazione solo dell'altra mezza giornata non cambia la postazione; le riserve
  (`hold`), i giorni ceduti e le aree non la cambiano mai (vedi "Pagina Mappa" in `docs/TODO.md`).
- Quando `ManagementFiltersBehaviour.mapReload` cambia (Ok del messaggio dopo il salvataggio del popup Account,
  `docs/Pagine/account.md`) la pagina rilegge tutte e due, configurazione e giorno mostrato.
- Lettura fallita (di una delle due): `app-read-error-popup`, con Riprova che rifà solo quella fallita (senza per 403 e
  404). Finché le prenotazioni del giorno scelto non arrivano, la mappa non c'è: mai le prenotazioni di un altro giorno.

## Barra dei giorni

- Sotto l'header, sopra la mappa, il wrapper `app-day-bar` (vedi `docs/WRAPPER_COMPONENTS.docx`), in tre pillole
  bianche: a sinistra il calendario e il mese fra due frecce, al centro i giorni del mese con il giorno della
  settimana, a destra il bottone di oggi (testi in `management.beachmap.day_bar`). Icone `GeneralIcon_Calendar.svg`,
  `GeneralIcon_ArrowLeft.svg` e `GeneralIcon_ArrowRight.svg`.
- La barra si vede solo con "Visualizza barra delle date" acceso nel popup Account (`dateBarShown` di
  `GET /api/identity/me`, da `MeBehaviour`, `isDayBarShown`): si vede anche finché l'utente non è letto, se la lettura
  è fallita o se il campo manca, e cambia subito dopo "Salva" del popup. Senza barra l'occhio resta all'inizio della
  fascia e i quattro bottoni alla fine, sulla stessa linea in ogni misura (`beachmap__days__row__without__bar`); il
  giorno si sceglie dalle date dell'header.
- La fascia della barra non ha uno sfondo suo: fra le tre pillole si vede lo sfondo della mappa, che sta fermo sotto la
  barra e il reticolo. La fascia è alta almeno quanto il mare dello sfondo, così il reticolo scorre sempre sotto il
  mare.
- La barra occupa due terzi della fascia, centrata (`beachmap__day__bar`); dove due terzi sarebbero meno di 40rem
  prende 40rem, o tutta la fascia se è più stretta (telefoni), così i giorni hanno sempre spazio. Pillole alte
  1.75rem, testi piccoli (0.6875rem, giorni di 0.5625rem) e spazi stretti: a 1280×720 i 31 giorni ci stanno senza
  scorrere in tutte le lingue.
- In fondo a destra della fascia, sulla stessa linea della barra e centrati in altezza con lei, quattro bottoni tondi
  bianchi di 1.75rem, alti quanto la barra, con l'ombra (`app-icon-button`, `beachmap__tools`), a 1rem l'uno
  dall'altro: Stampa, Legenda, Zoom avanti e Zoom indietro (tooltip in `management.beachmap.tools`, icone
  `Beachmap_Print.svg`, `Beachmap_Legend.svg`, `Beachmap_ZoomIn.svg` e `Beachmap_ZoomOut.svg`, di 1.25rem). Legenda
  apre la legenda dei riquadri (vedi "Legenda"); Stampa per ora non fa niente.
- Zoom: la mappa si apre alla sua misura, che è il massimo zoom indietro, con Zoom indietro spento. Ogni Zoom avanti la
  disegna un quarto più grande, tutta insieme (caselle, icone, riquadri e testi; `[zoom]` di `app-configuration-grid`,
  la proprietà CSS `zoom` sul reticolo), fino a quattro volte (200%): allora Zoom avanti si spegne. Zoom indietro torna
  indietro di un passo. Il punto al centro di quello che si vede resta al centro, anche da destra a sinistra. Lo zoom
  resta cambiando giorno e torna alla misura quando si rientra nella pagina (`zoomSteps`, `MAP_ZOOM_STEP`,
  `MAX_MAP_ZOOM_STEPS`).
- All'inizio della fascia, sulla stessa linea, l'occhio che nasconde e mostra le prenotazioni (`areBookingsHidden`:
  all'inizio visibili, la scelta resta finché si resta nella pagina, anche cambiando giorno): un bottone tondo bianco
  come gli altri (`beachmap__eye`), con l'occhio pieno `GeneralIcon_EyeClose.svg` di 1rem e il tooltip "Nascondi
  prenotazioni" (`management.beachmap.tools.hide_bookings`). Con le prenotazioni nascoste il bottone è azzurro chiaro
  (`--color__layout__text__soft` al 40%, senza ombra, classe `beachmap__eye__hiding`) con l'occhio bianco
  (`GeneralIcon_EyeCloseWhite.svg`) e il tooltip "Mostra prenotazioni" (`show_bookings`).
- In basso, sotto l'occhio (a 1rem dall'inizio e a 1.5rem dal fondo della pagina), una colonna di tre bottoni tondi
  bianchi come gli altri, a 1rem l'uno dall'altro come i bottoni in alto a destra, fermi mentre la mappa scorre
  (`beachmap__map__tools`): Selezione multipla, Sposta prenotazione e Crea gruppo (tooltip `multiple_selection`,
  `move_booking` e `create_group` di `management.beachmap.tools`, icone `Beachmap_MultipleSelection.svg`,
  `Beachmap_MoveBooking.svg` e `Beachmap_CreateGroup.svg`). I loro tooltip compaiono accanto, verso la mappa
  (`IconButtonTooltipPosition.After`). Per ora il clic non fa niente.
- Con le prenotazioni nascoste (`hidesBookings` di `app-configuration-grid`) una postazione prenotata mostra, al posto
  del riquadro, `app-booked-spot` (`components/management/beachmap/booked-spot/`): l'icona "occupata" scelta in
  Configura mappa per l'ombrellone o per il suo articolo (`occupied` di `settings.icons`; senza, quella libera), di 3rem
  come le altre, con i segni della prenotazione (`BookedSpotContent`): in basso a sinistra un pallino di 0.625rem con il
  tipo, azzurro o viola come la barra a sinistra del riquadro (nessun pallino senza colore); al centro un pallino
  arancione se è online; in alto a destra il pallino rosso del primo giorno senza check-in; la lettera della mezza
  giornata (la stessa del riquadro, bianca in grassetto di 0.75rem con un contorno scuro,
  `--color__booking__letter__shadow`) in alto a sinistra per la mattina e in basso a destra per il pomeriggio
  (`isAfternoon`). Sotto, il numero su una pillola bianca che sale di 0.25rem sull'icona, rosso se la prenotazione non è
  pagata del tutto (`unpaid` o `partial`). Clic, menu e pannello restano come con i riquadri.
- Sempre con le prenotazioni nascoste, una postazione la cui prenotazione ha ceduto allo Sharing la parte del giorno
  mostrata, non ancora rivenduta, sembra libera (`isShared`, classe `booked__spot__shared`): l'icona libera con solo il
  pallino giallo (`--color__booking__sharing`) in alto a destra, e numero mai rosso. Conta un elemento di `released` con
  `kind` `sharing`, `state` `available`, la stessa postazione e la stessa prenotazione (`reservationId`), e `dayPart` di
  giornata intera o uguale alla mezza giornata della prenotazione (con una prenotazione di giornata intera, a quella
  scelta nella tendina): con Giornata intera una prenotazione di giornata intera ceduta solo la mattina non è libera.
  Con i riquadri la postazione non cambia (vedi "Pagina Mappa" in `docs/TODO.md`).
- La barra resta centrata dove lo spazio accanto basta per i bottoni (da circa 1150px); altrimenti si sposta verso
  sinistra, fino all'occhio, e resta larga come senza bottoni. Dove resterebbe sotto i 40rem (telefoni, finestre
  strette, pannello aperto) l'occhio e i bottoni vanno sotto la barra, su una riga: l'occhio a sinistra, i bottoni a
  destra. In arabo è tutto al contrario, come il resto della pagina.
- In verticale (tablet e smartphone tenuti dritti, `orientation: portrait`) la barra si divide: sulla prima riga
  l'occhio e i giorni, larghi quanto il resto della fascia (l'occhio sta lì perché i telefoni restino con due righe), e
  sotto il mese, il bottone di oggi e, in fondo, i quattro bottoni (a
  0.375rem l'uno dall'altro). La pagina mostra `app-day-bar` con `display: contents` e mette le sue pillole nella
  griglia della fascia, ognuna nell'area con il nome della sua classe (`day__bar__days`, `day__bar__month`,
  `day__bar__today`). Dove mese, il bottone di oggi più lungo (il francese) e i bottoni non stanno su una riga (sotto
  circa 390px di larghezza) i bottoni vanno su una terza riga, in fondo.
- Il giorno mostrato è oggi la prima volta; poi resta l'ultimo scelto finché si resta nel gestionale, anche uscendo
  dalla pagina (`day` di `ManagementFiltersBehaviour`, come la parte del giorno). All'ingresso la barra mostra il mese
  di quel giorno. Le frecce vanno da gennaio a dicembre dell'anno corrente e cambiano solo il mese mostrato, non il
  giorno scelto.
- Un clic su un giorno lo sceglie: il pannello della prenotazione si chiude e la pagina rilegge le prenotazioni di quel
  giorno (`GET /api/booking/map` e `GET /api/booking/map/reservations`) (la disposizione di `GET /api/catalog/map` no).
  Fino alla risposta c'è lo spinner sulla mappa e i giorni sono spenti. Un clic sul giorno già scelto non fa niente.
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
  menu. Un clic su un'altra postazione prenotata lo mostra su quella (e apre lì il menu); si chiude con la X, con Esc,
  con un clic su una postazione libera o aprendo la legenda.
- Non fa chiamate: mostra i dati della lettura del giorno, `GET /api/booking/map/reservations` (entità `MapReservation`
  in `entities/beachmap/`, giorni a mezzanotte UTC e orari senza secondi come li dà `BookingMapService`), così potrà
  funzionare anche senza rete. Con i mock i dati sono inventati, ma gli id delle prenotazioni sono quelli dell'elenco
  Prenotazioni, così "Apri prenotazione" la apre (cliente e giorni restano diversi). Se la prenotazione non c'è più
  nella lettura successiva del giorno, o quella lettura fallisce, il pannello si chiude.
- Il pannello è solo da consultare: non modifica mai la prenotazione, che si apre completa (e si modifica) con "Apri
  prenotazione". Mostra i dati dell'ultima lettura della mappa.
- In cima, della riga cliccata: icona della postazione (in grigio), settore - numero, i giorni ("Prenotazione - 3
  giorni") e lo stato del pagamento (Pagato in verde, Pagato in parte in arancio, Da pagare in rosso).
- Poi, in ordine: "Cosa vuoi fare?" (bordo blu), "Apri prenotazione →", il cliente (`customer.fullName`, «—» se manca)
  con "Scheda cliente →", "Segnala ingresso" (bordo blu); un riquadro per ogni riga della prenotazione (`lines`), con
  Dal / al e il calendario, le Convenzioni in un campo in sola lettura, "Postazione: 91" e il Pacchetto con gli articoli
  aggiunti ("+ 1 sdraio"; `lines[].amount` è il prezzo del pacchetto senza di loro); un riquadro per ogni tipo di
  servizio che ha righe (Servizi bar; Servizi, anche quelli a prezzo automatico; Servizi orari con durata e fascia, come
  "1h - 14:00 / 15:00"), con il giorno sotto ogni servizio; le note (in sola lettura) con sotto, a fine riga, "Ultima
  modifica: 02/06/2026, ore 15:30, Luca Verdi" (`noteUpdatedAt`, nel fuso del browser, e `noteUpdatedByName`); fra due
  linee Saldo finale (`total`), Acconto (`deposit`), Pagamenti e Resta da pagare (`balanceDue`), dove Pagamenti è quello
  che è stato pagato oltre l'acconto (vedi Totali del Riepilogo in `dettaglio-prenotazione.md`; qui `paid` non arriva ed
  è `total` − `balanceDue`); il Gruppo con il nome e sotto il numero di prenotazioni; dopo una linea le icone
  informative. Importi in euro e date scritti con `Intl` nella lingua scelta.
- Il nome della convenzione è `agreementPartnerName` della riga, che il backend manda anche per una convenzione
  eliminata; senza convenzione c'è "-". Se c'è solo `agreementPartnerId`, senza il nome, c'è "Convenzione eliminata"
  (`management.beachmap.booking_panel.deleted_agreement`, `isAgreementDeleted`); il riquadro ha comunque l'etichetta
  "Hotel". Nei mock la quarta prenotazione ha una convenzione eliminata, con il suo nome.
- Le icone informative sono l'enum `CustomerTag` (`entities/enums/`), dal nome del disegno (animali, carrozzina,
  bambino, fumatore, lucchetto, punto interrogativo, punto esclamativo, spunta, croce, freccia in su, auto; icone
  dell'utente `beach_booking_dog`, `_disabled`, `_baby`, `_smoking`, `_lock`, `_question`, `_exclamation`, `_check`,
  `_cross`, `_arrow_up` e `_parking.svg`): ci sono sempre tutte, accese quelle di `customerTags` della prenotazione.
- "Apri prenotazione" apre la pagina della prenotazione come la voce del menu della postazione (`(openReservation)` di
  `app-booking-panel`, con l'id della prenotazione). "Cosa vuoi fare?", "Scheda cliente", le matite di Dal, al e Saldo
  finale e le icone per ora non fanno niente (vedi "Pagina Mappa" in `docs/TODO.md`).
- "Segnala ingresso" segna che il cliente è entrato oggi sulla postazione cliccata: il pannello lo dice con
  `(reportEntrance)` e la Mappa chiama `POST /api/booking/reservations/{id}/entrances` con `{ lineId }`, l'`idLine`
  della postazione cliccata (`ReservationsService.reportEntrance`). È attivo con `bookings.checkin` quando oggi è fra
  i giorni della riga e l'ingresso di oggi non è ancora segnato: lo dice `enteredToday` dell'occupante quando la mappa
  mostra oggi, o una segnalazione già riuscita dalla pagina. Durante la chiamata ha lo spinner; dopo resta spento. Gli
  errori vanno in `app-alert-popup`; con un 404 o un 409 (riga o prenotazione che non c'è più, prenotazione
  cancellata) la Mappa rilegge anche il giorno.
- Testi `management.beachmap.booking_panel.*`; icone dei riquadri `Beachmap_Customer`, `_Package`, `_Bar`,
  `_Services`, `_Hourly`, `_Agreement` e `_Group.svg`.

## Legenda

- Il bottone Legenda apre `app-legend-panel` (`LegendPanel`, `components/management/beachmap/legend-panel/`), sul
  wrapper `app-detail-side-panel` come il pannello della prenotazione: stesso lato, stessa larghezza, senza velo, e la
  mappa si restringe allo stesso modo; dove il pannello è un popup si apre al centro. C'è un solo pannello alla volta:
  la legenda chiude quello della prenotazione e il pannello della prenotazione chiude la legenda. Cambiando giorno resta
  aperta; si chiude con la X o con Esc.
- In cima, fisso, "Legenda" (`management.beachmap.tools.legend`); sotto, con lo scorrimento interno al pannello, due
  sezioni (`app-section-title`): "Stato di pagamento delle prenotazioni" (pagate, non ancora pagate, da
  saldare) e "Tipologia di prenotazione" (giornaliere, stagionali, online, mattutine, pomeridiane, con
  convenzioni, primo giorno senza check-in, in arrivo, in uscita, in uscita e non pagate del tutto, con note).
- Ogni voce ha a sinistra un riquadro di esempio, lo stesso `app-booking-box` della mappa, con il segno di quella voce
  (gli altri riquadri sono di più giorni e non stagionali, quindi senza colore del tipo, senza pallino del check-in e
  senza barra del pagamento): numero 123, un cliente di esempio tradotto e le date 11/07 - 13/07 nel formato della
  lingua, scelte con cifre strette perché stiano nella riga del riquadro; la giornaliera ha un giorno solo, 11/07 -
  11/07, e la stagionale le date di una stagione, 01/06-30/09. A destra il testo, con le parole chiave in grassetto
  (`**…**` nei testi, `boldParts`).
- Nei testi la lettera delle mezze giornate e la scritta della convenzione sono quelle dei riquadri (`{{letter}}` da
  `management.beachmap.day_part`, `{{badge}}` da `management.beachmap.agreement`).
- Il riquadro ha sempre `direction: ltr`, come la griglia: in arabo la legenda lo mostra come la mappa (barra a
  sinistra, lettera in alto a destra).
- Con le prenotazioni nascoste dall'occhio (`hidesBookings`) le voci sono i segni delle postazioni, con le stesse due
  sezioni: "Stato di pagamento delle prenotazioni" con il numero rosso (non pagata o da saldare) e "Tipologia di
  prenotazione" con i pallini di giornaliero, libero con lo Sharing, stagionale, online e primo giorno senza check-in,
  poi le lettere di solo mattina e solo pomeriggio. A sinistra il segno in una colonna di 1.75rem, disegnato come sulla
  mappa: il pallino di 0.625rem, il numero 123 rosso o la lettera; a destra il testo
  (`management.beachmap.legend.hidden_bookings`). Se la legenda è aperta cambia subito con l'occhio.
- Testi `management.beachmap.legend.*`.

## Permessi

- La voce del menu e la rotta non chiedono permessi. `GET /api/catalog/map` vuole `catalog.read` e
  `GET /api/booking/map` e `GET /api/booking/map/reservations` vogliono `bookings.read`: chi non li ha vede il messaggio
  di   `auth.forbidden`, senza Riprova. Il saldo da pagare (`balanceDue`) e gli importi del pannello (`amounts` e
  `amount` di righe, articoli e servizi) arrivano solo a chi ha anche `bookings.amounts`.
- "Segnala ingresso" del pannello è spento senza `bookings.checkin`.
