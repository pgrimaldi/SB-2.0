# Dettaglio prenotazione - Frontend requests

Le modifiche che il backend deve ancora fare perché la pagina **Dettaglio prenotazione** del gestionale funzioni come la
vuole il frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con
risposta, regole ed esempi.

La pagina mostra e modifica una prenotazione intera: cliente, postazioni con date, convenzioni, pacchetti e articoli
aggiuntivi, servizi, note, riepilogo degli importi, movimenti, scontrini emessi, ingressi. Si apre con la
freccia "Apri prenotazione" di ogni riga della tabella Prenotazioni (`/bookings/reservations`) e dalla Mappa. Legge la
prenotazione con `GET /api/booking/reservations/{id}` e la salva con `PUT /api/booking/reservations/{id}`.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 6 | Dati, GET, PUT | `booking.line_additional_items` e `/api/booking/reservations/{id}` | Gli articoli aggiuntivi importati dal vecchio gestionale: collegati alla voce di listino quando c'è, altrimenti restano com'erano anche se la loro postazione cambia, con `priceListId` `null` nella risposta |
| 7 | POST | `/api/catalog/discounts/discount-code-combobox` | Senza i voucher dati con le cancellazioni |
| 8 | GET | `/api/booking/reservations/{id}/pdf` | Nuova: il riepilogo di una prenotazione in PDF, per "Stampa" di "Cosa vuoi fare?" |
| 9 | Dati | `booking.lines.line_price` | Sempre senza gli articoli aggiuntivi, come dice la sua definizione: oggi le prenotazioni salvate dal backend nuovo li hanno dentro |
| 10 | POST | `/api/notification/templates/summary-template-combobox` | Nuova: i modelli del riepilogo prenotazione, per la tendina di "Invia riepilogo prenotazione" |
| 11 | GET | `/api/notification/templates/summary-templates` | Nuova: la lista dei modelli dello stabilimento, per "Imposta modelli" |
| 12 | POST | `/api/notification/templates/summary-templates` | Nuova: crea un modello |
| 13 | PUT | `/api/notification/templates/summary-templates/{id}` | Nuova: modifica titolo, oggetto e testo di un modello |
| 14 | DELETE | `/api/notification/templates/summary-templates/{id}` | Nuova: elimina un modello |
| 15 | PUT | `/api/notification/templates/default-summary-template` | Nuova: sceglie il modello predefinito, o nessuno |
| 16 | GET, POST, PUT | `/api/booking/reservations` e `/api/booking/reservations/{id}` | `guests` è una lista di oggetti con nome, cellulare ed email, al posto di una lista di nomi |
| 17 | POST | `/api/catalog/price-lists/spot-package-combobox` | Nuova: i pacchetti per la tendina "Pacchetto" di una postazione, ognuno con le file in cui vale |
| 18 | POST | `/api/booking/reservations/{id}/price-preview` e `/api/booking/reservations/price-preview` | Nuove: il prezzo esatto che avrebbe la prenotazione con Salva, senza salvare |
| 19 | Risposta | `/api/booking/reservations/{id}` e le altre rotte che danno un `ReservationDto` | Campo nuovo `lines[].freedDates`: i giorni della postazione già liberi dopo il check-out |
| 20 | POST | `/api/booking/reservations/{id}/move` e `/api/booking/reservations/{id}/swap` | Un articolo comprato solo per certi giorni resta sui periodi che hanno quei giorni: oggi passa anche agli altri, per tutti i loro giorni, e la prenotazione costa di più |
| 21 | GET, POST, PUT | `/api/booking/reservations` e `/api/booking/reservations/{id}` | Il consenso marketing del cliente si salva con la prenotazione (`customer.marketingConsent`), e la risposta dice quando non si può ridare (`customer.isMarketingConsentLocked`) |
| 22 | POST | `/api/catalog/services/reservation-bar-service-list` | Nuova: i servizi bar da aggiungere a una prenotazione, con immagine, descrizione, varianti e il prezzo di un giorno |
| 23 | GET, PUT | `/api/booking/reservations/{id}` | Un servizio rimandato senza cambiamenti resta com'era, anche se non è più nelle Impostazioni; la risposta dà il suo tipo vero e non `automatic_price` |
| 24 | POST | `/api/catalog/services/reservation-standard-service-list` | Nuova: i servizi da aggiungere a una prenotazione, con immagine, descrizione e il prezzo di un giorno |
| 25 | POST | `/api/catalog/services/reservation-hourly-service-list` | Nuova: i servizi orari da aggiungere a una prenotazione, con immagine, descrizione e, per un giorno, gli orari e le durate con il loro prezzo |
| 26 | POST | `/api/booking/reservations/{id}/split` | Le prenotazioni divise fanno insieme il totale di prima anche quando gli extra superano la quota della prima postazione: oggi fanno di più |
| 27 | PUT | `/api/payment/entries/{id}` | La modifica di un pagamento chiede la conferma quando supera quanto resta da pagare, come la registrazione: campo nuovo `confirmOverBalance` |
| 28 | GET, POST | `/api/booking/reservations/{id}/attachments` | Il link `url` di un allegato fa scaricare il file con il suo nome, invece di aprirlo nel browser |
| 29 | POST, DELETE | `/api/booking/reservations/{id}/card-services` e `/api/booking/reservations/{id}/card-services/{lineId}` | Nuove: aggiungono alla prenotazione uno o più servizi pagati subito con la tessera del cliente, e ne tolgono uno ridando il credito. Campo nuovo `services[].isPaidWithCard` |
| 30 | DELETE | `/api/booking/reservations/{id}/moves/{moveId}` | Nuova: annulla uno spostamento. I giorni tornano sulla postazione di partenza, che si riunisce in una riga sola, o la risposta dice perché non si può |
| 31 | POST | `/api/catalog/price-lists/additional-item-combobox` | Nuova: gli articoli aggiuntivi dello stabilimento da scegliere su una postazione, ognuno con i pacchetti con cui vale |
| 32 | POST | `/api/catalog/agreement-partners/agreement-price-list-combobox` | Nuova: i listini e i voucher degli hotel convenzionati, per le tendine di una postazione. Serve anche alla cassa |
| 33 | GET, POST, PUT | `/api/booking/reservations`, `/api/booking/reservations/{id}` e `/api/catalog/quotes` | Una postazione si prenota anche con il solo voucher e con gli articoli del voucher (`voucherAdditionals`), che paga l'hotel. Il listino e il voucher sono dell'hotel scelto, i giorni minimi del voucher si controllano, e la risposta dice quanto copre il voucher |
| 34 | GET | `/api/booking/reservations/{id}/summary-message` | Nuova: il messaggio di "Invia riepilogo prenotazione" già scritto dal backend, con il modello scelto e i dati della prenotazione. Il testo di `Default` si salva nel database, in sette lingue |

## Scelte che l'agente chiede allo sviluppatore

- Sezione 6:
  - come il database distingue gli articoli fuori listino (per esempio con `item_source`, che c'è già);
  - a quale riga legare gli articoli senza postazione quando la prenotazione ne ha più di una (182 articoli) o nessuna
    (8 articoli);
  - quando "Sposta" divide una postazione in più periodi, su quale periodo resta un articolo fuori listino;
  - cosa succede ai giorni (`dates`) di un articolo fuori listino che non sono più fra quelli della postazione;
  - se il codice sconto si calcola anche sul loro prezzo.
- Sezione 8: come disegnare il foglio, perché `PdfReportWriter` oggi sa fare solo tabelle; da dove Booking legge
  indirizzo e contatti dello stabilimento, che oggi non riceve da Catalog; se la stampa va nel registro attività, come
  l'esportazione della tabella Prenotazioni. Il risultato atteso è quello della sezione.
- Sezione 9: come sistemare chi oggi usa `LinePrice` come prezzo di tutta la postazione, e le righe già salvate con gli
  aggiuntivi dentro. Il risultato atteso è quello della sezione.
- Sezioni 10 e 34:
  - come aggiungere le sette righe di `Default`, che oggi nel database non ci sono (per esempio con una migration);
  - come chiamare il segnaposto nuovo dell'indirizzo dello stabilimento, e come far sparire in `Default` i blocchi senza
    dati e cambiare "Pagamenti" in "Rimborsi";
  - come Booking, che ha la prenotazione, riceve il modello da Notification e nome, indirizzo e telefono dello
    stabilimento da Catalog (gli stessi della sezione 8).
- Sezioni da 11 a 15:
  - come chiamare i segnaposto `{{ … }}` delle 14 parole e quando metterli al posto delle parole nei testi importati
    (per esempio una volta con uno script, o a ogni lettura);
  - cosa fare di `@row`, il settore o la fila (12 modelli importati nel database locale), e di `@QRcode` (9), che fra
    le 14 parole non ci sono: finché non si decide restano nel testo come sono;
  - se correggere nei modelli importati le parole scritte male (`@pakage`, `@resttobepaid`, `@remaintobepaid`,
    `@finalbalanc`, `@phonenumbere`, `@dates`: in uno o due modelli ciascuna);
  - `MessageTemplate` ha solo il costruttore per EF (`MessageTemplate.cs:31`): servono la creazione e le modifiche.
- Sezione 16: dove stanno cellulare ed email (per esempio nella scheda cliente collegata con `customer_id`, come per
  gli ospiti importati, o in colonne nuove di `booking.guests`); se stanno nella scheda, cosa succede alla scheda quando
  si cambiano i contatti di un ospite; come dare un `id` agli ospiti, che oggi non hanno un `public_id`. Il risultato
  atteso è quello della sezione.
- Sezione 17: se i pacchetti limitati ad alcune file ma senza nessuna fila abilitata (148 nel database locale) sono
  giusti così, o se l'importazione dal vecchio gestionale ha perso le loro file. La rotta li dà comunque, con
  `idSectors` `[]`.
- Sezione 18: come riusare il calcolo del salvataggio senza scrivere niente. Oggi `ReservationWriter.ApplyAsync` calcola
  il prezzo e intanto cambia la prenotazione caricata (righe, articoli, giorni ceduti), prima di `SaveAsync`. Il
  risultato atteso è quello della sezione.
- Sezione 19: se leggere i consumi solo quando la prenotazione ha il check-out, per non aggiungere una lettura alle
  altre, o sempre. Conta per le prenotazioni importate: se qualche loro giorno non ha un consumo in
  `booking.resource_consumptions`, `POST …/released-days` lo rifiuta anche senza check-out.
- Sezione 20: se correggere le prenotazioni già divise con un articolo passato a tutto il periodo. Dalla riga sola non
  si distinguono da quelle con l'articolo comprato per tutto il soggiorno.
- Sezione 21:
  - quale `consent_source` hanno i consensi dati da qui (per esempio `admin`) e cosa scrivere in
    `consent_notice_version`, la versione dell'informativa accettata;
  - se il contatto entra anche nella lista "Marketing" dello stabilimento, e se il cambio va nel registro attività;
  - come salvare insieme prenotazione (Booking) e consenso (Notification): se il salvataggio della prenotazione non
    riesce, il consenso deve restare com'era;
  - `MarketingContact` e `MarketingSuppression` hanno solo il costruttore per EF: servono la creazione e le modifiche;
  - come far valere di nuovo una disiscrizione già annullata: l'indice unico di `marketing_suppressions` su
    stabilimento, indirizzo e canale conta anche le righe eliminate (`MarketingSuppressionConfiguration.cs:75-77`).
- Sezioni 22, 24 e 25: dove mettere il calcolo del prezzo di un servizio in un giorno, che oggi sta dentro
  `QuoteService.PriceServicesAsync`, perché le liste e il preventivo diano sempre lo stesso prezzo.
- Sezione 23:
  - come riconoscere la riga di un prezzo automatico anche quando quel prezzo è stato poi eliminato: oggi in
    `booking.service_lines` nessun campo lo dice, c'è solo `sale_item_id`;
  - se il codice sconto si calcola anche sul prezzo dei servizi che restano com'erano. Oggi si calcola sul loro prezzo
    di listino, anche quando la riga ne tiene un altro.
- Sezione 26: come dividere gli extra che non stanno nella quota della prima postazione (per esempio la parte che non ci
  sta passa alle altre prenotazioni, con la stessa descrizione, IVA e giorno), e a quale prenotazione resta il movimento
  di un extra già pagato (`payment_entry_id`), da cui dipende `extras[].isPaid`.
- Sezione 29: come salvare insieme prenotazione (Booking) e tessera (Payment), che devono riuscire o non riuscire tutte
  e due; dove tenere la somma dei servizi pagati con tessera, che nel totale si aggiunge dopo gli sconti come gli extra;
  se le due operazioni vanno nel registro attività con voci nuove o con quelle della tessera che ci sono già.
- Sezione 30:
  - se lo spostamento annullato si cancella da `booking.reservation_moves` o resta segnato come annullato: il commento
    della tabella dice che è uno storico e non cambia con la prenotazione. Nella risposta non c'è più in tutti e due i
    casi;
  - se l'annullamento va nel registro attività con una voce nuova o con `booking.reservation_moved`;
  - cosa succede alle assenze programmate messe dopo lo spostamento sui periodi che si riuniscono: oggi, quando una riga
    si rifà, quelle non ancora prese da altri si tolgono (`LinesRemovedAsync`, `SharingLedger.cs:86-101`). Meglio se
    restano.
- Sezione 33:
  - dove salvare gli articoli del voucher, con quantità, giorni e prezzo: `booking.agreement_lines` ha la quantità ma
    non i giorni, `booking.line_additional_items` ha tutto ma non dice che li paga l'hotel;
  - come dividere il voucher fra le righe di una prenotazione che passa da una postazione all'altra, quando il
    pacchetto si prezza come un periodo unico (`ContinuousPriceAsync`, che oggi non guarda i voucher).
- I nomi delle classi nuove li sceglie lo sviluppatore. Nomi e tipi dei campi della risposta sono fissi.

L'agente chiede allo sviluppatore anche ogni altra cosa interna al backend che questo documento non fissa.

## Come è oggi

- **Prenotazione**: `GET /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:311-318`, permesso
  `bookings.read`, header `ETag` con la versione) risponde `ReservationDto`
  (`Module.Booking/Application/Dtos/ReservationDtos.cs:307-315`), composto da `Build`
  (`Module.Booking/Application/Services/ReservationService.cs:674`).
- **Righe importate**: una riga importata che non cambia tiene prezzo, aggiuntivi e convenzioni (`KeepsAgreedPrice`,
  `Module.Booking/Application/Services/ReservationWriter.cs:437-456`): la prenotazione si salva com'è stata letta. Una
  riga che cambia vale il listino di oggi e, senza pacchetto, dà 422 `booking.package_required`.
- **Articoli aggiuntivi importati**: ogni riga di `booking.line_additional_items` ha `item_source` (`price_list` o
  `inventory`) e `catalog_item_id`, che secondo `item_source` è il `public_id` di una voce di listino o di un articolo
  di magazzino, oppure è vuoto
  (`Module.Booking/Infrastructure/Configurations/BookingLineAdditionalItemConfiguration.cs:34-42`). Quando la loro riga
  cambia (date, pacchetto, un aggiuntivo), il salvataggio si ferma o perde articoli:
  - **Articoli di magazzino** (`inventory` con il codice): la risposta dà il loro codice come
    `lines[].additionals[].priceListId`, senza guardare `item_source` (`ReservationService.cs:690-691`). Rimandato con
    la PUT, il preventivo lo cerca fra le voci di listino, non lo trova e risponde 404 `pricing.price_list_not_found`
    (`Module.Catalog/Application/Services/QuoteService.cs:240-244`).
  - **Articoli senza codice**: `spots[].additionals[].priceListId` è obbligatorio (`AdditionalInput`,
    `ReservationDtos.cs:114`), quindi non si possono rimandare, e `RemoveChildren` toglie tutti gli articoli delle righe
    cambiate (`ReservationWriter.cs:195-196`,
    `Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:229-235`): questi si perdono, con il loro
    prezzo.
  - **Articoli di listino che il preventivo rifiuta su quella postazione**: legati ad altri pacchetti, 422
    `pricing.additional_not_linked` (`QuoteService.cs:250-254`), oppure su una postazione con il listino di una
    convenzione, dove si cercano solo fra le voci della convenzione, 404 `pricing.price_list_not_found`
    (`QuoteService.cs:244`).
  - Le righe si rifanno anche fuori dalla PUT, sempre con `ReservationWriter.ApplyAsync`: "Sposta", scambio di
    postazioni (`ReservationService.cs:175-186`, `:299-301` e `:324-331`), giorni ceduti (`SharingService.cs:338-339`)
    e "Dividi conto" (`SplitService.cs:83-90`). Prendono gli articoli da `ReservationRequests.InputOf`, che lascia fuori
    quelli senza codice (`ReservationRequests.cs:21-23`). "Rinnova prenotazione" manda al preventivo anche quelli di
    magazzino (`RenewalService.cs:117-121`).
  - I consumi di magazzino delle righe si tolgono e si rifanno con le voci di listino (`ReservationWriter.cs:252-259`,
    `InventoryPlanner.cs:28-55`), anche se la riga non cambia: quelli di un articolo di magazzino non si rifanno.
- **Articoli senza postazione** (`booking_line_id` vuoto): restano e contano nel subtotale
  (`ReservationWriter.cs:265-266`), ma la risposta non li dà, perché prende solo quelli delle righe
  (`ReservationService.cs:690`): nella pagina il Totale è più alto della somma delle voci.
- **Prezzo delle postazioni**: `lines[].amount` è `BookingLine.LinePrice` (`ReservationService.cs:686`), la colonna
  `booking.lines.line_price`. La sua definizione dice "prezzo bloccato della riga (pacchetto), al netto degli articoli
  aggiuntivi" (`Module.Booking/Infrastructure/Configurations/BookingLineConfiguration.cs:125` e la scheda
  `shared documentation/backend/analisi-post/db/booking/booking_lines.md:224`), ma oggi ci sono due regole:
  - le prenotazioni importate la rispettano: per esempio su DEV una prenotazione da 39 € ha la riga da 15 € e tre
    aggiuntivi da 10, 10 e 4 €;
  - quelle salvate dal backend nuovo no: `ReservationWriter` scrive in `LinePrice` la somma di tutte le voci della
    postazione, aggiuntivi compresi (`Module.Booking/Application/Services/ReservationWriter.cs:221` e `:548`).
- **PDF**: il backend ne fa già in Booking e in Payment, tutti elenchi: la tabella Prenotazioni
  (`BookingListExportWriter`, `Module.Booking/Infrastructure/Infras/BookingListExportWriter.cs:40`) e le prenotazioni
  senza postazione, con `GET /api/booking/map/orphans/pdf` (`Module.Booking/Endpoints/Endpoints.cs:264`,
  `OrphanReportService.PdfAsync`, `Module.Booking/Application/Services/MapResetHandler.cs:114`). Li disegna
  `PdfReportWriter.Write` (`BuildingBlocks.Infrastructure/Export/PdfReportWriter.cs:31`), che riceve una sola tabella
  con titolo e righe sotto il titolo (`PdfTableReport`, `:15`), con i testi di `Module.Booking/Resources` nelle sette
  lingue. Nessuna API dà il PDF di una prenotazione sola.
- **Modelli dei messaggi**: la tabella c'è, `notification.templates` (`MessageTemplate`,
  `Module.Notification/Domain/Entities/MessageTemplate.cs`), con quelli importati dal vecchio gestionale, ma nessuna API
  la legge: il modulo Notification non ha rotte (`Boot/Program.cs:168-173` registra solo quelle degli altri moduli). Nel
  database locale i modelli attivi del riepilogo prenotazione sono 59, di 25 stabilimenti: 32 per email e 27 per
  WhatsApp. Nessuno è di piattaforma (`property_id` vuoto) e nessuno stabilimento ne ha due predefiniti.
- **Ospiti**: per il backend sono solo nomi. `Guests` è una lista di testi sia nella richiesta sia nella risposta
  (`Module.Booking/Application/Dtos/ReservationDtos.cs:154` e `:310`), e la risposta dà i `FullNameSnapshot`
  (`ReservationService.cs:714`).
  - La tabella `booking.guests` (`Module.Booking/Domain/Entities/BookingGuest.cs`) ha già `customer_id`, la scheda
    cliente dell'ospite con cellulare ed email: gli ospiti importati spesso ce l'hanno, ma la risposta non la legge e
    quelli nuovi nascono senza (`BookingGuest.Create(…, null)`, `ReservationService.cs:108` e `:533`). Non ha un
    `public_id`.
  - Il salvataggio riconosce gli ospiti dal nome (`SyncGuests`, `:527-534`): due ospiti con lo stesso nome non si
    distinguono, e cambiare il nome toglie l'ospite e ne crea un altro.
  - Il nome può avere 200 caratteri per la validazione (`ReservationValidators.cs:17` e `:68`), ma la colonna
    `full_name_snapshot` ne tiene 160.
  - Copiano gli ospiti con il solo nome anche "Rinnova prenotazione" (`RenewalService.cs:128-129`) e
    `ReservationRequests.StateOf` (`ReservationRequests.cs:37`).
- **Pacchetti di una postazione**: la tendina legge `POST /api/catalog/price-lists/package-combobox`
  (`Module.Catalog/Endpoints/PriceListEndpoints.cs:133-134`, `PriceListPanelsService.PackageComboboxAsync`,
  `Module.Catalog/Application/Services/PriceListPanelsService.cs:81-83`), che dà id e nome di tutti i pacchetti dello
  stabilimento. Il salvataggio però ne rifiuta alcuni, e il gestore lo scopre solo dopo Salva:
  - quelli limitati ad altre file: 422 `pricing.package_not_for_sector`
    (`Module.Catalog/Application/Services/QuoteService.cs:213-214`). Nel database locale sono limitati 339 pacchetti
    su 821, e 148 di questi non hanno nessuna fila abilitata: non si vendono in nessuna postazione
    (`Module.Catalog/Domain/Entities/PriceList.cs:27-28`);
  - quelli che si vendono solo online, se la prenotazione non li ha già: 422 `pricing.package_online_only`
    (`QuoteService.cs:155-160` e `:212`).
