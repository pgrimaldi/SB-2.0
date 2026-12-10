# Impostazioni magazzino

Rotta `/settings/warehouse-setting`, vista `views/settings/warehouse-setting/` (`WarehouseSetting`).

## Struttura

- Pagina tabella con il layout del mixin `table-page` di `styles/_table-page.scss`.
- Titolo "Impostazioni magazzino" (`management.settings.warehouse.title`) con l'icona del Magazzino
  (`GeneralIcon_Warehouse.svg`).
- `app-table` con tutte le parti visibili: ricerca, caselle con "Duplica selezione" ed "Elimina selezione", azioni di
  riga e il bottone "Aggiungi articolo" (`management.settings.warehouse.create`).

## Permessi

- Lettura con `inventory.read`. Senza `inventory.manage` sono spenti Aggiungi, Elimina e Duplica (di riga e sui
  selezionati) e Salva del popup di modifica; la matita apre il popup. Vedi "Permessi" in `routing-e-autenticazione.md`.

## Tabella

- Righe da `POST /api/catalog/inventory-items/inventory-items-list` (`WarehouseService.inventoryItemsList`, righe
  `WarehouseSettingItem`), con la richiesta standard delle tabelle e `filters: []`. La pagina Magazzino usa invece
  `warehouse/list`, che ha anche la disponibilità.
- Senza un ordinamento scelto gli articoli sono per nome, in ordine naturale; ordinando per Soglia quelli senza soglia
  stanno sempre in fondo.
- Colonne Articoli, Totale e Soglia (`totalQuantity` e `lowStockThreshold`, intestazione
  `management.warehouse.table.threshold`).
- Se la lettura della tabella fallisce compare `app-read-error-popup` con il messaggio del `code` e Riprova, tranne per
  404 e 403 (`(loadError)` della tabella).

## Popup "Aggiungi articolo"

- `app-form-warehouse-add-item-popup` (`components/management/settings/warehouse-setting/form-warehouse-add-item-popup/`,
  testi `management.settings.warehouse.form.*`).
- Campi:
  - Articolo: tendina `app-filled-select` con gli articoli dello stabilimento (solo id e nome), chiesti a ogni apertura.
    La tendina riparte vuota finché arriva la risposta e ogni apertura annulla la richiesta della precedente, così una
    risposta vecchia in ritardo non sostituisce l'elenco nuovo. Se la lettura fallisce l'errore compare sotto la tendina,
    che si rilegge alla prossima apertura;
  - Immettere la quantità (numero);
  - Soglia (numero, vuoto = `null`);
  - interruttore Abilita avviso di soglia: si accende solo con una soglia maggiore di 0, altrimenti è bloccato, e si
    spegne da solo se la soglia torna vuota o 0.
- Annulla, la X, Esc e il clic fuori chiudono il popup; se c'è qualcosa di scritto prima chiedono se perderlo (popup
  delle modifiche non salvate, il form si confronta con quello vuoto). A ogni apertura il form è vuoto.
- Aggiungi funziona solo con un articolo scelto e una quantità maggiore di 0; quantità e soglia arrivano al massimo al
  limite del backend, un intero a 32 bit (`MAX_WAREHOUSE_QUANTITY` = 2.147.483.647 in
  `entities/warehouse/warehouse-limits.ts`, errore `invalidate.max` sotto il campo). Che la nuova quantità totale
  resti entro il limite e che la soglia non la superi lo controlla il backend: 422 `inventory.quantity_out_of_range`
  sotto la quantità (`args.max`, i pezzi che si possono ancora aggiungere) e 422 `inventory.threshold_above_quantity`
  sotto la soglia (`args.max`, la nuova quantità totale).
  **Somma la quantità** al totale dell'articolo scelto: non crea un articolo. Gli articoli, per ora, li creano e li rinominano i gestori di Summer Booking, non l'utente: per questo la pagina non ha la creazione e nella modifica il nome non si cambia.
- Il form è `WarehouseItemAddStock` (`entities/warehouse/warehouse-item-add-stock.ts`): articolo, quantità, soglia e
  avviso, che parte spento.
