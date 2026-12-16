# Configurazione

Rotta `/configuration` · vista `views/configuration/` (`Configuration`, `app-configuration`). Si apre con il bottone
circolare "Configurazione" dell'header, a sinistra dell'ingranaggio.

## Struttura

- La pagina legge la mappa, mette lo sfondo e fa scorrere il reticolo. I suoi componenti sono in
  `components/management/configuration/`:
  - `app-configuration-grid` (`ConfigurationGrid`): il reticolo, con `[settings]`, `[spots]`, `[beachElements]`,
    `[disabled]`, le caselle scelte `[(selectedCells)]`, le prenotazioni da mostrare `[bookings]` e l'aspetto
    della mappa di riferimento `[isBookingMap]` (solo la pagina Mappa, dove la manina c'è sulle postazioni anche con
    `[disabled]`), il menu delle postazioni libere `[spotMenu]` con le sue icone `[spotMenuIcons]` (solo la pagina
    Mappa), `(bookingChosen)`, che al clic su una postazione prenotata manda il suo riquadro con la prenotazione e la
    riga (`idReservation`, `idLine` di `SpotBooking`) e l'icona della postazione (`ChosenSpotBooking`, solo la pagina
    Mappa), `(freeSpotChosen)` al clic su una postazione del menu delle libere (solo la pagina Mappa), il menu delle
    postazioni prenotate `[bookedSpotMenu]` con le sue icone `[bookedSpotMenuIcons]` e la voce scelta
    `(bookedSpotActionChosen)` (solo la pagina Mappa) e `[showsUmbrellaSlots]`, che mostra gli ombrelloni come slot
    (questa pagina e il popup "Vedi postazioni" di Prenotazioni online);
  - `app-configuration-panel` (`ConfigurationPanel`): il pannello laterale delle caselle scelte;
  - `app-configuration-article-tab` (`ConfigurationArticleTab`): la tab "Seleziona l'articolo" del pannello;
  - `app-configuration-beach-element-tab` (`ConfigurationBeachElementTab`): la tab "Seleziona elemento spiaggia";
  - `beach-element-icon.ts`: immagine (`beachElementIconOf`) e nome (`beachElementNameOf`) di un elemento spiaggia,
    usati da tab, pannello e reticolo;
  - `map-background.ts`: lo sfondo scelto in Configura mappa (`mapBackgroundNameOf`, `mapBackgroundImageOf`).
- Il reticolo e lo sfondo servono anche al popup "Vedi postazioni" di Prenotazioni online (vedi
  `prenotazioni-online.md`) e alla pagina Mappa (vedi `mappa.md`).
- Testi `management.configuration.*`.

## Permessi

- Lettura con `catalog.read`, il permesso di `GET /api/catalog/map`: senza, il bottone dell'header non c'è e la rotta
  porta alla mappa (`permissionGuard`). Vedi "Permessi" in `routing-e-autenticazione.md`.
- L'elenco degli articoli del pannello (`GET /api/catalog/inventory-articles`) vuole invece `inventory.read`: chi non
  ce l'ha vede nella tab il messaggio di `auth.forbidden`, senza Riprova.
- Modifica del pannello vuole `catalog.settings`, il permesso con cui il backend mette gli articoli sulla mappa
  (`POST /api/catalog/map/spots`): senza, il pannello si apre e si legge ma Modifica è spento.

## Caricamento

- All'apertura la pagina fa una sola chiamata, `MapService.layout` (`GET /api/catalog/map`, in un effetto con
  `DATA_RELOAD`), che risponde con tutta la mappa (`MapLayout`): delle impostazioni (`settings`, come
  `GET /api/catalog/map/settings`) usa file (`rows`), postazioni per fila (`columns`), inclinazione (`tiltDegrees`),
  sfondo (`background`) e icone (`icons`), cioè quello che si sceglie in Configura mappa, e in più le postazioni già
  messe sulla mappa (`spots`, `MapSpot`, ognuna con la sua `version`) e gli elementi spiaggia che usano
  (`beachElements`). La rilegge dopo ogni salvataggio riuscito del pannello.
- Durante la lettura al centro della pagina c'è lo spinner. Se fallisce compare `app-read-error-popup` con Riprova
  (senza Riprova per 403 e 404).
- In locale risponde il mock `mapLayoutMock` (`services/mocks/catalog/map.mock.ts`), con le impostazioni di
  Configura mappa (inclinazione 0°) e due postazioni inventate, più quelle salvate dal pannello.

