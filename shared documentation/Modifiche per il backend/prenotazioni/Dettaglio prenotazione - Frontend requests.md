# Dettaglio prenotazione - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Dettaglio prenotazione** del gestionale funzioni come la vuole
il frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con
risposta, regole ed esempi.

La pagina mostra e modifica una prenotazione intera: cliente, postazioni con date, convenzioni, pacchetti e articoli
aggiuntivi, servizi, note, riepilogo degli importi, movimenti, scontrini emessi, ingressi, allegati. Si apre con la
freccia "Apri prenotazione" di ogni riga della tabella Prenotazioni (`/bookings/reservations`) e dalla Mappa. Legge la
prenotazione con `GET /api/booking/reservations/{id}`, che esiste già e dà quasi tutto: questo documento chiede i
**cinque dati che mancano**, tutti nella stessa risposta, così la pagina si apre con una chiamata sola. Chiede anche il
**pacchetto delle righe importate** dal vecchio gestionale e che i loro **articoli aggiuntivi** restino quando si salva
(sezione 6): senza, quelle prenotazioni non si salvano o perdono articoli.
Chiede infine la **tendina dei codici sconto** del popup "Applica codice sconto" (sezione 7), il **PDF di riepilogo
della prenotazione** della voce "Stampa" (sezione 8) e che il **prezzo di ogni postazione** segua una regola sola
(sezione 9).

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/booking/reservations/{id}` | Un campo in più, `receipts`: gli scontrini emessi per la prenotazione |
| 2 | GET | `/api/booking/reservations/{id}` | Un campo in più, `entrances`: tutti gli ingressi segnati per la prenotazione |
| 3 | GET | `/api/booking/reservations/{id}` | Un campo in più, `updatedByName`: il nome dell'utente che ha modificato la prenotazione per ultimo |
| 4 | GET | `/api/booking/reservations/{id}` | Un campo in più in `customer`, `marketingConsent`: il consenso del cliente alle comunicazioni marketing |
| 5 | GET | `/api/booking/reservations/{id}` | Un campo in più, `moves`: gli spostamenti fatti con "Sposta" |
| 6 | Dati | `booking.lines.price_list_id` | Il pacchetto delle righe importate dal vecchio gestionale, oggi vuoto: così `lines[].priceListId` non è `null` e la prenotazione si salva |
| 6 | Dati, GET, PUT | `booking.line_additional_items` e `/api/booking/reservations/{id}` | Gli articoli aggiuntivi importati: collegati alla voce di listino quando c'è, altrimenti restano com'erano a ogni salvataggio, con `priceListId` `null` nella risposta |
| 7 | POST | `/api/catalog/discounts/discount-code-combobox` | Nuova: i codici degli sconti attivi con codice, senza i voucher dati con le cancellazioni, per la tendina di "Applica codice sconto" |
| 8 | GET | `/api/booking/reservations/{id}/pdf` | Nuova: il riepilogo di una prenotazione in PDF, per "Stampa" di "Cosa vuoi fare?" |
| 9 | Dati | `booking.lines.line_price` | Sempre senza gli articoli aggiuntivi, come dice la sua definizione: oggi le prenotazioni salvate dal backend nuovo li hanno dentro |

Regole comuni alle sezioni da 1 a 5, che aggiungono campi alla risposta:

- I campi nuovi ci sono in **tutte** le risposte che danno un `ReservationDto` (anche creazione, salvataggio,
  spostamento, check-in), con gli stessi valori: escono tutte da `ReservationService.Build`, che usano sia
  `ToDtoAsync` sia `ToDtosAsync`.
- Tutto il resto **resta com'è**: rotta, metodo, permesso `bookings.read`, gli altri campi con gli stessi valori, header
  `ETag`, risposte e codici di errore (404 `booking.reservation_not_found`, 403 `auth.forbidden`, 403
  `booking.property_required`, 401 `auth.unauthenticated`).
- Le liste nuove non sono mai `null`: senza elementi sono `[]`.
- Gli istanti sono in UTC ISO 8601 con `Z`, come `updatedAt`; i giorni sono `yyyy-MM-dd`, come `from` e `to`.
- Ogni dato è solo dello stabilimento del token, come il resto della prenotazione.

## Scelte che l'agente chiede allo sviluppatore

- Sezione 1: come Booking legge gli scontrini di Fiskaly e di FiscalPrint (per esempio un metodo di elenco in
  `IReservationReceipts`, che Booking già usa per annullarli, e un contratto simile per FiscalPrint), e quali stati di
  Fiskaly valgono come "scontrino emesso" (per esempio `Completed`, più quelli annullati o con l'annullo in corso). Il
  risultato atteso è quello della sezione.
- Sezione 4: come Booking legge il consenso dal modulo Notification, che oggi non ha un contratto verso gli altri
  moduli, e come trova il contatto del cliente (per esempio per `CustomerPublicId`, e in mancanza per email).
- Sezione 5: dove si salvano gli spostamenti (per esempio una tabella nuova di Booking) e se riempire quelli fatti
  prima della modifica con il registro (`booking.reservation_moved`). Il frontend mostra quello che arriva.
- Sezione 6: come collegare le righe al pacchetto (per esempio con il nome del pacchetto fra i pacchetti dello
  stabilimento, `catalog.pricing_price_lists` con `kind` `package`), se con una migration o con uno script da eseguire
  una volta, e cosa fare con le righe che non si collegano (nome che non c'è più o di più pacchetti). Il risultato
  atteso è quello della sezione.
- Sezione 6, articoli aggiuntivi:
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
- I nomi delle classi nuove li sceglie lo sviluppatore. Nomi e tipi dei campi della risposta sono fissi.

L'agente chiede allo sviluppatore anche ogni altra cosa interna al backend che questo documento non fissa.

## Come è oggi

- `GET /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:311-318`, permesso `bookings.read`,
  header `ETag` con la versione) risponde `ReservationDto`
  (`Module.Booking/Application/Dtos/ReservationDtos.cs:254-261`), preparato da `ReservationService.GetAsync` e
  `ToDtoAsync` (`Module.Booking/Application/Services/ReservationService.cs:187-193` e `:568-569`), che legge i dati
  esterni con `DetailDataAsync` (`:587-607`) e compone la risposta con `Build` (`:622-670`).
- **Scontrini**: ci sono in due moduli, entrambi collegati alla prenotazione con `ReservationPublicId`:
  - Fiskaly, scontrini elettronici: `Receipt` (`Module.Fiskaly/Domain/Entities/Receipt.cs`), con `DocumentKind` fiscale
    o non fiscale (`:16`), `RecordState` (`:25`), `SignedAt` (`:28`), `TotalAmount` (`:31`), `ReservationPublicId`
    (`:43`), `CancelledAt` (`:48`);
  - FiscalPrint, scontrini stampati sul registratore RT: `FiscalPrintReceipt`
    (`Module.FiscalPrint/Domain/Entities/FiscalPrintReceipt.cs`), con `ReservationPublicId` (`:15`), `RtFiscalAmount`
    (`:19`), `PrintedAt` (`:22`).

  Nessuno dei due moduli ha API: `Boot/Program.cs:167-172` registra solo quelle di Identity, Catalog, Audit, Booking e
  Payment. Booking parla già con Fiskaly attraverso `IReservationReceipts`
  (`Shared/Contracts/Fiskaly/IReservationReceipts.cs`), che oggi sa solo annullare gli scontrini
  (`Module.Booking/Application/Services/TrashService.cs:145`).
- **Ingressi**: ogni "Segnala ingresso" è una riga di `booking.entrances` (`BookingEntrance`,
  `Module.Booking/Domain/Entities/BookingEntrance.cs`), una per postazione e giorno
  (`uq_booking_entrances_line_date`, `BookingEntranceConfiguration.cs:60-62`), con il giorno (`EntryDate`) e l'istante
  (`EnteredAt`). La risposta dice solo se il cliente è entrato **oggi** su una postazione (`enteredToday` di ogni riga,
  `ReservationService.cs:593` e `:640`). Quando un salvataggio rifà una riga, la riga vecchia è cancellata in modo
  logico (`SoftDeleteInterceptor`) e i suoi ingressi restano nel database.
- **Ultima modifica**: `Reservation.UpdatedByUserId` (`Module.Booking/Domain/Entities/Reservation.cs:27`) è l'utente
  dell'ultima modifica, scritto da `Touch` (`:256`). La risposta ha `updatedAt`, ma né l'id né il nome di quell'utente.
  Il registro attività ha il nome, ma si legge solo con `audit.read` e non si filtra per prenotazione.
- **Marketing**: il consenso è in `notification.marketing_contacts` (`MarketingContact`,
  `Module.Notification/Domain/Entities/MarketingContact.cs`), un contatto per email e stabilimento, con
  `CustomerPublicId` (`:18`) e `ConsentStatus` (`:19`, enum `MarketingConsentStatus`: `Unknown`, `Granted`,
  `Withdrawn`). Il modulo non ha API e in `Shared/Contracts/Notification` c'è solo l'invio delle email.
- **Spostamenti**: `ReservationService.MoveAsync` (`ReservationService.cs:150-185`) taglia la riga spostata nei pezzi
  prima, spostato e dopo (`:161-174`); il salvataggio crea una riga nuova per ogni pezzo con postazione o date diverse
  e toglie la riga vecchia (`Module.Booking/Application/Services/ReservationWriter.cs:119-134` e `:167-177`). Dopo, sono
  righe come le altre: niente dice quale viene da uno spostamento. Resta solo la voce del registro
  `booking.reservation_moved`, con postazione di partenza, postazione di arrivo e date
  (`ReservationService.cs:180-183`).
- **Pacchetto delle righe**: la riga ha `PriceListId` e `PackageNameSnapshot`
  (`Module.Booking/Domain/Entities/BookingLine.cs:25-26`), che la risposta dà come `lines[].priceListId` e
  `lines[].packageName` (`ReservationService.cs:633`). Le righe create o salvate dal gestionale nuovo prendono
  `PriceListId` dalla richiesta (`ReservationWriter.cs:190-191` e `:199`).
  - Le righe importate dal vecchio gestionale hanno `price_list_id` vuoto: lo dice per tutte le 310.802 righe storiche
    la scheda della tabella (`shared documentation/backend/analisi-post/db/booking/booking_lines.md:184` e
    `shared documentation/backend/analisi-pre/db-no-copied/_colonne-vuote.md:731`). Nel database locale nessuna delle
    283.112 righe attive ha `price_list_id` e 282.947 hanno il nome del pacchetto; anche su DEV la lettura dà
    `priceListId` `null` con `packageName` valorizzato.
  - Il salvataggio, `PUT /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:328-331`), vuole per
    ogni postazione `priceListId` oppure `agreementPriceListId`
    (`Module.Booking/Application/Validators/ReservationValidators.cs:75-76`), e così il preventivo di Catalog
    (`Module.Catalog/Application/Services/QuoteService.cs:195-197`). Rimandando una prenotazione importata come è
    stata letta, senza convenzione, la risposta è 400 con `validation.required` su `priceListId`.
  - Anche "Sposta" (`MoveAsync`) rifà le postazioni con il loro `PriceListId`
    (`Module.Booking/Application/Services/ReservationRequests.cs:24-25`) e non passa dalla validazione: per una riga
    importata senza convenzione il preventivo non riceve né pacchetto né listino della convenzione e legge
    `AgreementPriceListId!.Value` vuoto (`QuoteService.cs:197`). Dal codice ne viene un errore del server.
- **Articoli aggiuntivi importati**: ogni riga di `booking.line_additional_items` ha `item_source` (`price_list` o
  `inventory`) e `catalog_item_id`, che secondo `item_source` è il `public_id` di una voce di listino o di un articolo
  di magazzino, oppure è vuoto
  (`Module.Booking/Infrastructure/Configurations/BookingLineAdditionalItemConfiguration.cs:34-42`). Con il pacchetto
  collegato, il salvataggio si fermerebbe o perderebbe articoli in questi casi:
  - **Articoli di magazzino** (`inventory` con il codice): la risposta dà il loro codice come
    `lines[].additionals[].priceListId`, senza guardare `item_source`
    (`Module.Booking/Application/Services/ReservationService.cs:638-639`). Rimandato con la PUT, il preventivo lo cerca
    fra le voci di listino, non lo trova e risponde 404 `pricing.price_list_not_found`
    (`Module.Catalog/Application/Services/QuoteService.cs:230-234`).
  - **Articoli senza codice**: `spots[].additionals[].priceListId` è obbligatorio
    (`Module.Booking/Application/Dtos/ReservationDtos.cs:104`), quindi non si possono rimandare. Il salvataggio toglie
    tutti gli articoli e riscrive solo quelli della richiesta
    (`Module.Booking/Application/Services/ReservationWriter.cs:178-179` e `:201-204`): questi si perdono.
  - **Articoli senza postazione** (`booking_line_id` vuoto): la risposta non li dà, perché prende solo quelli delle
    righe (`ReservationService.cs:638`), e il salvataggio li toglie come sopra.
  - **Articoli di listino che il preventivo rifiuta su quella postazione**: legati ad altri pacchetti, 422
    `pricing.additional_not_linked` (`QuoteService.cs:240-244`), oppure su una postazione con il listino di una
    convenzione, dove si cercano solo fra le voci della convenzione, 404 `pricing.price_list_not_found`
    (`QuoteService.cs:234`).
  - Le stesse righe si riscrivono anche fuori dalla PUT, sempre con `ReservationWriter.ApplyAsync`: "Sposta", scambio di
    postazioni (`ReservationService.cs:166-176`, `:288-290` e `:313-320`), giorni ceduti (`SharingService.cs:338-339`)
    e "Dividi conto" (`SplitService.cs:83-90`). Prendono gli articoli da `ReservationRequests.InputOf`, che lascia fuori
    quelli senza codice (`ReservationRequests.cs:21-23`). "Rinnova prenotazione" manda al preventivo anche quelli di
    magazzino (`RenewalService.cs:117-121`).
  - I consumi di magazzino delle righe si tolgono e si rifanno con le voci di listino (`ReservationWriter.cs:232-238`,
    `InventoryPlanner.cs:31-55`): quelli di un articolo di magazzino non si rifarebbero.

- **Prezzo delle postazioni**: `lines[].amount` è `BookingLine.LinePrice` (`ReservationService.cs:634`), la colonna
  `booking.lines.line_price`. La sua definizione dice "prezzo bloccato della riga (pacchetto), al netto degli articoli
  aggiuntivi" (`Module.Booking/Infrastructure/Configurations/BookingLineConfiguration.cs:125` e la scheda
  `shared documentation/backend/analisi-post/db/booking/booking_lines.md:224`), ma oggi ci sono due regole:
  - le prenotazioni importate la rispettano: per esempio su DEV una prenotazione da 39 € ha la riga da 15 € e tre
    aggiuntivi da 10, 10 e 4 €;
  - quelle salvate dal backend nuovo no: `ReservationWriter` scrive in `LinePrice` la somma di tutte le voci della
    postazione, aggiuntivi compresi (`Module.Booking/Application/Services/ReservationWriter.cs:200` e `:445`).
- **PDF**: il backend ne fa già in Booking e in Payment, tutti elenchi: la tabella Prenotazioni
  (`BookingListExportWriter`, `Module.Booking/Infrastructure/Infras/BookingListExportWriter.cs:40`) e le prenotazioni
  senza postazione, con `GET /api/booking/map/orphans/pdf` (`Module.Booking/Endpoints/Endpoints.cs:264`,
  `OrphanReportService.PdfAsync`, `Module.Booking/Application/Services/MapResetHandler.cs:114`). Li disegna
  `PdfReportWriter.Write` (`BuildingBlocks.Infrastructure/Export/PdfReportWriter.cs:31`), che riceve una sola tabella
  con titolo e righe sotto il titolo (`PdfTableReport`, `:15`), con i testi di `Module.Booking/Resources` nelle sette
  lingue. Nessuna API dà il PDF di una prenotazione sola.

## 1. Campo `receipts`: gli scontrini emessi

### Cosa ci serve

- Il `ReservationDto` ha un campo in più, **`receipts`**: gli scontrini fiscali emessi per la prenotazione, sia quelli
  elettronici di Fiskaly (`DocumentKind` fiscale) sia quelli stampati sul registratore RT (FiscalPrint). I documenti
  non fiscali non ci sono.
- Ci sono solo gli scontrini davvero emessi, anche se poi annullati: non quelli la cui emissione è fallita o è ancora
  in corso.
- Ordine: dal più recente (`issuedAt` decrescente).
- Con questi dati la pagina mostra il riquadro "Riepilogo scontrini emessi", con data, ora e importo di ogni scontrino.

| Campo | Tipo | Descrizione |
|---|---|---|
| `receipts` | ReservationReceipt[] | **Nuovo.** Gli scontrini emessi, dal più recente; `[]` senza scontrini |
| `receipts[].id` | string (UUID) | Il `PublicId` dello scontrino |
| `receipts[].issuedAt` | string (ISO 8601, UTC) | Quando è stato emesso: `SignedAt` per Fiskaly, `PrintedAt` per FiscalPrint |
| `receipts[].amount` | number \| null | L'importo: `TotalAmount` per Fiskaly, `RtFiscalAmount` per FiscalPrint. `null` senza il permesso `bookings.amounts` (come gli altri importi) e quando il registratore non l'ha dato |
| `receipts[].isCancelled` | boolean | `true` se lo scontrino è stato annullato (per Fiskaly `CancelledAt` valorizzato); sempre `false` per FiscalPrint, che non annulla |

## 2. Campo `entrances`: gli ingressi

### Cosa ci serve

- Il `ReservationDto` ha un campo in più, **`entrances`**: tutti gli ingressi segnati per la prenotazione, uno per
  riga di `booking.entrances`, anche quelli di postazioni poi tolte o rifatte da un salvataggio.
- Ordine: dal più recente (`enteredAt` decrescente).
- `enteredToday` di ogni riga resta com'è.
- Con questi dati la pagina mostra "Ultimo ingresso" (il primo della lista, con giorno e ora) e, con "Vedi tutti",
  l'elenco completo.

| Campo | Tipo | Descrizione |
|---|---|---|
| `entrances` | ReservationEntrance[] | **Nuovo.** Gli ingressi, dal più recente; `[]` senza ingressi |
| `entrances[].enteredAt` | string (ISO 8601, UTC) | Quando è stato segnato (`EnteredAt`) |
| `entrances[].spotLabel` | string \| null | La postazione, come `spotLabel` delle righe (`SpotLabelSnapshot` della riga dell'ingresso) |
| `entrances[].sectorName` | string \| null | Il settore, come `sectorName` delle righe (`SectorLabelSnapshot` della riga dell'ingresso) |

## 3. Campo `updatedByName`: chi ha modificato per ultimo

### Cosa ci serve

- Il `ReservationDto` ha un campo in più, **`updatedByName`** (`string`, `null` ammesso), subito dopo `updatedAt`.
- Il valore è il `DisplayName` che `IUserDirectory.FindAsync` dà per `Reservation.UpdatedByUserId`, letto al momento
  della risposta: nome e cognome dell'account, altrimenti l'email (`UserDirectory.Summary`,
  `Module.Identity/Application/Services/UserDirectory.cs:41-42`), come `actorName` del registro. È lo stesso
  calcolo che il backend fa già per `noteUpdatedByName` di una nota scritta dallo staff (`NoteAuthorName`,
  `Module.Booking/Application/Services/ReservationService.cs:613-620`).
- È `null` quando `UpdatedByUserId` è `null` e quando l'account non esiste più (`FindAsync` dà `null`).
- Con questi dati la pagina mostra sotto i bottoni "Ultima modifica: giorno, ore ora, nome".

| Campo | Tipo | Descrizione |
|---|---|---|
| `updatedByName` | string \| null | **Nuovo.** Nome dell'utente che ha modificato la prenotazione per ultimo; `null` senza utente o se l'account non esiste più |

## 4. Campo `customer.marketingConsent`: il consenso marketing

### Cosa ci serve

- `customer` (`ReservationCustomerDto`) ha un campo in più, **`marketingConsent`**: lo stato del consenso alle
  comunicazioni marketing del contatto di `notification.marketing_contacts` dello stabilimento che corrisponde al
  cliente, con i codici dell'enum `MarketingConsentStatus`: `unknown`, `granted`, `withdrawn`.
- È `unknown` quando il cliente non ha un contatto marketing.
- È `null` quando chi legge non vede i contatti del cliente (senza il permesso `customers.contacts`, come `email` e
  `phone`, `BookingSupport.Visible`, `Module.Booking/Application/Services/BookingSupport.cs:62-73`).
- Senza cliente (prenotazione con utente generico) `customer` resta `null`, come oggi.
- Questa sezione chiede solo la lettura: la pagina mostra la casella "Marketing" spuntata solo con `granted`.

| Campo | Tipo | Descrizione |
|---|---|---|
| `customer.marketingConsent` | string (enum MarketingConsentStatus) \| null | **Nuovo.** `unknown`, `granted` o `withdrawn`; `null` senza il permesso `customers.contacts` |

## 5. Campo `moves`: gli spostamenti

### Cosa ci serve

- Il `ReservationDto` ha un campo in più, **`moves`**: gli spostamenti fatti con
  `POST /api/booking/reservations/{id}/move`, uno per chiamata riuscita, con i dati del momento dello spostamento.
- Lo spostamento resta nella lista anche se la prenotazione cambia dopo: è lo storico.
- Ordine: dal più vecchio (`movedAt` crescente).
- Con questi dati la pagina mostra "Spostamenti effettuati" nel riquadro della postazione di arrivo: "Dal … al …
  Sulla postazione: …", con la postazione di partenza. Cosa fa il cestino accanto a ogni spostamento il frontend non
  l'ha ancora deciso: questa sezione chiede solo la lettura.

| Campo | Tipo | Descrizione |
|---|---|---|
| `moves` | ReservationMove[] | **Nuovo.** Gli spostamenti, dal più vecchio; `[]` senza spostamenti |
| `moves[].id` | string (UUID) | Id dello spostamento |
| `moves[].from` | string (yyyy-MM-dd) | Primo giorno spostato (`from` della richiesta, o il primo giorno della riga se mancava) |
| `moves[].to` | string (yyyy-MM-dd) | Ultimo giorno spostato (`to` della richiesta, o l'ultimo giorno della riga se mancava) |
| `moves[].fromSpotId` | string (UUID) | La postazione di partenza (`SpotId` della riga spostata) |
| `moves[].fromSpotLabel` | string \| null | La postazione di partenza, come `spotLabel` delle righe |
| `moves[].fromSectorName` | string \| null | Il settore di partenza, come `sectorName` delle righe |
| `moves[].toSpotId` | string (UUID) | La postazione di arrivo (`toSpotId` della richiesta) |
| `moves[].toSpotLabel` | string \| null | La postazione di arrivo, come `spotLabel` delle righe |
| `moves[].toSectorName` | string \| null | Il settore di arrivo, come `sectorName` delle righe |
| `moves[].movedAt` | string (ISO 8601, UTC) | Quando è stato fatto lo spostamento |

## 6. Il pacchetto e gli articoli aggiuntivi delle righe importate

### Cosa ci serve: il pacchetto

- Ogni riga attiva di `booking.lines` con `package_name_snapshot` ha in `price_list_id` il `public_id` del pacchetto
  dello stabilimento a cui si riferisce. Così `GET /api/booking/reservations/{id}` dà `lines[].priceListId` e la
  prenotazione letta si salva con `PUT /api/booking/reservations/{id}`.
- Cambia solo `price_list_id`: importi (`line_price` e totali), `package_name_snapshot` e tutto il resto della riga
  restano come sono.
- Le righe create o salvate dal gestionale nuovo hanno già il pacchetto: per loro non cambia niente. Le API restano
  come sono.
- Una prova fatta sul database locale, solo in lettura: confrontando il nome del pacchetto (senza spazi ai lati e senza
  differenze fra maiuscole e minuscole) con i pacchetti non cancellati dello stesso stabilimento, 256.368 righe trovano
  un solo pacchetto, 18.691 nessuno e 7.888 più di uno. Il modo di collegarle resta una scelta dello sviluppatore.
- Con questi dati la pagina mostra il pacchetto nella tendina "Pacchetto" di ogni postazione.

### Cosa ci serve: gli articoli aggiuntivi

Una prenotazione importata, salvata com'è stata letta, tiene tutti i suoi articoli aggiuntivi. Ogni articolo attivo è in
uno di questi due casi:

- **Di listino**: il suo nome (`name_snapshot`, senza spazi ai lati e senza differenze fra maiuscole e minuscole) è
  quello di una sola voce non cancellata dello stesso stabilimento in `catalog.pricing_price_lists` con `kind`
  `additional`, e il preventivo accetta quella voce sulla sua postazione. Ha `item_source` `price_list` e in
  `catalog_item_id` il `public_id` della voce. Quelli già collegati a una voce che il preventivo accetta restano come
  sono.
- **Fuori listino**: tutti gli altri. Restano com'erano, anche dopo i salvataggi.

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

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/catalog/discounts` (`Module.Catalog/Endpoints/DiscountEndpoints.cs:19`), con il
  permesso `catalog.read` come le altre letture del gruppo (`DiscountEndpoints.cs:17`) e come
  `POST /api/catalog/agreement-partners/agreement-partner-combobox`
  (`Module.Catalog/Endpoints/AgreementEndpoints.cs:30-33`). Lo stabilimento è quello del token (`CurrentProperty`,
  `Module.Catalog/Application/Services/CurrentProperty.cs:23` e `:34`): il frontend non lo manda mai.
