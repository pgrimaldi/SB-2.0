# Mappa

Rotta `/beachmap` · vista `views/beachmap/` (`Beachmap`, `app-beachmap`). È la prima voce del menu ("Mappa",
`management.menu.beachmap`) e la pagina dove si arriva dopo l'accesso.

## Struttura

- La pagina legge la mappa con `GET /api/catalog/map` a ogni ingresso e mostra quella impostata in Configurazione: lo
  sfondo scelto in Configura mappa e, in ogni casella del reticolo, l'icona e il nome della postazione (articolo o
  area) o dell'elemento spiaggia messi lì. Le caselle vuote restano vuote.
- Usa `app-configuration-grid` e `map-background.ts` di Configurazione (vedi `configurazione.md`), con `[disabled]`
  sempre acceso: non si scelgono caselle. Il clic su una postazione prenotata apre il pannello della prenotazione
  (vedi "Pannello della prenotazione").
- Il clic su una postazione libera (ombrellone, articolo o area senza il riquadro della prenotazione) apre, con l'angolo
  sul centro della casella, il menu delle azioni (`[spotMenu]` e `[spotMenuIcons]` di `app-configuration-grid`,
  wrapper `app-action-menu`): "Nuova prenotazione", "Prenota subito" e "Riserva" con il "+", "Storico" con il
  documento e "Miniplanner" con il calendario (`SpotMenuAction`, testi in `management.beachmap.spot_menu`, icone
  `Beachmap_Add.svg`, `Beachmap_History.svg` e `GeneralIcon_Calendar.svg`). Per ora le voci chiudono soltanto il menu.
- Le postazioni (ombrelloni, articoli e aree, libere o prenotate) sotto il mouse mostrano la manina, senza il grigio di
  Configurazione. Gli elementi spiaggia (passerelle, piante, docce...) si vedono, con le loro icone, ma non sono mai
  cliccabili né prenotabili: niente manina, come sulle caselle vuote.
- Gli elementi spiaggia sono grandi quanto la casella, così quelli vicini si toccano. Passerelle e prato
  (`isBeachElementSurface` di `beach-element-icon.ts`) la riempiono tutta, stirati (`object-fit: fill` e, nei loro SVG,
  `preserveAspectRatio="none"`), così sembrano continui; gli altri (piante, docce...) restano in proporzione.
- Le misure sono quelle della mappa di riferimento ridotte di un quarto (`[isBookingMap]`): caselle di 3.75rem ×
  4.25rem senza le linee del reticolo, icone di 3rem e nomi di 0.75rem sotto l'icona.
- Sfondo, mare e scorrimento come Configurazione: lo sfondo resta fermo, il reticolo scorre sotto il mare.
- Insieme alla mappa legge le prenotazioni del giorno di oggi con `GET /api/booking/map?date=AAAA-MM-GG`
  (`BookingMapService.day`, entità in `entities/beachmap/`): chi occupa ogni postazione (prenotazioni e riserve) e i
  giorni ceduti (assenze e sharing). La mappa compare quando sono arrivate tutte e due le risposte.
- L'ombrellone qui è libero o occupato, mai lo slot di Configurazione. Una postazione senza prenotazioni mostra
  l'icona "libera" scelta in Configura mappa, come in Configurazione per gli altri articoli.
- La pagina mostra mezza giornata: la mattina dalle 00:00 alle 13:59, il pomeriggio dalle 14:00 alle 23:59 (ora del
  browser, `dayPartAt`).
- Una postazione con una prenotazione (`kind` `reservation`) di giornata intera o della mezza giornata mostrata ha, al
  posto dell'icona, il riquadro della prenotazione (`[bookings]` di `app-configuration-grid`): su tre righe il numero
  della postazione (`label`, centrato), il nome del cliente (`customerName`) e le date dal-al della postazione
  (`from` - `to`, giorno e mese scritti con `Intl` nella lingua scelta, in italiano `06/12 - 08/12`). Il riquadro è
  di 3.5rem; numero e date di 0.5rem, il nome di 0.625rem, maiuscolo e in grassetto. Testi più lunghi del riquadro
  finiscono con "…"; nome e date seguono la direzione del loro testo (`dir="auto"`, in arabo da destra).