- Il popup non mostra soglia e avviso dell'articolo: il corpo è `WarehouseItemAddRequest`
  (`entities/warehouse/warehouse-item-add-request.ts`). Con la soglia vuota `lowStockThreshold` e
  `lowStockAlertEnabled` partono `null` e il backend li lascia com'erano; con una soglia scritta (anche 0) l'avviso
  parte come lo mostra l'interruttore, quindi spento con soglia 0 o con l'interruttore non acceso.
- Durante la chiamata il bottone mostra lo spinner (`[isLoading]` di `app-button`), i campi sono bloccati (`inert`), X e
  Annulla non fanno nulla ed Esc o il clic fuori non chiudono il popup.
- Se riesce il popup si chiude ed emette `added`, con cui la pagina ricarica la tabella (`(added)="table.reload()"`).
- Se fallisce resta aperto con i dati inseriti: l'errore di un campo va sotto quel campo, gli altri (403, 404, rete)
  sopra i bottoni (`submit()` + `apiFieldErrorsOrGeneral`).

## Popup "Modifica articolo"

- La matita di una riga apre `app-form-warehouse-edit-item-popup` (`form-warehouse-edit-item-popup/`, accanto all'altro):
  stesse misure e campi, ma titolo "Modifica articolo" (`form.edit_title`) e bottone "Salva" (`form.save`).
- Regole: il totale è obbligatorio, da 0 al limite del backend (`MAX_WAREHOUSE_QUANTITY`), e non può stare sotto la
  soglia (`invalidate.min` sotto Totale); la soglia non può superare il totale (`invalidate.max` sotto Soglia).
  L'avviso si accende solo con una soglia maggiore di 0.
- A ogni apertura legge l'articolo con `GET /api/catalog/inventory-items/{id}` (`selectedArticle`, con l'`idArticle`
  della riga `[item]`): finché la risposta non arriva i campi sono bloccati e Salva è spento. Se la lettura fallisce il
  popup si chiude e compare `app-read-error-popup` (il messaggio del `code`, Chiudi e Riprova, che riapre il popup e
  rilegge; per un 404 o un 403 solo Chiudi).