## Reticolo

- Una casella per ogni postazione di ogni fila, quadrata e di misura fissa (3.125rem, `--map-cell-width` e
  `--map-cell-height`; con `[isBookingMap]` della pagina Mappa 3.75rem × 4.25rem, senza linee e con icone più
  grandi): il reticolo è grande quanto file e postazioni, non quanto la pagina. Con 0 file o 0 postazioni non c'è reticolo.
  `[zoom]` (1 se non si passa, solo la pagina Mappa lo cambia) lo disegna più grande tutto insieme.
- Le caselle hanno i bordi visibili: linee nere di 1px (`--color__black`) fra una casella e l'altra e intorno al
  reticolo (ogni casella disegna il bordo destro e quello in basso, il reticolo il primo in alto e a sinistra); dentro
  si vede lo sfondo.
- Ogni casella è un elemento (`configuration__grid__cell`, in una griglia CSS di `columns` colonne); una casella vuota
  è tutta un bottone (`configuration__grid__free`, un `button`, quindi si usa anche da tastiera). Sulla casella il
  puntatore diventa la manina e la casella si copre di un grigio leggero; solo dove c'è un mouse (`hover: hover`), perché sugli schermi touch il colore resterebbe
  dopo il tocco.
- Una casella con una postazione mostra l'icona della postazione (`configuration__grid__spot`,
  anche lui un `button`, icona di 2rem) e sotto il suo numero/nome (`label`, 0.75rem, nel colore del tema; uno più largo della casella
  finisce con "…", quello intero è nel pannello), nella casella in alto a sinistra; le altre caselle che la postazione copre (`rowSpan`,
  `columnSpan`) restano vuote e non si scelgono. L'icona si comporta come una casella vuota: manina, grigio sulla
  casella e clic che la sceglie.
- L'ombrellone ha tre stati: slot, libero e occupato. In questa pagina e in "Vedi postazioni" di Prenotazioni online
  l'ombrellone e l'area ombrelloni mostrano lo slot, il posto dove sta l'ombrellone (`MapConfiguration_UmbrellaSlot.svg`, uguale per tutti); libero e occupato si
  vedono nella pagina Mappa, dove l'occupato è il riquadro della prenotazione o, con le prenotazioni nascoste
  dall'occhio, l'icona "occupata" scelta in Configura mappa (vedi `mappa.md`).
- Per gli altri articoli l'icona è quella "libera" scelta in Configura mappa (`settings.icons`): per gli articoli
  personalizzati (`custom_articleN` → `customArticles` con `variant` N, una di
  `MapMixedSpotIcon`); i codici sono l'enum `MapIconSpotType` (`entities/enums/`), con i valori del backend. Gli altri
  articoli non hanno un'icona nel backend e, come un nome che il frontend non conosce o che manca, mostrano per ora
  `MapConfiguration_MixedSpot1.svg`. Il nome delle icone il backend non lo manda ancora (chiesto in Configura mappa -
  Frontend requests.md, sezione 3): fino ad allora con il backend vero ogni postazione che non è un ombrellone ha
  MixedSpot1.
- Un'area (e il Ticket) riempie la sua casella con quattro icone piccole del suo articolo, in due righe da due, nello
  spazio di un'icona, con il numero/nome sotto (`configuration__grid__spot__area`). La mappa riconosce un'area da
  `isArea` della postazione, chiesto al backend (sezione 7 delle richieste); finché non c'è, da `areaSeatCount`, che il
  backend di oggi tiene solo per le aree (`Module.Catalog/Domain/Entities/MapSpot.cs:51-57` e `89-93`): fino ad allora
  un'area senza "Max" compare come un articolo normale. Le icone di area
  lettini, area cabine, area parcheggi e Ticket non ci sono ancora: finché mancano sono quattro MixedSpot1. Il Ticket
  diventa un'area quando il backend fa la sezione 2 delle richieste: prima ha un'icona sola.
- Il clic su una casella vuota o su un'icona sceglie la sua casella (`selectedCells`, gli indici fila per fila dall'alto a
  sinistra): resta grigia e si apre il pannello laterale, per una postazione con i suoi dati (`selectedSpot`, la
  postazione con la casella in alto a sinistra uguale a quella scelta, solo se la casella scelta è una). Quando il
  pannello si chiude le caselle tornano normali.