- È la tendina del popup "Applica codice sconto" (voce di "Cosa vuoi fare?" della pagina). Il codice scelto va in
  `discountCode` di `PUT /api/booking/reservations/{id}` (`SaveReservationRequest`,
  `Module.Booking/Application/Dtos/ReservationDtos.cs:143`), che cerca lo sconto per codice
  (`PublicCatalogRepository.FindDiscountByCodeAsync`,
  `Module.Catalog/Infrastructure/Repositories/PublicCatalogRepository.cs:175-179`) e accetta solo quelli con
  `RequiresCode` (`Module.Catalog/Application/Services/QuoteService.cs:480`). Per questo la tendina dà il **codice**
  come `value`, non il nome come `discount-combobox` della pagina Prenotazioni.
- Come le altre tendine del backend non ha corpo né paginazione e risponde con **tutti** gli sconti che vanno bene, in
  `ComboboxItem` (`Shared/Dtos/TableQuery.cs:41`).
- Le voci sono gli sconti dello stabilimento non eliminati (il filtro globale di `ISoftDeletable`,
  `Module.Catalog/Domain/Entities/Discount.cs:12`) con `RequiresCode` `true` (`Discount.cs:26`) e `IsActive` `true`
  (`Discount.cs:31`). Date, giorni della settimana, fasce orarie, canale e utilizzi rimasti li
  controlla il salvataggio della prenotazione, che risponde 422 `pricing.discount_not_valid`
  (`Module.Catalog/Domain/CatalogErrors.cs:102`) o 409 `booking.discount_exhausted`
  (`Module.Booking/Domain/BookingErrors.cs:71`); il frontend mostra il messaggio nel popup.
