# Routing e autenticazione

Router, pagine pubbliche e private, guard, layout del gestionale (header e menu) e sezione Impostazioni con il suo
pannello.

## Router

- Angular Router senza hash routing; le route stanno in `app.routes.ts`.
- I link di navigazione sono link HTML crawlable: mai navigazione importante con `div` o `span` cliccabili.
- Le route pubbliche si raggiungono direttamente da un URL stabile e leggibile (regole degli URL pubblici: vedi
  `seo.md`).

## Pagine pubbliche

- Sono localizzate con prefisso lingua: `/it/home`, `/en/home`, `/fr/home`, `/es/home`, `/de/home`, `/zh/home`,
  `/ar/home` (landing pubblica). `/` e `/home` reindirizzano a `/<lingua preferita>/home`.
- La lingua scelta si salva in `localStorage` (`sb.language`) tramite `LanguageBehaviour` (`behaviours/i18n/`); la
  lingua nell'URL ha sempre la precedenza.
- Un prefisso di lingua non supportato mostra la 404.

## Pagine private

- Le pagine private (area gestionale) non hanno prefisso lingua e usano la lingua salvata.
- Le route protette usano guard di autenticazione.
- L'area gestionale usa il CSR e non si indicizza: vedi `seo.md`.

## Guard

- Tutte le route del gestionale sono figlie di un'unica route protetta da `authGuard`, che carica
  `views/layout/layout.ts` (`Layout`).
- La home dell'hub ha `guestGuard`: chi ha già una sessione aperta (ripresa all'avvio con il refresh) va direttamente
  su `/beachmap`.

## Permessi

- I permessi dell'utente sono quelli di `GET /api/identity/me` (`permissions`, codici del backend nell'enum
  `Permission`, `entities/auth/permission.ts`): `PermissionBehaviour` (`behaviours/auth/`) li legge una volta per utente
  quando si apre la sessione e li tiene solo in memoria. Finché non sono letti, o se la lettura fallisce, è tutto
  permesso: decide comunque il backend, che risponde 403.
- Menu: una pagina si vede solo con il suo permesso di lettura. Nelle Impostazioni è `readPermission` della voce di
  `SETTINGS_PAGES` (senza, la leggono tutti); Magazzino vuole `inventory.read`, Configurazione (bottone dell'header)
  `catalog.read`. Mappa (`/beachmap`, prima voce del menu) si vede sempre: è la pagina dove si arriva dopo l'accesso.
- Indirizzi: `permissionGuard(permesso)` aspetta i permessi e, senza quello chiesto, porta alla mappa;
  `settingsPageGuard(permesso)` porta alla prima pagina delle Impostazioni che l'utente può leggere. Le route delle
  Impostazioni ce l'hanno da `readPermission`, le `subPages` lo mettono da sé (Log: `audit.read`, Cestino:
  `bookings.delete`).
- Senza il permesso di scrittura i bottoni che cambiano i dati sono spenti, non nascosti: Aggiungi e i bottoni sulle
  righe scelte (`isCreateButtonDisabled`, `areMassiveActionsDisabled`, vedi `tabelle.md`), Elimina e Duplica di riga
  (`standardRowActions` con il permesso), Modifica o Salva di pannelli, popup e pagine, caricamenti ed eliminazioni di
  file. La matita di riga resta accesa: il pannello si apre e si legge. Ogni componente prende il permesso con
  `inject(PermissionBehaviour).isDenied(Permission.…)`, quello delle API che chiama.
- Permessi delle pagine (backend): lettura `catalog.read` e scrittura `catalog.settings` per Informazioni stabilimento,
  Stagioni, Settori e file, Configura mappa, Servizi e Prenotazioni online; scrittura `catalog.pricing` per Listino e
  Sconti e voucher; Impostazioni magazzino `inventory.read` e `inventory.manage`; Gestione utenti `staff.manage`;
  Sharing lettura `bookings.read` e scrittura `catalog.settings`; Fiscalizzazione e Configurazione email
  `catalog.settings`; Database `bookings.list` (Cancella dati, Svuota cestino ed Elimina definitivamente
  `bookings.cleanup`); Configurazione `catalog.read`; Assistenza e guide nessuno.

## Layout del gestionale

- `Layout` mostra `app-management-header` e `app-management-menu` (`components/management/`) e le pagine (es.
  `views/beachmap/`, `views/warehouse/`) nel suo `<router-outlet />`: le pagine non ripetono header e menu.
