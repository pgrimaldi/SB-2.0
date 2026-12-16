# Configura mappa

Rotta `/settings/map-configuration` · vista `views/settings/map-configuration/` (`MapConfiguration`,
`app-map-configuration`).

## Struttura

- Riquadri bianchi (`settings-panel`) larghi come Stagioni, uno per sezione, ognuno con il suo Modifica che
  diventa Annulla e Salva:
  - "Imposta sfondo" (`app-map-background-panel`);
  - "Imposta reticolo" (`app-map-grid-panel`).
- I due pannelli sono in `components/management/settings/map-configuration/`.
- Le API che il backend deve ancora creare o cambiare sono in
  `shared documentation/Modifiche per il backend/impostazioni/Configura mappa - Frontend requests.md`; in locale
  rispondono i mock (`services/mocks/catalog/map.mock.ts`).
- In fondo alla pagina, fuori dai riquadri e allineato alla fine, il bottone rosso "Reimposta mappa".
- Testi `management.settings.map_configuration.*`.

## Permessi

- Lettura con `catalog.read`. Senza `catalog.settings` sono spenti Modifica dei due pannelli e "Reimposta mappa". Vedi
  "Permessi" in `routing-e-autenticazione.md`.

## Caricamento

- All'apertura la pagina fa una sola chiamata, `MapService.settings` (`GET /api/catalog/map/settings`, in un effetto
  con `DATA_RELOAD`), e passa la risposta (`MapSettings`) ai due riquadri con `[settings]` e l'eventuale errore con
  `[loadError]`.
- La risposta porta una versione per ognuno dei due salvataggi: `backgroundVersion` per Imposta sfondo e
  `configurationVersion` per Imposta reticolo (vedi "Controllo di versione").
- Finché la risposta manca Modifica è spento. Se la chiamata fallisce Modifica resta spento e il messaggio compare
  sopra i bottoni di entrambi i riquadri.
- Imposta sfondo sceglie la casella che ha il nome `background.name` (con un nome sconosciuto nessuna casella) o,
  con `isCustom`, mostra lo sfondo caricato. Come la tab Media di Informazioni stabilimento, `background.url` va
  nell'anteprima solo se è https o del nostro dominio (`fileLinkOf`); con un link non sicuro o assente lo sfondo
  caricato c'è lo stesso, senza anteprima (nell'area l'icona `GeneralIcon_Images.svg` al posto del testo), e si può
  cancellare. L'`url` di uno sfondo o di un'icona scelti con un nome serve al sito pubblico: la pagina non lo usa.
- Imposta reticolo riempie i tre campi da `rows`, `columns` e `tiltDegrees` e i bottoni delle icone con i nomi
  ricevuti. `rows` o `columns` 0 vuol dire reticolo non ancora impostato (una mappa nuova del backend parte da 0 × 0):
  il campo resta vuoto da riempire, senza valori inventati. Le icone degli articoli sono abbinate per
  `variant`, non per ordine.

## Icone sconosciute e X di svuotamento

- Un nome d'icona che quel bottone non offre (fuori da `choicesOf`) mostra nel bottone la X rossa
  `GeneralIcon_CloseRed.svg` e sotto "Icona non esistente" (`invalidate.unknown_icon`), anche in sola lettura.
  Salva resta spento finché non la si svuota o se ne sceglie un'altra.
- Lo stesso vale per un'icona che il backend dà come scelta ma senza un nome del frontend (`name` null con `isDefault`
  falso, per esempio una mappa configurata prima dei nomi): così Salva non manda mai `null` sopra un'icona che
  l'utente non ha visto. `name` null con `isDefault` vero vuol dire nessuna icona scelta: bottone vuoto.
- Ogni bottone con un'icona (anche sconosciuta) ha in alto a destra una piccola X rossa (`app-icon-button` con
  `GeneralIcon_CloseRed.svg`, cerchio bianco da 1.25rem con ombra, sopra l'angolo del bottone).
- La X svuota subito l'icona (`null`, conta come modifica, Annulla chiede); compare solo in Modifica ed è spenta
  durante il salvataggio.

## Imposta sfondo (`app-map-background-panel`)