- **Tranne i voucher dati con una cancellazione**: nella tendina ci sono solo gli sconti creati dal gestore, cioè quelli
  con `IssuedForReservationId` `null` (`Discount.cs:33`). Gli altri li crea `Discount.IssueForCancellation`
  (`Discount.cs:63`), valgono una volta sola per un cliente e aumentano a ogni cancellazione. Cambia solo la tendina: la
  `PUT` accetta i loro codici in `discountCode` come oggi.
- In ordine di codice crescente, con l'ordinamento naturale come la tabella della pagina Sconti e voucher
  (`NaturalSort.Collation`, `Module.Catalog/Infrastructure/Repositories/DiscountRepository.cs:72-74`), e poi per id.

### Richiesta

`POST /api/catalog/discounts/discount-code-combobox` senza corpo e senza parametri.

### Risposta

200 con un array, senza un oggetto che lo contiene; `[]` se lo stabilimento non ha sconti attivi con codice.

```json
[
  { "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e14", "value": "ESTATE10" },
  { "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e12", "value": "PROMO10" }
]
```

| Campo | Tipo | Regola |
|---|---|---|
| `id` | string (UUID) | `PublicId` dello sconto, lo stesso di `idVoucher` di `voucher-list` e di `GET /api/catalog/discounts/{id}` |
| `value` | string | Il codice (`Code`) così come è salvato; al massimo 60 caratteri (`Discount.CodeMaxLength`, `Discount.cs:46`) |