- Le caselle vuote si scelgono insieme: con il pannello aperto il clic su un'altra casella vuota la aggiunge, un
  secondo clic la toglie, ma l'ultima resta (il pannello si chiude con X o Annulla, che chiedono prima di perdere quello
  che si è scritto). Una casella con una postazione si sceglie solo da sola: mentre ci sono caselle vuote scelte le
  icone non si scelgono, e mentre è scelta una postazione non si sceglie nient'altro. Il reticolo è spento
  (`disabled`) mentre la mappa si rilegge, anche dopo un salvataggio, e mentre le caselle scelte devono restare come
  sono (`keepsCells` del pannello): durante il salvataggio.
  Quello che non si può scegliere è un bottone spento (`disabled`): niente manina né grigio sotto il mouse.
- La fila 1 è in alto (lato mare) e la colonna 1 a sinistra in tutte le lingue (`direction: ltr`).
- Il reticolo è ruotato di `tiltDegrees` gradi attorno al suo centro.
- È sempre al centro della pagina. Se è più grande, scorre in verticale e in orizzontale dentro
  `configuration__viewport`: il riquadro `configuration__grid__frame` ha la misura del reticolo ruotato (`cos` e
  `sin` dell'inclinazione) e i margini `auto` lo centrano finché ci sta.
- Con il pannello aperto il pannello non copre mai la mappa: `configuration__viewport` finisce dove inizia il
  pannello (margine sul suo lato grande quanto lo spazio che occupa (`--configuration-panel-width`, `max(25vw, 30rem)` da `PANEL_WIDTH_PERCENT` e
  `PANEL_MIN_WIDTH_REM` del pannello) e la mappa si centra nel resto, scorrendo lì se non ci sta, mai sotto il pannello
  (non si rimpicciolisce). Dove il pannello è un popup (`breakpoints.$side-panel-popup`, come `SIDE_PANEL_POPUP`
  di `side-panel-config.ts`) lo spazio non si tiene.
- La pagina occupa lo spazio fra l'header e il fondo dello schermo (o la barra del menu in basso, dove c'è):
  header, menu e sfondo restano fermi, scorre solo il reticolo.

## Sfondo

- Lo sfondo copre tutta la pagina (`cover`, allineato in alto), fermo mentre il reticolo scorre.
- Gli sfondi del frontend (1256 × 614 pixel) hanno il mare nelle prime 20 righe: con loro (`configuration__with__sea`)
  la zona che scorre parte sotto il mare, così il reticolo non lo copre mai, anche su un telefono in orizzontale.
  L'altezza del mare si calcola con le unità del contenitore (`cqw`, `cqh`): l'immagine è alta quanto la pagina o,
  se di più, quanto la sua altezza alla larghezza della pagina. Uno sfondo caricato non ha una zona riservata.
- Uno sfondo del frontend si riconosce dal nome (`background.name`, uno di `MapBackgroundImage`) e usa la sua immagine
  `assets/images/MapConfiguration_<nome>.png`; un nome sconosciuto non mostra nessuno sfondo. Lo sfondo caricato
  (`isCustom`) usa `background.url`, solo se è https o del nostro dominio (`fileLinkOf`).
- Senza sfondo la pagina è bianca.

## Pannello laterale

- `app-side-panel` largo un quarto della pagina (`widthPercent` 25) ma mai meno di 30rem (`minWidthRem`), perché le
  due tab ci stiano in tutte le lingue anche accanto alla barra di scorrimento dell'elenco: a 1280px è il 37,5%, da
  1920px in su un quarto. Entra da destra (da
  sinistra in arabo) e non vela la pagina (`[hasBackdrop]="false"`): la mappa resta cliccabile per scegliere altre
  caselle. Sugli schermi piccoli è un popup al centro, con il velo, come gli altri pannelli: lì
  la mappa è coperta e si sceglie una casella alla volta.
- Le due tab (`app-tab-group`), "Seleziona l'articolo" e "Seleziona elemento spiaggia", occupano metà
  della barra ciascuna (`widthPercent` 50); i loro nomi sono un po' più piccoli del solito (`--tab-group-text-size`
  0.75rem) perché ci stiano in tutte le lingue.
- Titolo "Configurazione" e X. Si apre **solo da guardare**: caselle, campi e tendina sono spenti e in fondo c'è solo
  Modifica, su tutte e due le colonne dei bottoni (`appSidePanelButtons`). Modifica è spento senza `catalog.settings` e
  finché l'elenco degli articoli non è stato letto.