- Il bordo del riquadro dice il pagamento (`paymentStatus` di `GET /api/booking/map`, `paymentStatus` di
  `SpotBooking`): spesso (0.1875rem) verde se pagata (`paid`, `--color__layout__success` del tema), giallo se pagata
  in parte (`partial`, `#ffc107`) e rosso se da pagare (`unpaid`, `--color__layout__error`). Il margine interno si
  riduce di quanto cresce il bordo, così i testi hanno lo stesso spazio.
- `from` e `to` il backend non li manda ancora: sono chiesti nel documento `Mappa - Frontend requests.md` di
  `shared documentation/Modifiche per il backend/`. Fino ad allora la riga delle date resta vuota.
- Una prenotazione solo dell'altra mezza giornata, le riserve (`hold`), i giorni ceduti e le aree non cambiano la
  postazione (vedi "Pagina Mappa" in `docs/TODO.md`).
- Lettura fallita (di una delle due): `app-read-error-popup`, con Riprova che le rifà tutte e due (senza per 403 e 404).

## Pannello della prenotazione

- Componente `app-booking-panel` (`BookingPanel`, `components/management/beachmap/booking-panel/`), sul wrapper
  `app-detail-side-panel`: la pagina gli passa la prenotazione, la riga e l'icona della postazione cliccata
  (`(bookingChosen)` di `app-configuration-grid`) e lo apre con `[(open)]`.
- Si apre sul lato finale (a sinistra in arabo), largo `max(25vw, 24rem)` (`BOOKING_PANEL_WIDTH_PERCENT`,
  `BOOKING_PANEL_MIN_WIDTH_REM`), senza velo: la mappa resta usabile e si restringe come in Configurazione
  (`--beachmap-panel-width` sul `main`, margine finale di `beachmap__viewport`). Dove il pannello è un popup
  (`breakpoints.$side-panel-popup`) la mappa non si restringe. Un clic su un'altra postazione prenotata lo rilegge su
  quella; si chiude con la X o con Esc.
- A ogni apertura legge la prenotazione con `GET /api/booking/reservations/{id}` (`BookingReservationService.reservation`,
  entità in `entities/beachmap/`); fino alla risposta c'è lo spinner. Lettura fallita: il pannello si chiude e compare
  `app-read-error-popup`, con Riprova che lo riapre (senza per 403 e 404).
- Il pannello è solo da consultare: non modifica mai la prenotazione, che si apre completa (e si modifica) con "Apri
  prenotazione". Per questo può mostrare i dati dell'ultima lettura della mappa: tutti i dati del pannello insieme alla
  lettura della mappa, per aprirlo senza altre chiamate e poi senza rete, sono chiesti nella sezione 3 di
  `Mappa - Frontend requests.md` (vedi "Pagina Mappa" in `docs/TODO.md`).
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
- Il nome della convenzione della riga (`agreementPartnerId`) viene dalla combobox degli hotel convenzionati
  (`DatabaseService.affiliatedHotelCombobox`, `POST /api/catalog/agreement-partners/agreement-partner-combobox`,
  chiesta nel documento delle richieste di Database), letta una volta sola, la prima volta che una prenotazione ne ha
  una. Se fallisce il pannello si apre lo stesso, con l'errore sotto il campo della convenzione, e la riprova alla
  prossima apertura. Senza convenzione c'è "-".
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
  saldo da pagare (`balanceDue`) arriva solo a chi ha anche `bookings.amounts`.
- Il pannello della prenotazione legge con `bookings.read`: chi non lo ha vede il messaggio di `auth.forbidden`.