### Errori

| Stato | Codice | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Senza token valido |
| 403 | `auth.forbidden` | Senza `catalog.read` |
| 403 | `catalog.property_required` | Token senza stabilimento (`CurrentProperty.cs:23`) |
| 404 | `catalog.property_not_found` | Lo stabilimento del token non c'è più (`CurrentProperty.cs:34`) |

## 8. GET `/api/booking/reservations/{id}/pdf`

### Cosa ci serve

- Una rotta nuova nel gruppo `/api/booking/reservations`, con il permesso `bookings.read` come
  `GET /api/booking/reservations/{id}` (`Module.Booking/Endpoints/Endpoints.cs:311-318`), che risponde con il riepilogo
  della prenotazione in PDF. Trova le stesse prenotazioni di quella lettura (`ReservationService.GetAsync`,
  `Module.Booking/Application/Services/ReservationService.cs:187-193`, anche per chi ha le postazioni limitate).
- È la voce "Stampa" di "Cosa vuoi fare?": il gestore stampa il foglio o lo dà al cliente. Lo stesso foglio servirà per
  "Invia riepilogo prenotazione", che chiederemo a parte.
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

## Esempio

Estratto della risposta di `GET /api/booking/reservations/{id}` (i campi che non compaiono restano come oggi):

```json
{
  "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
  "bookingNumber": "LDM-0042",
  "customer": {
    "id": "5d7e9f10-2a3b-4c5d-8e6f-7a8b9c0d1e2f",
    "fullName": "Mario Rossi",
    "email": "m.rossi@example.com",
    "phoneCountryCode": "+39",
    "phone": "3434567890",
    "isBlacklisted": false,
    "marketingConsent": "granted"
  },
  "lines": [
    {
      "spotLabel": "12",
      "priceListId": "4d5e6f70-8192-4a3b-9c4d-5e6f70819203",
      "packageName": "Ombrellone e 2 lettini"
    }
  ],
  "updatedAt": "2026-06-04T13:30:00Z",
  "updatedByName": "Luca Verdi",
  "receipts": [
    {
      "id": "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
      "issuedAt": "2026-06-03T11:12:00Z",
      "amount": 100,
      "isCancelled": false
    }
  ],
  "entrances": [
    { "enteredAt": "2026-06-02T08:30:00Z", "spotLabel": "6", "sectorName": "Fila 1" },
    { "enteredAt": "2026-06-01T07:45:00Z", "spotLabel": "6", "sectorName": "Fila 1" }
  ],
  "moves": [
    {
      "id": "7f8e9d0c-1b2a-4c3d-9e4f-5a6b7c8d9e0f",
      "from": "2026-06-04",
      "to": "2026-06-04",
      "fromSpotId": "2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182",
      "fromSpotLabel": "12",
      "fromSectorName": "Fila 2",
      "toSpotId": "3c4d5e6f-7081-4b92-8c3d-4e5f60718293",
      "toSpotLabel": "11",
      "toSectorName": "Fila 2",
      "movedAt": "2026-06-03T09:15:00Z"
    }
  ],
  "version": 7
}
```