- Modifica rende modificabili tutte le caselle, i campi e la tendina, e al suo posto compaiono Annulla e Salva. Annulla
  torna a com'era all'apertura e alla sola lettura.
- Su una casella vuota il pannello parte vuoto; su una casella con una postazione (`spot`) parte dai suoi dati letti
  con la mappa: articolo, numero/nome (`label`), fila, Max e convenzionate. Le modifiche si contano rispetto a questi
  valori.
- Il form è Signal Forms (`draftForm`) sul modello `FillMapCellsRequest` (`entities/configuration/`), con i nomi del
  corpo di `POST /api/catalog/map/spots`: `spotType`, `firstLabel`, `sectorId`, `areaSeatCount`, `isAgreementOnly`,
  `beachElementId`, `numbering`. In
  sola lettura è `readonly`. Salva si accende solo quando il form è valido:
  - un articolo scelto (`spotType`);
  - "Inserisci numero/nome postazione" scritto (`requiredText`: soli spazi non bastano), al massimo 32 caratteri;
  - una fila scelta (`sectorId`; per il backend è facoltativa, la pagina la vuole);
  - per un articolo con `isArea` vero, "Max" è facoltativo (vuoto: un'area senza numero massimo di posti); se è
    scritto, maggiore di 0 (`greaterThan`) e al massimo 32767 (`MAX_MAP_AREA_SEAT_COUNT`), come il backend.
- Gli errori compaiono sotto il campo appena lo si tocca (`invalidate.*`); quello di "Max" sotto tutta la riga
  dell'area, perché nel campo largo 4rem andrebbe a capo.
- Su caselle vuote Salva chiama `MapService.fillCells` (`POST /api/catalog/map/spots`, API del backend usata così
  com'è) con tutto il form e in `cells` le caselle scelte (`MapCell`, riga e colonna da 1: la pagina le ricava dagli
  indici del reticolo, `selectedMapCells`, e le passa al pannello con `cells`), una postazione per casella. Con più
  caselle il backend numera dal numero/nome scritto: un numero continua (5 → 5, 6, 7), un testo senza numero finale
  prende 1, 2, 3 (A → A1, A2, A3), un testo con un numero finale lo continua (A1 → A1, A2, A3, come fa il
  backend), fila per fila nell'ordine dei bottoni (`numbering`, sempre mandato; con una casella sola il
  numero/nome resta com'è). Un elemento spiaggia su più caselle è uno solo, grande quanto il rettangolo che
  formano (es. un bar su 2×2 caselle è un solo bar grande): le caselle devono formare un rettangolo (vedi la tab
  "Seleziona elemento spiaggia").
- Su una casella con una postazione Salva chiama `MapService.updateSpot` (`PUT /api/catalog/map/spots/{id}`) con tutto
  il modello `UpdateMapSpotRequest` (`spotType`, `label`, `sectorId`, `areaSeatCount`, `isAgreementOnly`,
  `beachElementId`), anche i campi non cambiati, e nell'header `If-Match` la `version` della postazione letta con la
  mappa; senza modifiche chiude il pannello senza chiamate. Con 409 `resource.version_conflict` (un altro utente l'ha
  cambiata nel frattempo) il pannello si chiude, la pagina rilegge la mappa e compare `app-version-conflict-popup`.
  `spotType` e `beachElementId` cambiano l'articolo (es. da ombrellone a tenda) o mettono un elemento spiaggia al
  suo posto. Con 409 `map.area_overbooked` (il Max di un'area sotto i posti già prenotati in un giorno da oggi in poi,
  con `args.day` e `args.seats`) il pannello resta aperto e chiede conferma (`app-confirm-popup`, "Area già
  prenotata"): "Salva" rimanda la stessa richiesta con `force=true` nella query (`MapService.updateSpot`) e le
  prenotazioni restano come sono, "Annulla" torna al pannello con le modifiche. Con un elemento scelto, o con Libero, gli errori di
  numero/nome, fila e Max vanno sotto le tab (`CHOICE_ONLY_HIDDEN_FIELDS`), perché quei campi sono vuoti o in sola
  lettura.
- Su una casella con una postazione il primo articolo dell'elenco è "Libero": sceglierlo toglie l'articolo, e
  numero/nome, fila e convenzionate restano in sola lettura e non si controllano. Salva apre la conferma "Libera
  casella" (`app-confirm-popup`, rossa) e "Libera" chiama `MapService.deleteSpot` (`DELETE
/api/catalog/map/spots/{id}`, API del backend usata così com'è); durante la chiamata la conferma mostra lo spinner,
  se riesce si chiudono conferma e pannello e la pagina rilegge la mappa, che mostra la casella vuota. Gli altri errori
  restano nella conferma.
- Durante la chiamata Salva mostra lo spinner, Annulla è spento e il pannello è bloccato (`isLoading`, campi
  `readonly`). Se riesce il pannello si chiude, la casella non è più evidenziata e la pagina rilegge la mappa
  (`saved`), che mostra l'icona della nuova postazione; la risposta (`MapSpot[]`) non si usa. Se fallisce resta aperto con i valori scritti: `map.label_taken` (numero/nome già usato) e gli errori su
  `firstLabel` sotto il campo del numero/nome, `catalog.sector_not_found` sotto la tendina, che si rilegge, gli errori
  su `areaSeatCount` sotto la riga dell'area; gli altri (errori su `cells`, `spotType`, `isAgreementOnly`) sotto le
  tab. Nella modifica il numero/nome si chiama `label`: i suoi errori
  vanno sotto lo stesso campo.
- `map.spot_not_found` (la postazione eliminata nel frattempo, nella modifica e in Libero), `map.cell_occupied` e
  `map.cell_outside_grid` (la mappa era cambiata nel frattempo): il pannello si chiude, la pagina rilegge la mappa e
  `app-alert-popup` mostra il messaggio.
- 409 `map.spot_booked` (la postazione ha prenotazioni da oggi in poi e il suo articolo cambia o diventa un elemento
  spiaggia): `app-alert-popup` mostra il messaggio e il pannello
  resta aperto con le scelte.
- In locale rispondono i mock `fillMapCellsMock`, `updateMapSpotMock` e `deleteMapSpotMock`
  (`services/mocks/catalog/map.mock.ts`), con i controlli del backend (`updateMapSpotMock` inventa 3 posti prenotati
  in ogni area, per l'avviso `map.area_overbooked`); le postazioni create, cambiate o tolte restano nel mock fino al
  ricaricamento.
- Annulla, la X ed Esc (e, solo nel popup degli schermi piccoli, il clic fuori), con qualcosa di scelto o scritto,
  chiedono prima se perderlo (popup delle modifiche non salvate). X ed Esc chiudono il pannello, che si riapre sulla
  prima tab e da guardare. Anche uscire dalla pagina (menu, header, link) chiede prima (`unsavedChangesGuard` sulla
  rotta).

## Tab "Seleziona l'articolo"

- Alla prima apertura il pannello legge l'elenco fisso degli articoli del magazzino,
  `WarehouseService.inventoryArticles` (`GET /api/catalog/inventory-articles`, `[{ code, mapPlaceable, isArea }]`), e lo
  tiene per le aperture successive: è uguale per tutti gli stabilimenti e non dipende dalla lingua.
- La tab mostra una casella (`app-checkbox`) per ogni articolo con `mapPlaceable` true, nell'ordine della risposta:
  frontend e backend restano così sempre allineati. Gli articoli solo di magazzino (Lettino maxi, Sdraio, Sedia regista,
  Gazebo) non ci sono.
- Gli articoli con `isArea` vero (le quattro aree e il Ticket, che il backend mette sulla mappa con un numero massimo
  di posti) stanno in un blocco sotto, ognuno con accanto "Max" e un campo numerico (`app-filled-number-field`, largo 4rem). Si scrive solo nel campo
  dell'area scelta, gli altri sono spenti (grigi); il valore è `areaSeatCount` del pannello e si svuota a ogni nuova
  scelta e alla chiusura. Un'area (e il Ticket) si comporta come gli altri articoli: si sceglie anche con più caselle
  e se ne crea una per casella, tutte con lo stesso "Max", con i numeri/nomi che seguono quello scritto come per gli
  articoli e l'ordine dei bottoni. Servono il numero/nome e la fila; "Max" è facoltativo e, se scritto, maggiore di
  0: vuoto vuol dire nessun limite di posti nelle prenotazioni (chiesto al backend nella sezione 7 delle richieste;
  oggi il backend lo vuole sempre). Si modifica e si libera come ogni postazione.
- Il nome è `management.configuration.panel.articles.<code>` (es. `sunbed_xl`, `custom_article1`); un codice senza
  traduzione, nuovo nel backend, si mostra così com'è.
- Durante la lettura nella tab c'è lo spinner. Se fallisce, al posto delle caselle compaiono il messaggio del `code` e
  Riprova, che rilegge; con 403 senza Riprova.
- Se ne sceglie uno alla volta: spuntarne uno toglie gli altri, rispuntarlo lo toglie. Le caselle si aggiornano subito
  a ogni scelta (`detectChanges`), così due clic ravvicinati non lasciano due caselle spuntate. Il pannello tiene il
  codice scelto (`spotType`) e lo riporta a com'era all'apertura quando si chiude.
- Sotto, due campi:
  - "Inserisci numero/nome postazione" (`app-filled-text-field`, `firstLabel`), per esempio A1: al massimo 32 caratteri
    (`MAX_MAP_SPOT_LABEL_LENGTH`, `entities/configuration/map-spot-limits.ts`), come il backend (`MapSpot.LabelMaxLength`);
  - "Scegli la fila/settore di appartenenza" (`app-filled-select`, `sectorId`, segnaposto "-"): le file dello
    stabilimento di `POST /api/catalog/sectors/sector-combobox`, lette dal pannello a ogni apertura con
    `DropdownList`, come le altre tendine. Se la lettura fallisce il messaggio compare sotto la tendina e aprirla la rilegge.
- Il pannello tiene anche nome e fila e li riporta a com'erano all'apertura quando si chiude.
- Sotto, "Scegli l'ordine orizzontale" con i bottoni "Da sinistra a destra" e "Da destra a sinistra", e "Scegli l'ordine
  verticale" con "Dal mare all'interno" e "Dall'interno al mare": `app-button` chiari e piccoli, due per riga, con le
  frecce `Configuration_ArrowRight/Left/Down/Up.svg`. Scelgono l'ordine dei numeri quando le caselle scelte sono più
  di una (`canOrder` del pannello: più caselle, senza Libero né un elemento spiaggia); altrimenti sono
  spenti e nessuno è segnato. Uno per riga è sempre scelto, con il bordo blu (`configuration__article__tab__order__chosen`,
  `--button-border-color` del bottone chiaro): predefiniti "Da sinistra a destra" e "Dal mare all'interno"; un clic sul
  bottone scelto non lo spegne. La scelta sta nel form, `numbering` (`MapNumbering`: `vertical` sempre false, cioè
  fila per fila, `leftToRight`, `seaToInland`), e torna ai predefiniti alla chiusura.
- In verticale (`orientation: portrait`, soprattutto sui telefoni) i testi dei bottoni non ci stanno: al loro posto ci
  sono due tendine (`app-filled-select`, senza icone), "Scegli l'ordine orizzontale" e "Scegli l'ordine verticale", con
  le stesse scelte (enum `HorizontalOrder` e `VerticalOrder` del tab, con i nomi delle traduzioni), legate allo stesso
  `numbering`: con una casella sola sono spente e mostrano "-", con più caselle mostrano l'ordine scelto.
- In fondo la casella "Riserva per strutture convenzionate" (`isAgreementOnly`, in grassetto) e sotto, allineata al suo
  testo, la nota "Gli articoli riservati alle strutture convenzionate non saranno prenotabili online su
  www.summerbooking.it". La casella non ha uno stato di sola lettura: in sola lettura è spenta (`disabled`).
- In locale risponde il mock `inventoryArticlesMock` (`services/mocks/warehouse/warehouse.mock.ts`).
- Il campo `isArea`, e il Ticket come area con il suo massimo, sono chiesti al backend in
  `shared documentation/Modifiche per il backend/Configurazione Mappa - Frontend requests.md`: finché non ci sono, con
  il backend vero un articolo senza `isArea` conta come singolo e nessuno va nel blocco delle aree.

## Tab "Seleziona elemento spiaggia"

- La prima volta che la tab si mostra il pannello legge gli elementi spiaggia del catalogo della piattaforma,
  `MapService.beachElements` (`GET /api/catalog/map/beach-elements`, `[{ id, code, name, iconUrl }]`, `MapBeachElement`),
  e li tiene per le aperture successive. Durante la lettura c'è lo spinner; se fallisce, il messaggio e Riprova (con
  403 senza Riprova).
- Ogni elemento è un riquadro (`app-configuration-beach-element-tab`, un `button`): l'immagine in un quadrato di 3.25rem
  con il bordo e sotto il nome; tanti per riga quanti ne stanno. Il nome è
  `management.configuration.panel.beach_elements.<code>` (7 lingue), oppure `name` del backend per un elemento senza
  `code` o con un `code` senza traduzione (`beachElementNameOf`, lo stesso nella domanda di Libero). L'immagine è l'icona del frontend per il `code` (`beachElementIconOf`,
  `components/management/configuration/beach-element-icon.ts`, codici nell'enum `MapBeachElementCode`): sette svg
  `assets/images/Configuration_<Nome>.svg` (Walkway1, Walkway2, Walkway3, Lawn, Shower, Lifeguard, Plant), disegnati
  in vettoriale. Gli elementi senza icona del frontend usano `iconUrl` del backend (solo se
  https o del nostro dominio); un elemento senza nessuna immagine non si mostra (oggi Bar, Ingresso e Torretta). Con
  il backend di oggi, senza `code` (sezione 4 delle richieste) e senza icone caricate dal systemadmin, nessun elemento
  ha un'immagine e la tab è vuota.
- Se ne sceglie uno alla volta, solo dopo Modifica: il riquadro scelto ha il bordo e il nome blu, un secondo clic lo
  toglie. Prima di Modifica i riquadri sono spenti e grigi (bordo e nome grigi, sfondo grigio chiaro, immagine in
  bianco e nero), come gli altri campi bloccati. Sceglierlo mette `spotType` `beach_element` (`BEACH_ELEMENT_SPOT_TYPE`)
  e `beachElementId` nel form, toglie l'articolo, il Max e Libero e svuota numero/nome e fila; scegliere un articolo o
  Libero toglie l'elemento. Togliere l'elemento, o Libero, rimette quello che avevano svuotato (articolo con il suo
  Max, numero/nome e fila com'erano prima); un articolo scelto al loro posto resta, con il Max vuoto. Con un elemento numero/nome, fila e convenzionate non sono obbligatori: restano in sola
  lettura e non si controllano, e Salva si accende appena c'è l'elemento, se le caselle scelte formano un
  rettangolo.
- Sulle caselle vuote scelte Salva manda `POST /api/catalog/map/spots` con tutto il form (`spotType` `beach_element`,
  `beachElementId`, tutte le caselle in `cells`): il backend crea un solo elemento che le copre tutte (`rowSpan` e
  `columnSpan`), che poi si cambia o si libera tutto insieme. Le caselle devono formare un rettangolo: il pannello lo
  controlla prima di chiamare il backend (`isRectangle`; altrimenti Salva è spento e sotto le tab compare
  `invalidate.configuration.selection_not_rectangular`, anche aggiungendo o togliendo caselle dopo la scelta), e il
  backend risponde comunque 422 `map.selection_not_rectangular`, mostrato sotto le tab.
  `map.beach_element_not_found` toglie la scelta, rilegge gli elementi e mostra il messaggio sotto le tab.
- Su una casella occupata scegliere un elemento vuol dire che al posto dell'articolo ci sarà quell'elemento (es. una
  passerella): Salva manda `PUT /api/catalog/map/spots/{id}` con tutto il modello, `spotType` `beach_element` e
  `beachElementId` (numero/nome e fila vuoti, convenzionate com'era: il backend li ignora). Un elemento già sulla
  mappa apre il pannello su questa tab, con il suo riquadro scelto: si cambia con un altro elemento, si toglie con
  Libero (nella prima tab) o, se copre una sola casella, torna un articolo (con numero/nome e fila da scegliere). Su un
  elemento che copre più caselle gli articoli della prima tab sono spenti e resta solo Libero (`canChooseArticle`),
  perché un articolo occupa una casella sola; il backend lo rifiuta comunque con `map.spot_spans_cells`, mostrato sotto
  le tab. Sulla mappa ha la stessa immagine (dall'elemento in `beachElements` di `GET /api/catalog/map`, per `beachElementId`; senza immagine
  `MapConfiguration_MixedSpot1.svg`), intera anche se non è quadrata (`object-fit: contain`), e nessun nome sotto.
- Il campo `code` è chiesto al backend in `shared documentation/Modifiche per il backend/Configurazione Mappa - Frontend
requests.md` (sezione 4). In locale risponde il mock `beachElementsMock` (`services/mocks/catalog/map.mock.ts`), con i
  dieci elementi del backend e i loro `code`.