- Il form (`WarehouseItemStock`) parte da totale, soglia e avviso letti (`totalQuantity`, `lowStockThreshold`,
  `lowStockAlertEnabled`, l'avviso spento se la soglia non è maggiore di 0); codice e nome letti restano da parte.
- L'articolo è mostrato ma bloccato (`[disabled]` di `app-filled-select`, con il nome della riga), senza chiamare
  `article-combobox`.
- Salva chiama `PUT /api/catalog/inventory-items/edit-warehouse-item/{id}` (`updateArticle`), che sostituisce tutto l'articolo: manda
  `WarehouseItemUpdateRequest` con `articleCode` e `name` letti, invariati, e totale, soglia e avviso del popup. Stesso
  spinner e stessa gestione degli errori (sotto i campi quelli su `totalQuantity`, `lowStockThreshold`,
  `lowStockAlertEnabled`); se riesce emette `saved` e la pagina ricarica la tabella.
- Se la nuova quantità è più bassa di quella salvata e dei pezzi prenotati in un giorno da oggi in poi, il backend
  risponde 409 `inventory.item_booked` (`articleName`, `bookings`, `committed`): il popup resta aperto con le modifiche
  e chiede conferma con `app-confirm-popup` (testi `form.booked.*`). Annulla torna al popup; Salva rimanda lo stesso
  articolo con la stessa versione e `?force=true` (`updateArticle(..., force)`), con lo stesso spinner. Le prenotazioni
  restano come sono.
- Controllo di versione: la lettura porta `version` (in `WarehouseSelectedItem`) e il Salva la rimanda nell'header
  `If-Match`. Con 409 `resource.version_conflict` (un altro utente ha cambiato l'articolo dopo la lettura) compare
  `app-version-conflict-popup`, il popup si chiude e la pagina ricarica la tabella (`reloadIfChanged`): per rifare le
  modifiche l'utente riapre la matita, che legge l'articolo com'è ora.
- Ogni errore della lettura o del Salva esce anche con `failed`: con 404 `inventory.item_not_found` (articolo eliminato
  da un altro utente) la pagina ricarica la tabella e toglie l'id dalla selezione (`reloadIfGone`), come per Elimina e
  Duplica.
- Le modifiche non salvate si contano confrontando il form con i valori letti (`comparableJson`).
- I due popup sono separati per scelta, anche se molto codice è uguale, per poterli far evolvere ciascuno per conto suo.

## Elimina

- Il cestino di una riga ed "Elimina selezione" (più righe scelte, anche su pagine diverse) aprono
  `app-delete-items-popup` (`components/management/delete-items-popup/`), condiviso con altre pagine (es. Sconti e
  voucher, Gestione utenti).
- La pagina gli passa `translationKey` (il gruppo di testi con `cancel`, `confirm`, `one.title`, `one.text` con
  `{{name}}`, `many.title`, `many.text` con `{{count}}`), `action` (la funzione `(idItems, force) => Observable<void>`
  che chiama la sua API) e `pathIcon` (l'icona d'errore della pagina).
- Il popup usa `app-confirm-popup`: "Vuoi eliminare l'articolo Lettino?" per una riga, "Vuoi eliminare i 3 articoli
  selezionati?" per la selezione (testi `management.settings.warehouse.delete.*`).
- Una sola API per entrambi: `POST /api/catalog/inventory-items/delete-warehouse-item` (`deleteArticles`), con l'id della riga per il
  cestino e con tutti gli id scelti per "Elimina selezione", tutto o niente.
- Un articolo usato nei listini non si elimina: 409 `inventory.item_in_use` ("L'articolo Lettino è usato nei listini
  … e non si può eliminare…"), con il nome dell'articolo in `articleName`. Il messaggio ha in `usedIn` i nomi di
  `priceLists` e `agreementPriceLists` uniti, che `deleteArticles` aggiunge all'errore (`withUsedIn` di
  `WarehouseService`).
- Con 404 `inventory.item_not_found` (articolo già eliminato da un altro utente) gli id escono dalla selezione e la
  tabella si ricarica (`reloadIfGone`, uscita `failed` del popup).
- Un articolo prenotato da oggi in poi chiede una seconda conferma: la pagina passa `[forceCode]` =
  `inventory.item_booked` e il popup, con quel 409, chiede "Articolo già prenotato" (testi `delete.forced.*`, `one` per
  un articolo e `many` per la selezione, con `articleName`, `bookings` e `committed`). Confermando rimanda gli stessi
  id con `force: true` (`deleteArticles(idItems, force)`); le prenotazioni restano come sono.
- Appena confermato il popup si chiude e la pagina è coperta da `app-page-spinner` fino alla risposta.
- Se riesce gli id cancellati escono dalla selezione della tabella (`[(selection)]="idSelectedItems"`) e la tabella si
  ricarica; se fallisce compare il popup d'errore (vedi `api-e-mock.md`, errori delle azioni).

## Duplica

- Il bottone duplica di una riga e "Duplica selezione" aprono `app-duplicate-items-popup`
  (`components/management/duplicate-items-popup/`, stessi input; conferma con il bottone blu, testi
  `management.settings.warehouse.duplicate.*`).
- Una sola API per entrambi: `POST /api/catalog/inventory-items/duplicate-warehouse-item` (`duplicateWarehouseItems`), con l'id della
  riga per il bottone duplica e con tutti gli id scelti per "Duplica selezione", tutto o niente.
- Ogni copia ha lo stesso tipo di articolo, la stessa quantità totale, la stessa soglia e lo stesso avviso, e non è in
  nessun listino; il nome lo decide il backend ("Lettino copia", poi "Lettino copia 2"). Stesso spinner a pagina
  intera e stesso popup d'errore.
- Dopo "Duplica selezione" la selezione si svuota, poi la tabella si ricarica.
- Con 404 `inventory.item_not_found` (articolo già eliminato da un altro utente) gli id escono dalla selezione e la
  tabella si ricarica, come per Elimina (`reloadIfGone`, uscita `failed` del popup).

## API

In `WarehouseService` (lo stabilimento lo prende il backend dal token):

- `POST /api/catalog/inventory-items/inventory-items-list` (`inventoryItemsList`): corpo standard delle tabelle, risposta
  `Page<WarehouseSettingItem>` (`idArticle`, `name`, `totalQuantity`, `lowStockThreshold`).
  È un'API nuova, chiesta al backend in
  `shared documentation/Modifiche per il backend/impostazioni/Impostazioni magazzino - Frontend requests.md`
  (sezione 1); in locale risponde il mock.
- `POST /api/catalog/inventory-items/article-combobox` (`articleCombobox`): POST senza corpo, gli articoli della tendina in ordine
  naturale di nome (la usa anche il Listino). È un'API nuova, chiesta al backend in
  `shared documentation/Modifiche per il backend/impostazioni/Impostazioni magazzino - Frontend requests.md`
  (sezione 2); in locale risponde il mock (`services/mocks/warehouse/warehouse.mock.ts`).
- `POST /api/catalog/inventory-items/add-warehouse-item` (`addWarehouseItem(request)`): corpo `WarehouseItemAddRequest`
  (`idArticle`, `totalQuantity` da aggiungere, `lowStockThreshold` e `lowStockAlertEnabled`, `null` = lascia com'è),
  risposta 204; 404 `inventory.item_not_found` per un articolo che non c'è più. È un'API nuova, chiesta al backend in
  `shared documentation/Modifiche per il backend/impostazioni/Impostazioni magazzino - Frontend requests.md`
  (sezione 3); in locale risponde il mock (`services/mocks/warehouse/warehouse.mock.ts`).
- `GET /api/catalog/inventory-items/{id}` (`selectedArticle(idArticle)`): risposta `WarehouseSelectedItem`
  (`InventoryItemDto` del backend); 404 `inventory.item_not_found`.
- `PUT /api/catalog/inventory-items/edit-warehouse-item/{id}` (`updateArticle(idArticle, request, version)`): corpo
  `WarehouseItemUpdateRequest` (`SaveInventoryItemRequest` del backend: tutto l'articolo) e header `If-Match` con la
  versione letta; risposta 200 con l'articolo e l'header `ETag` della nuova versione; 404 `inventory.item_not_found`,
  409 `resource.version_conflict`, 409 `inventory.name_taken`. È `PUT /api/catalog/inventory-items/{id}` del backend con
  un'altra rotta e la regola dell'avviso (acceso solo con una soglia maggiore di 0, altrimenti 400 `validation.invalid`
  su `lowStockAlertEnabled`), chiesta in
  `shared documentation/Modifiche per il backend/impostazioni/Impostazioni magazzino - Frontend requests.md`
  (sezione 4); in locale risponde il mock. La GET è un'API del backend a cui si chiede la `version` (sezione 7 dello stesso
  documento).
- `POST /api/catalog/inventory-items/delete-warehouse-item` (`deleteArticles(idItems)`): corpo `{ idItems }` (un id per il cestino di
  una riga, tutti quelli scelti per "Elimina selezione"), tutto o niente, 204; 404 `inventory.item_not_found`, 409
  `inventory.item_in_use` con `articleName`, `priceLists` e `agreementPriceLists` (il service aggiunge `usedIn`, i due
  elenchi uniti). È un'API nuova, chiesta al backend in
  `shared documentation/Modifiche per il backend/impostazioni/Impostazioni magazzino - Frontend requests.md`
  (sezione 5); in locale risponde il mock.
- `POST /api/catalog/inventory-items/duplicate-warehouse-item` (`duplicateWarehouseItems(idItems)`): corpo `{ idItems }` (un id per il
  bottone duplica di una riga, tutti quelli scelti per "Duplica selezione"), tutto o niente, 204; 404
  `inventory.item_not_found`. È un'API nuova, chiesta al backend in
  `shared documentation/Modifiche per il backend/impostazioni/Impostazioni magazzino - Frontend requests.md`
  (sezione 6); in locale risponde il mock.