## API esistenti usate così come sono

- `GET /api/payment/reservations/{reservationId}/entries` (`Module.Payment/Endpoints/Endpoints.cs:47-50`, permesso
  `bookings.amounts`): i movimenti del riquadro "Movimenti", con importo, tipo e metodo di pagamento.
- `GET /api/booking/reservations/{id}/attachments` (`Module.Booking/Endpoints/Endpoints.cs:387-389`, permesso
  `bookings.read`): i file di "Allega file".

## Cosa fa il frontend

- La pagina c'è (`/bookings/reservations/{id}`, aperta dalla tabella Prenotazioni e dalla Mappa). A ogni apertura
  legge `GET /api/booking/reservations/{id}` e `GET /api/payment/reservations/{reservationId}/entries`; Salva chiama
  `PUT /api/booking/reservations/{id}` con tutta la prenotazione letta e le modifiche dell'utente.
- La tendina "Pacchetto" mostra il pacchetto letto (`lines[].priceListId`, con il nome `packageName`). Con
  `priceListId` `null` è vuota e Salva rimanda `null`: l'errore del backend compare nel messaggio sotto i bottoni.
- Gli articoli aggiuntivi si vedono tutti, con nome, quantità e giorni. La quantità si cambia solo per quelli con
  `priceListId`; quelli con `priceListId` `null` sono in sola lettura e non vanno nella PUT (sezione 6). È già così: il
  frontend non deve cambiare altro.
