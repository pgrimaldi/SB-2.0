# Prenotazioni online

Rotta `/settings/online-booking-configuration`, vista `views/settings/online-booking-configuration/`
(`OnlineBookingConfiguration`), testi `management.settings.online_booking_configuration.*`.

## Struttura

- Tre riquadri bianchi (mixin `settings-panel`, larghi come Sharing):
  - "Collega il tuo account Stripe": spiegazione, riquadro con "Configura il tuo account Stripe" e i due passi;
  - "Gestisci opzioni": i bottoni "Opzioni prenotazioni online" (pannello laterale) e "Opzioni prenotazioni online
    servizi" (popup);
  - "Codice iframe per il tuo sito web": il codice e "Copia codice".
- "Configura il tuo account Stripe" porta a Stripe Connect nella stessa scheda, con uno `state` casuale tenuto in
  `sessionStorage` (`STRIPE_CONNECT_STATE_KEY` = `sb.stripe-connect-state`, tolto alla fine della sessione); la pagina
  di ritorno non c'è ancora. Il bottone è spento senza `payments.stripe`, che ha solo il titolare, e senza
  `stripeClientId` o `stripeConnectReturnUrl` nell'environment; se il browser non lascia scrivere in `sessionStorage`
  compare l'avviso `stripe.blocked`.
- Il conto Stripe collegato si legge all'apertura (`stripeAccountId`), solo con `catalog.settings`, e la pagina passa a
  pannello e popup `isStripeConnected`; se la lettura fallisce vale come senza conto. In sola lettura non si legge,
  `isStripeConnected` è vero e non ci sono avvisi su Stripe.

## Permessi

- Lettura con `catalog.read`. Senza `catalog.settings` sono spenti Salva del pannello e del popup, e il conto Stripe
  non si legge (niente avvisi su Stripe). "Configura il tuo account Stripe" vuole `payments.stripe`. Vedi "Permessi" in
  `routing-e-autenticazione.md`.

## Popup "Opzioni prenotazioni online servizi"

`app-online-booking-services-options-popup`, un form su `OnlineBookingServicesOptionsUpdateRequest` (i campi del
backend).

- A ogni apertura legge le opzioni: durante la lettura e il salvataggio i campi sono bloccati, e Salva resta spento
  finché la lettura non è riuscita. Se la lettura fallisce il popup si chiude e compare `app-read-error-popup`. Gli
  errori del backend rimasti sotto i campi si tolgono a ogni apertura.
- "Tipo di supplemento" (`SupplementType`: `disable`, `percentage`, `fixed`); con un supplemento compare "Valore
  supplemento", obbligatorio: da 0 a 100 (`MAX_SURCHARGE_PERCENTAGE`) o da 0 a 10.000 € (`MAX_SURCHARGE_AMOUNT`), con al
  massimo 2 decimali. A ogni cambio di tipo il campo si svuota e il messaggio compare subito; togliendo il supplemento
  torna il valore letto senza supplemento, o 0.
- "Metodi di pagamento accettati": una casella per ogni codice di `OnlinePaymentMethod`, legata alla lista
  `paymentMethods`; un codice che il popup non conosce resta nella lista. L'ordine non conta come modifica.
- Paga ora e Acconto (`PAID_ONLINE_METHODS`) si pagano con la carta sul sito: senza un conto Stripe collegato (la pagina
  passa `isStripeConnected`) le loro caselle sono spente, se non sono già spuntate (allora si possono togliere), e sotto
  compare il motivo (`payment_stripe.needed`), o con una delle due spuntata che le prenotazioni con quei pagamenti si
  annullano da sole (`payment_stripe.not_working`).
- "Titolo del pannello prenotazione servizi" e "Informazioni utili" sono testi formattati (`app-rich-text-field`) con al
  massimo 2.000 e 10.000 caratteri, formattazione compresa (`maxHtmlLength`).
- Dopo la lettura i campi sono già segnati come toccati: un valore letto fuori dai limiti mostra subito il suo errore.
- Salva manda sempre tutte le opzioni con la versione letta. Se riesce il popup si chiude; un errore su un campo va
  sotto quel campo (con il supplemento spento, quello del suo valore va sopra i bottoni), ogni altro errore sopra i
  bottoni; il popup scorre fino al primo. Con 409 `resource.version_conflict` il popup si chiude e compare
  `app-version-conflict-popup`.
- Chiudere con modifiche non salvate chiede conferma.

## Pannello "Opzioni prenotazioni online"

