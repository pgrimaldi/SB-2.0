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

- L'utente collegato è `GET /api/identity/me` (`Me`, `entities/account/me.ts`): `MeBehaviour` (`behaviours/auth/`) lo
  legge quando si apre la sessione, di nuovo quando cambia la lingua (il nome del piano è tradotto) e lo tiene solo in
  memoria. Lo usano i permessi e il popup Account (`docs/Pagine/account.md`), senza altre chiamate; dopo "Salva" del
  popup tiene la risposta di `PUT /api/identity/me` al posto della lettura.
- I permessi dell'utente sono `permissions` di quella lettura (codici del backend nell'enum `Permission`,
  `entities/auth/permission.ts`), presi da `PermissionBehaviour` (`behaviours/auth/`). Finché non sono letti, o se la
  lettura fallisce, è tutto permesso: decide comunque il backend, che risponde 403.
- Menu: una pagina si vede solo con il suo permesso di lettura. Nelle Impostazioni è `readPermission` della voce di
  `SETTINGS_PAGES` (senza, la leggono tutti), nella sezione Prenotazioni `readPermission` della voce di
  `BOOKINGS_PAGES`; Magazzino vuole `inventory.read`, Configurazione (bottone dell'header) `catalog.read`. Mappa
  (`/beachmap`, prima voce del menu) si vede sempre: è la pagina dove si arriva dopo l'accesso. Per ora si vede sempre
  anche la voce Prenotazioni del menu, perché le sue pagine vuote le leggono tutti.
- Indirizzi: `permissionGuard(permesso)` aspetta i permessi e, senza quello chiesto, porta alla mappa;
  `settingsPageGuard(permesso)` porta alla prima pagina delle Impostazioni che l'utente può leggere. Le route delle
  Impostazioni ce l'hanno da `readPermission`, le `subPages` lo mettono da sé (Log: `audit.read`, Cestino:
  `bookings.delete`). `bookingsPageGuard(permesso)` fa lo stesso nella sezione Prenotazioni.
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
- Il titolo della scheda del browser è "Summer Booking" in tutto il gestionale: lo scrive `Layout` quando si apre,
  perché la home dell'hub e la pagina non trovata scrivono il loro.
- Menu: sui computer (mouse o trackpad) è sempre la colonna di icone a sinistra, qualunque sia la risoluzione o il
  ridimensionamento dello schermo, con la finestra larga almeno 768px; la colonna c'è anche sugli schermi touch in
  orizzontale larghi almeno 1280px (1280×720 compreso). Sugli altri schermi touch (tablet e smartphone in verticale o
  più stretti) e nelle finestre più strette è la barra in basso con icona e nome di ogni pagina, alta 4.5rem. Sugli
  smartphone in verticale (sotto i 768px) la barra è più bassa, 3.25rem, con i nomi di 0.6875rem più vicini
  all'icona, per lasciare più spazio alla pagina. Regole: `$menu-column`, `$menu-bar` e `$phone-portrait` in
  `styles/_breakpoints.scss`; l'altezza della barra arriva alle pagine in `--layout-bottom-bar-height`.
- Voci del menu: icona e nome si ingrandiscono sotto il mouse (o con il focus da tastiera) e tornano normali quando il
  mouse va altrove; la voce della pagina aperta ha lo sfondo grigio chiaro (`--color__tertiary__theme`).
- Ogni nuova pagina del gestionale va aggiunta tra i figli di questa route. La funzione CloudFront serve già tutte le
  pagine riservate e non va toccata: vedi "Regola SPA di CloudFront" in `git-e-deploy.md`.

## Header del gestionale

- Proporzioni del mockup a 1920px, un po' più piccole (scelta dell'utente): header alto 3.75rem, logo di 8rem, azioni
  di 1.75rem distanziate a destra. Nelle finestre più strette si stringe prima la ricerca, poi gli spazi; sulla Mappa
  fra la ricerca e le azioni resta sempre almeno il 4% della larghezza della finestra. Sotto 64rem (sulla Mappa sotto
  80rem) i filtri vanno su una seconda riga sotto il logo.
- L'altezza vera dell'header (una riga o più) la misura il layout e arriva alle pagine in `--layout-header-height`:
  la usano le pagine alte quanto lo schermo (Mappa, Configurazione) e i menu che restano sotto l'header (menu del
  gestionale, pannello delle Impostazioni), mai un'altezza scritta a mano.
