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
- Lettura fallita: `app-read-error-popup`, con Riprova (senza per 403 e 404).

## Permessi

- La voce del menu e la rotta non chiedono permessi. `GET /api/catalog/map` vuole `catalog.read`: chi non ce l'ha
  vede il messaggio di `auth.forbidden`, senza Riprova.