- Titolo con l'icona `MapConfiguration_Palette.svg`.
- "Sfondo mappa": 4 caselle, una sola scelta (bordo blu e spunta `MapConfiguration_Chosen.svg`), una riga anche sul
  telefono.
  - Le prime due mostrano in piccolo `MapConfiguration_BackgroundBeach.png` (sabbia rosa disegnata) e
    `MapConfiguration_BackgroundBoardwalk.webp` (sabbia vera; il nome è quello del contratto con il backend); le altre
    due sono vuote, in attesa delle immagini, e non si possono scegliere.
  - Il percorso di ogni sfondo lo dà `mapBackgroundUrl` (`components/management/configuration/map-background.ts`):
    WebP per `BackgroundBoardwalk`, PNG per l'altro.
  - Al passaggio del mouse (non sul tocco) aprono sotto la casella un'anteprima grande come una finestrella
    (40rem, cornice bianca con bordo scuro sottile, overlay CDK `cdkConnectedOverlay` che resta dentro lo schermo),
    anche in sola lettura.
- "Sfondo personalizzato": `app-file-drop-zone` (png, jpeg e webp come il backend: `IMAGE_UPLOAD_TYPES` di
  `entities/shared/image-upload-types.ts`, la stessa lista della tab Media di Informazioni stabilimento) e
  l'anteprima dell'immagine scelta.
- L'immagine scelta in Modifica parte subito, senza Salva, con `MapService.uploadBackground`
  (`POST /api/catalog/map/background`, multipart con il campo `file`).
  - L'anteprima usa subito l'immagine già nel browser, senza riscaricarla, con `app-spinner` sopra e la sezione
    bloccata.
  - Se riesce la sezione torna da sola in sola lettura come dopo Salva; se fallisce resta in Modifica con
    l'anteprima di prima e il messaggio del codice d'errore sotto il riquadro (`map.invalid_image`).
  - Un file oltre 5 MB (`MAX_IMAGE_UPLOAD_MEGABYTES`, lo stesso limite di tutte le immagini) non parte: sotto il
    riquadro "Il file supera i 5 MB" (`invalidate.max_file_size`).
  - Un file vuoto o di un tipo non ammesso (trascinato, o scelto con "Tutti i file" della finestra del sistema) non
    parte (`isUploadable`): sotto il riquadro il messaggio di `map.invalid_image`, come lo darebbe il backend.
    `app-file-drop-zone` non scarta nessun file: il controllo lo fa la pagina.
- Con uno sfondo caricato, anche senza anteprima, in alto a destra (a sinistra in arabo) il cestino rosso in un
  cerchio bianco (`app-icon-button` con `MapConfiguration_DeleteRed.svg`). Funziona solo in Modifica: in sola lettura
  e durante le chiamate è spento e non fa nulla.
- Il cestino chiede prima conferma con `app-confirm-popup` rosso (X `GeneralIcon_Close.svg`, testi
  `management.settings.map_configuration.background.delete.*`: "Elimina sfondo", "Vuoi davvero eliminare lo sfondo
  personalizzato?", Annulla, Elimina). Solo con Elimina chiama `MapService.removeBackground`
  (`DELETE /api/catalog/map/background`), senza Salva; la sezione torna in sola lettura.
- Scegliere una casella toglie l'immagine caricata e viceversa (come il backend, dove lo sfondo del catalogo scarta
  quello caricato).
- In sola lettura caselle e caricamento sono spenti. Annulla con modifiche chiede conferma.
- Salva chiama `MapService.updateBackground` (`PUT /api/catalog/map/update-background`, corpo `{ backgroundName }`
  con il nome dell'enum `MapBackgroundImage`, 204) solo se la casella scelta è cambiata, altrimenti chiude la
  Modifica senza chiamate. Spinner sul bottone, sezione bloccata, errore sopra i bottoni.

## Imposta reticolo (`app-map-grid-panel`)

- Titolo con l'icona `MapConfiguration_Grid.svg`. Signal Forms su `MapGrid`
  (`entities/settings/map-configuration/map-grid.ts`).
- Tre `app-filled-number-field` affiancati (uno sotto l'altro sul telefono), tutti interi (`isDecimal` non
  impostato) e obbligatori, con l'asterisco rosso dopo l'etichetta (`[isMandatory]="true"`):
  - Numero di file (`rowQuantity`, da 1 a 50);
  - Numero massimo articoli per fila (`maxRowItemQuantity`, da 1 a 80);
  - Inclinazione mappa (`tiltDegrees`, da -45 a 45 gradi; icona dell'angolo `MapConfiguration_Tilt.svg` dentro il
    campo, quarta posizione di `pathIcon` di `app-filled-number-field`; con `isSigned` accetta il segno meno).
- Valori iniziali `DEFAULT_MAP_GRID`: file e articoli per fila vuoti, 0 gradi. Errori sotto i campi, Salva spento
  finché c'è un errore.
- Sotto, la riga con "Icone elementi" (stesso aspetto delle etichette dei campi, allineata al bordo delle righe;
  sul telefono da sola sopra Libero e Occupato) e le intestazioni Libero e Occupato.
- Poi le righe bordate Ombrellone e Articolo personalizzato 1-8, con i bottoni "Seleziona icona" per Libero e
  Occupato (sul telefono il nome sopra e i due bottoni sotto), spenti in sola lettura.
- Un errore del backend su `umbrellaIcons` compare sotto la riga Ombrellone, uno su `customArticleIcons` sotto le
  righe degli articoli personalizzati (`management.settings.map_configuration.grid.icons.invalid.*`); Salva resta
  spento finché non si sceglie un'altra icona della riga.

### Scelta delle icone

- In Modifica i bottoni aprono il popup condiviso `app-icon-picker-popup`: titolo "Seleziona icona", sotto es.
  "Ombrellone · Libero", griglia di caselle quadrate, l'icona scelta segnata; un clic sceglie e chiude.
- Ombrellone Libero: gli ombrelloni (`MapUmbrellaIcon`, `MapConfiguration_Umbrella1…2.svg`).
- Ombrellone Occupato: solo l'ombrellone bianco occupato (`OCCUPIED_UMBRELLA_ICONS` di
  `entities/settings/map-configuration/map-grid.ts`: `MixedSpot1`), perché gli ombrelloni sono verdi.