- **Prezzo prima di Salva**: il frontend lo stima con `POST /api/catalog/quotes`, che però non conosce la prenotazione.
  Il prezzo vero lo fa `ReservationWriter.ApplyAsync` (`ReservationWriter.cs:102`), che aggiunge al preventivo:
  - il prezzo concordato delle righe importate che non cambiano (`KeepsAgreedPrice`, `:437`); le altre valgono il
    listino di oggi anche se non cambiano. La risposta della `GET` non dice quali righe hanno il prezzo concordato
    (`is_price_locked`);
  - il prezzo del soggiorno intero (`ContinuousPriceAsync`, `:580`) e i periodi separati con un pacchetto cumulativo
    (`CumulativeBlocksAsync`, `:623`);
  - i pacchetti solo online e il codice sconto che la prenotazione ha già (`appliedPriceLists` e `previousDiscount`,
    `:175-178`), che il preventivo chiamato dal frontend rifiuta.
- **Giorni liberi dopo il check-out**: il check-out libera i consumi della prenotazione da oggi in poi (`CheckOutAsync`,
  `Module.Booking/Application/Services/ReservationService.cs:413-429`), ma la risposta non dice quali giorni sono
  liberi. Chi prova a metterli fra le assenze programmate riceve 422 `booking.day_not_releasable` da `POST
  /api/booking/reservations/{id}/released-days` (`Module.Booking/Application/Services/SharingService.cs:137-141`).
  `checkedOutAt` non basta a saperlo: se dopo il check-out si cambia la postazione, il salvataggio rifà la riga e i suoi
  giorni tornano occupati (`ReservationWriter.cs:330` e `:352-354`), mentre `checkedOutAt` resta.
- **Articoli di certi giorni quando una riga si divide**: "Sposta" di alcuni giorni (`MoveAsync`,
  `Module.Booking/Application/Services/ReservationService.cs:159-196`) divide la riga in più periodi, ognuno con gli
  articoli dati da `ReservationRequests.InputOf` (`ReservationRequests.cs:21-23`). `InputOf` tiene di `Dates` solo i
  giorni del periodo, ma tiene l'articolo anche quando non ne resta nessuno. Una lista di giorni vuota vuol dire "tutto
  il soggiorno" (`AdditionalInput`, `ReservationDtos.cs:113-114`; `QuoteService.cs:259`;
  `Module.Booking/Domain/Entities/BookingLineAdditionalItem.cs:48`), quindi l'articolo vale, e si paga, per tutti i
  giorni di quel periodo. Lo scambio di postazioni divide le righe allo stesso modo (`SwappedSpots`,
  `ReservationService.cs:317-334`).
- **Consenso marketing**: la `GET` lo legge (`ReservationCustomerDto`, `ReservationDtos.cs:266-267`), ma nessuna rotta
  lo scrive. `CustomerInput` (`ReservationDtos.cs:107`) non ha il campo e `IMarketingConsents` sa solo leggere
  (`Shared/Contracts/Notification/IMarketingConsents.cs:15-22`). La lettura guarda solo `marketing_contacts`
  (`Module.Notification/Application/Services/MarketingConsents.cs:17-33`) e non `marketing_suppressions`, dove stanno
  le disiscrizioni. Nel database locale i 7.181 contatti sono tutti `unknown`; 17 hanno un'email fra le 434
  disiscrizioni importate, tutte con motivo `unsubscribe_link` e senza stabilimento, e la pagina non lo può sapere.
- **Servizi bar da aggiungere**: `POST /api/catalog/services/bar-service-list`
  (`Module.Catalog/Endpoints/ServicePanelEndpoints.cs:25`, `ServicePanelsService.BarTableAsync`,
  `Module.Catalog/Application/Services/ServicePanelsService.cs:76-80`) è la tabella delle Impostazioni: dà id, nome,
  categoria e prezzo base, una pagina alla volta. Immagine, descrizione e varianti si leggono solo un servizio alla
  volta (`get-bar-service-general-info` e `get-bar-service-prices`). Il prezzo che la prenotazione paga può essere un
  altro: con i prezzi per periodo vale quello del periodo del giorno (`QuoteService.cs:402-405`).
- **Servizi e servizi orari da aggiungere**: `standard-service-list` e `hourly-service-list`
  (`ServicePanelEndpoints.cs:27-30`, `ServicePanelsService.cs:82-92`) sono le tabelle delle Impostazioni, una pagina
  alla volta. La prima dà id, nome e prezzo base, la seconda solo id e nome. Immagine e descrizione si leggono un
  servizio alla volta. Orari e durate di un servizio orario sono divisi in due rotte, per tutti i periodi insieme:
  `get-hourly-service-prices` e `get-hourly-service-booking-options`. Nel database locale uno stabilimento ha al massimo
  30 servizi e 13 servizi orari. Categoria e varianti le hanno solo i servizi bar.
- **Servizi che non cambiano**: quando `services` cambia, anche solo per un servizio in più, il salvataggio toglie tutte
  le righe dei servizi e le rifà con quelli ricevuti (`Module.Booking/Application/Services/ServiceWriter.cs:84-94`).
  Ognuno si cerca di nuovo in Catalog, anche con `lineId` e `manualPrice`, quindi alcuni non si possono rimandare:
  - un servizio eliminato dalle Impostazioni dà 404 `booking.service_not_found` (`ServiceWriter.cs:54-55`).
    L'eliminazione non guarda se è in una prenotazione
    (`Module.Catalog/Application/Services/ServiceItemsService.cs:199-204`);
  - una riga importata senza `sale_item_id` non ha un `serviceId` da mandare, e nella richiesta è obbligatorio
    (`ServiceInput`, `ReservationDtos.cs:137-139`);
  - un servizio orario importato non ha `time_slot_id` e dà 422 `validation.required` (`ServiceWriter.cs:60-61`);
  - una variante eliminata o rinominata dà 404 `pricing.variant_not_found` (`QuoteService.cs:414-419`).

  Nel database locale, su 8.382 prenotazioni con servizi, 1.844 ne hanno almeno uno senza `sale_item_id` (335 righe) o
  orario senza `time_slot_id` (1.588 righe); altre righe di servizi bar, 111 in 97 prenotazioni, hanno una variante che
  il servizio non ha. In più la `GET` dà `kind` `automatic_price` a ogni riga il cui servizio non è in Catalog
  (`ServicesOf`, `ReservationService.cs:568`): la pagina non distingue un servizio eliminato da un prezzo automatico,
  che non va rimandato. È stato controllato nel codice, non con una prova.

  Una prenotazione di soli servizi con una di queste righe oggi non si salva per niente, nemmeno per cambiare la nota: i
  servizi non si possono rimandare, e senza postazioni né servizi la `PUT` dà 400 (`ReservationValidators.cs:44-45`).
  Nel database locale sono 1.280 su 6.199.
- **Extra e "Dividi conto"**: gli extra restano tutti alla prenotazione di partenza e la sua quota li comprende.
  `SplitAsync` fissa il totale di ogni prenotazione con `FixTotal`
  (`Module.Booking/Application/Services/SplitService.cs:93-94`), che toglie gli extra dalla quota senza scendere sotto
  zero (`Module.Booking/Domain/Entities/Reservation.cs:246-250`); poi `ApplyPricing` li riaggiunge (`:298`). Quando gli
  extra superano la quota, il totale della prenotazione di partenza è la somma dei suoi extra e non la quota, e le
  prenotazioni divise insieme superano il totale di prima. È stato provato eseguendo `FixTotal` su una copia del codice,
  non con l'API.
- **Pagamento oltre il residuo**: `POST /api/booking/reservations/{id}/payments` dà 409
  `booking.payment_exceeds_balance` quando l'importo supera `BalanceDue` e `confirmOverBalance` è `false`
  (`RecordPaymentAsync`, `Module.Booking/Application/Services/ReservationService.cs:341-342`).
  `PUT /api/payment/entries/{id}` invece non guarda il residuo: accetta qualunque importo fino a 1.000.000 €
  (`UpdateAsync`, `Module.Payment/Application/Services/ReservationPayments.cs:140`), e `UpdateEntryRequest` non ha un
  campo per la conferma (`Module.Payment/Application/Dtos/LedgerDtos.cs:27`). Payment legge già il residuo di una
  prenotazione con `IReservationSummaries` per i link di pagamento (`PaymentLinkService.cs:80`). È stato controllato nel
  codice, non con una prova.
- **Servizi pagati con la tessera**: `POST /api/payment/prepaid-cards/{id}/charges`
  (`Module.Payment/Endpoints/Endpoints.cs:178`, `PrepaidCardService.ChargeAsync`,
  `Module.Payment/Application/Services/PrepaidCardService.cs:147-174`) scala il credito ma non tocca la prenotazione: il
  servizio non compare, e per un servizio orario la sua ora resta libera per gli altri. I pezzi che servono però ci sono
  già:
  - la colonna `booking.service_lines.is_paid_with_wallet`, "la riga è stata pagata col borsellino/tessera prepagata"
    (`Module.Booking/Infrastructure/Configurations/BookingServiceLineConfiguration.cs:112-116`). Nessuno la scrive: nel
    database locale è `false` in tutte le righe;
  - il pagamento di una prenotazione con la tessera, che oggi si fa solo dal sito: `OnlinePrepaidCards.PayAsync`
    (`Module.Payment/Application/Services/OnlinePrepaidCards.cs:38-71`) in una transazione scala il credito, registra
    l'incasso con metodo `prepaid_card` e origine `wallet`, li collega e aggiorna gli importi della prenotazione;
  - il ritorno del credito: per un addebito `ReverseChargeAsync` (`PrepaidCardService.cs:177-199`), per una prenotazione
    annullata `RefundAllAsync`, che registra anche l'uscita
    (`Module.Payment/Application/Services/ReservationPayments.cs:244-258`).

  Un cliente ha al massimo una tessera attiva in uno stabilimento (indice unico `uq_payment_wallet_accounts_scope`,
  `Module.Payment/Infrastructure/Configurations/WalletAccountConfiguration.cs:96-99`), quindi una prenotazione ne ha al
  massimo una: non serve scegliere quale.
- **Annullare uno spostamento**: "Sposta" divide la riga e scrive uno spostamento in `booking.reservation_moves`
  (`MoveAsync`, `Module.Booking/Application/Services/ReservationService.cs:159-196`, e `ReservationMove.Record`), che la
  risposta dà in `moves` (`:726-727`). Nessuna rotta lo toglie. Riportare i giorni indietro con un altro
  `POST …/move` non basta: `MoveAsync` rimanda ogni riga con le sue date e `ReservationWriter.ApplyAsync` non riunisce
  quelle vicine, quindi la postazione resta divisa in più righe, e `moves` ha due spostamenti invece di nessuno. È stato
  controllato nel codice, non con una prova.
- **Convenzioni e voucher** (controllato nel codice, non con una prova):
  - **Listini degli hotel**: si leggono solo con `agreements.manage`
    (`GET /api/catalog/agreement-partners/{id}/price-lists`, `Module.Catalog/Endpoints/AgreementEndpoints.cs:71-74`),
    un hotel alla volta. Per prenotare basta invece `catalog.read`, con cui si leggono solo i nomi degli hotel
    (`agreement-partner-combobox`, `:30`).
  - **Voucher da solo**: il preventivo vuole sempre un pacchetto (`QuoteValidators.cs:30-32`) e il salvataggio risponde
    422 `booking.package_required` (`ReservationWriter.cs:168-169`), tranne che per una riga importata che non cambia.
    Con un pacchetto, il voucher si toglie dal suo prezzo fino a 0 (`QuoteService.cs:226-236`).
  - **Articoli del voucher**: nessun campo li manda. Nel database locale i voucher sono 277 pacchetti e 25 articoli.
  - **Hotel e listino**: il salvataggio controlla solo che un hotel ci sia (`ReservationValidators.cs:79-80`). I listini
    si cercano fra tutti quelli dello stabilimento (`FindPriceListsAsync`, `AgreementRepository.cs:65-66`): passa anche
    quello di un altro hotel, e in `agreementPriceListId` passa anche un voucher, perché il tipo si controlla solo per
    `voucherPriceListId` (`QuoteService.cs:205-209` e `:229`).
  - **Giorni minimi**: `AgreementPriceList.MinBookingDays` si imposta con le API delle convenzioni, ma né il preventivo
    né il salvataggio lo leggono.
  - **Risposta**: `ReservationLineDto` (`ReservationDtos.cs:245-249`) ha `voucherPriceListId` ma non il nome del voucher
    né quanto copre, che è salvato in `booking.agreement_lines.applied_price` (`ReservationWriter.cs:230-231`).

## 6. Gli articoli aggiuntivi delle righe importate

### Cosa ci serve

Una prenotazione importata tiene tutti i suoi articoli aggiuntivi, anche quando la postazione che li ha cambia. Ogni
articolo attivo è in uno di questi due casi:

- **Di listino**: il suo nome (`name_snapshot`, senza spazi ai lati e senza differenze fra maiuscole e minuscole) è
  quello di una sola voce non cancellata dello stesso stabilimento in `catalog.pricing_price_lists` con `kind`
  `additional`, e il preventivo accetta quella voce sulla sua postazione. Ha `item_source` `price_list` e in
  `catalog_item_id` il `public_id` della voce. Quelli già collegati a una voce che il preventivo accetta restano come
  sono.
- **Fuori listino**: tutti gli altri. Restano com'erano, anche dopo i salvataggi che cambiano la loro postazione.

Nel collegarli cambiano solo `item_source` e `catalog_item_id`: nome, quantità, giorni e prezzo restano come sono. Gli
articoli senza postazione si legano a una riga della loro prenotazione, così si vedono nella pagina e non si perdono.

Regole delle API:

- `GET /api/booking/reservations/{id}`: `lines[].additionals[].priceListId` è il `public_id` della voce per gli articoli
  di listino e **`null` per quelli fuori listino**, mai il codice dell'articolo di magazzino. Gli altri campi (`name`,
  `quantity`, `dates`, `amount`) sono come oggi. Vale per tutte le risposte che danno un `ReservationDto`.
- `PUT /api/booking/reservations/{id}`: la richiesta non cambia. Il frontend manda in `spots[].additionals` solo gli
  articoli con `priceListId`; quelli fuori listino li tiene il backend da solo, come fa già con i servizi che la
  richiesta non ha.
- Un articolo fuori listino resta sulla sua postazione (`spotId`), con lo stesso nome, quantità e prezzo, anche se
  cambiano date, pacchetto o convenzione. Se la postazione si toglie dalla prenotazione, si toglie con lei.
- Il suo prezzo (`line_total`) resta dentro `amounts.subtotal` e `amounts.total`, sommato alle voci del preventivo.
- I suoi consumi di magazzino restano quelli che erano.
- Una prenotazione rimandata com'è stata letta resta uguale, come oggi. `KeepsAgreedPrice` confronta gli articoli della
  richiesta con tutti quelli che hanno un codice (`ReservationWriter.cs:452-455`): quelli fuori listino, che il frontend
  non manda, vanno lasciati fuori dal confronto, altrimenti la riga risulta cambiata e perde il prezzo concordato.
- Le stesse regole valgono per "Sposta", lo scambio di postazioni, i giorni ceduti e "Dividi conto": ogni articolo fuori
  listino c'è **una volta sola**, sulla sua postazione o su quella che la sostituisce.
- "Rinnova prenotazione" copia solo gli articoli di listino, come fa già oggi con quelli senza codice: la prenotazione
  nuova si calcola con il listino della nuova stagione.
- Le prenotazioni create dal gestionale nuovo hanno solo articoli di listino: per loro non cambia niente.

Una prova fatta sul database locale, solo in lettura, sulle prenotazioni non annullate e fuori dal cestino. Un articolo
può essere in più righe della tabella:

| Articoli importati | Articoli | Prenotazioni |
|---|---|---|
| Di magazzino, con lo stesso nome di una sola voce di listino | 11.090 | 9.505 |
| Di magazzino, senza una voce di listino con lo stesso nome | 3.035 | 2.567 |
| Senza codice (nessuno ha una voce di listino con lo stesso nome) | 265 | 224 |
| Senza postazione (`booking_line_id` vuoto) | 911 | 789 |
| Legati nel listino ad altri pacchetti, non a quello della loro postazione | 76 | 58 |
| Su una postazione con il listino di una convenzione | 28 | 15 |

### Le righe con il listino di una convenzione

- Le righe importate con il listino di una convenzione (`booking.agreement_lines` con `list_type` `regular`) restano
  **senza `price_list_id`**. Se fossero collegate al pacchetto con lo stesso nome, il prezzo concordato si perderebbe al
  primo salvataggio: la richiesta non può avere tutti e due i listini (400,
  `Module.Booking/Application/Validators/ReservationValidators.cs:77-78`), il frontend manda solo quello della
  convenzione, e `KeepsAgreedPrice` vuole lo stesso pacchetto della riga (`ReservationWriter.cs:441`).
- Nel database locale sono 423 le righe così che hanno un solo pacchetto con lo stesso nome. Le righe collegate secondo
  il backend sono 281.097, quasi quante quelle senza una convenzione (281.094): lo script sembra già saltarle. L'agente
  lo controlla nello script `scripts_riconcilia_pacchetti.py`, che non è in questo repository, e nel travaso.

### Esempio

`GET /api/booking/reservations/{id}` di una prenotazione importata con una sdraio, che è nel listino, e una cassaforte,
che non c'è (solo i campi che servono):

```json
{
  "lines": [
    {
      "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
      "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204",
      "packageName": "Ombrellone e 2 lettini",
      "additionals": [
        {
          "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301",
          "name": "Sdraio",
          "quantity": 1,
          "dates": [],
          "amount": 10.0
        },
        { "priceListId": null, "name": "Cassaforte", "quantity": 1, "dates": [], "amount": 10.0 }
      ]
    }
  ]
}
```

La stessa prenotazione salvata con due sdraio, `PUT /api/booking/reservations/{id}`. La cassaforte non è nella richiesta
e nella risposta c'è ancora, uguale a prima:

```json
{
  "spots": [
    {
      "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
      "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204",
      "additionals": [
        { "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301", "quantity": 2, "dates": [] }
      ]
    }
  ]
}
```

## 7. POST `/api/catalog/discounts/discount-code-combobox`

### Com'è oggi

La tendina del popup "Applica codice sconto" (voce di "Cosa vuoi fare?" della pagina) dà i codici degli sconti attivi
con codice (`DiscountsService.CodeComboboxAsync`, `Module.Catalog/Application/Services/DiscountsService.cs:172-173`,
`ListActiveCodesAsync`, `Module.Catalog/Infrastructure/Repositories/DiscountRepository.cs:103-108`). Fra questi ci sono
anche i voucher dati con una cancellazione (`Discount.IssueForCancellation`,
`Module.Catalog/Domain/Entities/Discount.cs:63`).

### Cosa ci serve

- Nella tendina ci sono solo gli sconti creati dal gestore, cioè quelli con `IssuedForReservationId` `null`
  (`Discount.cs:33`). Gli altri valgono una volta sola per un cliente, e aumentano a ogni cancellazione.
- Cambia solo la tendina: la `PUT` accetta i loro codici in `discountCode` come oggi. Il gestore li scrive nel campo
  sotto la tendina.
- Campi, ordine, permesso ed errori restano come sono.

## 8. GET `/api/booking/reservations/{id}/pdf`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/booking/reservations`, con il permesso `bookings.read` come
  `GET /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:311-318`), che risponde con il riepilogo
  della prenotazione in PDF. Trova le stesse prenotazioni di quella lettura (`ReservationService.GetAsync`,
  `Module.Booking/Application/Services/ReservationService.cs:198-204`, anche per chi ha le postazioni limitate).
- È la voce "Stampa" di "Cosa vuoi fare?": il gestore stampa il foglio o lo dà al cliente.
- Un foglio A4 verticale, nella lingua della richiesta (`IRequestLanguage`) come il PDF della tabella Prenotazioni, da
  destra a sinistra in arabo; giorni come `dd/MM/yyyy` e importi con due decimali, come in quel PDF.
- Il contenuto, in quest'ordine. Un dato che manca si salta, con la sua etichetta; una parte senza righe non compare.

| Parte | Cosa contiene | Da dove |
|---|---|---|
| Stabilimento | Nome, indirizzo, CAP, città e provincia, telefono, email | Gli stessi valori di `GET /api/catalog/property-info/bathhouse-configuration-general` (`BathhouseGeneralDto`, `Module.Catalog/Application/Dtos/PropertyInfoDtos.cs:44`) |
| Prenotazione | Titolo "Riepilogo prenotazione", numero, codice, nome del cliente, primo e ultimo giorno | `bookingNumber`, `reservationCode`, `customer.fullName`, `from`, `to` |
| Postazioni | Per ogni riga: postazione e settore, dal, al, pacchetto con il prezzo; sotto, ogni aggiuntivo con quantità e prezzo | `lines[]` |
| Servizi | Per ogni servizio: nome, quantità, giorno, orario, prezzo | `services[]` |
| Tavoli | Per ogni tavolo: nome, giorno, orario, coperti | `tables[]` |
| Spese extra | Per ogni extra: descrizione e importo | `extras[]` |
| Importi | "Sconto", "Incremento" e "Adeguamento prezzo", Totale, Pagato, Resta da pagare | `amounts` |
| In fondo | Data e ora di stampa, in ora italiana | Come nel PDF della tabella Prenotazioni |

- Il prezzo del pacchetto è `lines[].amount`, senza gli aggiuntivi (sezione 9), che hanno la loro riga.
- Le differenze con il Totale sono al massimo tre righe, ognuna solo se non è zero: "Sconto" (`codeDiscount` e
  `manualDiscountAmount`, con il segno meno), "Incremento" (`surchargeAmount`) e "Adeguamento prezzo", quello che manca
  per arrivare a `amounts.total`, per esempio con un prezzo applicato. Così le righe fanno sempre il Totale. È lo stesso
  calcolo di "Stampa preconto" del frontend.
- Senza `bookings.amounts` non c'è nessun prezzo e la parte Importi non compare. Il nome del cliente segue i permessi di
  chi stampa, come nella lettura della prenotazione.
- **Non ci sono** le note, le icone informative, gli ospiti, i contatti del cliente e i movimenti: il foglio può finire
  in mano al cliente, e le note sono dello staff.

### Richiesta

`GET /api/booking/reservations/{id}/pdf` senza parametri. Lo stabilimento è quello del token.

### Risposta

