# Mappa

Rotta `/beachmap` · vista `views/beachmap/` (`Beachmap`, `app-beachmap`). È la prima voce del menu ("Mappa",
`management.menu.beachmap`) e la pagina dove si arriva dopo l'accesso.

## Struttura

- La pagina legge la mappa con `GET /api/catalog/map` a ogni ingresso e mostra quella impostata in Configurazione: lo
  sfondo scelto in Configura mappa, il reticolo e, in ogni casella, l'icona e il nome della postazione (articolo o
  area) o dell'elemento spiaggia messi lì. Le caselle vuote restano vuote.
- Usa `app-configuration-grid` e `map-background.ts` di Configurazione (vedi `configurazione.md`), con `[disabled]`
  sempre acceso: per ora non si sceglie niente. Gli elementi spiaggia non saranno mai cliccabili né prenotabili.
- Sfondo, mare e scorrimento come Configurazione: lo sfondo resta fermo, il reticolo scorre sotto il mare.
- Insieme alla mappa legge le prenotazioni del giorno di oggi con `GET /api/booking/map?date=AAAA-MM-GG`
  (`BookingMapService.day`, entità in `entities/beachmap/`): chi occupa ogni postazione (prenotazioni e riserve) e i
  giorni ceduti (assenze e sharing). La mappa compare quando sono arrivate tutte e due le risposte.
- L'ombrellone qui è libero o occupato, mai lo slot di Configurazione. Una postazione senza prenotazioni mostra
  l'icona "libera" scelta in Configura mappa, come in Configurazione per gli altri articoli.
- Una postazione con una prenotazione quel giorno (`kind` `reservation`, anche a mezza giornata) mostra la sua icona
  "occupato" scelta in Configura mappa (`[occupiedSpotIds]` di `app-configuration-grid`): l'ombrellone la sua, un
  articolo personalizzato la propria. Gli altri articoli, e quelli senza l'icona scelta, usano quella dell'ombrellone;
  se manca anche quella, `MixedSpot3`. Riserve, giorni ceduti e aree per ora non cambiano icona (vedi "Pagina Mappa" in
  `docs/TODO.md`).
- Lettura fallita (di una delle due): `app-read-error-popup`, con Riprova che le rifà tutte e due (senza per 403 e 404).

## Permessi

- La voce del menu e la rotta non chiedono permessi. `GET /api/catalog/map` vuole `catalog.read` e
  `GET /api/booking/map` vuole `bookings.read`: chi non li ha vede il messaggio di `auth.forbidden`, senza Riprova. Il
  saldo da pagare (`balanceDue`) arriva solo a chi ha anche `bookings.amounts`.
