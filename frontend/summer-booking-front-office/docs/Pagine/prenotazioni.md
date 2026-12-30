# Prenotazioni

Rotta `/bookings/reservations`, prima pagina della sezione Prenotazioni (vedi "Sezione Prenotazioni" in
`routing-e-autenticazione.md`), vista `views/bookings/reservations/` (`Reservations`).

## Struttura

- Titolo della pagina (`app-page-title`, come le altre pagine con tabella) e sotto `app-table`.
- Nella riga della ricerca, da sinistra: la scelta del periodo (11rem, 13,5rem da 1920px), il bottone "Filtri", la
  ricerca (16rem, 20rem da 1920px: più corte che nelle altre tabelle, perché la riga tenga anche il bottone del
  cestino), subito dopo "Vai al cestino" e, in fondo a destra, "Esporta" e "Stampa" (`app-button` chiari con il
  bordo blu, alti quanto la ricerca, come nel Log di Gestione utenti) e "Nuova prenotazione" (blu, con il "+").
- "Nuova prenotazione" apre la pagina di una prenotazione nuova (`/bookings/reservations/new`, vedi "Nuova
  prenotazione" in `docs/Pagine/dettaglio-prenotazione.md`) tutta da compilare, anche il cliente e la postazione, con
  la provenienza `reservations`. È spento senza `bookings.write` o `bookings.read`.
- "Vai al cestino" (`management.bookings.reservations.go_to_trash`) è un `app-button` blu alto quanto gli altri, con
  il cestino bianco (`GeneralIcon_DeleteWhite.svg`) dopo il testo: apre il Cestino della pagina Database
  (`/settings/database/trash`) dicendogli che arriva da qui (`TRASH_ORIGIN_STATE`, `TrashOrigin.Reservations`), così la
  sua freccia riporta a Prenotazioni. Sempre visibile, spento senza `bookings.delete`, il permesso del Cestino.
- Colonne: Cognome e nome, Dal, al, Stato (del pagamento, o "Annullata"), Postazione, Totale, Da incassare. Si
  ordinano tutte; Totale e Da incassare solo con `bookings.amounts`. Cognome e nome e Stato hanno più spazio (18%
  ciascuna), perché "In attesa di pagamento" stia intero a 1280px.
- Bottoni di ogni riga: il cestino (`standardRowActions`); "Rinnova prenotazione" (`GeneralIcon_Renew.svg`, le due
  frecce circolari, la stessa icona della voce del menu del dettaglio), vedi «Rinnovo»; la freccia "Apri
  prenotazione", che apre la pagina della prenotazione (`docs/Pagine/dettaglio-prenotazione.md`) con la provenienza
  nello `state` della navigazione, spenta senza `bookings.read`. In arabo la freccia punta a sinistra.
- Caselle delle righe: con più righe scelte compaiono "Cancella selezioni" ed elimina, senza duplica
  (`[isDuplicateSelectedHidden]="true"`), e subito dopo il cestino rosso "Rinnova selezione"
  (`app-icon-button` nello spazio `appTableIconAction` della tabella, `GeneralIcon_RenewSelected.svg` nello stile delle
  icone della selezione), vedi «Rinnovo».
- Il paginatore è solo sotto la tabella, come in tutte le pagine.
- La pagina scrive le date (giorni a mezzanotte UTC, mostrati in UTC nel formato della lingua), gli importi in euro nel
  formato della lingua e lo stato del pagamento tradotto (`PaymentStatus`: `paid` "Pagato totalmente", `partial` "Pagato
  parzialmente", `unpaid` "In attesa di pagamento"). Dove il backend non manda un valore mostra «—» (`NO_VALUE`): il
  nome che il ruolo non può vedere, gli importi senza il permesso `bookings.amounts`, una prenotazione senza postazioni.
  Più postazioni si scrivono separate da virgola.
- Le prenotazioni annullate che non sono nel cestino (annullate dal cliente, rifiutate, scadute, importate già
  annullate) restano nella tabella: quando `reservationStatus` è `cancelled` Stato scrive "Annullata"
  (`management.bookings.reservations.payment_status.cancelled`) al posto dello stato del pagamento e Da incassare «—»
  (`balanceDue` `null`).
  Ordinando per Stato vengono dopo le pagate, per Da incassare sempre in fondo. `paymentStatus` c'è anche per loro: il
  popup del cestino lo usa per proporre il rimborso o il voucher. Sono dati chiesti al backend (sezione 6 del documento
  delle richieste).
- Errore di caricamento in `app-read-error-popup`: il messaggio del `code`, con Riprova tranne per 404 e 403.

## Permessi

- Lettura con `bookings.list`: chi non ce l'ha non vede la voce nel pannello e la rotta lo porta alla prima pagina della
  sezione che può leggere (`bookingsPageGuard`).
- Eliminazione con `bookings.delete`: senza, il cestino delle righe e quello delle righe scelte sono spenti.
- "Nuova prenotazione" con `bookings.write` e `bookings.read`: senza, il bottone è spento.
- Rinnovo con `bookings.move`: senza, "Rinnova prenotazione" delle righe e "Rinnova selezione" sono spenti.
- Cognome e nome si ordina solo con `customers.read`, Totale e Da incassare solo con `bookings.amounts`: senza, il
  backend non manda quei dati e a quell'ordinamento risponde 403.

## Periodo

- La stessa scelta del periodo della pagina Database (`app-date-range-select`, nello spazio `appTableHeadingAction`):
  Tutte le date, Oggi, Questa settimana, Prossimi sette giorni, Prossimo mese, Prossimi sei mesi, oppure un intervallo
  dal calendario con "Conferma".
- Il periodo va in `filters` come `datetimeFrom` / `datetimeTo` (giorni UTC, `dateRangeFilters`); "Tutte le date" manda
  `[]`.

## Filtri, Esporta e Stampa

- "Filtri" apre `app-reservation-filters-popup` (`components/management/bookings/reservation-filters-popup/`), con
  la grafica del popup Filtri di Database: titolo, otto tendine a spunte su due colonne (una sul telefono) e
  "Annulla" / "Applica". Le tendine sono Stato pagamento, Prenotazioni stagionali, Prenotazioni con convenzioni,
  Gruppo, In scadenza, Online, Prenotazioni con voucher e Tipologia prenotazioni.
- Prenotazioni stagionali, In scadenza, Prenotazioni con voucher e Tipologia prenotazioni sono a scelta singola con la
  stessa tendina a spunte delle altre: spuntando una voce si toglie quella di prima, togliendo la spunta non resta
  nessuna scelta (`singleTick` del popup) e la lista ha tutte le prenotazioni.
- Stato pagamento ha le voci dell'enum `BookingPaymentFilter` (`entities/enums/booking-payment-filter.ts`; la tendina di
  Database ha le sue, senza Annullata): In attesa di pagamento, Pagato totalmente, Pagato parzialmente e Annullata, con
  i testi della colonna Stato (`management.bookings.reservations.payment_status`). Il filtro di `booking-list` è
  `paymentStatus`, uno o più valori (`unpaid`, `partial`, `paid`, `cancelled`), con la regola della colonna Stato: le
  annullate escono solo con `cancelled`, che è chiesto al backend (sezione 6 del documento delle richieste).
- Prenotazioni stagionali ha Sì e No: l'enum `AgreementBookingFilter` (lo stesso di "Prenotazioni con convenzioni" di
  Database), con i testi `management.bookings.reservations.filters.yes_no`. Il filtro di `booking-list` è
  `seasonalBooking`, un solo valore; Sì = prenotazioni stagionali, No = le altre.