200 con il file, `Content-Type` `application/pdf` e in `Content-Disposition` il nome `prenotazione-<numero>.pdf`, per
esempio `prenotazione-LDM-0042.pdf`.

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.read` |
| 403 | `booking.property_required` | Token senza stabilimento |
| 404 | `booking.reservation_not_found` | La prenotazione non c'è, è di un altro stabilimento o non è visibile a chi ha le postazioni limitate |

## 9. Il prezzo delle postazioni senza gli aggiuntivi

### Cosa ci serve

- `lines[].amount` è **sempre il prezzo del pacchetto senza gli articoli aggiuntivi**, che hanno il loro prezzo in
  `lines[].additionals[].amount`. Vale per tutte le prenotazioni: importate, create e salvate dal backend nuovo.
- Vale lo stesso per `lines[].amount` di `GET /api/booking/map/reservations`, che dà lo stesso valore
  (`Module.Booking/Application/Services/MapService.cs:115`).
- Cambia solo cosa c'è in `LinePrice`: `amounts.subtotal`, `amounts.total` e gli altri importi restano gli stessi.
- Due punti oggi usano `LinePrice` come prezzo di tutta la postazione e vanno controllati: il subtotale dopo "Dividi
  conto" (`Module.Booking/Domain/Entities/Reservation.cs:248`) e le quote di "Dividi conto"
  (`Module.Booking/Application/Services/SplitService.cs:71`).
- Perché serve: la pagina, il pannello della Mappa e i fogli da stampare mostrano il pacchetto e sotto ogni aggiuntivo.
  Con gli aggiuntivi anche dentro il prezzo della postazione il cliente li vede due volte: 405 € di pacchetto e 20 € di
  sdraio, con un totale di 405 €.

## 10. POST `/api/notification/templates/summary-template-combobox`

### Cosa ci serve

- La tendina del popup "Invia riepilogo prenotazione" (voce di "Cosa vuoi fare?" della pagina): il gestore sceglie con
  quale modello scrivere il messaggio al cliente. Risponde con `ComboboxItem` (`Shared/Dtos/TableQuery.cs:41`), senza
  corpo né paginazione, come le altre tendine del backend.
- Il permesso è `bookings.read` (`Shared/Security/Permissions.cs:24`), quello della pagina, come
  `POST /api/booking/groups/group-combobox` (`Module.Booking/Endpoints/Endpoints.cs:81-83`). Lo stabilimento è quello
  del token: il frontend non lo manda mai.
- È una rotta del modulo Notification, che oggi non ne ha. Quello che serve al modulo prima della sua prima API
  (progetto, struttura, `NotificationErrors`) è in "Prima di tutto" di
  `impostazioni/Configurazione email - Frontend requests.md`: va fatto qui se non c'è ancora.
- Le voci sono i modelli con `TemplateKind` `ReservationSummary` e `IsActive` `true`
  (`Module.Notification/Domain/Entities/MessageTemplate.cs:15` e `:22`), non eliminati (il filtro globale,
  `Module.Notification/Infrastructure/DbContext.cs:112`):
  - quelli dello **stabilimento del token**, di qualunque canale: il popup ha un messaggio solo per email, WhatsApp e
    stampa;
  - quello **di piattaforma** (`PropertyId` `null`, `:14`), con titolo `Default`: è il messaggio di Summer Booking,
    uguale per tutti gli stabilimenti. Oggi non c'è e va aggiunto, con i testi della sezione 34, così la tendina ha una
    voce anche per chi non ha modelli suoi. È salvato in sette lingue: la tendina dà solo quello nella lingua di
    `Accept-Language`.
- In quest'ordine:
  1. il modello **predefinito** dello stabilimento (`IsDefault`, `:23`), se c'è. L'indice ne permette uno per canale: se
     fossero di più, qui va quello modificato per ultimo e gli altri stanno al punto 3;
  2. `Default`;
  3. gli altri per titolo, con l'ordinamento naturale (`NaturalSort.Collation`,
     `BuildingBlocks.Infrastructure/Persistence/NaturalSort.cs:9`), e poi per id.
- La **prima voce** è quella che il popup sceglie all'apertura: per questo l'ordine conta e non serve un campo in più.

### Richiesta

`POST /api/notification/templates/summary-template-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene. Uno stabilimento senza modelli suoi ha solo `Default`.

```json
[
  { "id": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c01", "value": "Default" },
  { "id": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c02", "value": "Codice prenotazione" },
  { "id": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03", "value": "Preventivo" },
  { "id": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c04", "value": "Riepilogo 1" }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `id` | string (UUID) | `PublicId` del modello |
| `value` | string | Il titolo (`Title`) così come è salvato, uguale in tutte le lingue; al massimo 160 caratteri |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.read` |
| 403 | `notification.property_required` | Token senza stabilimento |

## 11. GET `/api/notification/templates/summary-templates`

### Cosa ci serve

- "Imposta modelli" del popup "Invia riepilogo prenotazione": la lista dei modelli dello stabilimento, con sotto un
  form solo per crearne uno o modificarne uno della lista. Le API sono cinque, dalla sezione 11 alla 15. Il frontend
  rilegge la lista dopo ogni salvataggio ed eliminazione.
- Queste regole valgono per **tutte e cinque**:
  - i modelli sono gli stessi della tendina (sezione 10): `TemplateKind` `ReservationSummary`, `IsActive` `true`, non
    eliminati, di qualunque canale e lingua, ma **solo quelli dello stabilimento del token**. `Default`, il modello di
    piattaforma, non c'è nella lista e nessuno lo cambia: con il suo id la risposta è 404, come per il modello di un
    altro stabilimento;
  - lo stabilimento è quello del token: il frontend non lo manda mai;
  - la lettura vuole `bookings.read`, come la tendina; le altre quattro `catalog.settings`
    (`Shared/Security/Permissions.cs:18`), come `Configurazione email`: il modello vale per tutto lo stabilimento;
  - come le altre scritture del backend, vanno nel registro attività.
- **Le parole che diventano dati.** Nel testo e nell'oggetto il gestore scrive queste 14 parole; nel messaggio al loro
  posto c'è il dato della prenotazione (sezione 34). Sono **fisse e in inglese, uguali in tutte le lingue dell'app**:
  non si traducono mai. Sono quelle del vecchio gestionale, più tre nuove:

| Parola | Dato | Nei modelli importati |
|---|---|---|
| `@fullname` | Nome e cognome del cliente | sì |
| `@location` | Le postazioni | sì |
| `@date` | Le date della prenotazione | sì |
| `@package` | I pacchetti | sì |
| `@additionalitems` | Gli articoli aggiuntivi | sì |
| `@barservices` | I servizi bar | nuova |
| `@additionalservices` | I servizi | sì |
| `@hourlyservices` | I servizi orari | nuova |
| `@total` | Il prezzo totale | sì |
| `@finalbalance` | Il saldo finale | sì |
| `@deposit` | L'acconto | sì |
| `@payments` | Quanto è stato pagato oltre l'acconto | nuova |
| `@remainstobepaid` | Quanto resta da pagare | sì |
| `@phonenumber` | Il telefono dello stabilimento | sì |

- Nelle API ci sono sempre queste parole, in lettura e in scrittura. Nel database vanno i segnaposto `{{ … }}` del
  progetto (`MessageTemplateConfiguration.cs:76`): li traduce il backend nei due sensi e tiene allineato
  `PlaceholderKeysUsed` (`:86`). `PlaceholderKey` (`Module.Notification/Domain/Enums/PlaceholderKey.cs:8-17`) oggi ha 7
  valori e non copre tutte e 14 le parole.
  - `@payments` è `paid` − `deposit` della prenotazione: per esempio un extra già pagato, o il saldo. Così
    `@finalbalance` meno `@deposit` meno `@payments` fa `@remainstobepaid`. Senza altri pagamenti è 0; è negativo se è
    stato restituito più di quanto pagato oltre l'acconto.
  - Una parola vale solo se è intera: dopo non c'è una lettera o una cifra (`@dates` resta testo) e prima non c'è una
    lettera o una cifra (`info@location.it` resta testo), a meno che lì finisca un'altra parola dell'elenco: alcuni
    modelli importati le scrivono attaccate, per esempio `@additionalitems@additionalservices`.
  - Maiuscole e minuscole non contano: `@Date` vale `@date`, e si rilegge `@date`.
  - Ogni altra `@` è testo normale e resta com'è, senza errori.
  - Per il resto un testo salvato e riletto è uguale a quello scritto, a capo compresi, tolti gli spazi all'inizio e
    alla fine.
- Il testo è semplice, senza HTML: il frontend lo mostra e lo rimanda come testo.

### Richiesta

`GET /api/notification/templates/summary-templates` senza parametri.

### Risposta

200 con un array, senza paginazione, per titolo con l'ordinamento naturale (`NaturalSort.Collation`) e poi per id. Senza
modelli è `[]`.

```json
[
  {
    "idTemplate": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03",
    "title": "Preventivo",
    "subject": "Il tuo preventivo",
    "body": "Ciao @fullname,\necco il preventivo.\n\n@date\n\nTotale: @total",
    "isDefault": true,
    "version": "q1n0c5Vb2Zr8x7Kt"
  }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `idTemplate` | string (UUID) | `PublicId` del modello |
| `title` | string | Il titolo, al massimo 160 caratteri |
| `subject` | string o `null` | L'oggetto dell'email, al massimo 255 caratteri. `null` solo nei modelli importati che non ce l'hanno (18 su 59 nel database locale) |
| `body` | string | Il testo, con le parole della tabella |
| `isDefault` | boolean | `true` per il modello predefinito, al massimo uno |
| `version` | string | Versione da rimandare in `If-Match` (sezione 13): solo di `title`, `subject` e `body` (`VersionTag.FromHash`), così cambiare il predefinito non la cambia |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.read` |
| 403 | `notification.property_required` | Token senza stabilimento |

## 12. POST `/api/notification/templates/summary-templates`

### Cosa ci serve

- "Salva" di un modello nuovo. Nasce attivo, non predefinito, con `Channel` `Any`, perché lo stesso modello vale per
  email, WhatsApp e stampa, e con la lingua di default della colonna.
- Il titolo è unico fra i modelli della lista, di qualunque canale e lingua, senza distinguere maiuscole e minuscole né
  gli spazi ai lati: la tendina mostra solo il titolo.

### Richiesta

```json
{
  "title": "Riepilogo 2",
  "subject": "La tua prenotazione è confermata",
  "body": "Ciao @fullname,\n\nLa tua prenotazione è confermata.\n\n@date"
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `title` | string | Obbligatorio, al massimo 160 caratteri |
| `subject` | string | Obbligatorio, al massimo 255 caratteri: il modello serve anche per l'email |
| `body` | string | Obbligatorio, al massimo 4000 caratteri (il più lungo di oggi ne ha 1785) |

### Risposta

201. Il frontend non legge il corpo.

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` con `errors[]` | `validation.required` o `validation.max_length` (con `max`) su `title`, `subject`, `body` |
| 409 | `notification.template_title_taken` (nuovo) | C'è già un modello con quel titolo |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.settings` |
| 403 | `notification.property_required` | Token senza stabilimento |

## 13. PUT `/api/notification/templates/summary-templates/{id}`

### Cosa ci serve

- "Salva" di un modello aperto con la matita: cambia `title`, `subject` e `body`. Canale, lingua, allegati e predefinito
  restano com'erano.
- La versione letta va nell'header `If-Match` (`VersionHeaders.RequiredIfMatch`,
  `BuildingBlocks.Infrastructure/Http/VersionHeaders.cs:13`).
- Due stabilimenti hanno, nel database locale, due modelli importati con lo stesso titolo (uno per canale): il titolo si
  controlla solo se è cambiato, altrimenti quei modelli non si potrebbero più salvare.

### Richiesta

La stessa della sezione 12, con l'header `If-Match: "q1n0c5Vb2Zr8x7Kt"`.

### Risposta

204 senza corpo.

### Errori

Quelli della sezione 12 e in più:

| Stato | Codice | Quando |
|---|---|---|
| 404 | `notification.template_not_found` (nuovo) | Il modello non c'è fra quelli della lista |
| 409 | `resource.version_conflict` | Nel frattempo i testi del modello sono cambiati |
| 428 | `resource.precondition_required` | Senza `If-Match` |

## 14. DELETE `/api/notification/templates/summary-templates/{id}`

### Cosa ci serve

- Il cestino della riga, dopo la conferma. L'eliminazione è logica (`DeletedAt`), come vuole la tabella.
- Si elimina anche il modello predefinito e anche l'ultimo rimasto: lo stabilimento resta senza predefinito e la tendina
  parte da `Default`.

### Risposta

204 senza corpo.

### Errori

404 `notification.template_not_found` se il modello non c'è fra quelli della lista; 401 e 403 come nella sezione 12.

## 15. PUT `/api/notification/templates/default-summary-template`

### Cosa ci serve

- La casella "Imposta predefinito" di ogni riga, salvata al clic. Il predefinito è **uno solo per stabilimento**, di
  qualunque canale: nella stessa transazione il nuovo diventa predefinito e tutti gli altri modelli del riepilogo non lo
  sono più.
- Con `idTemplate` `null` nessun modello è predefinito: il gestore ha tolto la spunta e la tendina parte da `Default`.
  È voluto. La scheda della tabella dice il contrario ("non si può togliere l'ultimo default",
  `shared documentation/backend/analisi-post/db/notification/notification_templates.md`, `is_default`), regola presa dai
  report delle convenzioni: per il riepilogo prenotazione non vale.

### Richiesta

```json
{ "idTemplate": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03" }
```

### Risposta

204 senza corpo, anche se il modello era già predefinito.

### Errori

404 `notification.template_not_found` se il modello non c'è fra quelli della lista; 401 e 403 come nella sezione 12.

## 16. `guests`: gli ospiti con cellulare ed email

### Cosa ci serve

- In Informazioni cliente si aggiungono, si modificano e si tolgono gli ospiti della prenotazione. Ogni ospite ha nome e
  cognome, cellulare ed email; solo il nome è obbligatorio.
- `guests` diventa una lista di **oggetti** al posto dei nomi, uguali nella richiesta e nella risposta:

| Campo | Tipo | Descrizione |
|---|---|---|
| `id` | string \| null | Riconosce l'ospite e resta lo stesso dopo ogni salvataggio. Nella richiesta è `null` per un ospite nuovo |
| `fullName` | string | Nome e cognome |
| `phoneCountryCode` | string \| null | Prefisso del cellulare, come in `customer`; `null` senza cellulare |
| `phone` | string \| null | Cellulare |
| `email` | string \| null | Email |

- Vale per tutte le risposte che danno un `ReservationDto` e per tutte le richieste con `SaveReservationRequest`
  (`POST /api/booking/reservations` e `PUT /api/booking/reservations/{id}`).
- Nella risposta gli ospiti sono nell'ordine in cui sono stati aggiunti. Per quelli importati cellulare ed email sono
  quelli della loro scheda cliente; senza scheda sono `null`.
- Il salvataggio riceve sempre la lista intera:
  - un ospite con `id` è quello già salvato e prende i valori della richiesta; postazione e check-in che ha in
    `booking.guests` restano com'erano;
  - un ospite con `id` `null` è nuovo;
  - un ospite che non c'è più nella lista si toglie dalla prenotazione, mentre la sua eventuale scheda cliente resta.
- Due ospiti con lo stesso nome sono due ospiti diversi.
- Senza il permesso `customers.contacts` `phoneCountryCode`, `phone` ed `email` sono `null`, come in `customer`. Se
  salva un utente senza quel permesso, i contatti degli ospiti con `id` restano com'erano: quei `null` non li
  cancellano.
- "Rinnova prenotazione" copia gli ospiti con i loro contatti. Le operazioni che rifanno la prenotazione, come "Sposta",
  lasciano gli ospiti com'erano.

### Esempio

`guests` nella richiesta, con un ospite già salvato e uno nuovo; la risposta è uguale, con l'`id` anche nel secondo:

```json
{
  "guests": [
    {
      "id": "8a1b2c3d-4e5f-4a6b-9c7d-8e9f0a1b2c3d",
      "fullName": "Irene Galli",
      "phoneCountryCode": "+39",
      "phone": "3405550101",
      "email": "irene.galli@example.com"
    },
    {
      "id": null,
      "fullName": "Tommaso Galli",
      "phoneCountryCode": null,
      "phone": null,
      "email": null
    }
  ]
}
```

### Errori

400 `validation.failed`, con in `errors`:

| Campo | Codice | Quando |
|---|---|---|
| `guests` | `validation.invalid` | Più di 50 ospiti, come oggi |
| `guests[0].fullName` | `validation.required` | Nome mancante o di soli spazi |
| `guests[0].fullName` | `validation.max_length` | Nome con più di 160 caratteri, con `args.max` |
| `guests[0].email`, `.phone`, `.phoneCountryCode` | gli stessi di `customer` | Le regole di `CustomerInputValidator` |
| `guests[0].id` | `validation.invalid` | L'ospite non è di quella prenotazione |

Gli altri errori di `POST` e `PUT` restano come oggi.

## 17. POST `/api/catalog/price-lists/spot-package-combobox`

### Cosa ci serve

- La tendina "Pacchetto" di ogni riquadro Postazione deve far scegliere solo i pacchetti che il salvataggio accetta per
  quella postazione. Per questo ogni voce dice in quali file vale: il frontend legge la lista una volta sola e in ogni
  riquadro mostra quelli validi per la fila della postazione (`lines[].sectorId`), anche se la prenotazione ha più
  postazioni.
- Permesso `catalog.read`, senza corpo né paginazione, come `package-combobox`. Lo stabilimento è quello del token: il
  frontend non lo manda mai.
- Le voci sono i pacchetti di `package-combobox`, con gli stessi nomi e lo stesso ordine (`ListNamesAsync`,
  `Module.Catalog/Infrastructure/Repositories/PriceListRepository.cs:83-85`), tranne quelli che si vendono solo online
  (`SalesChannel` `OnlineOnly`). Se la prenotazione ne ha già uno, il frontend lo aggiunge da sé con `priceListId` e
  `packageName` della riga.
- I pacchetti per aree (`IsAreaPackage`) ci sono come gli altri: il salvataggio li accetta su ogni postazione, e nel
  database locale le postazioni di un'area hanno più spesso un pacchetto normale.
- `package-combobox` resta com'è: è della pagina Listino, dove servono tutti i pacchetti.

### Richiesta

