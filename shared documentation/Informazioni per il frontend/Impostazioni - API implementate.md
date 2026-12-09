# Impostazioni: API implementate

API delle pagine Impostazioni già pronte nel backend, pagina per pagina. Per ognuna: cosa è uguale alla richiesta e
cosa è diverso. Le scelte comuni a tutte le pagine sono in
[Impostazioni - Risposte del backend.md](Impostazioni%20-%20Risposte%20del%20backend.md).

## Regole comuni, come sono implementate

- **Tabelle** (`POST …-list`): corpo `{ page, pageSize, search, filters, sortField, sortDirection }`, risposta
  `{ total, rows }`. `sortDirection` è **`ascending`** o **`descending`** (minuscolo, come gli altri codici). Valori non
  ammessi: 400 `validation.failed` con `validation.invalid` sul campo; `search` oltre 100 caratteri:
  `validation.max_length` con `args.max` 100.
- **Tendine** (`POST …-combobox`): risposta `[{ id, value }]`.
- **Operazioni in blocco**: lista vuota → `validation.required`; più di 300 id diversi → `validation.max_items` con
  `args.max` = 300. Gli id ripetuti contano una volta.
- **Controllo di versione**: `version` nella lettura e header `ETag`; `If-Match: "<version>"` nel salvataggio.
  Versione superata: 409 `resource.version_conflict`. Header mancante: **428 `resource.precondition_required`**.
- **Ordine dei controlli**: 401 → 403 permesso → 403/404 stabilimento → 400 corpo → 404 risorsa → 409 versione → altri
  409 e 422.

## Impostazioni magazzino

Richieste: [Impostazioni magazzino - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Impostazioni%20magazzino%20-%20Frontend%20requests.md).
Tutte le API 1-7 sono pronte, con queste differenze:

| API | Differenza dalla richiesta |
|---|---|
| 1 `inventory-items-list` | `sortDirection` `ascending`/`descending` |
| 3 `add-warehouse-item` | Soglia oltre la nuova quantità: **422 `inventory.threshold_above_quantity`** con `args.max` (la nuova quantità totale), invece del 400 su `lowStockThreshold`. Nuova quantità oltre l'intero a 32 bit: **422 `inventory.quantity_out_of_range`** con `args.max` (pezzi ancora aggiungibili). Arrivano dopo il 404. |
| 4 `edit-warehouse-item/{id}` | Senza `If-Match`: 428. Se la nuova quantità è sotto quella impegnata da prenotazioni future: **409 `inventory.item_booked`** con `args` `{ articleName, bookings, committed }`; per salvare comunque, la stessa richiesta con **`?force=true`**. |
| 5 `delete-warehouse-item` | In più il campo facoltativo **`force`** (boolean) nel corpo. Un articolo impegnato da prenotazioni future: **409 `inventory.item_booked`** con `args` `{ articleName, bookings, committed }`; con `force: true` si elimina comunque. L'articolo usato nei listini resta `inventory.item_in_use` e non si forza: viene controllato prima. |
| 6 `duplicate-warehouse-item` | Nessuna. |
| 7 versione | `version` è il numero di riga del database, una stringa: va solo rimandata. |

`inventory.item_booked`: `bookings` è il numero di prenotazioni che usano l'articolo da oggi in poi, `committed` la
quantità più alta impegnata in un solo giorno. Testo suggerito: "{{articleName}} è già prenotato in {{bookings}}
prenotazioni (fino a {{committed}} pezzi in un giorno). Vuoi procedere lo stesso?". Dopo la conferma le prenotazioni
restano come sono.

`inventory.item_in_use` ha ora anche `args.articleName`, pure in `DELETE /inventory-items/{id}` e `bulk-delete`.

Le rotte vecchie (`GET /inventory-items`, `PUT /inventory-items/{id}`, `bulk-delete`) restano finché il frontend non le
lascia; poi si tolgono.

## Settori e file

Richieste: [Settori e file - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Settori%20e%20file%20-%20Frontend%20requests.md).
Tutte le API 1-4 sono pronte, con queste differenze:

| API | Differenza dalla richiesta |
|---|---|
| 1 `sectors-list` | `sortDirection` `ascending`/`descending` |
| 3 `bulk-duplicate` | Il nome delle copie segue la regola delle altre copie del Catalog: "Fila 2 copia", "Fila 2 copia 2" (non "Fila 2 (copia)"). |
| 4 `PUT /sectors/{id}` | Senza `If-Match`: **428 `resource.precondition_required`**. |