- Dei campi di questo documento usa: `receipts` per "Riepilogo scontrini emessi" (gli annullati barrati), `entrances`
  per "Ultimo ingresso" e il popup "Vedi tutti", `updatedByName` per "Ultima modifica", `customer.marketingConsent` per
  la casella Marketing (spuntata solo con `granted`) e `moves` per "Spostamenti effettuati". Finché non ci sono li
  considera vuoti (`null` o `[]`); con i suoi mock ci sono già.
- Date e ore si mostrano nel fuso orario del browser, come nelle altre pagine.
- "Applica codice sconto" legge la tendina della sezione 7 a ogni apertura del popup: prima voce "Nessun codice", poi
  i codici; parte dal codice della prenotazione (`amounts.discountCode`). Un codice che la tendina non ha, come un
  voucher dato con una cancellazione, si scrive nel campo sotto e va anche lui in `discountCode`. Applica salva subito
  con `PUT /api/booking/reservations/{id}`: la prenotazione come è stata letta con solo il nuovo `discountCode` (`null`
  con "Nessun codice"). Finché la tendina non c'è, il frontend usa i suoi mock e con il backend vero mostra l'errore
  sotto la tendina.

- "Stampa" di "Cosa vuoi fare?" chiama la rotta della sezione 8 e mostra il PDF in una scheda nuova del browser, come
  "Stampa" della tabella Prenotazioni. La voce è spenta per le prenotazioni annullate o nel cestino. Finché la rotta non
  c'è, il frontend usa un PDF finto dei suoi mock e con il backend vero mostra l'errore.