`POST /api/catalog/price-lists/spot-package-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene; vuoto se lo stabilimento non ha pacchetti.

```json
[
  { "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a05", "value": "Ombrellone e 3 lettini", "idSectors": null },
  {
    "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a11",
    "value": "Prima fila e 2 lettini",
    "idSectors": ["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]
  },
  { "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a09", "value": "Tenda e 2 sdraio", "idSectors": [] }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `id` | string (UUID) | `PublicId` del pacchetto: va in `spots[].priceListId` della prenotazione |
| `value` | string | Il nome nella lingua di `Accept-Language`, come in `package-combobox` |
| `idSectors` | string[] (UUID) \| null | `null` se vale in tutte le file (`IsSectorRestricted` `false`); altrimenti i `PublicId` delle file abilitate (`EnabledSectors`), `[]` se non ce n'è nessuna |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento |

## 18. POST `/api/booking/reservations/{id}/price-preview` e `/api/booking/reservations/price-preview`

### Cosa ci serve

- Il prezzo che la prenotazione avrebbe con Salva, **senza salvare niente**: la pagina lo mostra nel Riepilogo mentre il
  gestore cambia postazioni, giorni, pacchetti o sconti. La prima rotta è per una prenotazione che c'è già, la seconda
  per una nuova.
- **Regola principale**: `total` è sempre uguale all'`amounts.total` che darebbe subito dopo il salvataggio
  (`PUT /api/booking/reservations/{id}` o `POST /api/booking/reservations`) con gli stessi valori. Serve quindi lo
  stesso calcolo del salvataggio, non una copia, con tutti i casi che il preventivo da solo non conosce:
  - le postazioni che non cambiano: quelle importate con il prezzo concordato lo tengono, le altre valgono il listino
    di oggi;
  - il prezzo del soggiorno intero per chi passa da una postazione all'altra con lo stesso pacchetto, e i periodi
    separati con un pacchetto cumulativo;
  - un pacchetto solo online o un codice sconto già usato che la prenotazione ha già;
  - i giorni ceduti con il ricalcolo del prezzo, gli articoli fuori listino, i servizi e gli extra della prenotazione.
- Non scrive niente: né la prenotazione né il registro attività, gli utilizzi del codice sconto, le riserve, i consumi
  di magazzino o le notifiche. La versione della prenotazione resta quella di prima.
- Non controlla quello che non cambia il prezzo: postazioni occupate, posti delle aree, limiti dei servizi e cliente in
  blacklist li controlla il salvataggio, come oggi.
- Permessi `bookings.write` e `bookings.amounts`. Lo stabilimento è quello del token: il frontend non lo manda mai.
- La pagina la chiama 400 ms dopo ogni modifica che conta per il prezzo, quindi deve rispondere in fretta.

### Richiesta

I campi della `PUT` che contano per il prezzo, con gli stessi nomi, tipi e regole. Cliente, nota, etichette, ospiti e
conferme non si mandano. `services` è come nella `PUT`: tutti i servizi quando cambiano, altrimenti `null`; senza
`services` e `tables` quelli della prenotazione restano com'erano.

```json
{
  "from": "2026-08-10",
  "to": "2026-08-15",
  "dayPart": "full_day",
  "seasonal": false,
  "spots": [
    {
      "spotId": "2b7c9d10-4e5f-4a6b-8c7d-9e0f1a2b3c01",
      "from": "2026-08-10",
      "to": "2026-08-13",
      "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a05",
      "agreementPartnerId": null,
      "agreementPriceListId": null,
      "voucherPriceListId": null,
      "manualPrice": null,
      "seats": null,
      "additionals": [{ "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a21", "quantity": 1, "dates": [] }]
    },
    {
      "spotId": "2b7c9d10-4e5f-4a6b-8c7d-9e0f1a2b3c02",
      "from": "2026-08-14",
      "to": "2026-08-15",
      "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a05",
      "agreementPartnerId": null,
      "agreementPriceListId": null,
      "voucherPriceListId": null,
      "manualPrice": null,
      "seats": null,
      "additionals": []
    }
  ],
  "discountCode": null,
  "manualDiscount": null,
  "surcharge": null,
  "priceOverride": null,
  "services": [
    {
      "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
      "quantity": 2,
      "variant": "Crema",
      "date": "2026-08-10",
      "timeSlotId": null,
      "startTime": null,
      "manualPrice": null,
      "spotId": null,
      "lineId": null
    }
  ]
}
```

La prima rotta non vuole `If-Match`: calcola sulla prenotazione com'è salvata in quel momento.

### Risposta

200 con il prezzo. Nell'esempio il pacchetto costa 300 € per i sei giorni, la sdraio 20 €, i due croissant alla crema
3,20 € con un prezzo automatico "Servizio al tavolo" da 1 €, e il cliente ha già pagato 100 €.

```json
{
  "lines": [
    {
      "amount": 200.0,
      "additionals": [{ "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a21", "amount": 20.0 }]
    },
    { "amount": 100.0, "additionals": [] }
  ],
  "services": [{ "amount": 3.2 }],
  "automaticPrices": [{ "name": "Servizio al tavolo", "quantity": 1, "amount": 1.0 }],
  "total": 324.2,
  "balanceDue": 224.2
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `lines` | object[] | Una voce per ogni postazione di `spots`, nello stesso ordine |
| `lines[].amount` | number | Il prezzo della postazione senza gli articoli aggiuntivi, come nella sezione 9 |
| `lines[].additionals` | object[] | Il prezzo di ogni articolo mandato in `spots[].additionals`. Quelli fuori listino non ci sono, ma contano in `total` |
| `lines[].voucherAmount`, `lines[].voucherAdditionals` | number \| null, object[] | Con un voucher, come nella sezione 33: quanto copre del pacchetto, e il prezzo di ogni articolo mandato in `spots[].voucherAdditionals` |
| `services` | object[] | Il prezzo di ogni servizio mandato in `services`, nello stesso ordine; `[]` se non si mandano |
| `automaticPrices` | object[] | I prezzi automatici che il salvataggio aggiungerebbe per quei servizi; `[]` se `services` non si manda |
| `total` | number | Come `amounts.total`: con sconti, incremento, prezzo applicato, servizi ed extra |
| `balanceDue` | number | Come `amounts.balanceDue`: `total` meno quello già pagato. Per una prenotazione nuova è uguale a `total` |

### Errori

Gli stessi codici del salvataggio, con gli stessi `args`, per tutto quello che riguarda il prezzo:

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | Un valore non valido, con le regole della `PUT` |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.write` o `bookings.amounts` |
| 403 | `booking.property_required` | Token senza stabilimento |
| 403 | `booking.pricing_forbidden` | Prezzi a mano, sconto o incremento cambiati senza `bookings.pricing` |
| 403 | `booking.spot_not_allowed` | Una postazione che l'utente non può usare |
| 404 | `booking.reservation_not_found` | La prenotazione non c'è, è nel cestino, è di un altro stabilimento o non è visibile a chi ha le postazioni limitate |
| 404 | `booking.spot_not_found` | Una postazione che non c'è |
| 404 | `pricing.price_list_not_found`, `pricing.voucher_not_found` | Un pacchetto, un articolo o un voucher che non c'è |
| 404 | `booking.service_not_found`, `pricing.variant_not_found` | Un servizio o una sua variante che non c'è |
| 409 | `booking.reservation_cancelled` | La prenotazione è annullata |
| 422 | `booking.package_required` | Una postazione che cambia senza pacchetto |
| 422 | `booking.spot_not_bookable` | Una postazione che non si prenota |
| 422 | `validation.invalid` | La stessa postazione due volte negli stessi giorni |
| 422 | `pricing.package_not_for_sector`, `pricing.package_online_only`, `pricing.not_a_package` | Un pacchetto che non vale per quella postazione |
| 422 | `pricing.additional_not_linked`, `pricing.not_an_additional`, `pricing.too_many_additionals` | Un articolo aggiuntivo che non vale con quel pacchetto, o troppi |
| 422 | `pricing.discount_not_valid` | Il codice sconto non vale |

## 19. `lines[].freedDates`: i giorni già liberi di una postazione

### Cosa ci serve

- Il popup "Aggiungi assenze programmate" fa scegliere i giorni di una postazione da un calendario. I giorni che il
  backend rifiuta perché sono già liberi devono essere spenti nel calendario, invece di dare l'errore dopo Conferma.
- Ogni riga di `lines` ha un campo nuovo, `freedDates`: i giorni della riga, da oggi (`_scope.Today`) a `to`, in cui la
  prenotazione non occupa più la postazione. Sono quelli che `ReleaseAsync` rifiuta perché non trova un consumo non
  liberato (`SharingService.cs:134-141`).
- I giorni che sono già in `releasedDays` non si ripetono in `freedDates`.
- I giorni sono in ordine di data, senza doppioni. La lista è `[]` quando non ce ne sono: senza check-out, per una riga
  rifatta dopo il check-out, per un'area. È `[]` anche per una prenotazione annullata o nel cestino, dove le assenze non
  si aggiungono.
- Vale per tutte le risposte che danno un `ReservationDto`, compresa quella di `POST
  /api/booking/reservations/{id}/check-out`. Non è un campo delle richieste.
- Costa una lettura in più: `ListLineConsumptionsAsync`
  (`Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:146-151`) c'è già e usa l'indice
  `ix_booking_resource_consumptions_source`. `DetailDataAsync` (`ReservationService.cs:599`) è il punto dove il
  dettaglio legge gli altri dati fuori dalla prenotazione, una volta per tutte le prenotazioni da mostrare.
- Regole ed errori di `POST …/released-days` restano come oggi.

### Esempio

Una postazione prenotata dal 12 al 18 luglio, con il check-out fatto il 15 e un'assenza già aggiunta per il 17:

```json
{
  "lines": [
    {
      "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
      "from": "2027-07-12",
      "to": "2027-07-18",
      "releasedDays": [
        {
          "offerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000401",
          "date": "2027-07-17",
          "dayPart": "full_day",
          "kind": "absence",
          "state": "available",
          "excludesFromPrice": false,
          "takenByReservationId": null
        }
      ],
      "freedDates": ["2027-07-15", "2027-07-16", "2027-07-18"]
    }
  ]
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `freedDates` | string[] (AAAA-MM-GG) | Mai `null` |

## 20. "Sposta" e scambio: gli articoli comprati solo per certi giorni

### Cosa ci serve

- Quando una riga si divide in più periodi, un articolo con dei giorni precisi (`dates` non vuota) va solo sui periodi
  che hanno almeno uno di quei giorni, con i soli giorni di quel periodo. Sugli altri periodi l'articolo non c'è.
- Un articolo per tutto il soggiorno (`dates` vuota) resta su tutti i periodi, come oggi.
- Vale per il periodo spostato e per quelli che restano sulla postazione di prima, con `POST
  /api/booking/reservations/{id}/move` e con `POST /api/booking/reservations/{id}/swap`.
- Gli articoli insieme costano quanto prima dello spostamento, se il loro prezzo al giorno non dipende dalla postazione
  o dalla durata.
- Richieste, risposte ed errori delle due rotte restano come oggi.
- Basta che `InputOf` lasci fuori gli articoli con `Dates` non vuota che nel periodo non hanno nessun giorno. Chi la usa
  con tutte le date della riga (giorni ceduti, "Dividi conto") non cambia, e "Rinnova prenotazione" passa già solo gli
  articoli per tutto il soggiorno (`RenewalService.cs:117-121`).

### Esempio

Una prova fatta su DEV con "Sposta": la postazione L2 dal 20 al 24 luglio 2026, un pacchetto da 10 € al giorno e un
lettino da 15 € al giorno comprato solo per il 21. In tutto 65 €. Si spostano il 23 e il 24 su L3:

```json
{
  "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
  "toSpotId": "3f2b8c1d-6a4e-4d7f-9b0c-5e6f7a8b9c03",
  "from": "2026-07-23",
  "to": "2026-07-24"
}
```

| Riga dopo lo spostamento | Oggi | Come serve |
|---|---|---|
| L2, dal 20 al 22 | Lettino con `dates` `["2026-07-21"]`, 15 € | Uguale |
| L3, dal 23 al 24 | Lettino con `dates` `[]`, 30 € | Nessun articolo, `additionals` `[]` |
| Totale | 95 € | 65 €, come prima |

Lo scambio usa la stessa funzione, ma è stato controllato solo nel codice.

## 21. `customer.marketingConsent`: il consenso marketing si salva

### Cosa ci serve

- La casella "Marketing" di Informazioni cliente si salva insieme alla prenotazione. `customer` ha `marketingConsent`
  anche nella **richiesta**, con gli stessi valori della risposta. Vale per tutte le richieste con
  `SaveReservationRequest` (`POST /api/booking/reservations` e `PUT /api/booking/reservations/{id}`), con il loro stesso
  permesso, `bookings.write`.
- Un operatore può ridare il consenso tolto da un operatore, ma non quello tolto dal cliente con il link delle email. Lo
  dice un campo nuovo della **risposta**, in tutte le rotte che danno un `ReservationDto`:

| Campo di `customer` | Dove | Tipo | Regola |
|---|---|---|---|
| `marketingConsent` | Richiesta | string \| null | `granted`, `withdrawn`, `unknown` o `null`; se manca vale `null` |
| `marketingConsent` | Risposta | string \| null | Come oggi, ma `withdrawn` anche per un cliente con l'email fra le disiscrizioni, pure se non è fra i contatti |
| `isMarketingConsentLocked` | Risposta | boolean | `true` se il consenso non si può ridare da qui. Mai `null` |

- Le disiscrizioni che contano sono le righe vive di `notification.marketing_suppressions` con quell'email, dello
  stabilimento o di tutti (`property_id` `null`), per il canale `email` o `all`.
- `isMarketingConsentLocked` è `true` se almeno una di quelle righe vale per tutti gli stabilimenti o ha un motivo
  diverso da `manual_request` e `admin`. Negli altri casi è `false`, anche senza cliente fra i contatti e per chi non ha
  `customers.contacts`, che in `marketingConsent` riceve `null` come oggi.

### Cosa fa il salvataggio

Il valore riguarda il cliente con cui la prenotazione viene salvata, anche quando è appena stato trovato o creato con i
dati della richiesta:

| Valore ricevuto | Cosa succede |
|---|---|
| Lo stesso che il cliente ha già | Niente: data e provenienza restano quelle di prima |
| `granted` | Il contatto diventa `granted`, con la data di adesso in `consent_at`. Se non c'è si crea, con nome, cellulare e scheda del cliente. Le disiscrizioni dello stabilimento con motivo `manual_request` o `admin` non valgono più |
| `granted`, ma il consenso è bloccato | Il consenso resta tolto e il resto si salva, senza errore: il cliente può essersi disiscritto mentre la prenotazione era aperta. La risposta ha `withdrawn` e `isMarketingConsentLocked` `true` |
| `withdrawn` | Il contatto diventa `withdrawn`, con la data di adesso, e la sua email va fra le disiscrizioni dello stabilimento, per il canale `all` e con motivo `manual_request`. Se il cliente non è fra i contatti non succede niente |
| `unknown` o `null` | Niente: il consenso resta com'era |

- L'email del contatto è quella della scheda cliente; se la scheda non ce l'ha, quella della richiesta. Si salva in
  minuscolo e senza spazi. Se nello stabilimento c'è già un contatto con quell'email si aggiorna quello.
- Con `isGeneric` `true` il campo non conta.

### Esempio

`customer` nella richiesta, quando si dà il consenso:

```json
{
  "customer": {
    "customerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000101",
    "fullName": "Irene Galli",
    "email": "irene.galli@example.com",
    "phoneCountryCode": "+39",
    "phone": "3405550101",
    "isGeneric": false,
    "marketingConsent": "granted"
  }
}
```

`customer` nella risposta:

```json
{
  "customer": {
    "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000101",
    "fullName": "Irene Galli",
    "email": "irene.galli@example.com",
    "phoneCountryCode": "+39",
    "phone": "3405550101",
    "isBlacklisted": false,
    "marketingConsent": "granted",
    "isMarketingConsentLocked": false
  }
}
```

### Errori

400 `validation.failed`, con in `errors`:

| Campo | Codice | Quando |
|---|---|---|
| `customer.marketingConsent` | `validation.invalid` | Un valore diverso da quelli della tabella |
| `customer.email` | `validation.required` | Si dà il consenso a un cliente senza email, né nella scheda né nella richiesta |

Gli altri errori di `POST` e `PUT` restano come oggi.

## 22. POST `/api/catalog/services/reservation-bar-service-list`

### Cosa ci serve

- "Servizi bar" di "Aggiungi", nel Dettaglio prenotazione, mostra una scheda per ogni servizio bar: immagine, nome,
  descrizione, prezzo e varianti. Serve una lista sola con tutto, per non chiamare due rotte per ogni servizio.
- Permesso `catalog.read`, senza paginazione (nel database locale uno stabilimento ne ha al massimo 71). Lo
  stabilimento è quello del token: il frontend non lo manda mai.
- Ci sono tutti i servizi bar dello stabilimento non eliminati, anche quelli che non si comprano online: chi gestisce
  la prenotazione può aggiungerli. Limiti e giorni di disponibilità li controlla il salvataggio, come oggi.
- **Regola principale**: `price` è lo stesso che darebbe `POST /api/catalog/quotes` per quel servizio in quel giorno,
  quantità 1 e senza variante. Con i prezzi per periodo vale quello del periodo del giorno, altrimenti il prezzo base
  (`QuoteService.cs:402-405`). Il prezzo di una variante si somma.
- Ordine: il nome nella lingua di `Accept-Language`, come in `bar-service-list` senza `sortField`. Il frontend li
  divide per categoria e tiene l'ordine ricevuto.
- `bar-service-list` resta com'è: è della pagina Servizi delle Impostazioni.

### Richiesta

```json
{ "date": "2026-08-10" }
```

| Campo | Tipo | Regola |
|---|---|---|
| `date` | string (`YYYY-MM-DD`) | Obbligatorio: il giorno del servizio, da cui dipende il prezzo |

### Risposta

200 con un array, senza un oggetto che lo contiene; vuoto se lo stabilimento non ha servizi bar.

```json
[
  {
    "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
    "serviceName": "Caffè",
    "description": "Espresso in tazzina.",
    "category": "bar",
    "price": 1.1,
    "icon": "Coffee",
    "imageUrl": null,
    "variants": []
  },
  {
    "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
    "serviceName": "Croissant",
    "description": null,
    "category": "desserts",
    "price": 1.4,
    "icon": null,
    "imageUrl": "https://media.example.com/services/croissant.webp",
    "variants": [
      { "variantName": "Crema", "price": 0.2 },
      { "variantName": "Integrale", "price": 0 }
    ]
  }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `idBarService` | string (UUID) | `PublicId` del servizio: va in `services[].serviceId` della prenotazione |
| `serviceName` | string | Il nome nella lingua di `Accept-Language`, altrimenti quello della lingua principale |
| `description` | string \| null | Come il nome |
| `category` | string \| null | Gli stessi codici di `bar-service-list`; `null` se il servizio non ne ha una |
| `price` | number | Il prezzo di `date`, senza varianti |
| `icon` | string \| null | Come in `get-bar-service-general-info` |
| `imageUrl` | string \| null | Come in `get-bar-service-general-info` |
| `variants` | object[] | Nell'ordine delle Impostazioni; `[]` se non ne ha |
| `variants[].variantName` | string | Il nome della variante: va in `services[].variant` |
| `variants[].price` | number | Quanto costa in più rispetto a `price`; 0 se niente |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | Manca `date`: in `errors` `validation.required` su `date` |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento |

## 23. `services`: i servizi che non cambiano restano com'erano

### Cosa ci serve

Nella `PUT` una voce di `services` con `lineId` e gli stessi valori che dà la `GET` è un servizio **che non cambia**: la
sua riga resta nel database così com'è, con nome, variante, prezzo, IVA, giorno, orario e consumi di prima. Non si cerca
in Catalog, quindi si salva anche quando il servizio, la variante o la durata non ci sono più.

- **Quando non cambia**: la riga di `lineId` è della prenotazione e ha gli stessi `serviceId`, `variant`, `quantity`,
  `date`, `timeSlotId` e `startTime` (lo `slotStart` della `GET`), con `manualPrice` `null` o uguale ad `amount`.
  `SameServices` (`ReservationWriter.cs:466-488`) confronta già questi valori, ma su tutta la lista insieme.
- **Postazione**: se cambia solo `spotId` la riga resta e cambia solo il suo legame con la postazione. Succede quando la
  postazione del servizio si toglie dalla prenotazione: il frontend manda `spotId` `null`.
- **`serviceId`** può essere `null`, ma solo per una riga che non ha un servizio e che non cambia.
- **`startTime`** può esserci senza `timeSlotId`, ma solo per una riga che non cambia: è il caso dei servizi orari
  importati.
- Un servizio che cambia, o nuovo, si cerca in Catalog e prende il suo prezzo come oggi. Uno che manca dalla lista si
  toglie, come oggi. `services` `null` lascia tutto com'era, come oggi.
- **Prezzo**: chi non cambia conta in `amounts.subtotal` e `amounts.total` con il prezzo che ha già, anche per chi salva
  senza `bookings.pricing`.
- **Prezzi automatici**: si rifanno come oggi, su tutti i servizi mandati che sono ancora in Catalog.
- **Limiti**: i servizi che non cambiano e sono ancora in Catalog contano come oggi; per gli altri non c'è niente da
  controllare.
- Lo stesso vale per `services` nelle rotte `price-preview` della sezione 18.

Nella `GET`, e in tutte le risposte che danno un `ReservationDto`, `services[].kind` è `automatic_price` **solo** per le
righe dei prezzi automatici. Per tutte le altre è il tipo della riga (`bar`, `normal`, `hourly`), anche quando il
servizio non è più in Catalog o `serviceId` è `null`. Gli altri campi non cambiano.

### Esempio

La prenotazione ha un "Aperitivo" da 16 €, poi eliminato dalle Impostazioni, e un "Pedalò" importato da 10 €. In
`services` la `GET` dà:

```json
[
  {
    "id": "6d1f3a5c-7e9b-4c2d-8f4a-0b1c2d3e4f01",
    "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c09",
    "kind": "bar",
    "name": "Aperitivo",
    "variant": null,
    "quantity": 2,
    "date": "2026-08-10",
    "slotStart": null,
    "slotEnd": null,
    "timeSlotId": null,
    "amount": 16.0,
    "spotId": null
  },
  {
    "id": "6d1f3a5c-7e9b-4c2d-8f4a-0b1c2d3e4f02",
    "serviceId": null,
    "kind": "hourly",
    "name": "Pedalò",
    "variant": null,
    "quantity": 1,
    "date": "2026-08-11",
    "slotStart": "10:00:00",
    "slotEnd": "11:00:00",
    "timeSlotId": null,
    "amount": 10.0,
    "spotId": null
  }
]
```

Oggi `kind` è `automatic_price` per tutti e due. Il gestore aggiunge un "Caffè" da 1,10 € e la `PUT` manda in
`services`:

```json
[
  {
    "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c09",
    "quantity": 2,
    "variant": null,
    "date": "2026-08-10",
    "timeSlotId": null,
    "startTime": null,
    "manualPrice": 16.0,
    "spotId": null,
    "lineId": "6d1f3a5c-7e9b-4c2d-8f4a-0b1c2d3e4f01"
  },
  {
    "serviceId": null,
    "quantity": 1,
    "variant": null,
    "date": "2026-08-11",
    "timeSlotId": null,
    "startTime": "10:00:00",
    "manualPrice": 10.0,
    "spotId": null,
    "lineId": "6d1f3a5c-7e9b-4c2d-8f4a-0b1c2d3e4f02"
  },
  {
    "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
    "quantity": 1,
    "variant": null,
    "date": "2026-08-10",
    "timeSlotId": null,
    "startTime": null,
    "manualPrice": null,
    "spotId": null,
    "lineId": null
  }
]
```

La prenotazione ha i due servizi di prima, con gli stessi `id` e gli stessi prezzi, e il "Caffè": in tutto 27,10 € di
servizi.

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | `serviceId` `null` o `startTime` senza `timeSlotId` in una voce senza `lineId`: in `errors` `validation.required` su `services[n].serviceId` o `services[n].startTime` |
| 404 | `booking.service_not_found` | Come oggi, per un servizio nuovo o cambiato che non è in Catalog |
| 404 | `pricing.variant_not_found` | Come oggi, per un servizio nuovo o cambiato con una variante che non c'è |
| 422 | `validation.required` | `serviceId` `null` in una voce con `lineId` che cambia, o con una `lineId` che non è della prenotazione: `args.field` è `serviceId`. Per un servizio orario senza `timeSlotId` che cambia, come oggi, `args.field` è `timeSlotId` |

## 24. POST `/api/catalog/services/reservation-standard-service-list`

### Cosa ci serve

- "Servizi" di "Aggiungi", nel Dettaglio prenotazione, mostra una scheda per ogni servizio: immagine, nome, descrizione
  e prezzo. Una chiamata sola dà tutto.
- Valgono le regole della sezione 22: permesso `catalog.read`, stabilimento del token, nessuna paginazione, tutti i
  servizi non eliminati anche se non si comprano online, ordine per nome nella lingua di `Accept-Language`.
- Sono i servizi con `kind` `normal`, quelli di `standard-service-list`.
- **Regola principale**: `price` è lo stesso che darebbe `POST /api/catalog/quotes` per quel servizio in quel giorno,
  quantità 1. Con i prezzi per periodo vale quello del periodo del giorno, altrimenti il prezzo base
  (`QuoteService.cs:402-405`).
- `category` e `variants` non ci sono: nelle Impostazioni le hanno solo i servizi bar.
- `standard-service-list` resta com'è: è della pagina Servizi delle Impostazioni.

### Richiesta

```json
{ "date": "2026-08-10" }
```

| Campo | Tipo | Regola |
|---|---|---|
| `date` | string (`YYYY-MM-DD`) | Obbligatorio: il giorno del servizio, da cui dipende il prezzo |

### Risposta

200 con un array, senza un oggetto che lo contiene; vuoto se lo stabilimento non ha servizi.

```json
[
  {
    "idStandardService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0d01",
    "serviceName": "Doccia calda",
    "description": "Acqua calda nelle docce dello stabilimento.",
    "price": 1.0,
    "icon": "Shower",
    "imageUrl": null
  },
  {
    "idStandardService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0d02",
    "serviceName": "Telo mare",
    "description": null,
    "price": 5.0,
    "icon": null,
    "imageUrl": "https://media.example.com/services/telo-mare.webp"
  }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `idStandardService` | string (UUID) | `PublicId` del servizio: va in `services[].serviceId` della prenotazione |
| `serviceName` | string | Il nome nella lingua di `Accept-Language`, altrimenti quello della lingua principale |
| `description` | string \| null | Come il nome |
| `price` | number | Il prezzo di `date` |
| `icon` | string \| null | Come in `get-standard-service-general-info` |
| `imageUrl` | string \| null | Come in `get-standard-service-general-info` |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | Manca `date`: in `errors` `validation.required` su `date` |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento |

## 25. POST `/api/catalog/services/reservation-hourly-service-list`

### Cosa ci serve

- "Servizi orari" di "Aggiungi" mostra una scheda per ogni servizio orario: immagine, nome, descrizione, durate con il
  prezzo. Il gestore sceglie la durata e l'ora di inizio, che il salvataggio vuole tutte e due (`timeSlotId` e
  `startTime`). Una chiamata sola dà tutto quello che serve per quel giorno.
- Valgono le regole della sezione 22: permesso `catalog.read`, stabilimento del token, nessuna paginazione, tutti i
  servizi non eliminati anche se non si comprano online, ordine per nome nella lingua di `Accept-Language`.
- Sono i servizi con `kind` `hourly`, quelli di `hourly-service-list`.
- **`availabilities`** ha solo le disponibilità che valgono in `date`, nell'ordine delle Impostazioni:
  - se un'opzione di prenotazione copre il giorno (`startsOn` ed `endsOn`) e ha disponibilità sue, valgono quelle;
  - altrimenti valgono quelle della tab Prezzi: con i prezzi per periodo attivi quelle del periodo tariffario del giorno
    (`TariffCalendar.Resolve`), senza quelle che non hanno un periodo;
  - di queste restano quelle senza giorni della settimana o con il giorno della settimana di `date`.
- Un servizio che in `date` non si può prenotare c'è lo stesso, con `availabilities` `[]`. Una disponibilità senza
  nessuna durata da mostrare non c'è.
- **Orario**: `startTime` ed `endTime` sono quelli della disponibilità. Se l'opzione di prenotazione che copre il giorno
  ha gli orari del gestionale (`managementFrom`, `managementTo`), l'orario si restringe a quelli.
- **`timeSlots`** ha le durate attive (`isActive`) che entrano nell'orario, dalla più corta, anche quella
  personalizzata.
- **`price`** è lo stesso che darebbe `POST /api/catalog/quotes` per quella durata in quel giorno, quantità 1: il prezzo
  della durata, e quello del servizio se la durata non ne ha uno (`QuoteService.cs:401-409`).
- **`startTimes`**: con gli orari fissi (`hasFixedTimeSlots`) sono tutte le ore di inizio possibili per quella durata,
  una dopo l'altra a partire dall'inizio della disponibilità, che finiscono entro `endTime` e non prima di `startTime`.
  È la regola che controlla il salvataggio (`ServiceWriter.cs:189-191`). Senza orari fissi è `null`: si può iniziare a
  qualunque ora, purché il servizio stia dentro `startTime` ed `endTime`.
- I posti già presi non contano: il massimo per fascia lo controlla il salvataggio, come oggi.
- `hourly-service-list` resta com'è: è della pagina Servizi delle Impostazioni.

### Richiesta

```json
{ "date": "2026-08-10" }
```

| Campo | Tipo | Regola |
|---|---|---|
| `date` | string (`YYYY-MM-DD`) | Obbligatorio: il giorno del servizio, da cui dipendono orari, durate e prezzi |

### Risposta

200 con un array, senza un oggetto che lo contiene; vuoto se lo stabilimento non ha servizi orari. Nell'esempio il
10/08/2026 è un lunedì: il campo ha orari fissi e due disponibilità, il pedalò si prende a qualunque ora, il sup si
prenota solo il sabato e la domenica.

```json
[
  {
    "idHourlyService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0e01",
    "serviceName": "Campo da beach volley",
    "description": "Rete e pallone compresi.",
    "icon": null,
    "imageUrl": "https://media.example.com/services/beach-volley.webp",
    "availabilities": [
      {
        "startTime": "09:00:00",
        "endTime": "12:00:00",
        "timeSlots": [
          {
            "idTimeSlot": "3f5b7d9e-2a4c-4e6f-8b1d-0c2e4a6f8b01",
            "durationMinutes": 60,
            "price": 20.0,
            "startTimes": ["09:00:00", "10:00:00", "11:00:00"]
          }
        ]
      },
      {
        "startTime": "17:00:00",
        "endTime": "20:00:00",
        "timeSlots": [
          {
            "idTimeSlot": "3f5b7d9e-2a4c-4e6f-8b1d-0c2e4a6f8b02",
            "durationMinutes": 60,
            "price": 30.0,
            "startTimes": ["17:00:00", "18:00:00", "19:00:00"]
          },
          {
            "idTimeSlot": "3f5b7d9e-2a4c-4e6f-8b1d-0c2e4a6f8b03",
            "durationMinutes": 90,
            "price": 40.0,
            "startTimes": ["17:00:00", "18:30:00"]
          }
        ]
      }
    ]
  },
  {
    "idHourlyService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0e02",
    "serviceName": "Pedalò",
    "description": null,
    "icon": "Sailing",
    "imageUrl": null,
    "availabilities": [
      {
        "startTime": "09:00:00",
        "endTime": "18:00:00",
        "timeSlots": [
          {
            "idTimeSlot": "3f5b7d9e-2a4c-4e6f-8b1d-0c2e4a6f8b04",
            "durationMinutes": 30,
            "price": 10.0,
            "startTimes": null
          },
          {
            "idTimeSlot": "3f5b7d9e-2a4c-4e6f-8b1d-0c2e4a6f8b05",
            "durationMinutes": 60,
            "price": 15.0,
            "startTimes": null
          }
        ]
      }
    ]
  },
  {
    "idHourlyService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0e03",
    "serviceName": "Sup",
    "description": "Tavola da stand up paddle con pagaia.",
    "icon": "Surfing",
    "imageUrl": null,
    "availabilities": []
  }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `idHourlyService` | string (UUID) | `PublicId` del servizio: va in `services[].serviceId` della prenotazione |
| `serviceName` | string | Il nome nella lingua di `Accept-Language`, altrimenti quello della lingua principale |
| `description` | string \| null | Come il nome |
| `icon` | string \| null | Come in `get-hourly-service-general-info` |
| `imageUrl` | string \| null | Come in `get-hourly-service-general-info` |
| `availabilities` | object[] | Le disponibilità di `date`; `[]` se quel giorno il servizio non si può prenotare |
| `availabilities[].startTime` | string (`HH:mm:ss`) \| null | Da che ora si può prenotare; `null` se le Impostazioni non hanno un inizio |
| `availabilities[].endTime` | string (`HH:mm:ss`) \| null | L'ora entro cui il servizio finisce; `null` se le Impostazioni non hanno una fine |
| `availabilities[].timeSlots` | object[] | Le durate che si possono scegliere, almeno una |
| `timeSlots[].idTimeSlot` | string (UUID) | `PublicId` della durata: va in `services[].timeSlotId` della prenotazione |
| `timeSlots[].durationMinutes` | number | I minuti della durata |
| `timeSlots[].price` | number | Il prezzo di quella durata in `date` |
| `timeSlots[].startTimes` | string[] (`HH:mm:ss`) \| null | Le ore di inizio possibili con gli orari fissi; `null` se l'ora è libera. Quella scelta va in `services[].startTime` |

Gli orari hanno il formato di `slotStart` e `startTime` della prenotazione. Con gli orari fissi e senza `startTime`
nelle Impostazioni `startTimes` è `null`, perché il salvataggio non ha un'ora da cui contare; senza `endTime` l'ultima
ora di inizio è quella che finisce prima di mezzanotte: una fascia che finisce alle 00:00 non si salva, perché il
database vuole la fine dopo l'inizio (`BookingServiceTimeSlotConfiguration.cs:14`).

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | Manca `date`: in `errors` `validation.required` su `date` |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento |

## 26. POST `/api/booking/reservations/{id}/split`: gli extra più alti di una quota

### Cosa ci serve

- Ogni prenotazione divisa ha in `amounts.total` la sua quota: quella in proporzione al prezzo delle postazioni, o
  `shares[].total` con `mode` `manual`. Insieme fanno sempre `amounts.total` di prima della divisione.
- Quando gli extra stanno nella quota della prima postazione non cambia niente: restano tutti alla prenotazione di
  partenza, come oggi.
- Quando non ci stanno, si dividono fra le prenotazioni:
  - in ognuna `amounts.extrasTotal` non supera `amounts.total`. È sempre possibile, perché il totale di prima comprende
    tutti gli extra;
  - insieme gli extra fanno la stessa somma di prima.
- Il già pagato si divide come oggi, e in ogni prenotazione `balanceDue` è `total` meno `paid`.
- Richiesta, risposta ed errori restano come oggi.

### Esempio

Una prenotazione ha due postazioni da 25 € l'una e un extra da 60 €: in tutto 110 €. La richiesta è:

```json
{
  "mode": "proportional",
  "shares": null
}
```

| `amounts.total` | Oggi | Come serve |
|---|---|---|
| Prenotazione di partenza | 60 € | 55 € |
| Prenotazione nuova | 55 € | 55 € |
| Insieme | 115 € | 110 €, come prima |

## 27. PUT `/api/payment/entries/{id}`: la conferma oltre il residuo

### Cosa ci serve

- La richiesta ha un campo in più, `confirmOverBalance` (boolean, `false` se manca), con lo stesso significato che ha in
  `POST /api/booking/reservations/{id}/payments`.
- Il limite è quanto resterebbe da pagare senza questo movimento: `amounts.balanceDue` della prenotazione più l'importo
  attuale del movimento.
- Se `amount` supera il limite, è più alto dell'importo attuale e `confirmOverBalance` è `false`, la risposta è 409
  `booking.payment_exceeds_balance`, lo stesso codice della registrazione, con il limite in `args.balanceDue`. Niente
  cambia, né il movimento né la prenotazione.
- Con `confirmOverBalance` `true` il movimento si salva come oggi, e `amounts.balanceDue` può diventare negativo.
- Un importo uguale o più basso di quello attuale non chiede mai la conferma, anche se la prenotazione risulta già
  pagata in più: metodo, giorno e nota si possono sempre correggere.
- Vale per tutti i movimenti che si possono modificare, anche online. Gli altri errori e la risposta restano come oggi.

### Esempio

Una prenotazione da 385 € ha un solo movimento, un acconto da 192,50 €: restano da pagare 192,50 € e il limite è 385 €.
La richiesta è:

```json
{
  "amount": 500,
  "mode": "cash",
  "confirmOverBalance": false,
  "date": "2027-07-15",
  "note": "Acconto alla prenotazione"
}
```

La risposta è 409, con questi `code` e `args`:

```json
{
  "code": "booking.payment_exceeds_balance",
  "args": { "balanceDue": 385 }
}
```

La stessa richiesta con `confirmOverBalance` `true` salva: la prenotazione ha `paid` 500 e `balanceDue` -115.

## 28. GET e POST `/api/booking/reservations/{id}/attachments`: il link fa scaricare il file

### Cosa succede oggi

`url` è un link firmato di S3 senza altre indicazioni
(`BuildingBlocks.Infrastructure/Storage/ObjectStorage.cs:75-81`), e il file è salvato con il solo `ContentType` (righe
64-70). Il browser quindi apre PDF e immagini in una scheda invece di scaricarli. Dal frontend non si può cambiare: il
file sta su un altro dominio, dove il browser ignora l'attributo `download` del link.

### Cosa ci serve

- Aprendo `url`, la risposta di S3 ha l'intestazione `Content-Disposition: attachment` con il nome del file
  (`fileName`), anche quando ha spazi o accenti: `filename*=UTF-8''…` con il nome codificato, più un `filename`
  semplice.
- Vale anche per i file già caricati. S3 lo permette nel link firmato, con il parametro `response-content-disposition`,
  senza toccare i file.
- Un nome con virgolette, a capo o altri caratteri speciali non deve poter cambiare l'intestazione.
- I campi, la durata del link, i permessi e gli errori restano come oggi. Anche i link degli altri file che usano lo
  stesso `GetDownloadUrl`, come quelli dei contratti (`ContractService.cs:93`), restano come oggi.

### Esempio

Il link di un allegato con `fileName` "Modulo firmato.pdf" risponde con:

```text
Content-Type: application/pdf
Content-Disposition: attachment; filename="Modulo firmato.pdf"; filename*=UTF-8''Modulo%20firmato.pdf
```

## 29. POST `/api/booking/reservations/{id}/card-services` e DELETE `…/card-services/{lineId}`

### Cosa ci serve

"Paga con tessera", su ogni servizio di "Aggiungi": il servizio entra nella prenotazione già pagato con la tessera del
suo cliente. Succede subito, senza Salva, e tutto insieme: se una parte non riesce non cambia niente, né la prenotazione
né la tessera.

`POST` fa tre cose:

- **Aggiunge i servizi** alla prenotazione, una riga per ogni voce di `services`, con `is_paid_with_wallet` `true` e gli
  stessi consumi degli altri servizi: l'ora di un servizio orario risulta occupata. Le righe che ci sono già non
  cambiano.
- **Scala il credito** della tessera attiva del cliente della prenotazione, con un movimento solo: `source`
  `reservation_settlement`, collegato alla prenotazione, con una voce in `items` per ogni servizio (nome, quantità,
  prezzo di uno).
- **Registra l'incasso** nella prenotazione, come `OnlinePrepaidCards.PayAsync`: `type` `payment`, `mode`
  `prepaid_card`, `source` `wallet`, con i nomi dei servizi in `note`.

`DELETE` fa il contrario per un servizio solo: toglie la riga e i suoi consumi, rimette il suo importo sulla tessera
(`source` `reversal`, con la stessa voce in `items`) e registra l'uscita, come fa `RefundAllAsync` per l'annullo.

### Regole

- **Prezzo**: quello di listino del giorno, con la variante o la durata, lo stesso di `POST /api/catalog/quotes`. Sui
  servizi pagati con tessera non si calcolano codice sconto, sconto manuale, incremento e prezzi automatici: si scala
  esattamente quello che il gestore ha visto e confermato.
- **Importi**: `amounts.total` e `amounts.paid` crescono dello stesso importo, quindi `amounts.balanceDue` non cambia.
  La somma dei servizi pagati con tessera si aggiunge a `amounts.total` come `extrasTotal`, anche con un prezzo
  applicato, e non entra in `amounts.subtotal`. Il loro importo si legge in `services[].amount`.
- **Con `DELETE`** `total` e `paid` calano insieme, e la spunta "Pagato" resta com'era: `ApplyPayments` la toglie quando
  l'incassato cala (`Module.Booking/Domain/Entities/Reservation.cs:312-316`), ma qui non resta niente da pagare in più.
- **Limiti**: gli stessi della `PUT`, con 409 `booking.service_capacity_exceeded` e `confirmCapacity`. Nella `PUT` e in
  questa `POST` contano insieme tutti i servizi della prenotazione, pagati con tessera e no: oggi quelli salvati si
  lasciano fuori, perché la `PUT` li rimanda tutti (`ListServiceUsageAsync`,
  `Module.Booking/Infrastructure/Repositories/ReservationRepository.cs:332-342`).
- **Gli altri salvataggi non li toccano**: la `PUT` non li riceve in `services` e li lascia com'erano, anche con
  `services` `[]` o se cambiano le date. Lo stesso vale per "Sposta", scambio, assenze e per la rotta della sezione 18,
  che li conta nel totale.
- **"Dividi conto"**: restano alla prenotazione di partenza insieme al loro incasso, che non passa alle altre. Con
  `proportional` si dividono `total` e `paid` senza di loro, e poi il loro importo si aggiunge alla prenotazione di
  partenza. Con `manual` le quote sommano a `total` e `paid` interi, come oggi; se la quota della prenotazione di
  partenza è più bassa dei suoi servizi pagati con tessera la risposta è 422 `booking.split_shares_invalid`.
- **Annullo con rimborso**: il credito torna tutto, come oggi con `RefundAllAsync`. Quei servizi non sono più pagati con
  tessera (`isPaidWithCard` `false`): se la prenotazione si ripristina, contano nel conto come gli altri.
- **Tessera**: il movimento `reservation_settlement` resta non annullabile dalla tessera (`reversible` `false`), come
  oggi: il credito torna solo da qui, così prenotazione e tessera dicono sempre la stessa cosa. Se intanto la tessera è
  stata eliminata e il cliente ne ha una nuova, il credito torna su quella.

Permessi, tutti e tre: `bookings.write`, `bookings.amounts` e `wallet.use`.

### Richiesta

`POST`:

| Campo | Tipo | Obbligatorio | Significato |
|---|---|---|---|
| `services` | lista, da 1 a 100 | sì | I servizi da aggiungere e pagare |
| `services[].serviceId` | guid | sì | Il servizio delle Impostazioni |
| `services[].quantity` | intero, da 1 a 500 | sì | Quanti |
| `services[].variant` | string, `null` | no | La variante di un servizio bar, come nella `PUT` |
| `services[].date` | `YYYY-MM-DD` | sì | Il giorno, fra `from` e `to` della prenotazione |
| `services[].timeSlotId` | guid, `null` | per un servizio orario | La durata |
| `services[].startTime` | `HH:mm:ss`, `null` | per un servizio orario | L'ora di inizio |
| `confirmCapacity` | boolean, `false` se manca | no | Il gestore conferma di superare i limiti, come nella `PUT` |

`DELETE` non ha corpo. `lineId` è `services[].id` della prenotazione.

### Risposta

200 con il `ReservationDto` aggiornato, per tutte e due, come le rotte degli extra. In `services[]` c'è un campo in più,
in tutte le risposte che danno un `ReservationDto`:

| Campo | Tipo | Significato |
|---|---|---|
| `isPaidWithCard` | boolean | Il servizio è stato pagato con la tessera e il suo credito non è tornato |

### Esempio

Una prenotazione da 385 € ha un acconto da 192,50 €; la tessera del cliente ha 5 € di credito e un caffè costa 1,50 €.
La `POST` è:

```json
{
  "services": [
    {
      "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
      "quantity": 2,
      "variant": null,
      "date": "2027-07-15",
      "timeSlotId": null,
      "startTime": null
    }
  ],
  "confirmCapacity": false
}
```

Nella risposta `services[]` ha questa voce:

```json
{
  "id": "6d1f3a5c-7e9b-4c2d-8f4a-0b1c2d3e4f10",
  "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
  "kind": "bar",
  "name": "Caffè",
  "variant": null,
  "quantity": 2,
  "date": "2027-07-15",
  "slotStart": null,
  "slotEnd": null,
  "timeSlotId": null,
  "amount": 3.0,
  "spotId": null,
  "isPaidWithCard": true
}
```

| | Prima | Dopo la `POST` | Dopo la `DELETE` |
|---|---|---|---|
| `amounts.subtotal` | 385 € | 385 € | 385 € |
| `amounts.total` | 385 € | 388 € | 385 € |
| `amounts.paid` | 192,50 € | 195,50 € | 192,50 € |
| `amounts.balanceDue` | 192,50 € | 192,50 € | 192,50 € |
| Credito della tessera | 5 € | 2 € | 5 € |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` | `services` vuota (`validation.required`) o con più di 100 voci (`validation.invalid`); quantità fuori da 1-500 o giorno fuori dalla prenotazione (`validation.out_of_range`); giorno mancante, o uno solo fra `timeSlotId` e `startTime` (`validation.required`) |
| 401 | `auth.unauthenticated` | Token mancante o scaduto |
| 403 | `auth.forbidden` | Manca uno dei tre permessi |
| 404 | `booking.reservation_not_found` | La prenotazione non c'è, è di un altro stabilimento o è nel cestino |
| 404 | `booking.service_not_found`, `pricing.variant_not_found` | `POST`: servizio, durata o variante che non ci sono più |
| 404 | `booking.card_service_not_found` | Nuovo. `DELETE`: `lineId` non è un servizio di questa prenotazione pagato con la tessera, o è già stato tolto |
| 404 | `payment.prepaid_card_not_found` | La prenotazione non ha un cliente, o il cliente non ha una tessera attiva. Con `DELETE` il servizio resta |
| 409 | `booking.reservation_cancelled` | La prenotazione è annullata |
| 409 | `booking.service_capacity_exceeded` | `POST` senza `confirmCapacity`: in `args.violations` i limiti superati, come nella `PUT` |
| 422 | `payment.prepaid_card_insufficient_credit` | `POST`: il credito non basta, e `args.balance` dice quanto ce n'è |
| 422 | `payment.invalid_amount` | `POST`: i servizi insieme costano 0 €, non c'è niente da pagare |
| 422 | `validation.required` | `POST`: servizio orario senza `timeSlotId`, come nella `PUT` |

## 30. DELETE `/api/booking/reservations/{id}/moves/{moveId}`: annulla uno spostamento

### Cosa ci serve

Il cestino di ogni riga di "Spostamenti effettuati": lo spostamento si annulla e la prenotazione torna com'era prima.
Succede subito, senza Salva, e tutto insieme: se non si può non cambia niente.

- **I giorni tornano**: quelli dello spostamento (da `from` a `to`) passano da `toSpotId` a `fromSpotId`, con il
  pacchetto, la convenzione e gli articoli che hanno adesso, come in `POST …/move`. Gli altri giorni di `toSpotId`, se
  ci sono, restano dove sono.
- **La postazione si riunisce**: i giorni tornati fanno una riga sola con i periodi di `fromSpotId` che finiscono il
  giorno prima e cominciano il giorno dopo, se hanno lo stesso pacchetto, la stessa convenzione, lo stesso voucher, gli
  stessi posti e gli stessi articoli aggiuntivi. Un periodo che intanto è cambiato resta una riga a parte.
- **Gli articoli di certi giorni** (`dates` non vuota) nella riga riunita hanno i giorni di tutti i periodi che la
  formano, e non impediscono di riunirla. Uno che c'è solo in un periodo resta con i suoi giorni. Serve la sezione 20:
  senza, uno spostamento lascia l'articolo anche sui periodi che non hanno i suoi giorni, con `dates` `[]`.
- **Lo spostamento sparisce** da `moves`, in tutte le risposte che danno un `ReservationDto`.
- **Il prezzo** si ricalcola come in `POST …/move`. Un prezzo scritto a mano o concordato e le assenze programmate, che
  lo spostamento aveva già tolto, non tornano.
- Il resto della prenotazione non cambia: altre postazioni, servizi, extra, sconti, note e pagamenti.

Permesso `bookings.move`, come `POST …/move`. Nessun corpo e nessun `If-Match`. `moveId` è `moves[].id`.

### Quando non si può annullare

409 `booking.move_not_reversible` (nuovo), quando la prenotazione è cambiata dopo lo spostamento:

- uno spostamento più recente parte da `toSpotId` e ha almeno uno di quei giorni: si annulla prima quello;
- almeno uno di quei giorni non è più su `toSpotId`, per esempio perché con Salva sono cambiate le date o la postazione;
- la prenotazione ha già `fromSpotId` in almeno uno di quei giorni.

409 `booking.spot_unavailable` o `booking.area_full`, con gli stessi `args` di `POST …/move`, quando in quei giorni
`fromSpotId` è di un'altra prenotazione. Una riserva invece si toglie, come in `POST …/move`.

### Risposta

200 con il `ReservationDto` aggiornato, come `POST …/move`.

### Esempio

A1 dal 1 al 10 luglio 2027, con un pacchetto da 10 € al giorno. Il 5 e il 6 si spostano su B3, che costa 15 € al
giorno. Poi `DELETE /api/booking/reservations/{id}/moves/{moveId}`, senza corpo:

| | Dopo lo spostamento | Dopo la `DELETE` |
|---|---|---|
| Righe di A1 | dal 1 al 4 e dal 7 al 10 | una, dal 1 al 10 |
| Righe di B3 | dal 5 al 6 | nessuna |
| `moves` | uno, da A1 a B3 | `[]` |
| `amounts.total` | 110 € | 100 € |

Se intanto un'altra prenotazione ha preso A1 il 6 luglio, la risposta è 409 e la prenotazione resta com'era:

```json
{
  "status": 409,
  "code": "booking.spot_unavailable",
  "args": {
    "conflicts": [
      { "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000201", "label": "A1", "day": "2027-07-06" }
    ]
  }
}
```

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Token mancante o scaduto |
| 403 | `auth.forbidden` | Senza `bookings.move` |
| 403 | `booking.spot_not_allowed` | `fromSpotId` o `toSpotId` non è fra le postazioni che l'utente può usare |
| 404 | `booking.reservation_not_found` | La prenotazione non c'è, è nel cestino, è di un altro stabilimento o non è visibile a chi ha le postazioni limitate |
| 404 | `booking.move_not_found` | Nuovo. `moveId` non è uno spostamento di questa prenotazione, o è già stato annullato |
| 404 | `booking.spot_not_found` | `fromSpotId` non è più sulla mappa |
| 409 | `booking.reservation_cancelled` | La prenotazione è annullata |
| 409 | `booking.move_not_reversible` | Nuovo. La prenotazione è cambiata dopo lo spostamento, nei tre casi scritti sopra |
| 409 | `booking.spot_unavailable` | `fromSpotId` è occupata in quei giorni: in `args.conflicts` postazione e giorni |
| 409 | `booking.area_full` | `fromSpotId` è un'area senza abbastanza posti in quei giorni |
| 422 | `booking.spot_not_bookable` | `fromSpotId` non si prenota più |

Gli altri errori di prezzo e di magazzino sono quelli di `POST …/move`.

## 31. POST `/api/catalog/price-lists/additional-item-combobox`

### Cosa ci serve

- La lista "Articoli/servizi aggiuntivi" di ogni riquadro Postazione: tutti gli articoli che si possono aggiungere al
  pacchetto scelto, con quantità 0 finché il gestore non la cambia. Il frontend la legge una volta sola e in ogni
  riquadro mostra quelli che valgono con il pacchetto della postazione.
- Permesso `catalog.read`, senza corpo né paginazione, come `package-combobox`. Lo stabilimento è quello del token: il
  frontend non lo manda mai.
- Le voci sono i listini di tipo `additional` dello stabilimento, in ordine di nome, tranne quelli che si vendono solo
  online (`SalesChannel` `OnlineOnly`), che il salvataggio rifiuta. Sono gli stessi che il salvataggio accetta in
  `spots[].additionals` con un pacchetto dello stabilimento.
- Un articolo legato solo a pacchetti eliminati non c'è: con `packages` vuoto varrebbe con tutti.

### Richiesta

`POST /api/catalog/price-lists/additional-item-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene; vuoto se lo stabilimento non ha articoli aggiuntivi.

```json
[
  { "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a22", "value": "Lettino", "packages": [] },
  {
    "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a21",
    "value": "Sdraio",
    "packages": [
      { "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a05", "maxQuantity": 2 },
      { "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a11", "maxQuantity": null }
    ]
  }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `id` | string (UUID) | `PublicId` dell'articolo: va in `spots[].additionals[].priceListId` della prenotazione |
| `value` | string | Il nome nella lingua di `Accept-Language`, come in `package-combobox` |
| `packages` | object[] | I pacchetti a cui è legato (`PackageLinks`); `[]` se vale con tutti |
| `packages[].idPackage` | string (UUID) | `PublicId` del pacchetto |
| `packages[].maxQuantity` | integer \| null | Quanti se ne possono aggiungere a quel pacchetto; `null` senza limite (0 nel database) |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento |

## 32. POST `/api/catalog/agreement-partners/agreement-price-list-combobox`

### Cosa ci serve

- Le tendine di una postazione con un hotel convenzionato:
  - **hotel con un suo listino**: "Pacchetto" e "Articoli/servizi aggiuntivi" mostrano le voci dell'hotel al posto di
    quelle dello stabilimento;
  - **hotel senza un suo listino**: restano le voci dello stabilimento;
  - **hotel con i voucher**: sotto la casella "Voucher" compaiono anche i pacchetti e gli articoli del voucher.
- Permesso `catalog.read`, senza corpo né paginazione: chi prenota non ha per forza `agreements.manage`. Per questo la
  risposta non ha prezzi, che si vedono con il preventivo. `GET …/{id}/price-lists` resta com'è.
- Lo stabilimento è quello del token: il frontend non lo manda mai.
- Una voce per ogni hotel di `agreement-partner-combobox` che ha almeno un listino o un voucher. Gli altri non ci sono:
  per loro valgono le voci dello stabilimento.

### Richiesta

`POST /api/catalog/agreement-partners/agreement-price-list-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene; vuoto se nessun hotel ha un listino. Nell'esempio il primo hotel ha
il suo listino e i voucher, il secondo solo i voucher.

```json
[
  {
    "idAgreementPartner": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
    "priceList": {
      "packages": [{ "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a01", "value": "Ombrellone e 2 lettini hotel" }],
      "additionals": [
        {
          "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a04",
          "value": "Sdraio hotel",
          "packages": [{ "idPackage": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a01", "maxQuantity": 2 }]
        }
      ]
    },
    "voucher": {
      "packages": [
        { "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a05", "value": "Voucher ombrellone", "minBookingDays": 3 }
      ],
      "additionals": [
        {
          "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a07",
          "value": "Lettino voucher",
          "packages": [],
          "minBookingDays": null
        }
      ]
    }
  },
  {
    "idAgreementPartner": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42",
    "priceList": null,
    "voucher": {
      "packages": [{ "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a08", "value": "Voucher base", "minBookingDays": 1 }],
      "additionals": []
    }
  }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `idAgreementPartner` | string (UUID) | `PublicId` dell'hotel: va in `spots[].agreementPartnerId` |
| `priceList` | object \| null | Le voci con `ListType` `regular`; `null` se l'hotel non ha nessun pacchetto `regular`, anche se ha qualche articolo |
| `priceList.packages` | object[] | I pacchetti in ordine di nome. `id` va in `spots[].agreementPriceListId` |
| `priceList.additionals` | object[] | Gli articoli in ordine di nome, con `packages` come nella sezione 31. `id` va in `spots[].additionals[].priceListId` |
| `voucher` | object \| null | Le voci con `ListType` `voucher`; `null` se l'hotel non ne ha |
| `voucher.packages` | object[] | I pacchetti in ordine di nome. `id` va in `spots[].voucherPriceListId` |
| `voucher.additionals` | object[] | Gli articoli in ordine di nome, con `packages` legati ai pacchetti del voucher. `id` va in `spots[].voucherAdditionals[].priceListId` |
| `minBookingDays` | integer \| null | Solo nelle voci di `voucher`: i giorni minimi (`MinBookingDays`), `null` senza un minimo |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento |

## 33. Il voucher di un hotel nel prezzo e nella prenotazione

### Cosa ci serve

Quello che il voucher copre lo paga l'hotel, il resto lo paga il cliente:

- **solo il voucher**: il cliente paga 0 € per la postazione;
- **voucher e un pacchetto**: il cliente paga la differenza, mai meno di 0 €, come oggi;
- **articoli del voucher**: li copre tutti il voucher;
- **articoli normali**: il cliente li paga per intero, anche con il voucher.

Vale per `POST` e `PUT` della prenotazione, per `POST /api/catalog/quotes` e per la rotta della sezione 18.

### Richiesta

`spots[]` ha un campo in più, `voucherAdditionals`, con la stessa forma e le stesse regole di `additionals` (quantità da
1 a 100, `dates` vuota per tutto il soggiorno). Senza il campo vale `[]`.

```json
{
  "spotId": "2b7c9d10-4e5f-4a6b-8c7d-9e0f1a2b3c01",
  "from": "2026-08-10",
  "to": "2026-08-12",
  "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a05",
  "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
  "agreementPriceListId": null,
  "voucherPriceListId": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a05",
  "manualPrice": null,
  "seats": null,
  "additionals": [{ "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a21", "quantity": 1, "dates": [] }],
  "voucherAdditionals": [{ "priceListId": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a07", "quantity": 1, "dates": [] }]
}
```

### Regole

- **Voucher da solo**: una postazione con `voucherPriceListId` e senza `priceListId` né `agreementPriceListId` si salva,
  e il preventivo la accetta. `booking.package_required` resta per chi non ha né un pacchetto né un voucher. Gli
  articoli del voucher da soli non bastano: vogliono un pacchetto o il pacchetto del voucher.
- **Da dove vengono gli articoli normali** (`additionals`): dal listino dello stabilimento con `priceListId`, da quello
  dell'hotel con `agreementPriceListId`, come oggi. Con il voucher da solo vengono dal listino dell'hotel se l'hotel ha
  almeno un pacchetto `regular`, altrimenti da quello dello stabilimento: è la stessa regola di `priceList` nella
  sezione 32. Senza un pacchetto valgono solo gli articoli non legati a nessun pacchetto.
- **Articoli del voucher**: sono voci `voucher` di tipo `additional` dello stesso hotel. Quelli legati a dei pacchetti
  del voucher vogliono uno di quelli in `voucherPriceListId`, con la sua quantità massima.
- **Le voci sono dell'hotel scelto**: `agreementPriceListId`, `voucherPriceListId` e gli articoli dell'hotel
  appartengono ad `agreementPartnerId`, il primo è `regular` e il secondo `voucher`. Anche `voucherAdditionals` vuole
  `agreementPartnerId`. Lo controlla il salvataggio, perché il preventivo non riceve l'hotel.
- **Giorni minimi**: con `MinBookingDays` la prenotazione ha almeno quei giorni, contati da `from` a `to` della
  prenotazione, estremi compresi. Vale per il pacchetto e per gli articoli del voucher. Non si controlla su una riga che
  aveva già quella voce, se `from` e `to` della prenotazione non cambiano: nel database locale circa il 13% dei voucher
  importati ha meno giorni del minimo, e quelle prenotazioni si devono poter salvare. Il preventivo non lo controlla,
  perché riceve i giorni di un periodo e non quelli della prenotazione.
- **Sconti**: il codice sconto e lo sconto manuale si calcolano su quello che paga il cliente. Gli articoli del voucher
  e la parte del voucher che li copre si annullano, anche con un codice che vale solo per alcune categorie.
- **Chi riscrive le righe** porta con sé anche `voucherAdditionals`, con le regole di `additionals`: "Sposta", scambio,
  "Dividi conto", rinnovo, annullo di uno spostamento (sezione 30). `ReservationRequests.InputOf`
  (`ReservationRequests.cs:16-26`) e `KeepsAgreedPrice` (`ReservationWriter.cs:437-456`) oggi non li conoscono. Queste
  operazioni accettano il voucher da solo e non controllano i giorni minimi.
- Il numero massimo di utilizzi per cliente a stagione (`MaxVoucherQuantity`) non fa parte di questa richiesta.

### Risposta del preventivo

Nell'esempio il pacchetto costa 60 €, il voucher vale 40 €, il lettino del voucher 8 € e la sdraio 10 €: il cliente paga
30 €. Le righe si riconoscono da `kind`, `refId` e `spotId`; gli altri campi restano come oggi.

| `kind` | `refId` | `amount` | Cos'è |
|---|---|---|---|
| `package` | il pacchetto | 60 | Il prezzo pieno del pacchetto |
| `voucher` | il voucher, `null` se ci sono solo i suoi articoli | -48 | Quello che paga l'hotel: la parte del pacchetto, al massimo il suo prezzo, e tutti gli articoli del voucher |
| `voucher_additional` | l'articolo | 8 | Nuovo. Il prezzo di ogni articolo del voucher |
| `additional` | l'articolo | 10 | Come oggi |

Con il voucher da solo la riga `package` ha come `refId` e come prezzo quelli del voucher: 40, -48, 8 e 10, quindi il
cliente paga 10 €. `subtotal` è sempre la somma delle righe.

### Risposta della prenotazione

`lines[]` di ogni `ReservationDto` ha tre campi in più. Per l'esempio:

```json
{
  "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a05",
  "packageName": "Ombrellone e 3 lettini",
  "amount": 20.0,
  "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
  "agreementPriceListId": null,
  "voucherPriceListId": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a05",
  "voucherName": "Voucher ombrellone",
  "voucherAmount": 40.0,
  "additionals": [
    {
      "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a21",
      "name": "Sdraio",
      "quantity": 1,
      "dates": [],
      "amount": 10.0
    }
  ],
  "voucherAdditionals": [
    {
      "priceListId": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a07",
      "name": "Lettino voucher",
      "quantity": 1,
      "dates": [],
      "amount": 8.0
    }
  ]
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `amount` | number \| null | Quello che il cliente paga per il pacchetto, senza articoli (sezione 9) e senza la parte del voucher: 60 - 40. Con il voucher da solo è 0 |
| `packageName` | string \| null | `null` con il voucher da solo |
| `voucherName` | string \| null | Nuovo. Il nome del voucher com'era al salvataggio; `null` senza `voucherPriceListId` |
| `voucherAmount` | number \| null | Nuovo. Quanto copre del pacchetto, senza gli articoli del voucher; con il voucher da solo è il suo prezzo. `null` senza `voucherPriceListId` e senza `bookings.amounts`. Per le righe importate è `applied_price` |
| `voucherAdditionals` | object[] | Nuovo. Gli articoli del voucher con la forma di `additionals`; `amount` è quello che paga l'hotel, `null` senza `bookings.amounts`. `[]` se non ce ne sono |

### Errori

Gli altri errori restano quelli di oggi.

| Stato | Codice | Quando |
|---|---|---|
| 404 | `pricing.price_list_not_found` | `agreementPriceListId` o un articolo non è dell'hotel scelto, non è del tipo giusto, è stato eliminato o è di un altro stabilimento |
| 404 | `pricing.voucher_not_found` | Lo stesso per `voucherPriceListId` e per gli articoli di `voucherAdditionals` |
| 422 | `pricing.additional_not_linked`, `pricing.not_an_additional`, `pricing.too_many_additionals` | Anche per gli articoli del voucher, con gli stessi `args` |
| 422 | `pricing.voucher_min_days` | Nuovo. La prenotazione ha meno giorni di quelli che vuole il voucher. `args`: `name`, il nome della voce, e `min`, i giorni minimi |
| 422 | `validation.required` | `voucherAdditionals` senza `agreementPartnerId` |

## 34. GET `/api/booking/reservations/{id}/summary-message`: il messaggio già scritto

### Cosa ci serve

- Il testo del popup "Invia riepilogo prenotazione": il modello scelto nella tendina (sezione 10) con i dati della
  prenotazione al posto delle parole. Lo compone tutto il backend; il frontend lo mostra e basta, senza sostituire
  niente. È la regola di `shared documentation/backend/progettazione/03-gestione-dati.md`: un solo renderer sul server,
  mai nel browser.
- Vale per tutti i modelli della tendina, anche per `Default`, che è un modello salvato nel database come gli altri
  (vedi sotto).
- Il frontend la chiama all'apertura del popup, con la prima voce della tendina, e ogni volta che il gestore cambia
  modello.
- Permesso `bookings.read`. Trova le stesse prenotazioni di `GET /api/booking/reservations/{id}`, anche per chi ha le
  postazioni limitate. Lo stabilimento è quello del token: il frontend non lo manda mai.
- Usa la prenotazione com'è salvata. Non scrive niente e non spedisce niente.

### `Default` nel database

- `Default` è il messaggio di Summer Booking: righe di `notification.templates` con `property_id` `null`,
  `template_kind` `reservation_summary`, `channel` `any`, `title` `Default`, `is_active` `true` e `is_default` `false`.
- Le righe sono sette, una per lingua (`culture`), con i testi qui sotto. La tendina ne dà una sola, quella nella lingua
  di `Accept-Language`, e il suo `id` porta al testo in quella lingua. Una lingua che non c'è usa l'italiano.
- Oltre alle parole della sezione 11 usa quattro segnaposto che i gestori non vedono: nome e indirizzo dello
  stabilimento, primo e ultimo giorno. Tre ci sono già in `PlaceholderKey` (`EstablishmentName`, `BookingDateFrom`,
  `BookingDateTo`), l'indirizzo è nuovo.
- `**…**` è il grassetto e resta così nella risposta: il frontend lo mostra in grassetto e lo cambia in `*…*` per
  WhatsApp.
- La riga dei pagamenti non c'è quando `@payments` è 0. Quando è negativo comincia con:
  `it` "Rimborsi:"; `en` "Refunds:"; `fr` "Remboursements :"; `es` "Reembolsos:"; `de` "Erstattungen:";
  `zh` "退款："; `ar` "المبالغ المستردة:".

**Italiano** (`it`)

```text
Ciao,
ti confermiamo la tua prenotazione presso **{{ EstablishmentName }}**

Dal: **{{ BookingDateFrom }}** al **{{ BookingDateTo }}**

Postazione:
**@location**

Pacchetto:
**@package**

Totale: **@total**
Saldo finale: **@finalbalance**
Acconto: @deposit
Pagamenti: @payments
Resta da pagare: **@remainstobepaid**

Per maggiori informazioni contatta direttamente la struttura,
il numero di telefono è:
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

**Inglese** (`en`)

```text
Hi,
we confirm your booking at **{{ EstablishmentName }}**

From: **{{ BookingDateFrom }}** to **{{ BookingDateTo }}**

Spot:
**@location**

Package:
**@package**

Total: **@total**
Final balance: **@finalbalance**
Deposit: @deposit
Payments: @payments
Left to pay: **@remainstobepaid**

For more information contact the property directly,
the phone number is:
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

**Francese** (`fr`)

```text
Bonjour,
nous vous confirmons votre réservation chez **{{ EstablishmentName }}**

Du : **{{ BookingDateFrom }}** au **{{ BookingDateTo }}**

Emplacement :
**@location**

Forfait :
**@package**

Total : **@total**
Solde final : **@finalbalance**
Acompte : @deposit
Paiements : @payments
Reste à payer : **@remainstobepaid**

Pour plus d'informations, contactez directement l'établissement,
le numéro de téléphone est :
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

**Spagnolo** (`es`)

```text
Hola,
te confirmamos tu reserva en **{{ EstablishmentName }}**

Del: **{{ BookingDateFrom }}** al **{{ BookingDateTo }}**

Puesto:
**@location**

Paquete:
**@package**

Total: **@total**
Saldo final: **@finalbalance**
Anticipo: @deposit
Pagos: @payments
Queda por pagar: **@remainstobepaid**

Para más información contacta directamente con el establecimiento,
el número de teléfono es:
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

**Tedesco** (`de`)

```text
Hallo,
wir bestätigen dir deine Buchung bei **{{ EstablishmentName }}**

Vom: **{{ BookingDateFrom }}** bis **{{ BookingDateTo }}**

Platz:
**@location**

Paket:
**@package**

Summe: **@total**
Endsaldo: **@finalbalance**
Anzahlung: @deposit
Zahlungen: @payments
Noch zu zahlen: **@remainstobepaid**

Für weitere Informationen wende dich direkt an das Strandbad,
die Telefonnummer ist:
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

**Cinese** (`zh`)

```text
您好，
我们确认您在 **{{ EstablishmentName }}** 的预订

从： **{{ BookingDateFrom }}** 至 **{{ BookingDateTo }}**

位置：
**@location**

套餐：
**@package**

总计： **@total**
最终余额： **@finalbalance**
定金： @deposit
付款： @payments
待付： **@remainstobepaid**

如需更多信息，请直接联系浴场，
电话号码：
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

**Arabo** (`ar`)

```text
مرحبًا،
نؤكد حجزك لدى **{{ EstablishmentName }}**

من: **{{ BookingDateFrom }}** إلى **{{ BookingDateTo }}**

الموقع:
**@location**

الباقة:
**@package**

المجموع: **@total**
الرصيد النهائي: **@finalbalance**
العربون: @deposit
الدفعات: @payments
المتبقي للدفع: **@remainstobepaid**

لمزيد من المعلومات تواصل مباشرة مع المنشأة،
رقم الهاتف هو:
@phonenumber

{{ EstablishmentName }},

{{ EstablishmentAddress }}
```

### Le regole

- **Una parola diventa il suo dato**, come nella tabella. Le sostituzioni si fanno una volta sola: un cliente che si
  chiama "@total" resta "@total".
- **Una riga senza dati si toglie**: se una riga ha delle parole e nessuna ha un dato, sparisce tutta, come nel vecchio
  gestionale. Per esempio "Servizi bar: @barservices" senza servizi bar. Se almeno una ha un dato la riga resta, e le
  altre diventano vuote.
- In `Default` vale anche per il blocco: se nessuna parola fra due righe vuote ha un dato, si toglie anche il suo titolo
  ("Postazione:", "Pacchetto:", "Per maggiori informazioni…"). Nei modelli dei gestori no: il blocco può avere testo
  loro.
- Le righe vuote rimaste di fila diventano una sola, e all'inizio e alla fine non ce ne sono.
- Tutto il resto è testo dei gestori e resta com'è: anche le `@` che non sono parole. La risposta è testo semplice, e
  niente si interpreta come HTML.
- Giorni come `dd/MM/yyyy` e importi in euro con due decimali e i separatori della lingua di `Accept-Language`, per
  esempio `1.234,50 €` in italiano. In arabo telefono, giorni e importi vanno fra U+2066 e U+2069, così si leggono da
  sinistra a destra.

| Parola | Cosa diventa | Senza dato |
|---|---|---|
| `@fullname` | `customer.fullName` | Utente generico |
| `@location` | I nomi delle postazioni (`lines[].spotLabel`), ognuno una volta: `A1, B3` | Solo servizi |
| `@date` | `10/08/2026 - 15/08/2026`; un giorno solo: `10/08/2026` | Mai |
| `@package` | I pacchetti, uno per postazione: `Ombrellone e 2 lettini, Gazebo`. Con il voucher da solo, il suo nome (sezione 33) | Nessun pacchetto |
| `@additionalitems` | Quantità e nome di ogni articolo, uno per postazione, anche quelli del voucher: `2 Sdraio, 1 Lettino` | Nessun articolo |
| `@barservices` | Quantità, nome e variante; lo stesso servizio in più giorni si somma: `2 Croissant (Crema), 1 Caffè` | Nessun servizio bar |
| `@additionalservices` | Come sopra, per i servizi normali e i prezzi automatici | Nessun servizio |
| `@hourlyservices` | Quantità, nome, giorno e orario: `1 Pedalò 10/08/2026 14:00 - 15:00` | Nessun servizio orario |
| `@total` | `amounts.subtotal`; se è 0 (qualche prenotazione importata) `amounts.total` | Senza `bookings.amounts` |
| `@finalbalance` | `amounts.total` | Senza `bookings.amounts` |
| `@deposit` | `amounts.deposit` | Senza `bookings.amounts` |
| `@payments` | `amounts.paid` meno `amounts.deposit` | Senza `bookings.amounts` |
| `@remainstobepaid` | `amounts.balanceDue` | Senza `bookings.amounts` |
| `@phonenumber` | Il telefono dello stabilimento | Se manca |
| Nome dello stabilimento | Lo stesso della sezione 8 | Mai |
| Indirizzo dello stabilimento | Indirizzo, CAP e città: `Lungomare 1, 47921, Rimini`; quello che manca si salta | Se mancano tutti |

Un importo a 0 è un dato: `0,00 €`.

### Richiesta

`GET /api/booking/reservations/{id}/summary-message?idTemplate=6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c01`

`idTemplate` è obbligatorio: è l'`id` di una voce della tendina.

### Risposta

200. Per una prenotazione di A1 dal 10 al 15 agosto con un acconto, e `Default` in italiano:

```json
{
  "body": "Ciao,\nti confermiamo la tua prenotazione presso **Lido Azzurro**\n\nDal: **10/08/2026** al **15/08/2026**\n\nPostazione:\n**A1**\n\nPacchetto:\n**Ombrellone e 2 lettini**\n\nTotale: **300,00 €**\nSaldo finale: **270,00 €**\nAcconto: 100,00 €\nResta da pagare: **170,00 €**\n\nPer maggiori informazioni contatta direttamente la struttura,\nil numero di telefono è:\n0541000000\n\nLido Azzurro,\n\nLungomare 1, 47921, Rimini"
}
```

| Campo | Tipo | Regola |
|---|---|---|
| `body` | string | Il messaggio completo, con gli a capo `\n`. Non c'è un limite di lunghezza |

L'oggetto dell'email non c'è, perché il popup non lo usa: cosa deve fare "Invia email" è ancora da decidere.

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 400 | `validation.failed` con `errors[]` | `validation.required` su `idTemplate` se manca, `validation.invalid` se non è un UUID |
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `bookings.read` |
| 403 | `booking.property_required` | Token senza stabilimento |
| 404 | `booking.reservation_not_found` | La prenotazione non c'è, è di un altro stabilimento o non è visibile a chi ha le postazioni limitate |
| 404 | `notification.template_not_found` | Il modello non è fra quelli della tendina: eliminato, non attivo, di un altro tipo o di un altro stabilimento |

## API esistenti usate così come sono

- `GET /api/payment/reservations/{reservationId}/entries` (`Module.Payment/Endpoints/Endpoints.cs:47-50`, permesso
  `bookings.amounts`): i movimenti del riquadro "Movimenti", con importo, tipo e metodo di pagamento.
- `GET` e `POST /api/booking/reservations/{id}/attachments` e `DELETE …/attachments/{attachmentId}`
  (`Module.Booking/Endpoints/Endpoints.cs:387-406`, permessi `bookings.read` e `bookings.write`): i file di
  "Gestisci allegati", letti all'apertura del popup, caricati uno alla volta (campo `file`) ed eliminati. Cambia solo il
  link `url` (sezione 28).
- `GET /api/payment/prepaid-cards/by-customer/{customerId}`, `POST /api/payment/prepaid-cards`, `POST …/{id}/top-ups`,
  `POST …/{id}/send` e `DELETE …/{id}?confirm=` (`Module.Payment/Endpoints/Endpoints.cs:144-202`, permessi `wallet.use`
  e `wallet.manage`): la tessera prepagata del cliente nel popup "Tessera", con i suoi movimenti.
- `POST /api/catalog/quotes` (`Module.Catalog/Endpoints/QuoteEndpoints.cs:15`, permesso `catalog.read`): il prezzo
  stimato nel Riepilogo prima di Salva, finché non c'è la rotta della sezione 18.

## Cosa fa il frontend

- La pagina c'è (`/bookings/reservations/{id}`, aperta dalla tabella Prenotazioni e dalla Mappa). A ogni apertura
  legge `GET /api/booking/reservations/{id}` e, con `bookings.amounts`,
  `GET /api/payment/reservations/{reservationId}/entries`; Salva chiama
  `PUT /api/booking/reservations/{id}` con tutta la prenotazione letta e le modifiche dell'utente. "Nuova prenotazione"
  (`/bookings/reservations/new`) è la stessa pagina e Salva chiama `POST /api/booking/reservations`, senza `paidWith`.
- La tendina "Pacchetto" ha tutti i pacchetti di `package-combobox`, più quello letto (`lines[].priceListId`, con il
  nome `packageName`) se non c'è. Se il gestore ne sceglie uno che non vale per la postazione, il preventivo risponde
  `pricing.package_not_for_sector` o `pricing.package_online_only`: il messaggio compare nel Riepilogo e Salva è spento.
  Quando c'è la rotta della sezione 17 legge quella e mostra solo i pacchetti validi.
- A ogni modifica che conta per il prezzo il Riepilogo chiede il preventivo e mostra "Prezzo stimato" prima di Salva.
  Quando il preventivo non basta a sapere il prezzo che farebbe Salva, mostra "Il prezzo si vede dopo Salva". Quando c'è
  la rotta della sezione 18 chiama quella al posto del preventivo, anche per una prenotazione nuova, e mostra sempre il
  prezzo.
- Con `priceListId` `null` e senza una scelta Salva rimanda `null` se la postazione non cambia. Se cambia, il pacchetto
  è obbligatorio: l'errore compare sotto la tendina "Pacchetto" e Salva è spento finché non se ne sceglie uno.
- "Convenzioni" fa scegliere l'hotel. Con un hotel che ha un suo listino, "Pacchetto" e "Articoli/servizi aggiuntivi"
  mostrano quello (sezione 32) al posto di quello dello stabilimento. Con "Voucher" acceso compaiono anche il pacchetto
  e gli articoli del voucher, e in "Pacchetto" si può scegliere "Nessun pacchetto". Un voucher che vuole più giorni di
  quelli della prenotazione è spento nella tendina, con il minimo scritto accanto; se i giorni si accorciano dopo,
  l'errore compare sotto il voucher e Salva è spento.
- Nel Riepilogo la Convenzione ha in meno quello che copre il voucher (`voucherAmount` e gli articoli del voucher).
- Finché la rotta della sezione 32 non c'è, con il backend vero sotto "Convenzioni" compare l'errore e si può solo
  tenere o togliere l'hotel che c'è già: non si può scegliere un hotel senza sapere se i prezzi giusti sono i suoi. Con
  i mock funziona già tutto.
- "Articoli/servizi aggiuntivi" mostra tutti gli articoli della sezione 31 che valgono con il pacchetto, con quantità e
  "Seleziona solo per determinati giorni". Quelli con quantità 0 non vanno nella `PUT`. Cambiando pacchetto si tolgono
  quelli che non valgono con il nuovo. Quelli con `priceListId` `null` sono in sola lettura e non vanno nella `PUT`
  (sezione 6). Finché la rotta non c'è, con il backend vero si vedono solo quelli già nella prenotazione, con l'errore e
  Riprova.
- "Servizi bar" di "Aggiungi" legge la lista della sezione 22 quando si apre, con il giorno di oggi o il primo della
  prenotazione. I servizi scelti compaiono nel Riepilogo, dove si cambiano quantità e giorno, e si salvano con Salva: la
  `PUT` manda in `services` tutti i servizi della prenotazione, `null` se non cambiano (in una prenotazione di soli
  servizi li manda sempre). Uno rimasto com'era va con `lineId` e il suo prezzo in `manualPrice`. Con 409
  `booking.service_capacity_exceeded` la pagina mostra i limiti superati e, se il gestore conferma, ripete la `PUT` con
  `confirmCapacity` `true`. Finché la lista non c'è, il frontend usa i suoi mock e con il backend vero mostra l'errore
  con Riprova.
- "Servizi" di "Aggiungi" fa lo stesso con la lista della sezione 24.
- "Servizi orari" di "Aggiungi" fa lo stesso con la lista della sezione 25. Il gestore sceglie giorno, durata e una o
  più ore di inizio: ognuna è una riga, che la `PUT` manda con `timeSlotId` e `startTime`. Se sceglie un altro giorno
  della prenotazione, il frontend legge la lista di quel giorno. Nel Riepilogo di un servizio orario si cambia solo la
  quantità.
- Se la prenotazione ha un servizio con `serviceId` `null`, orario con `timeSlotId` `null` o con `kind`
  `automatic_price`, oggi la pagina non fa aggiungere né cambiare i servizi e manda `services` `null`, perché qualcuno
  andrebbe perso. Succede anche con un prezzo automatico vero, che non si distingue da un servizio eliminato. Con la
  sezione 23 toglie il blocco, rimanda anche questi, con `startTime` uguale a `slotStart`, e lascia in sola lettura la
  quantità di quelli con `serviceId` `null`. Se la prenotazione è di soli servizi, fino ad allora Salva è spento finché
  non si aggiunge una postazione.
- "Applica codice sconto" legge la tendina della sezione 7 a ogni apertura del popup: prima voce "Nessun codice", poi
  i codici; parte dal codice della prenotazione (`amounts.discountCode`). Un codice che la tendina non ha, come un
  voucher dato con una cancellazione, si scrive nel campo sotto e va anche lui in `discountCode`. Applica salva subito
  con `PUT /api/booking/reservations/{id}`: la prenotazione come è stata letta con solo il nuovo `discountCode` (`null`
  con "Nessun codice").
- "Stampa" di "Cosa vuoi fare?" chiama la rotta della sezione 8 e mostra il PDF in una scheda nuova del browser, come
  "Stampa" della tabella Prenotazioni. La voce è spenta per le prenotazioni annullate o nel cestino. Finché la rotta non
  c'è, il frontend usa un PDF finto dei suoi mock e con il backend vero mostra l'errore.
- "Invia riepilogo prenotazione" legge la tendina della sezione 10 a ogni apertura del popup e sceglie la prima voce. Il
  testo del messaggio per ora lo scrive il frontend ed è lo stesso con ogni modello: con la sezione 34 mostra quello del
  backend e il suo si toglie. Finché la tendina non c'è, il frontend usa i suoi mock e con il backend vero mostra
  l'errore sotto la tendina.
- "Aggiungi ospiti" apre un popup con nome, cellulare ed email. Gli ospiti compaiono in una lista sotto il cliente, con
  matita e cestino, e si salvano con Salva insieme alla prenotazione: la `PUT` manda tutti gli ospiti come nella sezione
  16. In lettura il frontend accetta anche i nomi soli di oggi; finché il backend non cambia, salvare una prenotazione
  con almeno un ospite dà errore. Con i mock funziona già tutto.
- "Aggiungi assenze programmate" di ogni postazione salva i giorni scelti con `POST
  /api/booking/reservations/{id}/released-days`. Nel calendario sono spenti i giorni di `releasedDays` e quelli di
  `freedDates` (sezione 19). Finché `freedDates` non c'è, dopo il check-out i giorni si possono scegliere e il popup
  mostra il messaggio di `booking.day_not_releasable`. Con i mock funziona già tutto.
- "Sposta prenotazione" di ogni postazione chiama `POST /api/booking/reservations/{id}/move` una volta per ogni periodo
  di giorni di fila e mostra la prenotazione della risposta, con gli articoli e i prezzi che dà il backend. Con la
  sezione 20 non deve cambiare niente; con i mock gli articoli sono già come nella sezione 20. Lo scambio di postazioni
  oggi il frontend non lo usa.
- La casella "Marketing" è spuntata solo con `marketingConsent` `granted`. Oggi si può cambiare ma dopo Salva torna al
  valore letto. Con la sezione 21 Salva manda `granted` o `withdrawn` quando l'operatore la cambia, altrimenti il valore
  letto. La casella è spenta con `isMarketingConsentLocked` `true` e finché il campo Email è vuoto.
- Il cliente di una prenotazione salvata, o di una nuova aperta da questa, non cambia: i suoi dati sono in sola lettura
  e Salva manda sempre il suo `customerId`. Un cliente senza `customerId` arriva solo per una prenotazione nuova aperta
  dalla Mappa o dalla tabella Prenotazioni, o per una senza cliente.
- "Imposta modelli", nello stesso popup, legge la lista della sezione 11 e usa le altre quattro. Tornando al messaggio
  rilegge la tendina. Senza `catalog.settings` la lista si vede ma matita, cestino, casella e form sono spenti. Finché
  le API non ci sono, il frontend usa i suoi mock e con il backend vero mostra l'errore con Riprova.

- "Dividi conto" mostra le quote prima della conferma, calcolate come nel backend, e alla fine gli importi della
  risposta. Con la sezione 26 non deve cambiare niente; con i mock gli extra si dividono già così.
- La matita di un pagamento nei Movimenti chiede la conferma con il residuo che la pagina ha letto, e poi manda
  `confirmOverBalance` `true`. Oggi il backend non conosce il campo e lo ignora. Con la sezione 27 la domanda compare
  anche quando il residuo è cambiato intanto; il frontend non deve cambiare niente.
- La freccia di un file in "Gestisci allegati" rilegge la lista e segue il link nuovo. Oggi il file si apre in una
  scheda; con la sezione 28 si scarica e la pagina resta dov'è. Il frontend non deve cambiare niente.
- "Paga con tessera" di ogni servizio legge la tessera del cliente e chiede conferma con quanto verrà scalato e il
  credito che c'è; con Sì chiama la `POST` della sezione 29 e rilegge i movimenti. Nel Riepilogo i servizi con
  `isPaidWithCard` sono in sola lettura, con "Pagato con tessera" e un cestino che, dopo la conferma, chiama la
  `DELETE`. La `PUT` non li manda. Le modifiche non salvate della pagina restano. Finché le rotte non ci sono, il
  frontend usa i suoi mock e con il backend vero mostra l'errore nel popup.
- "Spostamenti effettuati", in fondo al riquadro di una postazione, elenca i `moves` che arrivano su quella postazione.
  Il cestino di ogni riga chiede conferma, chiama la `DELETE` della sezione 30 e mostra la prenotazione della risposta;
  se non si può annullare mostra il messaggio del `code`, con i giorni occupati di `args.conflicts`. Le modifiche non
  salvate della pagina si perdono, e il popup lo dice. Finché la rotta non c'è, il frontend usa i suoi mock e con il
  backend vero mostra l'errore nel popup.

## Verifica

Con un token che ha `bookings.read`, `bookings.amounts`, `customers.read` e `customers.contacts`:

1. Con gli sconti "PROMO10" ed "ESTATE10" (con codice, attivi) e un voucher `V-…` dato con una cancellazione,
   `POST /api/catalog/discounts/discount-code-combobox` dà due `{ id, value }`: `ESTATE10` e poi `PROMO10`. Il codice
   del voucher mandato come `discountCode` nella `PUT` di una prenotazione vale ancora.
2. `GET /api/booking/reservations/{id}/pdf` di una prenotazione con il pacchetto da 385 € e una sdraio aggiunta da 20 €,
   risponde 200 con un PDF chiamato `prenotazione-<numero>.pdf`: il pacchetto è a 385 €, la sdraio a 20 € e le righe
   sommano al Totale. Con uno sconto manuale c'è una riga "Sconto", con un prezzo applicato una riga "Adeguamento
   prezzo", e il Totale è quello di `amounts.total`. La nota della prenotazione non c'è.
3. Lo stesso PDF con `Accept-Language` `en` è in inglese e con `ar` va da destra a sinistra; con un token senza
   `bookings.amounts` non ha nessun prezzo.
4. Con l'id di una prenotazione di un altro stabilimento risponde 404 `booking.reservation_not_found`, senza
   `bookings.read` 403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated`.
5. Dopo `PUT /api/booking/reservations/{id}` di una prenotazione con il pacchetto da 385 € e una sdraio da 20 €,
   `lines[0].amount` è 385, `lines[0].additionals[0].amount` è 20 e `amounts.subtotal` è 405, come prima della modifica.
   Una prenotazione importata ha gli stessi `lines[].amount` di prima.
6. `GET /api/booking/reservations/{id}` di una prenotazione importata con una "Sdraio" di magazzino, che ha una voce di
   listino con lo stesso nome, e una "Cassaforte" di magazzino, che non ce l'ha: `priceListId` è il `public_id` della
   voce per la prima e `null` per la seconda. Nome, quantità, giorni e prezzo di tutte e due sono come prima.
7. `PUT /api/booking/reservations/{id}` con quella prenotazione come è stata letta e in `additionals` solo la "Sdraio"
   risponde 200, non 404 `pricing.price_list_not_found`. La "Cassaforte" c'è ancora, con lo stesso prezzo, che è anche
   in `amounts.subtotal`, e i suoi consumi di magazzino sono quelli di prima.
8. Lo stesso `PUT` con altre date o un altro pacchetto per quella postazione lascia la "Cassaforte" com'era; senza
   quella postazione in `spots`, l'articolo non c'è più.
9. Dopo `POST /api/booking/reservations/{id}/move` su alcuni giorni di quella postazione la "Cassaforte" c'è una volta
   sola. Con "Dividi conto" va nella prenotazione della sua postazione; "Rinnova prenotazione" copia solo la "Sdraio".
10. Una prenotazione importata con un articolo senza postazione lo mostra in `lines[].additionals`, e dopo un
    salvataggio l'articolo c'è ancora.
11. Una prenotazione importata con quella "Cassaforte", rimandata com'è stata letta con una nota nuova, tiene
    `lines[].amount`, `amounts.subtotal` e `amounts.total` di prima. Lo stesso una prenotazione importata con il listino
    di una convenzione, anche se il suo pacchetto ha lo stesso nome di uno dello stabilimento.
12. Con i modelli attivi del riepilogo "Riepilogo 1" (email), "Preventivo" (WhatsApp) e "Codice prenotazione" (email),
    nessuno predefinito, `POST /api/notification/templates/summary-template-combobox` dà quattro `{ id, value }`:
    `Default`, `Codice prenotazione`, `Preventivo`, `Riepilogo 1`. Con "Preventivo" predefinito l'ordine è `Preventivo`,
    `Default`, `Codice prenotazione`, `Riepilogo 1`.
13. Nella stessa tendina non ci sono mai i modelli non attivi, eliminati, di un altro tipo o di un altro stabilimento.
    Uno stabilimento senza modelli riceve solo `Default`.
14. Senza `bookings.read` la tendina dei modelli risponde 403 `auth.forbidden`, senza token valido 401
    `auth.unauthenticated`, con un token senza stabilimento 403 `notification.property_required`.
15. Con gli stessi tre modelli `GET /api/notification/templates/summary-templates` ne dà tre, nell'ordine
    `Codice prenotazione`, `Preventivo`, `Riepilogo 1`, senza `Default` e senza quelli di un altro stabilimento, di un
    altro tipo o eliminati. Un modello importato con `Ciao @fullname, @date` ha lo stesso `body`.
16. `POST` con `body` `Ciao @fullname,\n@barservices @additionalservices\n@payments\nScrivi a info@lido.it` risponde 201
    e la lista ridà lo stesso testo. Lo stesso `POST` con `title` ` RIEPILOGO 1 ` risponde 409
    `notification.template_title_taken`; senza `subject` 400 `validation.failed` con `validation.required` su `subject`;
    con 161 caratteri in `title` `validation.max_length` con `max` 160.
17. `PUT` di "Preventivo" con la sua versione e un testo nuovo risponde 204; ripetuto con la versione vecchia 409
    `resource.version_conflict`, senza `If-Match` 428 `resource.precondition_required`. Dopo aver cambiato il
    predefinito la versione letta prima vale ancora.
18. `PUT /api/notification/templates/default-summary-template` con "Preventivo" (WhatsApp) e poi con "Riepilogo 1"
    (email) lascia `isDefault` `true` solo su "Riepilogo 1", che è anche la prima voce della tendina. Con `idTemplate`
    `null` nessuno è predefinito e la tendina parte da `Default`.
19. `DELETE` di "Riepilogo 1" risponde 204, anche se è il predefinito, e il modello sparisce da lista e tendina;
    ripetuto risponde 404 `notification.template_not_found`, come con l'id di `Default` o di un altro stabilimento.
20. Con `bookings.read` e senza `catalog.settings` la lista risponde 200 e le altre quattro 403 `auth.forbidden`; senza
    token valido tutte 401 `auth.unauthenticated`, con un token senza stabilimento 403 `notification.property_required`.
21. `PUT /api/booking/reservations/{id}` con in `guests` "Irene Galli" (cellulare ed email) e "Tommaso Galli" (solo il
    nome), tutti e due con `id` `null`, risponde 200 con i due ospiti in quell'ordine, ognuno con il suo `id`. La `GET`
    dà gli stessi valori.
22. Un altro `PUT` con lo stesso `id` e il nome "Irene Galli Rossi" cambia il nome e tiene `id`, cellulare ed email;
    senza "Tommaso Galli" nella lista resta un ospite solo. Due ospiti "Irene Galli" senza `id` diventano due ospiti.
23. Con un token senza `customers.contacts` la `GET` dà i contatti degli ospiti `null`; un `PUT` con quel token e gli
    ospiti come sono stati letti non cancella i contatti, che con un token con il permesso ci sono ancora.
24. Un ospite senza nome dà 400 `validation.failed` con `validation.required` su `guests[0].fullName`; un'email senza
    `@` l'errore di `customer.email` su `guests[0].email`; 51 ospiti `validation.invalid` su `guests`.
25. Una prenotazione importata con un ospite collegato a una scheda cliente ne dà cellulare ed email. Dopo "Rinnova
    prenotazione" la prenotazione nuova ha gli stessi ospiti con gli stessi contatti.
26. Con `catalog.read` e quattro pacchetti, "Ombrellone e 3 lettini" senza limiti, "Prima fila e 2 lettini" limitato
    alla Fila 1, "Tenda e 2 sdraio" limitato ma senza file e "Weekend online" che si vende solo online,
    `POST /api/catalog/price-lists/spot-package-combobox` dà tre voci in quest'ordine: `idSectors` è `null` per la
    prima, ha solo l'id della Fila 1 per la seconda ed è `[]` per la terza. `package-combobox` ne dà ancora quattro, con
    soli `id` e `value`.
27. `PUT /api/booking/reservations/{id}` con una postazione della Fila 1 e "Prima fila e 2 lettini" risponde 200; con
    una postazione della Fila 2 dà 422 `pricing.package_not_for_sector`, come oggi.
28. Senza `catalog.read` la tendina dei pacchetti risponde 403 `auth.forbidden`, senza token valido 401
    `auth.unauthenticated`, con un token senza stabilimento 403 `catalog.property_required`.
29. `POST /api/booking/reservations/{id}/price-preview` e subito dopo la `PUT` con gli stessi valori danno lo stesso
    `total`, lo stesso `balanceDue` e gli stessi prezzi di postazioni, articoli e servizi. Vale per una prenotazione:
    - creata dal backend nuovo con due postazioni, cambiando il pacchetto di una sola dopo un cambio di listino;
    - importata con il prezzo concordato, cambiando una postazione su due;
    - che passa da una postazione all'altra con lo stesso pacchetto, senza giorni in mezzo;
    - con la stessa postazione in due periodi separati e un pacchetto cumulativo;
    - con un pacchetto solo online, un codice sconto già al massimo degli utilizzi o giorni ceduti con il ricalcolo del
      prezzo;
    - con un servizio bar aggiunto e uno rimandato com'era, e un prezzo automatico su quei servizi;
    - con servizi, extra, sconto manuale, incremento e prezzo applicato.
30. Dopo dieci `price-preview` la `GET` della prenotazione è identica a prima, con la stessa versione; gli utilizzi del
    codice sconto, le riserve, i consumi di magazzino e il registro attività non cambiano.
31. `POST /api/booking/reservations/price-preview` senza cliente risponde 200 con `balanceDue` uguale a `total`, e il
    `total` è quello della prenotazione creata subito dopo con gli stessi valori.
32. Su una postazione occupata `price-preview` risponde 200 con il prezzo; il salvataggio dà 409
    `booking.spot_unavailable`, come oggi.
33. Senza `bookings.write` o senza `bookings.amounts` risponde 403 `auth.forbidden`; con l'id di una prenotazione di un
    altro stabilimento 404 `booking.reservation_not_found`; con una postazione che cambia senza pacchetto 422
    `booking.package_required`.
34. Una prenotazione con la postazione A5 da ieri a fra cinque giorni, senza check-out, ha `lines[0].freedDates` `[]`.
    Dopo `POST /api/booking/reservations/{id}/check-out` la risposta e la `GET` danno i giorni da oggi all'ultimo
    compreso; ieri non c'è.
35. `POST …/released-days` con uno di quei giorni risponde 422 `booking.day_not_releasable`, come oggi. Un giorno messo
    fra le assenze prima del check-out resta solo in `releasedDays`.
36. Dopo il check-out una `PUT` che allunga A5 di un giorno dà `freedDates` `[]`, e `POST …/released-days` accetta quei
    giorni. Con due postazioni, se ne cambia una sola, `freedDates` si svuota solo per quella.
37. Dopo `DELETE /api/booking/reservations/{id}/check-in`, che toglie anche il check-out, `freedDates` è `[]`.
38. Una prenotazione con la postazione L2 dal 20 al 24 luglio, un pacchetto da 10 € al giorno e un lettino da 15 € al
    giorno con `dates` solo il 21 ha `amounts.total` 65. Dopo `POST /api/booking/reservations/{id}/move` del 23 e del 24
    su L3 il totale è ancora 65: il lettino c'è solo su L2, con `dates` il 21, e L3 ha `additionals` `[]`.
39. Nella stessa prenotazione di partenza lo spostamento del solo 21 su L3 lascia il lettino solo su L3, con `dates` il
    21: le due righe di L2, il 20 e dal 22 al 24, hanno `additionals` `[]` e il totale è 65.
40. Con `dates` il 21 e il 23 lo spostamento del 23 e del 24 lascia il lettino su L2 con il 21 e su L3 con il 23. Con
    `dates` vuota il lettino è su tutte e due le righe, sempre con `dates` vuota, come oggi.
41. `POST /api/booking/reservations/{id}/swap` fra due prenotazioni, per alcuni giorni soli, segue le stesse regole per
    gli articoli di tutte e due.
42. `PUT /api/booking/reservations/{id}` con `customer.marketingConsent` `granted`, per un cliente con l'email che non è
    fra i contatti marketing, risponde 200 con `granted` e `isMarketingConsentLocked` `false`. In
    `notification.marketing_contacts` c'è un contatto solo, con l'email in minuscolo e `consent_at`. Ripetuto uguale non
    cambia `consent_at`.
43. Lo stesso `PUT` con `withdrawn` risponde con `withdrawn` e `isMarketingConsentLocked` `false`, e l'email è fra le
    disiscrizioni con motivo `manual_request`. Un altro `PUT` con `granted` ridà il consenso e la disiscrizione non vale
    più.
44. Per un cliente con l'email fra le disiscrizioni con motivo `unsubscribe_link`, anche senza stabilimento e anche se
    non è fra i contatti, la `GET` dà `withdrawn` e `isMarketingConsentLocked` `true`. Un `PUT` con `granted` e una nota
    nuova risponde 200: la nota è salvata e il consenso è ancora tolto.
45. Un `PUT` con `null`, con `unknown` o senza il campo lascia il consenso com'era; lo stesso con un token senza
    `customers.contacts`, che nella `GET` riceve `null`.
46. `granted` per un cliente senza email dà 400 `validation.failed` con `validation.required` su `customer.email`; un
    altro testo `validation.invalid` su `customer.marketingConsent`. Quando il salvataggio non riesce, per esempio con
    409 `booking.spot_unavailable`, il consenso resta com'era.
47. Con "Caffè" (1,10 €), "Croissant" (1,40 €, varianti "Crema" +0,20 € e "Integrale" +0 €) e "Pizza", che ha i prezzi
    per periodo attivi (3 € di base, 4 € in alta stagione), `POST /api/catalog/services/reservation-bar-service-list`
    con un giorno di alta stagione dà i tre servizi in ordine di nome, con "Pizza" a 4 €; con un giorno di un altro
    periodo "Pizza" è a 3 €. `POST /api/catalog/quotes` con un servizio, quantità 1 e lo stesso giorno dà gli stessi
    prezzi, e 1,60 € per il "Croissant" con "Crema".
48. Nella stessa lista c'è anche un servizio bar che non si compra online; non ci sono i servizi e i servizi orari,
    quelli eliminati e quelli di un altro stabilimento. Con `Accept-Language` `en` nome e descrizione sono in inglese
    dove la traduzione c'è, altrimenti nella lingua principale. Un'immagine caricata è in `imageUrl`, come in
    `get-bar-service-general-info`.
49. Senza `date` la lista risponde 400 `validation.failed`, senza `catalog.read` 403 `auth.forbidden`, senza token
    valido 401 `auth.unauthenticated`, con un token senza stabilimento 403 `catalog.property_required`.
50. In una prenotazione con un servizio bar poi eliminato dalle Impostazioni, uno importato senza `sale_item_id`, uno
    orario importato senza `time_slot_id` e uno con una variante poi eliminata, la `GET` dà per ognuno il suo `kind`
    (`bar`, `normal` o `hourly`). La `PUT` che li rimanda com'erano e aggiunge un "Caffè" risponde 200: i quattro
    servizi hanno lo stesso `id`, nome, prezzo, giorno e orario di prima, e `amounts.subtotal` cresce solo del "Caffè".
51. Nella stessa prenotazione la `PUT` senza uno dei quattro lo toglie e lascia gli altri. Con quantità 3 al servizio
    eliminato risponde 404 `booking.service_not_found`, e con quantità 3 a quello senza `serviceId` 422
    `validation.required` con `args.field` `serviceId`: in tutti e due i casi non cambia niente.
52. Un servizio legato a una postazione e poi eliminato dalle Impostazioni resta quando la `PUT` toglie quella
    postazione e lo manda con `spotId` `null`: stesso `id` e stesso prezzo, `spotId` `null` nella risposta.
53. Con un prezzo automatico "Coperto" su un servizio della prenotazione, la `GET` dà `automatic_price` solo per la riga
    "Coperto", e dopo una `PUT` che aggiunge un altro servizio il "Coperto" c'è una volta sola.
54. Con "Doccia calda" (1 €) e "Telo mare", che ha i prezzi per periodo attivi (4 € di base, 5 € in alta stagione),
    `POST /api/catalog/services/reservation-standard-service-list` con un giorno di alta stagione li dà in ordine di
    nome, con "Telo mare" a 5 €; con un giorno di un altro periodo è a 4 €. `POST /api/catalog/quotes` con lo stesso
    servizio, giorno e quantità 1 dà gli stessi prezzi.
55. Con i tre servizi orari dell'esempio, `POST /api/catalog/services/reservation-hourly-service-list` con un lunedì dà
    la risposta della sezione 25; con un sabato anche "Sup" ha una disponibilità. Una durata spenta non c'è, e una
    durata attiva senza prezzo ha il prezzo del servizio. `POST /api/catalog/quotes` con `timeSlotId` e lo stesso giorno
    dà gli stessi prezzi. Con una disponibilità a orari fissi dalle 09:00 e senza orario di fine, l'ultima ora della
    durata di 60 minuti è le 22:00.
56. Con un servizio orario che ha i prezzi per periodo attivi, la lista dà gli orari, le durate e i prezzi del periodo
    del giorno. Con un'opzione di prenotazione che copre il giorno e ha una disponibilità sua, dà solo quella; con una
    senza disponibilità e con gli orari del gestionale dalle 10 alle 16, dà quelle della tab Prezzi dalle 10 alle 16.
57. Le due liste hanno anche i servizi che non si comprano online, ognuna solo quelli del suo tipo, e non quelli
    eliminati o di un altro stabilimento. Lingua, immagini ed errori sono come nelle prove 48 e 49.
58. Una durata e un'ora di `startTimes`, o un'ora libera dentro `startTime` ed `endTime`, mandate in `timeSlotId` e
    `startTime` nella `PUT` di una prenotazione si salvano, e la risposta le dà in `services[]` con `slotStart` e
    `slotEnd`.
59. Una prenotazione con due postazioni da 25 € l'una e un extra da 60 €, divisa con `proportional`, dà due prenotazioni
    con `amounts.total` 55 e 55. Gli `amounts.extrasTotal` insieme fanno 60 e nessuno supera il `total` della sua
    prenotazione; `balanceDue` è `total` meno `paid`. La `GET` di ognuna dà gli stessi importi. La stessa prenotazione
    divisa con `manual` e quote 10 e 100 dà 10 e 100.
60. Con due postazioni da 50 € l'una e un extra da 10 € la divisione dà 55 e 55, e l'extra resta tutto alla prenotazione
    di partenza, come oggi.
61. Con un token che ha anche `payments.void`, una prenotazione da 385 € e un acconto da 192,50 €,
    `PUT /api/payment/entries/{id}` con `amount` 500 e senza `confirmOverBalance` dà 409
    `booking.payment_exceeds_balance` con `args.balanceDue` 385, e movimenti e importi restano com'erano. Con
    `confirmOverBalance` `true` risponde 200 e la prenotazione ha `balanceDue` -115.
62. Da lì, sempre senza conferma: con `amount` 500 e un'altra nota risponde 200; con 450 risponde 200 e `balanceDue` è
    -65; poi con 451 dà 409 con `args.balanceDue` 385.
63. Dalla prenotazione di partenza, `amount` 385 senza conferma risponde 200 e `balanceDue` è 0.
64. Caricato un PDF di nome "Modulo firmato à.pdf", il link `url` della risposta e quello della `GET` rispondono 200 con
    `Content-Type` `application/pdf` e `Content-Disposition` `attachment` con quel nome; seguito dal browser, il file si
    scarica con quel nome. Lo stesso per una foto e per un file caricato prima della modifica.
65. Un file con le virgolette nel nome dà una sola intestazione `Content-Disposition` valida. Il link di un contratto
    risponde come prima.
66. Con un token che ha anche `bookings.write` e `wallet.use`, `POST /api/booking/reservations/{id}/card-services`
    dell'esempio dà gli importi della tabella della sezione 29 e una voce di `services[]` con `isPaidWithCard` `true`.
    In `GET /api/payment/reservations/{id}/entries` c'è un movimento in più da 3 €, con `type` `payment`, `mode`
    `prepaid_card` e `source` `wallet`; in `GET /api/payment/prepaid-cards/by-customer/{customerId}` il credito è 2 € e
    il primo movimento è `reservation_settlement`, con `reversible` `false` e la voce "Caffè", quantità 2.
67. Da lì `DELETE …/card-services/{lineId}` riporta importi e credito a prima; i due movimenti nuovi sono un `refund` da
    3 € nella prenotazione e un `reversal` sulla tessera. Ripetuta risponde 404 `booking.card_service_not_found`, come
    con l'id di un servizio non pagato con tessera.
68. Con 5 € di credito e servizi per 6 € la `POST` risponde 422 `payment.prepaid_card_insufficient_credit` con
    `args.balance` 5; per un cliente senza tessera 404 `payment.prepaid_card_not_found`. In tutti e due i casi
    prenotazione, movimenti e tessera restano com'erano.
69. Due `POST` insieme da 3 € con 5 € di credito: una risponde 200 e l'altra 422, e il credito resta 2 €.
70. Un pedalò pagato con tessera alle 10:00 occupa quell'ora: con un massimo di 1 per fascia un'altra prenotazione alle
    10:00 dà 409 `booking.service_capacity_exceeded`, e così la `PUT` della stessa prenotazione che ne aggiunge un
    altro. Dopo la `DELETE` l'ora è libera.
71. Dopo la `POST` una `PUT` con `services` `null`, con `services` `[]`, con altre date o con un prezzo applicato lascia
    il servizio pagato con tessera con lo stesso `id` e lo stesso prezzo, e `total` lo comprende. Un codice sconto del
    10% o uno sconto manuale in percentuale non cambiano il suo prezzo né si calcolano su di esso.
72. Con la spunta "Pagato" attiva, `POST` e `DELETE` la lasciano attiva, e `balanceDue` è sempre 0.
73. Una prenotazione con due postazioni da 50 € e due caffè pagati con tessera (3 €), divisa con `proportional`, dà 53 e
    50: servizi e incasso della tessera sono nella prima, che ha `paid` 3, e la seconda ha `paid` 0.
74. L'annullo con rimborso ridà i 3 € alla tessera; dopo il ripristino il servizio ha `isPaidWithCard` `false` e `total`
    è lo stesso.
75. Senza uno dei tre permessi `POST` e `DELETE` rispondono 403 `auth.forbidden`, senza token valido 401
    `auth.unauthenticated`.
76. Con un token che ha anche `bookings.move`, dopo lo spostamento dell'esempio della sezione 30
    `DELETE /api/booking/reservations/{id}/moves/{moveId}` risponde 200 con una riga sola di A1 dal 1 al 10, nessuna di
    B3, `moves` `[]` e `amounts.total` 100. La `GET` dà lo stesso, e il 5 e il 6 B3 è di nuovo libera. Ripetuta risponde
    404 `booking.move_not_found`.
77. Lo stesso spostando i primi due giorni, gli ultimi due o tutti: A1 torna sempre una riga sola dal 1 al 10.
78. Con A1 presa da un'altra prenotazione il 6 risponde 409 `booking.spot_unavailable`, con il 6 in `args.conflicts`, e
    righe, `moves` e importi restano com'erano. Con una riserva su A1 il 6 risponde 200 e la riserva non c'è più.
79. Spostati il 5 e il 6 da A1 a B3 e poi il 6 da B3 a C2, annullare il primo spostamento dà 409
    `booking.move_not_reversible`. Annullato prima il secondo, si annulla anche il primo e A1 torna una riga sola.
80. Dopo lo spostamento, con B3 accorciata al solo 5 con la `PUT`, annullarlo dà 409 `booking.move_not_reversible`.
81. Se dopo lo spostamento il pacchetto di A1 dal 7 al 10 è un altro, la `DELETE` risponde 200 con due righe di A1, dal
    1 al 6 e dal 7 al 10, ognuna con il suo pacchetto.
82. Con un lettino comprato per il 3 e uno sdraio per tutto il soggiorno, dopo spostamento e `DELETE` A1 ha una riga
    sola con il lettino, `dates` il 3, e lo sdraio, `dates` `[]`. Con la sezione 20 fatta, tutti e due costano quanto
    prima dello spostamento.
83. Con l'id di uno spostamento di un'altra prenotazione risponde 404 `booking.move_not_found`, senza `bookings.move`
    403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated`.
84. Con `catalog.read`, `POST /api/catalog/price-lists/additional-item-combobox` dà gli articoli dello stabilimento in
    ordine di nome, con i pacchetti a cui sono legati e la quantità massima. Non ci sono quelli solo online né quelli
    legati solo a pacchetti eliminati. Con `Accept-Language` `en` i nomi sono in inglese.
85. Con `catalog.read` e senza `agreements.manage`, `POST …/agreement-partners/agreement-price-list-combobox` risponde
    200: un hotel con listino e voucher ha tutti e due, uno con i soli voucher ha `priceList` `null`, uno senza niente
    non c'è. Nella risposta non c'è nessun prezzo.
86. Tutte e due le rotte, senza `catalog.read`, rispondono 403 `auth.forbidden`; senza token valido 401
    `auth.unauthenticated`. Non danno mai voci di un altro stabilimento.
87. Con i valori della sezione 33 (pacchetto 60 €, voucher 40 €, lettino del voucher 8 €, sdraio 10 €) il preventivo ha
    `subtotal` 30 e una riga `voucher` di -48. La `PUT` dà `lines[0].amount` 20, `voucherAmount` 40 e `amounts.total`
    30, e la `GET` dà lo stesso.
88. La stessa postazione senza pacchetto (`priceListId` `null`) si salva: `amount` 0, `packageName` `null`,
    `voucherAmount` 40 e `amounts.total` 10. Senza sdraio il totale è 0.
89. Con un pacchetto da 30 € e il voucher da 40 €, `amount` è 0 e `voucherAmount` 30.
90. Con un pacchetto e solo un articolo del voucher, senza `voucherPriceListId`, il cliente paga il pacchetto intero e
    non paga l'articolo. Senza pacchetto e senza `voucherPriceListId` risponde 422 `booking.package_required`.
91. Un `agreementPriceListId` o un `voucherPriceListId` di un altro hotel dello stesso stabilimento risponde 404, e così
    un voucher mandato come `agreementPriceListId`. La prenotazione resta com'era.
92. Un voucher con minimo 3 su una prenotazione di 2 giorni risponde 422 `pricing.voucher_min_days` con `min` 3; con 3
    giorni si salva. Una prenotazione importata di 2 giorni che ha già quel voucher si salva cambiando solo la nota, e
    dà 422 se si cambiano i suoi giorni in altri 2.
93. Una prenotazione importata con il solo voucher, letta e rimandata uguale, resta com'era; con un giorno in più si
    salva e il cliente paga 0.
94. Dopo "Sposta", scambio, "Dividi conto" e rinnovo di una prenotazione con il voucher da solo e un suo articolo,
    hotel, voucher e articolo ci sono ancora, e il totale non aumenta.
95. Con un codice sconto del 10% sulla prenotazione della verifica 87, lo sconto è 3 € e il totale 27.
96. Senza `bookings.amounts`, `voucherAmount` e `voucherAdditionals[].amount` sono `null`, `voucherName` c'è.
97. Con `Accept-Language` `it` la tendina ha un solo `Default`, e `GET …/summary-message` con il suo `id` dà il testo
    italiano della sezione 34 con i dati della prenotazione. Con `en` l'`id` e il testo sono quelli inglesi, e così per
    le altre lingue.
98. Con un modello `Ciao @fullname,\nServizi bar: @barservices\nTotale: @total` e una prenotazione senza servizi bar, il
    messaggio ha due righe: `Ciao Anna Neri,` e `Totale: 300,00 €`.
99. Una prenotazione di soli servizi, con `Default`, non ha i blocchi "Postazione:" e "Pacchetto:"; uno stabilimento
    senza telefono non ha il blocco "Per maggiori informazioni…". Non ci sono mai due righe vuote di fila.
100. Con un acconto di 100 € e nient'altro pagato, `Default` non ha la riga "Pagamenti". Con altri 50 € pagati c'è
     "Pagamenti: 50,00 €"; con 20 € restituiti oltre l'acconto c'è "Rimborsi: -20,00 €".
101. Con un token senza `bookings.amounts` nel messaggio non c'è nessun importo e nessuna riga di importi.
102. Un modello con `Scrivi a info@lido.it, @row` lascia tutti e due i testi com'erano. Un cliente con `@total` nel nome
     lo tiene nel messaggio.
103. Senza `idTemplate` risponde 400 `validation.failed`; con un modello eliminato o di un altro stabilimento 404
     `notification.template_not_found`; con una prenotazione di un altro stabilimento 404
     `booking.reservation_not_found`; senza `bookings.read` 403 `auth.forbidden`.
104. Dopo la chiamata la `GET` della prenotazione dà la stessa `version`, e nel registro attività non c'è niente di
     nuovo.