- Articoli personalizzati: le postazioni miste (`MapMixedSpotIcon`, `MapConfiguration_MixedSpot1…19.svg`) e, dopo di
  loro, nella colonna Libero le postazioni libere (`MapFreeSpotIcon`, `MapConfiguration_FreeSpot1…14.png`; elenco
  `ARTICLE_FREE_ICONS` di `map-grid.ts`), nella colonna Occupato le postazioni occupate (`MapOccupiedSpotIcon`,
  `MapConfiguration_OccupiedSpot1…50.png`; elenco `ARTICLE_OCCUPIED_ICONS`).
- Gli enum stanno in `entities/enums/`. Il valore va in `MapGrid`: `umbrellaIcons` e `customArticleIcons`, ognuno
  `MapElementIcons` con `freeIcon` / `occupiedIcon`; per l'Ombrellone `occupiedIcon` è un `MapMixedSpotIcon`, per gli
  articoli `freeIcon` è un `MapArticleFreeIcon` (postazione mista o libera) e `occupiedIcon` un
  `MapArticleOccupiedIcon` (postazione mista o occupata).
- L'icona scelta compare nel bottone prima di "Seleziona icona". Una scelta diversa da quella salvata conta come
  modifica (Annulla chiede, Annulla la toglie, Salva la tiene); riscegliere l'icona salvata no.

### Salvataggio

- Modifica, Annulla (chiede se ci sono modifiche) e Salva come Imposta sfondo.
- Annulla rimette una copia nuova del reticolo salvato (`structuredClone`): Signal Forms toglie gli errori del backend
  solo dai campi il cui valore cambia, e così spariscono anche quelli sui campi che l'utente non aveva toccato. Senza
  la copia tornerebbero alla Modifica successiva, con Salva spento. Lo controlla il test di `map-grid-panel.spec.ts`.
- Salva chiama `MapService.updateConfiguration` (`PUT /api/catalog/map/update-configuration`, 204) con tutto
  `MapGrid` in una sola chiamata, icone comprese (`customArticleIcons` sono 8 `MapArticleIcons` con il loro
  `variant`, che lega ogni icona alla sua riga anche nella GET).
- Passa da `submit()`: errori del backend sotto i campi, gli altri sopra i bottoni. Con i valori uguali a quelli salvati
  (`comparableJson`, anche dopo averli cambiati e rimessi) chiude la Modifica senza chiamate. Spinner sul bottone e
  campi bloccati durante la chiamata.
- Con file o articoli per fila sotto le postazioni già sulla mappa: 409 `map.spots_outside_grid`, sopra i bottoni con le
  misure minime (`args.rows`, `args.columns`). Nei mock ci sono postazioni fino alla fila 5 e alla colonna 14 (dopo
  "Reimposta mappa" nessuna).

## Controllo di versione

- Ogni riquadro tiene la sua versione, presa da `[settings]` (anche dopo "Reimposta mappa", che passa le nuove
  `settings`), e la rimanda con Salva nell'header `If-Match`: `updateBackground(name, version)` con
  `backgroundVersion`, `updateConfiguration(grid, version)` con `configurationVersion`. La risposta (204) ha la nuova
  versione nell'`ETag`, che il riquadro tiene per il Salva successivo, perché la pagina non rilegge.