## Verifica

Con un token che ha `bookings.read`, `bookings.amounts`, `customers.read` e `customers.contacts`, nello stabilimento
una prenotazione di Mario Rossi sulla postazione 12 della Fila 2 dal 4 al 5 giugno:

1. Con due scontrini Fiskaly emessi (il secondo poi annullato) e uno stampato sul registratore RT, `receipts` ha tre
   elementi dal più recente, con `isCancelled` `true` solo per quello annullato. Uno scontrino la cui emissione è
   fallita non c'è; gli scontrini di un'altra prenotazione o di un altro stabilimento non ci sono mai.
2. Con un token senza `bookings.amounts` gli stessi scontrini hanno `amount` `null`. Una prenotazione senza scontrini
   ha `receipts` `[]`.
3. Con gli ingressi segnati il 4 e il 5 giugno, `entrances` ha due elementi, prima quello del 5, con `spotLabel` `12`
   e `sectorName` `Fila 2`. Dopo un salvataggio che cambia le date della postazione gli stessi due ingressi ci sono
   ancora.
4. Dopo una modifica fatta da un utente con nome "Luca" e cognome "Verdi", `updatedByName` è `Luca Verdi`; se
   l'account non esiste più è `null`.
5. Con un contatto marketing del cliente con consenso dato, `customer.marketingConsent` è `granted`; senza contatto è
   `unknown`; con un token senza `customers.contacts` è `null`. Una prenotazione con utente generico ha `customer`
   `null`.