`catalog.sector_in_use` ha `sectorName` e tutti i conteggi, anche nella `DELETE /sectors/{id}`. `priceLists` conta i
listini (ognuno una volta) con il settore nei prezzi stagionali, per periodo, intermedi o ridotti (i ridotti solo per i
pacchetti), più le righe dei listini delle convenzioni. I settori abilitati dei listini si aggiungeranno al conteggio
con la pagina Listino.

## Sharing

Richieste: [Sharing - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Sharing%20-%20Frontend%20requests.md).
Pronte le sezioni 1 e 2, con una differenza:

| API | Differenza dalla richiesta |
|---|---|
| `PUT /sharing/settings` | Senza `If-Match`: **428 `resource.precondition_required`** (un `If-Match` con un valore qualunque resta 409). |

`version` c'è nella lettura e nella risposta del salvataggio (anche nell'header `ETag`). Con le impostazioni mai salvate
vale `"0"`. Nel corpo della `PUT` il campo `version` si può lasciare: viene ignorato, conta solo `If-Match`.

## Gestione utenti

Richieste: [Gestione utenti - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md).
Pronte le API 1-6, 8 e 10 e la parte della sezione 9 sulle voci `payment.*`. Differenze:

| API | Differenza dalla richiesta |
|---|---|
| 1 `users-list` | `sortDirection` `ascending`/`descending`. |
| 2 `create-user` | Ordine dei controlli: stabilimento (403) prima del corpo (400), come in tutte le API nuove. |
| 4 `update-user` | Senza `If-Match`: **428**. Le sessioni dell'utente si chiudono anche quando cambia l'**email** (motivo `manual`), oltre a password e ruolo. |
| 5 `entries-list` | `sortDirection` `ascending`/`descending`. Il periodo è nel **fuso dello stabilimento** (oggi `Europe/Rome`): `X-Time-Zone` si può mandare ma viene ignorato. |
| 7 `print-log` | **Non c'è**: per "Stampa" si usa `export-log` (stesso file). |
| 8 `export-log` | Campo facoltativo **`format`**: `xlsx` (predefinito) o `csv`. "Data e ora" e la data nel nome del file sono nell'ora dello stabilimento, non in quella di `X-Time-Zone`. Lingua da `Accept-Language`, come chiesto. |
| 9 `booking.arrival_reported` | In attesa della risposta alla domanda 1 (parte 3 delle risposte). |

Note:
- `user-combobox`: gli utenti non eliminati dello stabilimento, con il nome che hanno nel registro (nome e cognome,
  altrimenti username, altrimenti email). Ordine non garantito, come chiesto.
- Prefisso del cellulare: in tutte le risposte senza `+`, e `null` senza cellulare, anche per gli account esistenti
  (corretti una volta nel database). Il backend lo salva con il `+` qualunque forma riceva.
- Caselle "Abilita": salvate sull'account; `false` per chi non le ha mai ricevute.
- Due salvataggi contemporanei con la stessa email: uno solo riesce, l'altro 409 `account.email_taken`.
- Voci `payment.*`: hanno `bookingNumber` e `spotLabel` (le postazioni della prenotazione, separate da virgola). Nello
  spostamento di un incasso fra prenotazioni ("Dividi conto") la voce mostra la prenotazione di destinazione. Fa
  eccezione l'annullamento di un movimento da `DELETE /api/payment/entries/{id}`, che non conosce la prenotazione.

## Informazioni stabilimento

Richieste: [Informazioni stabilimento - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Informazioni%20stabilimento%20-%20Frontend%20requests.md).
Pronte le API 1-6 e i punti 7, 8 e 10; il punto 9 è pronto in sviluppo (vedi sotto). Differenze:

| API | Differenza dalla richiesta |
|---|---|
| 1, 2 | **`petPolicy`** è un codice: `allowed`, `not_allowed`, `on_request` (non `Allowed`, `NotAllowed`, `OnRequest`). |
| 2 | `description` e `regulation` si salvano **ripuliti**: restano solo i tag e gli attributi dell'editor; un link con `target="_blank"` riceve `rel="noopener noreferrer"` (gli altri valori di `rel`, come `nofollow`, restano). La lunghezza massima si controlla sul testo ricevuto. |
| 2 | Un preavviso che raggiunge una trattenuta salvata (trattenuta di N ore, preavviso N o più): **422 `catalog.notice_exceeds_penalty`** con `args.hours` = N; niente cambia. Arriva dopo il 409 di versione e il 422 della nazione. |
| 2, 4, 6 | Senza `If-Match`: **428**. Ordine dei controlli: stabilimento prima del corpo. |
| 4 | Come chiesto. Anche `PUT /property-info/amenities` ora risponde **404 `resource.not_found`** per un codice che non c'è (prima 422 `catalog.amenity_not_found`). |
| 7 | Sezione e ordine dei servizi: già caricati nel database (i 48 servizi della tabella), e assegnati dal travaso dei dati negli ambienti nuovi. |

Punto 9, link https: in sviluppo l'indirizzo pubblico dei file è ora `https://localhost.localstack.cloud:4566/…`. Negli
altri ambienti `Storage:PublicBaseUrls` va impostato in https nella loro configurazione (fuori dal repository). Un file
del vecchio gestionale con origine `external` ha un percorso non valido ("ul"): resta senza link valido finché non si
corregge il dato.

## Prenotazioni online

Richieste: [Prenotazioni online - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Prenotazioni%20online%20-%20Frontend%20requests.md).
Pronte le sezioni 1, 2 e 3. La 4 (`connect-stripe`) arriva con il modulo Payment, insieme alla nuova API dello `state`
(punto 2.2 delle risposte). Differenze:

| API | Differenza dalla richiesta |
|---|---|
| 1 `PUT /online-settings/services` | Senza `If-Match`: **428**. `sectionTitle` e `usefulInfo` si salvano ripuliti (solo l'HTML dell'editor). Con le opzioni mai salvate `version` vale `"0"`. |
| 3 `PUT /online-settings` | Senza `If-Match`: **428**. `usefulInfo` e `goodToKnow` si salvano ripuliti. Ordine dei controlli: stabilimento prima del corpo. |
| 3 `onlineBookingBlock` | Le ore si contano dalla **mezzanotte** che apre il giorno prenotato, nell'ora dello stabilimento (decisione del committente). Il sito non riceve il valore per chiudere i giorni nel calendario: il preventivo online e la prenotazione online rispondono **422 `pricing.online_booking_too_late`** con `args.hours`. Solo con almeno una postazione. |

Note:
- La risposta della `PUT /online-settings` è la stessa forma della `GET`, con `version` uguale all'`ETag`.
- Rimandare tutto com'è dà 200 e la stessa `version`.
- Lo scambio di date fra due limiti della stessa fila, e un limite tolto con uno nuovo negli stessi giorni, riescono: conta
  lo stato finale.
- `get-stripe-information` risponde con l'id del conto come stringa JSON, oppure `null`.

## Database

Richieste: [Database - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Database%20-%20Frontend%20requests.md).
Pronte le API 1-4. Differenze:

| API | Differenza dalla richiesta |
|---|---|
| 1, 2 | `sortDirection` `ascending`/`descending`. Codici dei filtri in minuscolo: `bookingTypology` `daily`, `multi_day`, `seven_days`, `fourteen_days`, `monthly`, `seasonal`; `agreementBooking` `yes`/`no`. |
| 1, 2 | `dateFrom`/`dateTo` escono come `"2026-07-05T00:00:00Z"` (senza i millisecondi). |
| 1, 2 | Un affiliato con le postazioni limitate vede solo le prenotazioni con una sua postazione (anche tolta dalla mappa, se assegnata per id). Vale anche per `GET /reservations` e `GET /trash`. |

Note:
- Tipologia, come confermato dal committente: solo dai giorni (primo e ultimo compresi); `seasonal` con l'abbonamento
  stagionale ha la precedenza; `monthly` da 28 a 31 giorni; 8 e 15 giorni sono `multi_day`.
- `customerName` e `agreementName` si ordinano senza distinguere maiuscole e accenti; quelli senza valore stanno in fondo.
  La ricerca trova anche per email e telefono del cliente.
- `trash/restore`: la prenotazione torna allo stato di prima (confermata, in attesa o annullata, con motivo e data);
  un'annullata esce dal cestino annullata e non riprende le postazioni. Quelle eliminate prima di questa modifica tornano
  confermate.