- Imposta sfondo prende la nuova `backgroundVersion` anche dalle risposte di caricamento e cancellazione dello sfondo
  personalizzato (`MapSettings`), che cambiano lo sfondo senza Salva.
- Con 409 `resource.version_conflict` (un altro utente ha cambiato quei dati dopo la lettura) niente va sopra i
  bottoni: compare `app-version-conflict-popup` e il riquadro rilegge da solo con `MapService.settings`, la stessa
  lettura della pagina, e prende solo la sua parte; l'altro riquadro non cambia e tiene le sue modifiche. Durante la
  lettura Salva tiene lo spinner e il riquadro resta bloccato; poi il riquadro torna in sola lettura con i dati nuovi e
  l'utente rifà le modifiche.
- Se quella lettura fallisce il riquadro torna ai valori letti prima, Modifica resta spento e il messaggio del `code`
  compare sopra i bottoni, come quando fallisce la lettura della pagina.

## Reimposta mappa

- `app-button` Secondary, rosso del tema `--color__layout__error` dato da `mat.button-overrides` nella pagina, icona
  `MapConfiguration_Reset.svg`; spento finché la GET non ha risposto e mentre un riquadro aspetta la risposta di una
  sua chiamata (Salva, caricamento o cancellazione dello sfondo: `isCallRunning` dei due riquadri), così le due
  risposte non si mischiano.
- Se uno dei due riquadri ha modifiche non salvate, prima chiede con la domanda di sempre ("Modifiche non salvate",
  Resta / Esci senza salvare): con Resta non succede nulla.
- Poi apre l'avviso `app-warning-popup` (`components/shared/ui/dialogs/warning-popup/`, variante di
  `app-confirm-popup`): triangolo rosso `MapConfiguration_Warning.svg` e titolo rosso "Reimposta mappa" sulla
  stessa riga, testo su due paragrafi, largo 42rem; testi `management.settings.map_configuration.reset_popup.*`.
- Il testo dice cosa fa il reset, come il backend: articoli della mappa eliminati e reticolo da impostare di nuovo
  (0 × 0, `MapLayout.ClearGrid`); sfondo, icone e inclinazione restano.
- Bottoni a metà riga (uno sotto l'altro sul telefono): "Annulla e mantieni la mappa configurata" e, rosso,
  "Procedi ed elimina la mappa configurata".
- Procedi chiama `MapService.reset` (`POST /api/catalog/map/reset`, senza corpo, 200 con la mappa intera
  `MapLayout`, di cui il frontend legge solo `settings`), con lo spinner sul bottone e il popup non chiudibile.
- Se riesce il popup si chiude e la pagina passa le nuove `settings` ai due riquadri, senza un'altra GET (una
  Modifica in corso si chiude): i campi di file e articoli restano vuoti da riempire, l'inclinazione com'era. Se
  fallisce il messaggio resta nel popup e sparisce riaprendolo.

## Icone

- Ombrelloni: `MapConfiguration_Umbrella1.svg` (stella verde con il centro scuro) e `MapConfiguration_Umbrella2.svg`
  (stella verde scuro con il +), vettoriali.
- Postazioni miste: `MapConfiguration_MixedSpot1.svg` … `MapConfiguration_MixedSpot19.svg`, le postazioni del mockup
  della mappa, senza pallini né lettere: ombrellone occupato bianco (1), poi le coppie libera verde / occupata rossa
  di vaso piccolo (2-3), vaso grande (4-5), quadrato (6-7), cabina (8-9), cabina con doccia (10-11), parcheggio (12
  con la P, 13 con l'auto), lettino (14-15), sedia (16-17) e cassone con la fascia in alto (18-19).
- Postazioni libere: `MapConfiguration_FreeSpot1.png` … `MapConfiguration_FreeSpot14.png`, immagini PNG dei mockup
  (senza i metadati del file): ombrelloni a girandola (1-6), tende (7-9), sedia da regista (10), cassetta di
  sicurezza (11), gommone (12), canoa verde (13) e gialla (14).
- Postazioni occupate: `MapConfiguration_OccupiedSpot1.png` … `MapConfiguration_OccupiedSpot50.png`, immagini PNG
  dei mockup (senza i metadati del file): ombrelloni di vari colori, di paglia e a righe (1-43), tende (44-46),
  pannelli del tetto in legno (47), cassetta di sicurezza (48), gommone (49) e canoa (50).
- Il percorso di ogni icona della mappa lo dà `mapIconUrl` (`components/management/configuration/map-icon.ts`):
  PNG per le postazioni libere e occupate, SVG per le altre.
- Il quadrato verde (`MixedSpot6`) è anche l'icona di ripiego della mappa (vedi `configurazione.md`).