6. Dopo `POST /api/booking/reservations/{id}/move` con la postazione 11 come arrivo e il solo 4 giugno, `moves` ha un
   elemento con `from` e `to` `2026-06-04`, partenza `12` e arrivo `11`. Dopo un altro salvataggio della prenotazione
   lo spostamento c'è ancora.
7. Tutti gli altri campi, l'header `ETag` e gli errori sono come prima, e le risposte di creazione, salvataggio e
   spostamento hanno anche i campi nuovi.
8. Una prenotazione importata dal vecchio gestionale con il pacchetto "Ombrellone e 2 lettini", che nello stabilimento
   c'è una volta sola, ha `lines[].priceListId` uguale al `public_id` di quel pacchetto; `packageName`, `amount` e i
   totali sono come prima.
9. `PUT /api/booking/reservations/{id}` con quella prenotazione come è stata letta (e `If-Match`) non risponde più 400
   con `validation.required` su `priceListId`, e `POST /api/booking/reservations/{id}/move` su una sua postazione
   risponde come per le altre prenotazioni.
10. Con gli sconti "PROMO10" (con codice, attivo), "ESTATE10" (con codice, attivo, fuori dalle date di oggi), "VIP"
    (con codice, disattivato), "Settembre" (automatico, senza codice) e uno con codice eliminato,
    `POST /api/catalog/discounts/discount-code-combobox` dà due `{ id, value }`: `ESTATE10` e poi `PROMO10`, con i loro
    `PublicId`. Gli sconti di un altro stabilimento e i voucher `V-…` dati con una cancellazione non ci sono mai; senza
    altri sconti attivi con codice risponde `[]`.
11. Con un token senza `catalog.read` la tendina risponde 403 `auth.forbidden`, senza token valido 401
    `auth.unauthenticated`.
12. Il `value` di una voce mandato come `discountCode` nella `PUT` di una prenotazione nelle date del codice la salva
    con quello sconto (`amounts.discountCode` e `amounts.codeDiscount`).
13. `GET /api/booking/reservations/{id}/pdf` della prenotazione di Mario Rossi, con il pacchetto da 385 € e una sdraio
    aggiunta da 20 €, risponde 200 con un PDF chiamato `prenotazione-<numero>.pdf`: il pacchetto è a 385 €, la sdraio
    a 20 € e le righe sommano al Totale. Con uno sconto manuale c'è una riga "Sconto", con un prezzo applicato una
    riga "Adeguamento prezzo", e il Totale è quello di `amounts.total`. La nota della prenotazione non c'è.
14. Lo stesso PDF con `Accept-Language` `en` è in inglese e con `ar` va da destra a sinistra; con un token senza
    `bookings.amounts` non ha nessun prezzo.
15. Con l'id di una prenotazione di un altro stabilimento risponde 404 `booking.reservation_not_found`, senza
    `bookings.read` 403 `auth.forbidden`, senza token valido 401 `auth.unauthenticated`.
16. Dopo `PUT /api/booking/reservations/{id}` di una prenotazione con il pacchetto da 385 € e una sdraio da 20 €,
    `lines[0].amount` è 385, `lines[0].additionals[0].amount` è 20 e `amounts.subtotal` è 405, come prima della
    modifica. Una prenotazione importata ha gli stessi `lines[].amount` di prima.
17. `GET /api/booking/reservations/{id}` di una prenotazione importata con una "Sdraio" di magazzino, che ha una voce di
    listino con lo stesso nome, e una "Cassaforte" di magazzino, che non ce l'ha: `priceListId` è il `public_id` della
    voce per la prima e `null` per la seconda. Nome, quantità, giorni e prezzo di tutte e due sono come prima.
18. `PUT /api/booking/reservations/{id}` con quella prenotazione come è stata letta e in `additionals` solo la "Sdraio"
    risponde 200, non 404 `pricing.price_list_not_found`. La "Cassaforte" c'è ancora, con lo stesso prezzo, che è anche
    in `amounts.subtotal`, e i suoi consumi di magazzino sono quelli di prima.
19. Lo stesso `PUT` con altre date o un altro pacchetto per quella postazione lascia la "Cassaforte" com'era; senza
    quella postazione in `spots`, l'articolo non c'è più.
20. Dopo `POST /api/booking/reservations/{id}/move` su alcuni giorni di quella postazione la "Cassaforte" c'è una volta
    sola. Con "Dividi conto" va nella prenotazione della sua postazione; "Rinnova prenotazione" copia solo la "Sdraio".
21. Una prenotazione importata con un articolo senza postazione lo mostra in `lines[].additionals`, e dopo un
    salvataggio l'articolo c'è ancora.
