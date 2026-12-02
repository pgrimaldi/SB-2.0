# Mappa

Rotta `/beachmap` · vista `views/beachmap/` (`Beachmap`, `app-beachmap`). È la prima voce del menu ("Mappa",
`management.menu.beachmap`) e la pagina dove si arriva dopo l'accesso.

## Struttura

- La pagina legge la mappa con `GET /api/catalog/map` a ogni ingresso e mostra quella impostata in Configurazione: lo
  sfondo scelto in Configura mappa e, in ogni casella del reticolo, l'icona e il nome della postazione (articolo o
  area) o dell'elemento spiaggia messi lì. Le caselle vuote restano vuote.
- Usa `app-configuration-grid` e `map-background.ts` di Configurazione (vedi `configurazione.md`), con `[disabled]`
  sempre acceso: per ora non si sceglie niente e il clic non fa niente.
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
- `from` e `to` il backend non li manda ancora: sono chiesti nel documento `Mappa - Frontend requests.md` di
  `shared documentation/Modifiche per il backend/`. Fino ad allora la riga delle date resta vuota.
- Una prenotazione solo dell'altra mezza giornata, le riserve (`hold`), i giorni ceduti e le aree non cambiano la
  postazione (vedi "Pagina Mappa" in `docs/TODO.md`).
- Lettura fallita (di una delle due): `app-read-error-popup`, con Riprova che le rifà tutte e due (senza per 403 e 404).

## Permessi

- La voce del menu e la rotta non chiedono permessi. `GET /api/catalog/map` vuole `catalog.read` e
  `GET /api/booking/map` vuole `bookings.read`: chi non li ha vede il messaggio di `auth.forbidden`, senza Riprova. Il
  saldo da pagare (`balanceDue`) arriva solo a chi ha anche `bookings.amounts`.