- Solo sulla Mappa, dopo il logo, nell'ordine del mockup: le date dal-al (`app-datepicker`), il bottone "Oggi" / "Non
  oggi", la tendina della parte della giornata e la ricerca. Comandano il giorno della Mappa (`day` e `period` di
  `ManagementFiltersBehaviour`; vedi `docs/Pagine/mappa.md`); dal e al sono tutte e due `day`, quindi si muovono
  insieme finché il backend non accetta un intervallo.
- In tutte le pagine c'è la ricerca, larga fino a 26rem (testo "Cerca...": vedi `tabelle.md`); senza gli altri
  filtri sta al centro fra logo e azioni.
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
  `settings`. `/settings` (l'ingranaggio) apre la prima, o la prima che l'utente può leggere (`settingsPageGuard`).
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
- Dove il menu è la barra in basso (schermi touch in verticale o sotto i 1280px, finestre strette) l'ombra non c'è e il
  pannello finisce sopra la barra (sottrae `--layout-bottom-bar-height`).
- La voce della pagina aperta e, dove c'è un mouse, quella sotto il puntatore hanno lo sfondo grigio del tema
  (`--color__tertiary__theme`).
- Sotto i 64rem (tablet e telefono) il pannello è una striscia sopra la pagina che scorre in orizzontale; ogni testo è
  centrato nello spazio riservato alla sua traduzione più lunga, come le etichette della barra in basso.
- Quando si apre una pagina, anche dopo un aggiornamento, il pannello scorre da solo fino a portare la sua voce al
  centro (`isActiveChange` di `routerLinkActive`). Lo rifà quando cambia la sua larghezza, es. girando il tablet.

## Sezione Prenotazioni

- Voce "Prenotazioni" del menu del gestionale, fra Mappa e Magazzino (`management.menu.bookings`), con l'icona
  `GeneralIcon_Calendar.svg`.
- È fatta come la sezione Impostazioni, con una copia dei suoi pezzi: la route `bookings` carica
  `views/bookings/bookings.ts` (`Bookings`), a sinistra il pannello `app-bookings-menu`
  (`components/management/bookings/bookings-menu/`, copia di `app-settings-menu` con lo stesso comportamento, anche la
  striscia sotto i 64rem), accanto la pagina scelta nel suo `<router-outlet />`. Il pannello è largo 10.5rem, un po'
  più di quello delle Impostazioni, perché ogni voce stia su una riga in tutte le lingue.
- L'elenco delle pagine è `BOOKINGS_PAGES` in `views/bookings/bookings-pages.ts` (percorso sotto `/bookings` e chiave
  `management.bookings.menu.*`), da cui vengono le voci del pannello e le route figlie: Prenotazioni (`reservations`),
  Transazioni (`transactions`), Richieste di pagamento (`payment-requests`), Prenotazioni online
  (`online-reservations`), Prenotazioni online servizi (`online-service-reservations`), Sharing creati (`sharing`),
  Ingressi (`entrances`), Scadenziario (`payment-schedule`) e Gruppi (`groups`). `/bookings` apre la prima.
- Ogni pagina sta in `views/bookings/<pagina>/` e ha in `BOOKINGS_PAGES` il suo `loadComponent` e il suo
  `readPermission`. È fatta Prenotazioni (`reservations`, `bookings.list`, `docs/Pagine/prenotazioni.md`); le altre
  sono vuote (nessun `loadComponent`) e senza permesso finché non arriva il loro mockup.
- Una pagina può avere pagine figlie senza voce nel pannello (`subPages` della voce, come in `SETTINGS_PAGES`):
  `app.routes.ts` le aggiunge accanto a lei con `unsavedChangesGuard`. Prenotazioni ha il dettaglio della prenotazione,
  `reservations/:idReservation` (`RESERVATION_ID_PARAM`, `bookings.read`, `docs/Pagine/dettaglio-prenotazione.md`):
  chi lo apre usa `reservationDetailUrl(id)` e mette la provenienza nello `state` della navigazione
  (`RESERVATION_ORIGIN_STATE`, enum `ReservationDetailOrigin`), mai nell'indirizzo.
- Allo stesso modo una pagina aperta da più punti dell'app torna da chi l'ha aperta: il Cestino della pagina Database
  (`DATABASE_TRASH_URL`) riceve `TRASH_ORIGIN_STATE` (enum `TrashOrigin`) da Database e da "Vai al cestino" di
  Prenotazioni; senza stato vale la pagina a cui appartiene.