`app-online-booking-options-panel`, un form su `OnlineBookingOptionsDraft`: i campi del backend
(`OnlineBookingOptionsUpdateRequest`) con in più l'interruttore della conversione pomeridiana
(`isAfternoonConversionEnabled`), acceso quando `afternoonConversionTime` non è `null`.

- A ogni apertura legge tutto con una sola `GET` e Salva rimanda tutto con una sola `PUT` (opzioni, limiti e legenda),
  con la versione letta. Durante le chiamate i campi sono bloccati; Salva è spento finché la lettura non è riuscita e
  finché il form non è valido. Se la lettura fallisce il pannello si chiude e compare `app-read-error-popup`.
- Quello che il pannello non mostra torna com'è arrivato: le postazioni, i periodi e gli orari di un'opzione letta
  spenta. Spegnendo un'opzione letta accesa i suoi valori si svuotano; riportandola spenta com'era tornano quelli letti.
- "Solo per le postazioni selezionate" acceso vuole almeno una postazione in `allowedSpotIds`: senza, sotto la riga
  compare "Scegli almeno una postazione." e Salva è spento (il backend rifiuterebbe ogni prenotazione online).
- "Vedi postazioni", acceso con quell'interruttore, apre `app-map-spots-popup`
  (`components/management/map-spots-popup/`, usato anche da "Scegli postazione" di una nuova prenotazione, vedi
  `dettaglio-prenotazione.md`): la mappa com'è ora, letta a ogni apertura con `GET /api/catalog/map`
  (`MapService.layout`), con lo sfondo di Configura mappa (`mapBackgroundImageOf`) e il reticolo della pagina
  Configurazione (`app-configuration-grid` con `[choosesSpots]` e `[showsUmbrellaSlots]`: aree, articoli,
  elementi spiaggia e numeri/nomi come lì, anche l'ombrellone come slot). Il reticolo scorre dentro il popup quando è
  più grande. Durante la lettura c'è lo spinner; se fallisce, il messaggio e Riprova (con 403 senza Riprova, la lettura
  vuole `catalog.read`).
- Nel popup si scelgono le postazioni prenotabili online: parte da quelle di `allowedSpotIds` (in un grigio più scuro
  di quello di Configurazione, `configuration__grid__choosing`, perché si vedano su tutta la mappa), un clic su
  una postazione la aggiunge o la toglie; le caselle vuote e gli elementi spiaggia, che non si prenotano, non si
  scelgono. "Scegli", in basso a destra, mette le postazioni scelte in `allowedSpotIds` del form e chiude il popup:
  vanno al backend con tutto il resto quando si preme Salva del pannello. La X ed Esc, con una scelta cambiata, chiedono
  prima di perderla. Senza `catalog.settings` o prima che le opzioni siano lette il popup è solo da guardare e "Scegli"
  è spento.
- Con `isSuspendedByPlatform` in cima compare l'avviso della vendita online sospesa.
- "Solo nei periodi selezionati": almeno un periodo e al massimo 50 (`MAX_ONLINE_BOOKING_PERIOD_QUANTITY`) senza giorni
  in comune, l'errore sotto il calendario; i giorni già presi sono spenti (`disabledPeriods`). I controlli dei periodi e
  degli orari valgono solo con la loro opzione accesa.
- Mezza giornata: la fine dopo l'inizio. Conversione pomeridiana: con l'interruttore acceso l'orario è obbligatorio.
- Supplemento come nel popup dei servizi (da 0 a 100% o a 10.000 €, 2 decimali).
- "Blocco prenotazioni online" (`OnlineBookingBlock`).
- Postazioni per prenotazione e postazioni al giorno per cliente da 1 a 32.767, giorni di anticipo da 0 a 730.
- "Postazioni al giorno per cliente" (`maxBookingsPerDay`) ha la sua (i) (`app-info-popup`): il backend lo usa come il
  massimo di postazioni che un cliente prenota online nello stesso giorno, contando le sue prenotazioni online già
  fatte; ogni cliente ha il suo limite, quelle del gestionale non contano, e con un limite il cliente deve lasciare
  email e telefono (`OnlineBookingService`). Vuoto: nessun limite.
- Limiti di booking (`BookingLimitRule`): fila/settore, Dal e Al obbligatori, giorni minimi e massimi da 1 a 366, almeno
  uno dei due, il massimo non sotto il minimo, nessun giorno in comune con un'altra regola della stessa fila; l'errore
  della riga sta sotto la riga. I giorni già presi dalle altre regole della stessa fila sono spenti (`disabledPeriods`).
  Una fila salvata che non c'è più resta scelta come "Settore/fila non più disponibile". Le righe nuove mostrano subito
  cosa manca.