- Ogni pagina del gestionale ha il suo `<main>`.
- Menu: sui computer (mouse o trackpad) è sempre la colonna di icone a sinistra, qualunque sia la risoluzione o il
  ridimensionamento dello schermo, con la finestra larga almeno 768px; sugli schermi touch (tablet, smartphone) e
  nelle finestre più strette è la barra in basso con icona e nome di ogni pagina. Regole: `$menu-column` e `$menu-bar` in
  `styles/_breakpoints.scss`.
- Voci del menu: icona e nome si ingrandiscono sotto il mouse (o con il focus da tastiera) e tornano normali quando il
  mouse va altrove; la voce della pagina aperta ha lo sfondo grigio chiaro (`--color__tertiary__theme`).
- Ogni nuova pagina del gestionale va aggiunta tra i figli di questa route. La funzione CloudFront serve già tutte le
  pagine riservate e non va toccata: vedi "Regola SPA di CloudFront" in `git-e-deploy.md`.

## Header del gestionale

- Le date (`app-datepicker`), il bottone Oggi e la tendina della parte della giornata sono commentati, con i loro
  import e il test del bottone Oggi (`it.skip`).
- Resta solo la ricerca, larga 28rem e al centro dell'header (testo "Cerca...": vedi `tabelle.md`).
- `ManagementFiltersBehaviour` dà le scelte dell'header come `filters` (`FilterField.DatetimeFrom`, `DatetimeTo`,
  `BookingDayType`), ma nessuna tabella lo usa: le tabelle mandano solo i filtri della loro pagina (es. Database e
  Log), le altre `filters: []`.
- Il bottone Configurazione dell'header apre `/configuration` (`docs/Pagine/configurazione.md`), l'ingranaggio la
  sezione Impostazioni.

## Sezione Impostazioni

- La route `settings` carica `views/settings/settings.ts` (`Settings`): a sinistra il pannello `app-settings-menu`
  (`components/management/settings/settings-menu/`, voci ricevute con `[links]`), accanto la pagina scelta nel suo
  `<router-outlet />`.
- L'elenco delle pagine è uno solo: `SETTINGS_PAGES` in `views/settings/settings-pages.ts` (percorso sotto `/settings`
  e chiave di traduzione `management.settings.menu.*`). Da lì vengono sia le voci del pannello sia le route figlie di
  `settings`.
- Ogni pagina sta in `views/settings/<pagina>/`. Una voce senza componente ha già la sua route, che mostra il
  contenuto vuoto; quando la pagina esiste si aggiunge alla sua voce:
  - `loadComponent` per una pagina semplice;
  - `loadChildren` per una pagina con rotte proprie (es. le tab), caricate insieme alla pagina dal suo
    `<pagina>.routes.ts`;
  - `subPages` per altre schermate della pagina fuori dal menu (es. il Cestino, `/settings/database/trash`).
- Il percorso può ripetere il nome della sezione: es. `views/settings/warehouse-setting/` (`WarehouseSetting`,
  `app-warehouse-setting`), indirizzo `/settings/warehouse-setting`.
- Cosa fa ogni pagina: vedi `docs/Pagine/`.

## Pannello del menu Impostazioni

- È largo quanto il menu del gestionale completamente aperto (9.375rem).
- Voci, spaziature e testo seguono il mockup della grafica: voci alte 2.25rem, 0.4375rem tra una voce e l'altra,
  0.5625rem sopra la prima, testo da 0.6875rem con 0.75rem di margine.
- Ogni voce sta su una riga e le 15 pagine stanno in una schermata da 1280×720.
- Il pannello non è allineato riga per riga con il menu del gestionale.
- Tra il menu del gestionale e il pannello c'è l'ombra dell'header proiettata a destra
  (`0.375rem 0 1.25rem rgb(18 45 87 / 18%)`), che il menu getta su ciò che ha accanto, pagina o pannello.
- Dove il menu è la barra in basso (schermi touch e finestre strette) l'ombra non c'è e il pannello finisce sopra la barra (sottrae
  `--layout-bottom-bar-height`).
- La voce della pagina aperta e, dove c'è un mouse, quella sotto il puntatore hanno lo sfondo grigio del tema
  (`--color__tertiary__theme`).
- Sotto i 64rem (tablet e telefono) il pannello è una striscia sopra la pagina che scorre in orizzontale; ogni testo è
  centrato nello spazio riservato alla sua traduzione più lunga, come le etichette della barra in basso.