## Stagioni e periodi

Richieste: [Stagioni e periodi - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Stagioni%20e%20periodi%20-%20Frontend%20requests.md).
Pronte le sezioni 1-5, con il contatore unico delle chiavi del punto 2.14 delle risposte. Differenze:

| API | Differenza dalla richiesta |
|---|---|
| `PUT /tariff-periods/{key}` e `/next-season/...` | Senza `If-Match`: **428**. |
| `PUT /season` | Senza `If-Match` con la stagione già salvata: **409 `resource.version_conflict`** (come chiesto: senza header è la creazione, e se la stagione c'è già qualcuno l'ha creata nel frattempo). |
| `POST /next-season/tariff-periods` | Campo facoltativo **`continuesPeriodKey`**: la `key` di un periodo della stagione corrente; il periodo nuovo prende quella `key`. Se la stagione successiva l'ha già: **409 `pricing.period_key_taken`** con `args.key`; se la stagione corrente non ha quel periodo: 404 `pricing.period_not_found`. |
| `GET /next-season/tariff-periods` | Ogni periodo ha **`continuesPeriodKey`**: la sua `key` se la stagione corrente ha un periodo con la stessa `key`, altrimenti `null`. Nella stagione corrente vale sempre `null`. |
| Tutte | Ordine dei controlli: stabilimento prima del corpo. |

Note:
- Una `key` non si riusa mai, in nessuna delle due stagioni (un solo contatore).
- Eliminando un periodo si eliminano anche le sue righe «tutte le file» dei listini dello stabilimento, che non bloccano
  l'eliminazione.
- Salvando un periodo, gli intervalli che restano uguali tengono la loro fascia (`tier`); solo quelli nuovi sono `custom`.

## Sconti e voucher

Richieste: [Sconti e voucher - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Sconti%20e%20voucher%20-%20Frontend%20requests.md).
Tutte le API 1-7 sono pronte, con giorni e fasce per periodo (parte 4.4 delle risposte). Differenze:

| API | Differenza dalla richiesta |
|---|---|
| Tutte | Enum come codici: `discountType` **`percentage`**/**`fixed`**, `discountScope` **`all`**/**`custom`**/**`without_custom`**, `serviceCategories` **`bar`**, **`normal`**, **`hourly`**, **`additional`**. `sortDirection` `ascending`/`descending`. |
| 1 `voucher-list` | `validFrom`/`validTo` escono come `"2026-08-12T00:00:00Z"` (senza millisecondi). |
| 2, 3 `delete-voucher-item`, `duplicate-voucher-item` | Al massimo **300** id diversi (`validation.max_items`). Un id non UUID o `null` dà **400** (non 404), come nelle altre pagine. |
| 3 `duplicate-voucher-item` | Codice e nome delle copie: "ESTATE copia", "ESTATE copia 2"… |
| 4, 6 `add-voucher-item`, `update-voucher-item` | I periodi dello stesso sconto **non possono avere giorni in comune**: **422 `pricing.discount_periods_overlap`** con `args` `{ firstIndex, firstFrom, firstTo, secondIndex, secondFrom, secondTo }` (posizioni nell'elenco inviato, giorni `yyyy-MM-dd`). Arriva dopo `pricing.discount_max_uses_below_used` e prima di `catalog.sector_not_found`. Periodi che si toccano (31 agosto e 1° settembre) vanno bene. |
| 4, 6 | `idSectors` con un id non UUID: 400 (come gli altri id). |
| 6 `update-voucher-item` | Senza `If-Match`: **428**. |
| 5 `get-selected-item` | `version` anche nell'header `ETag`. |

Note:
- Lo sconto vale se **ogni giorno** della prenotazione cade in uno dei periodi e fra i giorni di quel periodo; per ogni
  periodo toccato che ha fasce orarie, l'ora attuale deve stare in una di quelle fasce. La prenotazione può stare a
  cavallo di più periodi.
- Gli sconti salvati prima hanno i giorni e le fasce dello sconto in ogni periodo; i periodi che si sovrapponevano sono
  stati uniti in uno.
- `GET /discounts` e `GET /discounts/{id}`: ogni elemento di `periods` ha anche `weekdays` e `timeRanges`; `weekdays` e
  `timeRanges` dello sconto sono quelli dei periodi se tutti uguali, altrimenti vuoti. In `POST`/`PUT /discounts` un
  periodo senza `weekdays`/`timeRanges` prende quelli dello sconto.
- Snapshot `price_catalog`: schema **3**, con giorni e fasce di ogni periodo.

## Listino

Richieste: [Listino - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md).
Tutte le API 1-18 sono pronte (la 4 `sector-area-combobox` nel gruppo `/sectors`). Differenze:

| API | Differenza dalla richiesta |
|---|---|
| Tutte | Enum come codici: `calculationMethod` `proportional`, `daily`, `logarithmic`, `daily_with_weekend`; `monthlySetting` `effective_month_duration`, `actual_month_duration`, `fixed30_days`; `weekendSetting` `saturday_sunday`, `sunday_only`; `article` (17) `umbrella`, `sunbed`… (snake_case dell'enum); `sortDirection` `ascending`/`descending`. Date in uscita `"2026-06-01T00:00:00Z"`. |
| 5, 6, 7 pacchetti | **`defaultLanguage`** (parte 2.4): obbligatorio in creazione e salvataggio; il nome è obbligatorio in quella lingua (`translations[i].packageName`; senza la voce di quella lingua `validation.required` su `translations`). Nella lettura la prima voce di `translations` è la lingua principale. `Accept-Language` sceglie solo la lingua dei nomi in tabelle, tendine e messaggi. |
| 5, 6, 7 pacchetti | **`isSectorRestricted`** esplicito (parte 2.6): con `true` e `idSectors: []` il pacchetto non si vende in nessuna fila; con `false` `idSectors` si ignora e si salva vuoto. |
| 7, 15 salvataggi | Senza `If-Match`: **428**. In più **`idFirstSector`** (parte 2.5): la fila usata come «Fila 1», cioè la prima di `sector-combobox`. Con `isIntermediatePricesIncluded: true`, se non è più la prima fila: **409 `pricing.first_sector_changed`** (da trattare come un conflitto di versione), dopo il 409 di versione. In creazione si controlla solo se lo si manda. La versione non dipende dall'ordine delle file. |
| 7 `update-package` | Due prezzi ridotti nuovi o con le date cambiate che hanno giorni in comune: 400 `validation.invalid` su `reducedSeasonalPrices[i].startsOn`; arriva dopo il 404 del pacchetto. Lo stesso prezzo ridotto (stesso nome e date) due volte: 400 su `reducedSeasonalPrices`. Più di 500 righe di `periodPrices` con prezzi, se sono più di quelle salvate: 400 `validation.invalid` su `periodPrices` (dopo il 409). |
| 2, 3, 9, 10 | Al massimo **300** id diversi (`validation.max_items`). Un id non UUID o `null` dà **400** (non 404), come nelle altre pagine. |
| 3, 10 duplicazioni | Nomi delle copie "Ombrellone copia", "Umbrella copy 2"…, ogni lingua con il suo suffisso. I 422 `pricing.duplicate_*` hanno `args.priceListName` (e `rates` per l'IVA). |
| 13-15 articoli aggiuntivi | Niente `isSectorRestricted`/`idSectors` (il pannello non li ha): restano come sono, tolte le file eliminate. Gli articoli aggiuntivi migrati hanno il loro articolo di magazzino (409 su 414 nel database di sviluppo); per i pochi che non ce l'hanno `get-additional-services-article-item` dà `idArticle: null` e il salvataggio chiede di sceglierlo (400 `validation.required` su `idArticle`). |
| 17 `get-package-articles` | Nessuna, tranne `article` in snake_case. |
| 18 preventivo | 422 **`pricing.package_online_only`** con `args.priceListName`. Si accetta dal gestionale se il listino è già nella prenotazione che si modifica, e nel rinnovo (decisione del committente, 4.5). |

Note:
- Il prezzo stagionale arriva al preventivo (era sempre 0): è quello di `seasonalPrice`.
- Con una fila vale solo la riga dei prezzi di quella fila; la riga «tutte le file» vale per le postazioni senza fila. Le righe «tutte le
  file» salvate prima sono state ricopiate in ogni fila, quindi i prezzi di oggi non cambiano.
- Il prezzo ridotto si cerca fra quelli del pacchetto; con la mezza giornata vale `seasonalHalfDayPrice`, e se il prezzo che serve manca si
  calcola come senza prezzo ridotto. I prezzi ridotti salvati prima hanno la mezza giornata uguale al prezzo intero.
- Snapshot `price_catalog`: schema **4**; ogni listino ha in più `defaultLanguage`, `isOnlineEnabled`, `includedServices`, `areaIds`,
  `isIntermediatePricesIncluded`, `reducedSeasonIds`, e `reducedPrices` ha `halfDayPrice`.
- Le API di prima (`/price-lists`, `/price-lists/{id}`…) tengono i dati nuovi: `sectorIds` legge e scrive i settori abilitati,
  `halfDayPrice` di un prezzo ridotto assente nella `PUT` lascia quello salvato.

## Servizi

Richieste: [Servizi - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md).
Tutte le API 1-51 sono pronte, con `sector-combobox` (25) e la `DELETE /automatic-prices/{id}/image` (46). Differenze:

| API | Differenza dalla richiesta |
|---|---|
| Tutte | Enum come codici: `category` dei bar `bar`, `pizzeria`, `restaurant`, `fry_shop`, `sandwich_shop`, `appetizers`, `first_courses`, `second_courses`, `desserts`, `fruit`, `ice_cream_shop`, `drinks`; `weekdays` delle opzioni `monday`…`sunday`; `timeSlot` `ten_minutes`, `fifteen_minutes`, `thirty_minutes`, `forty_five_minutes`, `one_hour`, `one_hour_thirty_minutes`, `two_hours`, `three_hours` (e `four_hours`, `five_hours`, `six_hours`); `availabilityMode` `tables`/`seats`; `bookingPayment` `none`/`deposit`; `depositMode` `total`/`per_person`; `sortDirection` `ascending`/`descending`. Le icone restano i nomi della richiesta (`Coffee`, `Shower`…), che sono codici fissi. |
| Pannelli (17-23, 26-51) | **`defaultLanguage`** (parte 2.4 delle risposte): obbligatorio nelle `create-*` e negli `update-*-general`, sempre presente nelle letture (i dati esistenti sono `it`). Il nome è obbligatorio nella `defaultLanguage` (`validation.required` su `translations[i].serviceName`, con `i` la posizione di quella lingua); la descrizione no. `Accept-Language` sceglie solo la lingua dei nomi in tabelle e tendine. Senza la voce della `defaultLanguage` in `translations`: `validation.required` su `translations`. Nella lettura la prima voce di `translations` è quella della lingua principale. |
| Salvataggi delle tab | Senza `If-Match`: **428**. Ordine dei controlli: stabilimento → corpo (400) → elemento (404) → versione (409) → IVA, icona, periodi, settori, servizi. Nella **creazione** l'icona (404 `service.icon_not_found`) si controlla prima dell'IVA. |
| 7-16 eliminazioni e duplicazioni | Al massimo **300** id diversi (`validation.max_items`). Un id non UUID o `null` dà **400** (non 404), come nelle altre pagine. |
| 12-16 duplicazioni | Gli errori `service.duplicate_*` sono **422** con `args.serviceName` (e `args.rates` per l'IVA). |
| 19, 28, 35, 43 `idSectors` | Nell'ordine dei settori (quello di `sector-combobox`), compresi quelli eliminati: rimandarne uno dà 404 `catalog.sector_not_found`. |
| 18, 27, 34, 42 `icon` | Un'icona senza codice si legge con il nome della riga del catalogo (es. `Happy hour`) e si rimanda uguale. |
| 33-39 servizi orari | Ogni elemento di `timeSlotPrices` ha **`idTimeSlot`** (null se la durata non è mai stata salvata) e ogni disponibilità **`idCustomTimeSlot`**: vanno rimandati come letti. Una durata tolta ma prenotata (da oggi in poi, prenotazioni non annullate): **409 `service.time_slot_in_use`** con `args` `{ timeSlot, durationMinutes, idTimeSlot, bookings }`; spegnerla (`isEnabled: false`) invece si può. `timeSlotPrices` in lettura ha sempre le otto durate, poi quelle non integrate che la disponibilità ha. `daysOfWeek` con tutti e sette i giorni si rilegge `[]` (vuol dire tutti). |
| 35 `vatRate` | `null` per un servizio esente o che prende l'IVA dalle disponibilità; nel secondo caso il servizio prende l'aliquota della prima disponibilità, che la lettura dà in `vatRate`. |
| 41 `get-automatic-price-services` | Nessuna. |
| 43 `daysOfWeek` | Tutti e sette si rileggono `[]` (vuol dire tutti). |
| 46 `DELETE …/image` | Su un prezzo senza immagine non cambia niente, anche l'icona resta. |
| 47 `create-table-service` | 204, come chiesto. |
| 49 `days` | Ci sono sempre tutti e sette i giorni, con `isEnabled: false` e `otherTimeSlots: []` per quelli senza fasce. |
| 25 `sector-combobox` | Nessuna. |

Note:
- Le icone del gestionale corrispondono a righe del catalogo con un codice. **Sedici icone bar e dieci dei servizi non hanno ancora
  l'immagine** (`Croissant`, `Juice`, `Drink`, `WaterBottle`, `Beer`, `Jam`, `Cookie`, `Macaron`, `IceCream`, `Cupcake`, `RoomService`,
  `Sandwich`, `FastFood`, `RiceBowl`, `Cake`, `Pancakes`; `Surfboard`, `Sailing`, `Baseball`, `Basketball`, `Cricket`, `SportsField`,
  `Lock`, `Baby`, `Pets`, `Motorcycle`): si possono scegliere e salvare, ma sito e app non hanno ancora il disegno.
- `averageMealMinutes` `null`: Booking tiene il tavolo un'ora e mezza (decisione del committente, 4.1).
- Massimo per fascia e fasce fisse valgono per ogni disponibilità, dalle prossime prenotazioni (4.6).
- Le opzioni di prenotazione dei bar e dei servizi hanno sempre `weekdays: []` e `maxPerSlot: null`: i pochi dati vecchi diversi sono
  stati ripuliti.

- Massimo per fascia dei servizi orari (prenotazioni dal gestionale): conta il **picco** di posti occupati insieme nella fascia
  richiesta, non la somma di tutte le prenotazioni che la toccano. Oltre il limite: 409 `booking.service_capacity_exceeded`
  con `rule` `max_per_slot`, come prima.

## Configura mappa

Richieste: [Configura mappa - Frontend requests.md](../Modifiche%20per%20il%20backend/impostazioni/Configura%20mappa%20-%20Frontend%20requests.md).
Pronta **solo la parte decisa**: le API 1-3 (`update-background`, `update-configuration` e il nome di sfondi e icone)
restano rimandate finché sfondi e icone del frontend non sono nel catalogo del backend (decisione B1). Fatto:

| Punto | Come è implementato |
|---|---|
| Versioni (§4) | Ogni `MapSettingsDto` (`GET /map/settings`, `GET /map`, `POST`/`DELETE /map/background`, `settings` di `POST /map/reset` e le `PUT` sotto) ha **`backgroundVersion`** (immagine di sfondo) e **`configurationVersion`** (righe, colonne, inclinazione, colore di sfondo, `resetDeletesBookings`, icone). Mai `null`. |
| `PUT /map/settings` | `If-Match: "<configurationVersion>"` **obbligatorio**: senza, **428 `resource.precondition_required`**; superata, 409 `resource.version_conflict`. Risponde con `ETag` della nuova `configurationVersion`. |
| `PUT /map/icons/umbrella` e `/map/icons/custom-articles/{variant}` | `If-Match` **facoltativo**: se c'è, si controlla come sopra. `ETag` nella risposta. |
| Limiti | `rows` da **1** a 50 e `columns` da **1** a 80 in `PUT /map/settings` (prima da 0): `validation.out_of_range` con `args.from`/`args.to`. Dopo «Reimposta mappa» il reticolo è 0 × 0 e va salvato con valori da 1 in su. |
| Mappa eliminata | Si legge come mai salvata (reticolo 0 × 0, versioni di una mappa vuota) e il primo salvataggio con quella versione riesce e crea la mappa. Due primi salvataggi insieme: uno riesce, l'altro 409. |

Note:
- `backgroundVersion` per ora non si controlla in nessun salvataggio: servirà a `update-background`.
- In `PUT /map/settings`, `backgroundIconId` `null` **toglie** lo sfondo del catalogo (comportamento di oggi, non
  cambiato): per tenerlo va rimandato l'id letto.