- Metodi di pagamento come nel popup dei servizi, più l'interruttore "Blocca i pagamenti online" (`isBlocked`) sopra le
  caselle, con la sua (i) (`app-info-popup`): acceso, i clienti prenotano online ma non pagano con la carta. Con il
  blocco Paga ora e Acconto si spengono come senza Stripe (se già spuntate si possono togliere) e il motivo è
  `payment_stripe.blocked`, che vale prima di quelli di Stripe.
- Legenda (`LegendItem`): al massimo 30 elementi (poi "Aggiungi elemento" si spegne), nome obbligatorio fino a 100
  caratteri. "Seleziona icona" apre `app-icon-picker-popup` con le icone del catalogo della mappa, senza gli sfondi,
  lette la prima volta che serve (spinner sul bottone e gli altri bottoni spenti; se la lettura fallisce il messaggio
  sta sotto la legenda e il bottone riprova; con il catalogo vuoto il popup lo dice). La X accanto all'icona la toglie.
  Un'icona si mostra solo se è https o del nostro dominio (`fileLinkOf`). Salva rimanda anche `iconUrl`: `iconId` e
  `iconUrl` `null` vuol dire nessuna icona, `iconId` `null` con `iconUrl` vuol dire tenere un'icona fuori dal catalogo.
  Di un'icona del catalogo `iconUrl` non conta come modifica.
- "Da sapere" e "Informazioni utili": al massimo 10.000 caratteri, formattazione compresa.
- Se il salvataggio riesce il pannello si chiude. Un errore su un campo va sotto quel campo, gli altri in fondo, e il
  pannello scorre al primo (`showFirstError`, `showMessage` per l'errore in fondo). Gli errori del backend rimasti si
  tolgono a ogni apertura. Con 409 `resource.version_conflict` si chiude e compare
  `app-version-conflict-popup`. Con 404 `catalog.sector_not_found` si rilegge la tendina, con 404 `map.icon_not_found`
  le icone si rileggono alla prossima scelta.
- Chiudere con modifiche non salvate chiede conferma; l'ordine dei periodi e dei metodi di pagamento non conta.

## Codice iframe

Il codice si compone con lo `slug` dello stabilimento (`PUBLIC_PROPERTY_URL`, indirizzo da confermare: vedi
`docs/TODO.md`) e si legge da sinistra a destra anche in arabo (`<bdi dir="ltr">`). "Copia codice" lo copia negli
appunti (`Clipboard` del CDK) e mostra `app-message-popup`, anche se la copia non riesce. Senza slug al posto del codice
c'è `iframe.no_address` e il bottone è spento; se la lettura fallisce ci sono il messaggio dell'errore e "Riprova".

## API

Lo stabilimento lo prende il backend dal token.

- `GET /api/catalog/online-settings` (`OnlineSettingsService.onlineBookingOptions`): tutte le opzioni del pannello con
  `version`. Il service converte i giorni (`AAAA-MM-GG`) nella mezzanotte UTC e gli orari in `HH:mm`. Se alla risposta
  manca un campo del salvataggio la lettura fallisce: Salva non deve cancellarlo.
- `PUT /api/catalog/online-settings` (`updateOnlineBookingOptions(options, version)`): tutte le opzioni e l'header
  `If-Match` con la versione letta; risposta 200 con le opzioni salvate e l'header `ETag` della nuova versione; 409
  `resource.version_conflict`.
- `GET /api/catalog/online-settings/services` (`onlineServicesOptions`): le opzioni dei servizi con `version`.
- `PUT /api/catalog/online-settings/services` (`updateOnlineServicesOptions(options, version)`): come sopra.
- `GET /api/catalog/map/icon-catalog` (`MapService.iconCatalog`): le icone della legenda.
- `GET /api/catalog/online-settings` (`OnlineSettingsService.propertySlug`): all'apertura della pagina, solo lo `slug`
  per il codice iframe.
- `GET /api/payment/get-stripe-information` (`PaymentService.stripeInformation`): l'id del conto Stripe collegato, la
  sola stringa, o `null`.
- `POST /api/catalog/sectors/sector-combobox` (`SectorService.sectorCombobox`): la tendina Fila/settore.

Sono le API del backend, con i suoi nomi. Per collegare il conto Stripe il backend ha `stripe-connect-state` e
`connect-stripe` (`/api/payment`), che la pagina non chiama ancora: vedi "Collegamento Stripe" in `docs/TODO.md`.