- Prenotazioni con convenzioni ha gli hotel convenzionati dello stabilimento:
  `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`ReservationsService.agreementPartnerCombobox`),
  letta con `DropdownList` a ogni apertura del popup. Se la lettura fallisce, sotto la tendina compare l'errore e
  aprendola si rilegge. Il filtro di `booking-list` è `idAffiliatedHotel`, con gli `id` degli hotel scelti, come nella
  tabella di Database.
- Gruppo ha i gruppi dello stabilimento: `POST /api/booking/groups/group-combobox`
  (`ReservationsService.groupCombobox`), letta allo stesso modo. Il mock è in
  `services/mocks/booking/groups.mock.ts`. Il filtro di `booking-list` è `idGroup`, con gli `id` dei gruppi scelti.
- In scadenza ha Prossimo giorno, Prossimi 3 giorni, Prossimi 7 giorni e Prossimi 15 giorni: l'enum `ExpiringFilter`
  (`entities/enums/expiring-filter.ts`), con i testi `management.bookings.reservations.filters.expiring.options`.
  Il filtro di `booking-list` è `expiring`, un solo valore: prenotazioni il cui ultimo giorno cade fra domani e oggi
  più 1, 3, 7 o 15 giorni.
- Online ha Sì, No e Link di pagamento: l'enum `OnlineFilter` (`entities/enums/online-filter.ts`), con i testi
  `management.bookings.reservations.filters.online.options`. Il filtro di `booking-list` è `online`, uno o più valori:
  Sì = prenotate dal cliente online, No = fatte dal gestionale senza link di pagamento, Link di pagamento = fatte dal
  gestionale con un link nato con la prenotazione.
- Prenotazioni con voucher ha Sì e No, come Prenotazioni stagionali (`AgreementBookingFilter`, testi
  `management.bookings.reservations.filters.yes_no`). Il voucher è un codice della pagina Sconti e voucher digitato
  nella prenotazione (non gli sconti automatici né i prezzi voucher degli hotel). Il filtro di `booking-list` è
  `voucherBooking`, un solo valore.
- Tipologia prenotazioni ha Spiaggia e Cassa: l'enum `ReservationKind` (`entities/enums/reservation-kind.ts`), Spiaggia
  = prenotazioni con postazioni (`spot`), Cassa = prenotazioni di soli servizi (`service`), con i testi
  `management.bookings.reservations.filters.booking_typology.options`. Il filtro di `booking-list` è `reservationKind`,
  con il solo valore scelto.
- "Applica" manda in `filters` di `booking-list`, insieme al periodo, un oggetto per ogni tendina con almeno una
  scelta, con i valori in un array (`ReservationFilters` in `entities/bookings/reservation-filters.ts`). La tabella si
  rilegge solo se le scelte sono cambiate rispetto ai filtri applicati; se sono le stesse, il popup si chiude e basta.
- Riaprendo il popup si ritrovano i filtri applicati. "Annulla", la X ed Esc chiudono senza cambiare nulla; con scelte
  cambiate e non applicate chiedono prima, come ogni form (`UnsavedChanges`).
- "Azzera filtri" (`app-button` blu, alto quanto gli altri) compare subito dopo "Filtri" con almeno un filtro, un
  periodo o una ricerca, e li toglie tutti insieme con un solo caricamento da pagina 1. Lo spazio lo prende dalla
  ricerca, che si stringe fino a 7rem, e dai margini interni dei bottoni, così a 1280px restano su una riga in ogni
  lingua.
- "Esporta" e "Stampa" chiamano `export-booking-list` con quello che la tabella sta mostrando (`search`, `filters`,
  `sortField`, `sortDirection` da `currentRequest()` della tabella, senza pagina) e il formato: `xlsx` per "Esporta",
  `pdf` per "Stampa" (`BookingListExportFormat`). Un file alla volta: il bottone premuto mostra lo spinner e l'altro è
  spento.
- "Esporta" salva il file Excel con `FileDownloadBehaviour.save` (nome da `Content-Disposition`, di riserva
  `prenotazioni.xlsx`).
- "Stampa" apre al clic una scheda vuota (`FileDownloadBehaviour.openTab`) e, quando arriva il PDF, lo mostra lì
  (`show`), dove il browser lo stampa; se la chiamata fallisce la scheda si chiude. Se il browser non apre la scheda,
  il PDF si salva come il file Excel (di riserva `prenotazioni.pdf`).
- Un errore mostra in "Operazione non riuscita" il messaggio del suo codice (`ErrorTextBehaviour`), es. 422
  `booking.export_too_large` con il massimo (`args.max`, 20.000 prenotazioni).

## Eliminazione

- Il cestino di una riga e quello delle righe scelte chiamano la stessa API, con gli id. Prima chiedono conferma con
  `app-reservation-cancel-popup` (`components/management/bookings/reservation-cancel-popup/`): "Vuoi annullare la
  prenotazione?" o "Vuoi annullare le prenotazioni?", Annulla e Conferma. Con più di 300 righe scelte compare l'avviso
  e non si chiama l'API. Il testo dipende dal `paymentStatus` delle prenotazioni scelte, ricordato dalle pagine lette.
- Se nessuna ha un incasso (tutte `unpaid`): il testo dice che si annullano anche le richieste di
  pagamento in attesa e che le prenotazioni si ripristinano dal cestino per 30 giorni, poi l'azione è irreversibile
  (lo dicono anche i testi con un incasso), senza caselle. Vanno nel cestino della pagina Database con
  `refund`, `voidReceipts` e `isVoucher` `false`, `voucherPercentageValue`, `voucherEmails` e `idVoucher` `null`.
- Se almeno una ha un incasso: il testo nomina il cliente (una riga) e dice che si possono annullare le transazioni o
  generare un voucher, con due caselle sulla stessa riga, una o l'altra (spuntandone una l'altra si spegne); sotto, su
  un'altra riga, il campo "Valore voucher (%)" e la tendina "Voucher e sconti esistenti", più larga (due quinti e tre
  quinti). Sotto i 48rem le quattro voci vanno una sotto l'altra:
  - "Annulla le transazioni": `refund` e `voidReceipts` `true`, il backend rimborsa gli incassi e annulla gli scontrini.
    Gli incassi online tornano da soli sulla carta. Restano da restituire a mano quelli che Stripe non può rimborsare
    (`refundPendingOnline`) e quelli registrati senza un metodo di pagamento (`refundPendingManual`). È spenta senza
    `payments.refund`. La (i) accanto apre `app-info-popup`: si rimborsano, dove possibile, tutti i pagamenti già fatti
    (`management.bookings.reservations.cancel.refund_info`).
  - "Genera voucher": accende il campo "Valore voucher (%)" e la tendina "Voucher e sconti esistenti"
    (`discountCombobox`, letta a ogni apertura del popup con un incasso; se la lettura fallisce sotto la tendina compare
    l'errore e aprendola si rilegge). La prima voce, "Nessun voucher", toglie la scelta. I due sono uno o l'altro:
    scrivere una percentuale spegne la tendina, scegliere uno sconto spegne la percentuale, e quello spento resta vuoto.
    Togliendo la spunta a "Genera voucher" si svuotano tutti e due. La (i) accanto apre `app-info-popup`: senza uno
    sconto scelto nella tendina si emette un voucher monouso valido per tutto, servizi o postazioni
    (`management.bookings.reservations.cancel.voucher_info`).
  - La percentuale del prezzo, se non c'è uno sconto scelto, è obbligatoria, maggiore di 0, al massimo 100, fino a 2
    decimali (le regole della percentuale di Sconti e voucher); va in `voucherPercentageValue`. Lo sconto scelto va in
    `idVoucher`; con uno dei due `isVoucher` è `true`, senza voucher è `false` e sono `null` tutti e due. Il backend non
    cambia mai lo sconto scelto.
  - "Genera voucher" è spenta senza `payments.refund`, come "Annulla le transazioni": il voucher è al posto del rimborso
    e il backend vuole lo stesso permesso (403 `booking.voucher_forbidden`).
  - Con "Genera voucher" spuntata Conferma resta spento finché non c'è una percentuale valida o uno sconto scelto; negli
    altri casi è acceso. A ogni apertura le caselle ripartono vuote.
  - La tendina (`discount-combobox`) ha solo gli sconti che un cliente può ancora usare: con un codice, attivi, non
    scaduti e con utilizzi rimasti. I voucher dati con una cancellazione oggi ci sono ancora: toglierli è chiesto al
    backend (sezione 5 del documento delle richieste). Se nel frattempo lo sconto scelto non si può più usare il popup
    mostra `pricing.discount_not_usable` e niente si annulla.
- Con uno sconto esistente e più di una prenotazione, dopo Conferma si apre
  `app-reservation-voucher-recipients-popup`
  (`components/management/bookings/reservation-voucher-recipients-popup/`, "A chi mandiamo lo sconto?"): una casella per
  ogni prenotazione, con nome e date.
  - Partono con la spunta quelle con un incasso; il gestore può scegliere anche le altre. Le prenotazioni senza la
    spunta si annullano senza sconto.
  - Se i clienti scelti sono più degli utilizzi rimasti dello sconto (`remainingUses`, `null` = senza limite) una riga
    rossa lo dice, ma Conferma resta acceso. È spento solo senza nessuna spunta.
  - Gli id scelti vanno in `voucherReservationIds`, sempre `null` negli altri casi: una prenotazione sola, o il voucher
    in percentuale, che è solo per le prenotazioni con un incasso. Annulla o la X chiudono senza annullare niente.
- Con un voucher, le prenotazioni dei clienti che lo ricevono ma non hanno un'email restano: tornano in `failed` con
  `booking.voucher_email_required`, le altre vanno avanti. Si apre `app-reservation-voucher-emails-popup`
  (`components/management/bookings/reservation-voucher-emails-popup/`, "A quale indirizzo mandiamo il voucher?") con un
  campo per ognuna, sotto nome e date:
  - Conferma si accende con almeno un indirizzo e nessuno sbagliato, e ripete la chiamata con le sole prenotazioni che
    ne hanno uno, in `ids`, in `voucherEmails` (`{ reservationId, email }`) e, se c'era, in `voucherReservationIds`;
  - le prenotazioni lasciate senza indirizzo, o tutte con Annulla o la X, restano com'erano, senza altri avvisi.
- Alla fine `app-reservation-vouchers-popup` (`components/management/bookings/reservation-vouchers-popup/`, "Voucher
  assegnato") mostra i `vouchers` della risposta: codice, valore (in euro o in percentuale, `discountType`), scadenza,
  se c'è (uno sconto esistente può non averla), e indirizzo; con più di uno anche nome e date.
  Se l'email non è partita (`emailSent` `false`) il testo dice di comunicare il codice al cliente. Se una chiamata
  fallisce dopo che altri voucher sono già stati dati, compaiono chiuso l'errore.
- Dopo un rimborso, se la somma di `refundPendingOnline` e `refundPendingManual` è maggiore di 0, alla fine
  `app-reservation-pending-refunds-popup` (`components/management/bookings/reservation-pending-refunds-popup/`,
  "Rimborso da completare") dice quanto restituire a mano: con una prenotazione l'importo, con più di una nome, date e
  importo di ogni voce di `pendingRefunds`. Il campo è chiesto al backend (sezione 4 del documento delle richieste):
  finché non c'è, con più di una compare solo il totale. Vale anche per "Cancella prenotazione" del Dettaglio, che
  torna alla pagina precedente dopo la chiusura del popup.
- Spinner su tutta la pagina fino alla risposta, poi la tabella si ricarica e gli id dell'azione escono dalla selezione.
- La risposta dice quali prenotazioni non sono andate nel cestino (`failed` di `BulkResult`, per esempio
  `booking.reservation_not_found` se un altro utente l'ha già eliminata): il primo motivo compare in "Operazione non
  riuscita" (`app-alert-popup`).
- Se la chiamata fallisce il popup mostra l'errore; la pagina ricarica la tabella e toglie gli id dalla selezione,
  perché alcune prenotazioni potrebbero essere già nel cestino.

## Rinnovo

- "Rinnova prenotazione" di una riga e "Rinnova selezione" aprono lo stesso componente (`app-reservation-renew-popup`,
  lo stesso del Dettaglio prenotazione), che chiede, chiama l'API con gli id e mostra com'è andata: "Vuoi rinnovare per
  la stagione successiva?" per una prenotazione, "Vuoi rinnovare le N prenotazioni per la stagione successiva?" per le
  righe scelte, No e Sì (`management.bookings.reservations.renew_popup`). Con più di 300 righe scelte compare l'avviso e
  non si chiama l'API.
- Il backend crea per ognuna una prenotazione nuova, confermata e da pagare, con le stesse postazioni un anno dopo
  (le stagionali: tutta la stagione successiva) e il prezzo del listino di oggi sui periodi della stagione successiva.
  Restano pacchetti, articoli aggiuntivi (non quelli per giorni scelti), convenzioni e ospiti; non passano note,
  sconti, incremento, prezzi scritti a mano, servizi e gruppo. Una prenotazione si rinnova una volta sola, finché il
  rinnovo non va nel cestino.
- Appena confermato il popup si chiude e lo spinner copre la pagina fino alla risposta; poi la tabella si ricarica e
  gli id dell'azione escono dalla selezione, riusciti o no.
- Se sono andate tutte compare `app-centered-message-popup`, il messaggio di riuscita con testo e bottone al centro:
  "Rinnovo della prenotazione effettuato con successo" (una) o "Rinnovo delle prenotazioni effettuato con successo"
  (più di una), bottone "Ok" (`management.bookings.reservations.renewed`).
- Il backend rinnova quelle che può: ognuna si salva da sola, le altre tornano in `failed` di `RenewResult` con il
  motivo. Per quelle compare `app-failure-popup` (croce rossa `GeneralIcon_CloseRed.svg`, senza X, bottone "Ok"):
  "Impossibile effettuare il rinnovo della prenotazione" (una) o "delle prenotazioni" (più di una). Se alcune si sono
  rinnovate, sotto dice quante ("Rinnovate 2 prenotazioni su 3", `renew_failure.count`). Poi una riga per ognuna non
  rinnovata, con nome e date come nella tabella e il motivo breve (`renew_failure.line` e `renew_failure.reasons`, per
  esempio "Mario Rossi, 01/06/2026 - 30/06/2026: già rinnovata"; per un codice senza motivo breve il messaggio del
  backend). Nome e date sono isolati (FSI e PDI di Unicode), perché in arabo restino in ordine.
- Se la chiamata fallisce (per esempio 422 `booking.next_season_missing`, senza le date della stagione successiva) lo
  stesso popup mostra il titolo e sotto il messaggio del backend, senza elenco; la pagina ricarica la tabella e toglie
  gli id dalla selezione, perché alcune prenotazioni potrebbero essere già rinnovate.

## Telefono

- Sotto 48rem la pagina ha solo 1rem sopra il titolo; sotto il titolo quattro righe intere: periodo (si allarga) con
  Filtri, la ricerca (si allarga) con "Vai al cestino" (margini interni di 1rem, perché ci stia in ogni lingua),
  "Esporta" e "Stampa" a metà ciascuno e "Nuova prenotazione" su tutta la riga sotto. Con "Azzera filtri" il periodo ha
  una riga sua e sotto stanno "Filtri" e "Azzera filtri" a metà ciascuno.

## API

In `ReservationsService` (`services/api/booking/reservations.service.ts`; lo stabilimento lo prende il
backend dal token):

- `POST /api/booking/reservations/booking-list` (`bookingList`): corpo `PageRequest` come tutte le tabelle, risposta
  `Page<ReservationItem>` (`entities/bookings/reservation-item.ts`). È l'API della sola pagina Prenotazioni, con il suo
  oggetto di risposta (la pagina Database ha la sua `reservation-list`). Il mock è in
  `services/mocks/booking/reservations.mock.ts` e applica tutti i filtri del popup, con valori inventati per gruppi,
  online e voucher. `reservationStatus` e le regole delle annullate sono chiesti al backend (`shared
  documentation/Modifiche per il backend/prenotazioni/Prenotazioni - Frontend requests.md`, sezione 6): finché non ci
  sono, con il backend vero le annullate compaiono con lo stato del pagamento e l'importo da incassare.
- `POST /api/booking/reservations/export-booking-list` (`exportBookingList`): corpo `BookingListExportRequest`
  (`entities/bookings/booking-list-export-request.ts`: i campi di `PageRequest` senza pagina, più `format`), risposta
  il file (`HttpResponse<Blob>`, come le altre API che restituiscono un file). Il mock dà un file vuoto del formato
  chiesto, con il nome che dà il backend.
- `POST /api/booking/reservations/bulk-delete` (`deleteReservations`): corpo `DeleteReservationsRequest`
  (`{ ids, refund, voidReceipts, isVoucher, voucherPercentageValue, idVoucher, voucherReservationIds, voucherEmails }`),
  risposta `DeleteReservationsResult`
  (`BulkResult` più `vouchers`, di `CancellationVoucher`, `refundPendingOnline`, `refundPendingManual` e
  `pendingRefunds`, di `PendingRefund`; quelli che mancano valgono come vuoti o 0). La chiama il popup
  `app-reservation-cancel-popup`, per la tabella e per il Dettaglio prenotazione. `pendingRefunds` è chiesto al
  backend (`Prenotazioni - Frontend requests.md`, sezione 4). Nel mock alcuni clienti non hanno l'email,
  alcune email dei voucher non partono e alcuni acconti sono senza metodo di pagamento, per provare tutti i casi.
- `POST /api/booking/reservations/renew` (`renewReservations`): corpo `{ ids }`, risposta `RenewResult`
  (`entities/bookings/renew-result.ts`: `succeeded` con le prenotazioni nuove, `RenewedReservation`, e `failed`). È
  l'API del backend così com'è (permesso `bookings.move`); la pagina legge solo `failed`.
- `POST /api/catalog/agreement-partners/agreement-partner-combobox` (`agreementPartnerCombobox`): senza corpo, risposta
  `ComboboxItem[]` con gli hotel convenzionati, per la tendina Prenotazioni con convenzioni dei Filtri (permesso
  `catalog.read`). È l'API del backend così com'è.
- `POST /api/booking/groups/group-combobox` (`groupCombobox`): senza corpo, risposta `ComboboxItem[]` con i gruppi, per
  la tendina Gruppo dei Filtri (permesso `bookings.read`). È l'API del backend così com'è.
- `POST /api/catalog/discounts/discount-combobox` (`discountCombobox`): senza corpo, risposta
  `DiscountVoucherComboboxItem[]`, `{ id, value, remainingUses }`, con gli sconti ancora usabili di Sconti e voucher
  (nome, o il codice se non c'è) e i loro utilizzi rimasti, per la tendina "Voucher e sconti esistenti" del cestino
  (permesso `catalog.read`). Il mock è in `services/mocks/vouchers/vouchers.mock.ts`.

Nei mock le eliminate finiscono nello stesso cestino della pagina Database, fino al ricaricamento della pagina. I
voucher dati compaiono in Sconti e voucher e si possono applicare a un'altra prenotazione; ripristinando la prenotazione
spariscono. Il rinnovo aggiunge la prenotazione nuova, un anno dopo, alla lista; risponde come il backend per le
prenotazioni che non ci sono, quelle annullate, quelle già rinnovate e le date fuori dalla stagione successiva del mock
di Stagioni.
