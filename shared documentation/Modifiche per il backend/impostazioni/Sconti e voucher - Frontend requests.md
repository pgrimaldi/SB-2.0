# Sconti e voucher - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Sconti e voucher** del gestionale funzioni come la vuole il
frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa creare, con payload,
risposta, regole ed errori attesi.

La pagina è `/settings/vouchers`: una tabella con gli sconti e i voucher dello stabilimento (cestino, duplica e matita per
riga, cancella e duplica selezionati), con ordinamento e pagine, e due popup, uno per aggiungere e uno per modificare.

## Riepilogo

| # | Metodo | Rotta | Cosa fa |
|---|---|---|---|
| 1 | POST | `/api/catalog/discounts/voucher-list` | Tabella degli sconti |
| 2 | POST | `/api/catalog/discounts/delete-voucher-item` | Elimina uno o più sconti, tutti o nessuno |
| 3 | POST | `/api/catalog/discounts/duplicate-voucher-item` | Duplica uno o più sconti, tutti o nessuno |
| 4 | POST | `/api/catalog/discounts/add-voucher-item` | Crea uno sconto |
| 5 | GET | `/api/catalog/discounts/get-selected-item` | Legge uno sconto per il popup di modifica |
| 6 | POST | `/api/catalog/discounts/update-voucher-item` | Salva uno sconto modificato |
| 7 | GET + POST | Le API 5 e 6 | Controllo di versione: `version` nella lettura, `If-Match` ed `ETag` nel salvataggio, 409 `resource.version_conflict` |

Sono tutte **nuove**, nel gruppo `/discounts` che il backend ha già (`Module.Catalog/Endpoints/DiscountEndpoints.cs:18`). I nomi
delle rotte non si confondono con `/{id:guid}`, perché non sono UUID. Per il frontend sostituiscono le API di
`/api/catalog/discounts`, che lavorano con `SaveDiscountRequest` e `DiscountDto`.

## Regole comuni

- **Le API esistenti non cambiano**: `GET`, `POST`, `PUT` e `DELETE /api/catalog/discounts` e `bulk-delete` tengono rotte, richieste e
  risposte di oggi; le nuove si aggiungono e possono riusarne la logica (`DiscountsService`). Le sole differenze sono:
  - i giorni e le fasce orarie di ogni periodo ("Regole comuni dei popup", "API di oggi");
  - le lunghezze e il confronto di codice e nome ("Codice e nome");
  - il 409 `pricing.discount_code_taken` al posto del 500 quando due salvataggi prendono lo stesso codice nello stesso momento ("Codice
    già usato"), e il 422 al posto del 500 quando gli utilizzi crescono durante il salvataggio ("Utilizzi"), anche in `POST` e `PUT`;
  - `bulk-delete`, che elimina anche le righe figlie (sezione 2).
- **Stabilimento dal token** (`CurrentProperty.IdAsync`): nessuna richiesta lo contiene.
- **Permessi**: come le API degli sconti di oggi (`DiscountEndpoints.cs:16-17`): `CatalogRead` per la tabella e la lettura,
  `CatalogPricing` per il resto. Senza permesso: 403 `auth.forbidden`.
- **JSON** in camelCase, con i nomi esatti di questo documento. Date: giorni in UTC ISO 8601 (`"2026-08-12T00:00:00.000Z"`). Ore:
  `"HH:mm"`. Enum: i codici snake_case del backend (`percentage`, `fixed`).
- **Errori** nel formato Problem Details del backend, con `code`; gli errori di un campo in `errors[]` con i nomi del corpo di questo
  documento (es. `validityPeriods[0].validTo`). Senza token valido: 401 `auth.unauthenticated`.
- **Sconto che non c'è**: 404 `pricing.discount_not_found` (`CatalogErrors.DiscountNotFound`), come oggi. Vale anche per un `idVoucher`
  (sezioni 5 e 6) mancante, `null` o non UUID, e per un elemento di `idVouchers` (sezioni 2 e 3) `null` o non UUID: il backend li riceve
  come testo e li converte nel codice (con un `Guid` il framework risponderebbe 400 prima dell'endpoint).
- **Valori che non si leggono** (una data, un'ora o un numero che non sono tali, un intero oltre i 32 bit, un `idSectors` non UUID): non
  arrivano ai validatori: in Development 400 `validation.failed` senza `errors[]`, negli altri ambienti 400 senza corpo
  (`Boot/Program.cs` non imposta `RouteHandlerOptions.ThrowOnBadRequest`). Il frontend non li manda. Gli errori di campo di questo documento valgono per i valori che
  si leggono, e per quelli assenti o `null`.
- **Elenchi**: assente o `null` vale `[]`; un elemento `null` è un errore di campo su quell'elenco ("Errori" dei popup; oggi un 500:
  `DiscountValidators.cs:38,41`).
- **Nessun valore del corpo dà un 500**, nemmeno per un vincolo del database.

## 1. POST /api/catalog/discounts/voucher-list

Tabella della pagina. Per il frontend sostituisce `GET /api/catalog/discounts`, che ha la stessa funzione con un'altra richiesta
(parametri nell'indirizzo), un'altra risposta (`{ total, page, pageSize, items }` con `DiscountDto`) e due soli ordinamenti (`code`
e `value`).

- **Righe**: gli sconti dello stabilimento (`catalog.pricing_discounts`), attivi e spenti; quelli eliminati non compaiono e non contano
  in `total` (filtro globale delle entità `ISoftDeletable`).
- **Permesso**: `CatalogRead`.

### Richiesta

La richiesta standard delle tabelle del frontend, con le stesse regole e gli stessi errori di
`POST /api/catalog/price-lists/packages-list` (`Listino - Frontend requests.md`, sezione 1):

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "",
  "filters": [],
  "sortField": "validFrom",
  "sortDirection": "ascending"
}
```

- `sortField`: `voucherName`, `validFrom`, `validTo`, `discountType` o `discountValue`, oppure `""`: senza un ordinamento scelto
  dall'utente le righe sono per nome, come con `voucherName` e `ascending`.
- `search`: la pagina non ha la barra di ricerca e manda sempre `""`. Con un testo, trova gli sconti il cui nome **o** codice lo
  contiene, come `GET /api/catalog/discounts` (`DiscountRepository.ListAsync`).
- `pageSize`: 10, 20, 50 o 100.

### Ordine

| `sortField` | Ordine |
|---|---|
| `voucherName` | **Ordine naturale** del nome mostrato: i numeri si confrontano come numeri ("Sconto 2" prima di "Sconto 10"), maiuscole e accenti non contano. Lo stesso dei nomi dei pacchetti (`Listino`, sezione 1). |
| `validFrom`, `validTo` | Per giorno. Gli sconti senza periodi in fondo, con tutti e due i versi. |
| `discountType` | `percentage`, poi `fixed` (al contrario con `descending`). |
| `discountValue` | Per numero, senza guardare se è % o €. |

A parità di valore: per nome (ordine naturale, sempre crescente), poi per id interno.

### Risposta

200: `total` conta tutti gli sconti trovati, `rows` è la pagina richiesta. Una `page` oltre l'ultima risponde 200 con `rows` vuoto e
il `total` vero.

```json
{
  "total": 2,
  "rows": [
    {
      "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02",
      "voucherName": "Ferragosto",
      "validFrom": "2026-08-12T00:00:00.000Z",
      "validTo": "2026-08-16T00:00:00.000Z",
      "discountType": "percentage",
      "discountValue": 12.5
    },
    {
      "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f04",
      "voucherName": "Clienti abituali",
      "validFrom": null,
      "validTo": null,
      "discountType": "fixed",
      "discountValue": 15
    }
  ]
}
```

| Campo | Da | Tipo | Note |
|---|---|---|---|
| `idVoucher` | `public_id` | string (UUID) | Non si mostra: serve alle azioni della riga. |
| `voucherName` | `name`, o `code` se il nome manca | string | Colonna "Sconto". |
| `validFrom` | il più piccolo `starts_on` dei periodi | string (giorno UTC) o `null` | Colonna "Valido dal". `null` senza periodi. |
| `validTo` | il più grande `ends_on` dei periodi | string (giorno UTC) o `null` | Colonna "Valido fino al". `null` senza periodi. |
| `discountType` | `type` | `percentage` o `fixed` | Colonna "Tipo di sconto". |
| `discountValue` | `value` | number | Colonna "Valore", con % o €. |

### Errori

Nell'ordine in cui si controllano: 401 `auth.unauthenticated`, 403 `auth.forbidden`, 400 `validation.failed` con `errors[]`,
403 `catalog.property_required`, 404 `catalog.property_not_found`. Il frontend mostra ogni errore nel popup di errore della
tabella, con il testo del `code` e "Riprova" (senza "Riprova" per 403 e 404).

## 2. POST /api/catalog/discounts/delete-voucher-item

**L'unica API con cui il frontend elimina gli sconti**, dopo la conferma nel popup: il cestino di una riga la chiama con un id,
"Elimina selezione" con tutti gli id scelti. Elimina **uno o più sconti in una sola chiamata, tutto o niente**, come
`POST /api/catalog/price-lists/delete-package-item` (`Listino - Frontend requests.md`, sezione 2).

- **Tutto o niente**: se anche un solo sconto della lista non c'è, non si elimina nessuno. `DELETE /api/catalog/discounts/{id}`
  elimina uno sconto solo; `bulk-delete` elimina quelli possibili e restituisce gli altri come falliti con un 200: restano come
  sono, a parte le righe figlie (sotto), e il frontend non le usa.
- **Stessi effetti della `DELETE` di oggi** per ogni sconto (`DiscountsService.DeleteAsync`): soft delete dello sconto **e delle sue
  righe figlie** (periodi, fasce orarie, settori, e i giorni e le fasce di ogni periodo se stanno in righe loro) e una voce
  `catalog.discount_deleted` nel registro per sconto.
- **Righe figlie rimaste**: `bulk-delete` carica gli sconti senza le figlie (`DiscountRepository.FindManyAsync`), che restano non eliminate
  (`SoftDeleteInterceptor` vede solo le entità caricate). Le righe di `catalog.pricing_discount_sectors` rimaste contano ancora nel 409
  `catalog.sector_in_use` (`SectorRepository.CountUsagesAsync`, `SeasonSectorRepositories.cs:76`): il settore risulta usato da uno sconto
  che non c'è più e l'utente non può liberarlo. Da correggere: `bulk-delete` elimina anche le figlie, e il conteggio dei settori guarda
  **solo gli sconti non eliminati**, così vale anche per le righe già rimaste (con un filtro nel conteggio o con una migrazione che le
  elimina: lo sceglie lo sviluppatore).
- **Nessun altro controllo**, come oggi: anche uno sconto già usato si elimina (le prenotazioni tengono la copia dei suoi dati
  in `booking.discounts`, `BookingDiscount`).
- **Permesso**: `CatalogPricing`.

### Richiesta e risposta

```json
{
  "idVouchers": ["6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01", "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02"]
}
```

- `idVouchers`: gli `idVoucher` delle righe della tabella, almeno uno. Lo stesso id ripetuto conta una volta. La selezione può
  comprendere righe di più pagine.
- Al massimo 300 id diversi (`BulkIdsRequest.MaxIds`, regola `BulkIds` di `CommonRules.cs`): il frontend non
  manda la richiesta con più di 300 righe selezionate, ma mostra un avviso.
- Risposta: 204 senza corpo. Dopo il 204 gli id escono dalla selezione e la tabella si ricarica.

### Errori

Nell'ordine in cui si controllano:

| Status | `code` | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Token assente, scaduto o non valido. |
| 403 | `auth.forbidden` | Utente senza il permesso `CatalogPricing`. |
| 400 | `validation.failed` | `idVouchers` assente o vuoto: `validation.required` su `idVouchers` in `errors[]`. Il frontend non lo manda. |
| 400 | `validation.failed` | Più di 300 id diversi: `validation.max_items` su `idVouchers` con `args.max` 300 in `errors[]`. Il frontend non lo manda. |
| 403 | `catalog.property_required` | Token senza stabilimento. |
| 404 | `catalog.property_not_found` | Lo stabilimento del token non esiste. |
| 404 | `pricing.discount_not_found` | Un id non è uno sconto dello stabilimento (anche perché già eliminato). Non si elimina niente. |

Il frontend mostra ogni errore nell'avviso "Operazione non riuscita", con il testo del suo `code`; con `pricing.discount_not_found`
toglie gli id dalla selezione e ricarica la tabella.

## 3. POST /api/catalog/discounts/duplicate-voucher-item

**L'unica API con cui il frontend duplica gli sconti**, dopo la conferma nel popup: il bottone "Duplica" di una riga la chiama con un
id, "Duplica selezione" con tutti gli id scelti. **Tutto o niente**, come l'eliminazione. Oggi il backend non ha la duplicazione
degli sconti.

- **La copia** è uno sconto nuovo dello stesso stabilimento, con un `public_id` nuovo, `created_by_user_id` dell'utente del token e
  **tutti** i dati dello sconto di partenza (tipo, valore, ambito con categorie e settori, canale, `requiresCode`, numero massimo di
  utilizzi, periodi con giorni e fasce orarie, giorni e fasce dello sconto se non ha periodi), tranne:
  - **codice** (`code`): `CopyNames.Next` (`Domain/CopyNames.cs`) fra i codici dello stabilimento, al massimo **60** caratteri:
    "ESTATE" → "ESTATE copia", poi "ESTATE copia 2"; la copia di una copia riparte dal codice di base; senza distinguere maiuscole e
    minuscole;
  - **nome** (`name`): la stessa regola fra i nomi dello stabilimento, al massimo **120** caratteri; se manca resta nullo;
  - **spenta** (`is_active` falso): il codice della copia non deve valere prima che l'utente l'abbia controllato;
  - **mai usata** (`used_count` 0).
- **Codici in contemporanea**: il codice ha un indice unico (`uq_catalog_pricing_discounts_property_code`). Se fra la scelta del codice
  e il salvataggio un'altra richiesta lo prende, si prende il successivo libero: la duplicazione non risponde mai con un errore
  (né un 500) per il codice. Più copie dello stesso sconto, o di sconti con lo stesso codice di base, nella stessa chiamata prendono
  codici diversi.
- Se lo stesso id compare più volte, si fa una copia sola.
- Nel registro una voce `catalog.discount_created` per copia, come la creazione. Non un codice nuovo: il Log della pagina Gestione
  utenti mostra e filtra i codici che conosce.
- **Permesso**: `CatalogPricing`.

### Richiesta, risposta ed errori

```json
{
  "idVouchers": ["6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02"]
}
```

- `idVouchers` ed errori: come nell'eliminazione (sezione 2). Con 404 `pricing.discount_not_found` non si duplica niente.
- Risposta: 204 senza corpo. Dopo il 204 la selezione si svuota (solo per "Duplica selezione") e la tabella si ricarica.

## Regole comuni dei popup (sezioni 4-6)

I popup "Aggiungi nuovo sconto/voucher" e di modifica hanno gli stessi campi. Salva manda **sempre tutto lo sconto**: quello letto, con
le modifiche dell'utente.

| Campo | Oggi | Tipo | Regola |
|---|---|---|---|
| `voucherName` | `name` | string | Obbligatorio, al massimo 120 caratteri ("Codice e nome"). |
| `voucherCode` | `code` | string | Obbligatorio, al massimo 60 caratteri, unico nello stabilimento senza distinguere maiuscole e minuscole ("Codice e nome"). |
| `isCodeRequired` | `requiresCode` | boolean | Obbligatorio (assente non vale `false`: nascerebbe uno sconto automatico, per tutti). Il popup non lo mostra: `true` per uno sconto nuovo; in modifica torna com'è stato letto. |
| `validityPeriods` | `periods`, `weekdays`, `timeRanges` | array | Al massimo 50. Almeno uno se `isCodeRequired` è falso; con il codice può essere `[]` ("Senza periodi", sotto). |
| `validityPeriods[].validFrom`, `validTo` | `startsOn`, `endsOn` | string (giorno UTC) | Obbligatori; `validTo` non prima di `validFrom`. Compresi tutti e due. Con un'ora diversa da mezzanotte vale il giorno UTC. I periodi possono avere giorni in comune, come oggi. |
| `validityPeriods[].daysOfWeek` | `weekdays` (dello sconto) | number[] | Giorni ISO, da 1 (lunedì) a 7 (domenica), almeno uno; un giorno ripetuto conta una volta. Tutti e sette = ogni giorno. In `Weekday` il lunedì è 0: il giorno ISO è quel valore più 1. |
| `validityPeriods[].timeSlots` | `timeRanges` (dello sconto) | array di `{ from, to }` | Al massimo 20, `"HH:mm"`, `to` dopo `from`. `[]` = tutto il giorno. |
| `discountType` | `type` | string | `percentage` o `fixed`. |
| `discountValue` | `value` | number | Più di 0, con al massimo 2 decimali. Fino a 100 per `percentage`, fino a 100.000 per `fixed`. |
| `discountScope` | `scope` | string | `all`, `custom` o `without_custom` ("A cosa si applica"). |
| `serviceCategories` | `serviceCategories` | string[] | `bar`, `normal`, `hourly`, `additional`; `[]` con `all`. Una categoria ripetuta conta una volta, come oggi. |
| `idSectors` | `sectorIds` | string[] (UUID) | `public_id` dei settori; `[]` con `all`. Un id ripetuto conta una volta, come oggi. |
| `maxUseQuantity` | `maxUses` | number (intero) o `null` | Da 1 a 2.147.483.647 (la colonna è `integer`); `null` = illimitato, come oggi. Non meno degli utilizzi già fatti ("Utilizzi"). |
| `isEnabled` | `isActive` | boolean | Obbligatorio (assente non vale `false`). |

- **Canale** (`channel`): il frontend non lo manda. Uno sconto nuovo è `manager_and_online`; la modifica lascia quello salvato.
- **Utilizzi già fatti** (`used_count`): il frontend non li manda né li legge; la modifica non li cambia.

### Giorni e fasce orarie di ogni periodo

Oggi i giorni della settimana e le fasce orarie sono **dello sconto** e valgono per tutti i suoi periodi (`Discount.Weekdays`,
`Discount.TimeRanges`): uno sconto valido dal lunedì al venerdì a giugno e tutti i giorni ad agosto non si può salvare. Il popup li fa
scegliere **in ogni periodo**.

- **Da aggiungere**: i giorni e le fasce orarie di ogni periodo (`DiscountDateRange`, `catalog.pricing_discount_date_ranges`). Come
  salvarli (colonna dei giorni e tabella delle fasce legate al periodo, o altro) lo sceglie lo sviluppatore del backend: l'agente
  glielo chiede prima di scrivere codice. Il backend ha già lo stesso modello per i prezzi automatici: `AutomaticPricePeriod` con i suoi
  giorni e `catalog.automatic_price_time_ranges` con le sue fasce (`Covers` però guarda un giorno solo: qui servono tutti i giorni della
  prenotazione).
- **Con almeno un periodo, giorni e fasce stanno solo nei periodi**: quelli dello sconto (`Discount.Weekdays`, `Discount.TimeRanges`) sono
  vuoti. Se poi si salva `validityPeriods` `[]` restano vuoti: altrimenti tornerebbero validi dei limiti che il popup non mostra e che
  l'utente non può togliere.
- **Quando lo sconto vale** (`DiscountRules.IsValid`, `Domain/Pricing/QuoteRules.cs:44`): deve esserci **almeno un periodo** che
  contiene le date della prenotazione, con tutti i giorni della prenotazione fra i suoi giorni e, se ha fasce orarie, con l'ora attuale
  dentro una di esse. Le tre condizioni si guardano **sullo stesso periodo**, non una per periodo. Per tutto il resto (attivo, canale,
  utilizzi, ora attuale e non quella della prenotazione, fascia da `from` compreso a `to` escluso) vale quello che c'è oggi.
- **Dove si caricano i dati nuovi**: nei due punti che leggono gli sconti, `PublicCatalogRepository.Discounts()` (preventivo) e
  `DiscountRepository.WithChildren` (lista, lettura, salvataggio, eliminazione e snapshot). Senza il secondo
  `get-selected-item` li darebbe vuoti (tutti i giorni, nessuna fascia) e il salvataggio li cancellerebbe. Quando un salvataggio toglie o
  ricrea un periodo (`Discount.ReplaceWindows`), le righe dei suoi giorni e delle sue fasce si eliminano con lui.
- **Senza periodi**, come oggi (`QuoteRules.cs:53-60`): uno sconto automatico non vale mai; uno con il codice vale in ogni data, con i
  giorni e le fasce dello sconto se ne ha (sono quelli salvati prima dalle API di oggi: il popup non li mostra).
- **Dati già salvati** (migrazione): ogni periodo prende i giorni e le fasce orarie del suo sconto, che sullo sconto diventano vuoti:
  nessuno sconto cambia. Uno sconto **senza** periodi con giorni o fasce li tiene; un salvataggio che lascia `validityPeriods` vuoto li
  lascia com'erano, il primo con un periodo li svuota.
- **Importazione**: quella dal vecchio sistema si rifà da capo **dopo** le migration (`shared documentation/backend/progettazione/83-retention-file.md`:
  schemi tolti, `dotnet ef database update`, importazione), quindi la migration da sola lavora su tabelle vuote.
  Anche l'importazione porta giorni e fasce dello sconto nei suoi periodi: senza, uno sconto importato varrebbe tutti i giorni. Non è in
  questo repository: l'agente avverte lo sviluppatore.
- **Valori di partenza nel database**: le colonne nuove ne hanno uno (nessun giorno = tutti), perché l'importazione inserisce i periodi senza
  nominarle (`DiscountDateRangeConfiguration.cs:41-44`).
- **In lettura** un periodo senza giorni (vuoto = tutti) dà `daysOfWeek` `[1, 2, 3, 4, 5, 6, 7]`; tutti e sette e vuoto sono la stessa
  cosa.
- **API di oggi**: `POST` e `PUT /api/catalog/discounts` mettono `weekdays` e `timeRanges` in tutti i periodi della richiesta; senza periodi
  li scrivono sullo sconto, come ora. Se tutti i periodi hanno gli stessi giorni e le stesse fasce, le letture di oggi (`DiscountDto`) li
  danno come ora. Se sono diversi, `DiscountDto` non li può dire: **lo sviluppatore decide come** (per esempio un campo in più nei
  `periods`), purché `PUT /api/catalog/discounts/{id}` non tolga senza volerlo quelli salvati dal popup.
- **Snapshot offline** `price_catalog` (`ConfigSnapshotBuilder.cs:153`): contiene `DiscountDto`, quindi deve dire i giorni e le fasce di
  ogni periodo. Si rigenera già quando cambiano le entità che cominciano con `Discount` (`SnapshotTriggers.cs:28`); se la tabella nuova ha
  un altro prefisso, va aggiunta. **Dopo la migrazione** gli snapshot di tutti gli stabilimenti vanno rigenerati: una migrazione SQL non
  passa da `SnapshotTriggers`, e all'avvio si costruiscono solo quelli mancanti (`CatalogNightlyJob.cs:43-44`); gli altri resterebbero
  vecchi fino alla notte o a `POST /admin/snapshots/rebuild` (`SnapshotEndpoints.cs:41`). Se la forma cambia, lo sviluppatore decide se
  alzare `ConfigSnapshot.CurrentSchema`. Restano nello snapshot i primi 300 sconti per codice, come oggi.

### Dati già salvati fuori dai limiti

Un'importazione può aver salvato dati che i popup non salverebbero. `get-selected-item` li dà come sono e il salvataggio dà gli errori di
"Errori": più di 50 periodi o di 20 fasce, un valore 0, un nome mancante. Un'ora con i secondi si legge `HH:mm`.

- **`custom` o `without_custom` senza categorie né settori** (l'importazione scarta i settori che non trova): la migrazione porta quelli
  `without_custom` ad `all`, che ha lo stesso effetto (`QuoteRules.cs:67-72`: nessuna riga esclusa), e lo stesso fa un'importazione
  successiva. Quelli `custom` (nessuna riga scontata) restano così: il popup li mostra senza scelte e l'utente sceglie prima di salvare.

### Codice e nome

- **Spazi ai lati**: il backend li toglie prima di ogni controllo; le lunghezze si contano dopo.
- **Confronto del codice** (`CodeExistsAsync` e, nel preventivo, `FindDiscountByCodeAsync`): senza distinguere maiuscole e minuscole e senza
  spazi ai lati, **da tutte e due le parti**. Oggi si tolgono solo al codice ricevuto: un codice importato come "ESTATE " non si trova mai
  e non conta come già usato. Come lo sceglie lo sviluppatore (per esempio la migrazione toglie gli spazi ai codici salvati).
- **Lunghezze, una correzione**: `SaveDiscountRequestValidator` accetta un codice fino a **64** caratteri (`Discount.CodeMaxLength`) e un
  nome fino a **255**, ma le colonne ne tengono **60** (`code`) e **120** (`name`) (`DiscountConfiguration.cs:42,55`): un codice di 62
  caratteri passa il controllo e il salvataggio fallisce nel database con un 500. Con le API nuove e con quelle di oggi: 400
  `validation.max_length` oltre **60** e **120**, con `args.max`. Il frontend non fa scrivere di più.

### Codice già usato

`CodeExistsAsync` controlla prima di salvare, ma due salvataggi nello stesso momento con lo stesso codice passano tutti e due il controllo
e il secondo viola l'indice unico: deve rispondere **409 `pricing.discount_code_taken`** con `args.code`, non un 500. Per la duplicazione
vale la sezione 3. Il codice di uno sconto eliminato è libero, come oggi (l'indice guarda solo quelli non eliminati).

### Utilizzi

`maxUseQuantity` non può essere meno degli utilizzi già fatti: 422 `pricing.discount_max_uses_below_used`, come oggi. Il controllo di oggi
guarda gli utilizzi letti prima di salvare (`DiscountsService.cs:110`): se crescono durante il salvataggio, il vincolo
`ck_catalog_pricing_discounts_used_count` dà un 500. Deve rispondere **422** anche allora.

### A cosa si applica

Il popup ha gli stessi tre ambiti del backend, con gli stessi effetti (`DiscountRules.Amount`, `Domain/Pricing/QuoteRules.cs:63`), che non
cambiano:

| `discountScope` | `scope` | Nel popup | Su cosa vale lo sconto |
|---|---|---|---|
| `all` | `all` | Tutto | Tutte le righe |
| `custom` | `custom` | Solo alcune scelte | Le righe il cui settore è fra gli `idSectors` **oppure** la cui categoria è fra le `serviceCategories` |
| `without_custom` | `without_custom` | Tutto tranne alcune scelte | Tutte le altre righe |

Le righe sono quelle della prenotazione, tranne il supplemento online (`QuoteService.cs:465`).

- `serviceCategories`: `bar` ("Servizi Bar"), `normal` ("Servizi"), `hourly` ("Servizi Orari"), `additional` ("Articoli/Servizi aggiuntivi"): i
  nomi di `DiscountServiceCategory`.
- `idSectors`: gli `id` di `POST /api/catalog/sectors/sector-combobox` (`Servizi - Frontend requests.md`, sezione 25), cioè i `public_id`
  dei settori.
- **`custom` e `without_custom` vogliono almeno una categoria o un settore**, come oggi: 400 `validation.required` su `serviceCategories`.
- **Con `all`** il frontend manda tutti e due gli elenchi vuoti; se arrivano pieni si ignorano e si salvano vuoti, come oggi
  (`Discount.Update`, `SetSectors([])`).
- **Un settore che non c'è** (eliminato da un altro utente mentre il popup è aperto, o di un altro stabilimento): 404
  `catalog.sector_not_found`, come oggi (`ContentMapping.SectorIdsAsync`). Un settore già salvato in uno sconto non si può eliminare
  (409 `catalog.sector_in_use`, `args.discounts`), quindi la lettura non ha settori che non esistono più.

### Errori

Nell'ordine in cui si controllano, per le API 4 e 6 (le righe con "6" solo per la modifica):

| Status | `code` | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Token assente, scaduto o non valido. |
| 403 | `auth.forbidden` | Utente senza il permesso `CatalogPricing`. |
| 400 | `validation.failed` | Un campo non valido (tabella sotto), con `errors[]`. |
| 403 | `catalog.property_required` | Token senza stabilimento. |
| 404 | `catalog.property_not_found` | Lo stabilimento del token non esiste. |
| 404 (6) | `pricing.discount_not_found` | `idVoucher` non è uno sconto dello stabilimento. |
| 409 (6) | `resource.version_conflict` | Sezione 7. Si controlla subito dopo il 404 dello sconto. |
| 409 | `pricing.discount_code_taken` | Il codice è di un altro sconto dello stabilimento. `args`: `code`, come oggi. |
| 422 (6) | `pricing.discount_max_uses_below_used` | `maxUseQuantity` è meno degli utilizzi già fatti ("Utilizzi"). `args`: `usedCount`, come oggi. |
| 404 | `catalog.sector_not_found` (`CatalogErrors.SectorNotFound`) | Un `idSectors` non è un settore dello stabilimento. |

Errori dei campi (400 `validation.failed`, più di uno insieme):

| Campo | `code` | Quando |
|---|---|---|
| `voucherName`, `voucherCode` | `validation.required` | Vuoto o di soli spazi. |
| `voucherName`, `voucherCode` | `validation.max_length` | Oltre 120 o 60 caratteri, con `args.max`. |
| `validityPeriods` | `validation.required` | Vuoto con `isCodeRequired` falso. |
| `validityPeriods` | `validation.invalid` | Più di 50 periodi, o un periodo `null`. |
| `validityPeriods[i].validFrom`, `.validTo` | `validation.required` | Mancante. |
| `validityPeriods[i].validTo` | `validation.end_before_start` | Prima di `validFrom`. |
| `validityPeriods[i].daysOfWeek` | `validation.required` | Vuoto, o con un giorno `null` o che non va da 1 a 7. |
| `validityPeriods[i].timeSlots` | `validation.invalid` | Più di 20, una fascia `null`, un'ora mancante, o `to` non dopo `from`. |
| `isCodeRequired`, `isEnabled` | `validation.invalid` | Mancante. |
| `discountType`, `discountScope` | `validation.invalid` | Mancante, o un valore che non è il nome esatto di uno di quelli elencati (niente numeri). |
| `serviceCategories` | `validation.invalid` | Una categoria che non esiste o `null`. |
| `serviceCategories` | `validation.required` | Vuoto con `custom` o `without_custom`, se anche `idSectors` è vuoto. |
| `discountValue` | `validation.out_of_range` | Mancante, 0 o meno, oltre 100 (`percentage`) o oltre 100.000 (`fixed`), o con più di 2 decimali (oggi 0,001 passa e la colonna `numeric(12,2)` salva 0). |
| `maxUseQuantity` | `validation.out_of_range` | Meno di 1. Più di 2.147.483.647 o non intero: "Valori che non si leggono". |

Il frontend controlla gli stessi limiti e mostra gli errori sotto i campi: `pricing.discount_code_taken` sotto il codice,
`pricing.discount_max_uses_below_used` sotto il numero massimo di utilizzi; gli errori dentro un periodo, e quelli di un
campo che il popup non mostra, compaiono sopra i bottoni. Con `pricing.discount_not_found` (6) il messaggio compare sopra i bottoni e la
tabella si ricarica. Con `catalog.sector_not_found` il messaggio compare sopra i bottoni e la tendina dei settori si rilegge: quello che
non c'è più si vede come "Settore/fila non più disponibile" e l'utente lo toglie.

```json
{
  "type": "https://errors.summerbooking/pricing/discount_code_taken",
  "title": "pricing.discount_code_taken",
  "status": 409,
  "code": "pricing.discount_code_taken",
  "args": { "code": "FERRAGOSTO5" },
  "traceId": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
}
```

## 4. POST /api/catalog/discounts/add-voucher-item

Salva del popup "Aggiungi nuovo sconto/voucher". Per il frontend sostituisce `POST /api/catalog/discounts`. Crea uno sconto mai usato,
con i dati di "Regole comuni dei popup", e nel registro una voce `catalog.discount_created`.

```json
{
  "voucherName": "Ferragosto",
  "voucherCode": "FERRAGOSTO5",
  "isCodeRequired": true,
  "validityPeriods": [
    {
      "validFrom": "2026-08-12T00:00:00.000Z",
      "validTo": "2026-08-16T00:00:00.000Z",
      "daysOfWeek": [1, 2, 3, 4, 5],
      "timeSlots": [
        { "from": "09:00", "to": "13:00" },
        { "from": "15:00", "to": "19:00" }
      ]
    },
    {
      "validFrom": "2026-08-22T00:00:00.000Z",
      "validTo": "2026-08-23T00:00:00.000Z",
      "daysOfWeek": [6, 7],
      "timeSlots": []
    }
  ],
  "discountType": "percentage",
  "discountValue": 12.5,
  "discountScope": "custom",
  "serviceCategories": ["bar", "normal"],
  "idSectors": ["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"],
  "maxUseQuantity": 50,
  "isEnabled": true
}
```

Risposta: 204 senza corpo. Il popup si chiude e la tabella si ricarica. Errori: "Regole comuni dei popup".

## 5. GET /api/catalog/discounts/get-selected-item

Lettura del popup di modifica, a ogni apertura: `GET /api/catalog/discounts/get-selected-item?idVoucher=<uuid>`. Per il frontend
sostituisce `GET /api/catalog/discounts/{id}`. **Permesso**: `CatalogRead`.

200 con tutti i campi di "Regole comuni dei popup", più `idVoucher` e `version` (sezione 7). L'ordine è sempre lo stesso: i periodi per
`validFrom`, poi `validTo`, poi id interno; le fasce per `from`; i giorni da 1 a 7; `serviceCategories` `bar`, `normal`, `hourly`,
`additional`; `idSectors` come in `POST /api/catalog/sectors/sector-combobox`:

```json
{
  "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02",
  "voucherName": "Ferragosto",
  "voucherCode": "FERRAGOSTO5",
  "isCodeRequired": true,
  "validityPeriods": [
    {
      "validFrom": "2026-08-12T00:00:00.000Z",
      "validTo": "2026-08-16T00:00:00.000Z",
      "daysOfWeek": [1, 2, 3, 4, 5],
      "timeSlots": [
        { "from": "09:00", "to": "13:00" },
        { "from": "15:00", "to": "19:00" }
      ]
    }
  ],
  "discountType": "percentage",
  "discountValue": 12.5,
  "discountScope": "without_custom",
  "serviceCategories": ["additional"],
  "idSectors": [],
  "maxUseQuantity": null,
  "isEnabled": false,
  "version": "5be2d0f7"
}
```

- `voucherName` è `null` se lo sconto non ha un nome (oggi può mancare): il popup lo mostra vuoto e chiede di scriverlo prima di
  salvare.
- Uno sconto non si legge con valori che il backend non ha: il frontend non inventa niente, e Salva resta spento finché la lettura non è
  riuscita.

Errori, nell'ordine in cui si controllano: 401 `auth.unauthenticated`, 403 `auth.forbidden` (`CatalogRead`),
403 `catalog.property_required`, 404 `catalog.property_not_found`, 404 `pricing.discount_not_found` (anche con un `idVoucher` mancante o
non UUID). Con un errore il popup si chiude e compare l'avviso con il testo del `code`; con il 404 dello sconto la tabella si ricarica.

## 6. POST /api/catalog/discounts/update-voucher-item

Salva del popup di modifica. Per il frontend sostituisce `PUT /api/catalog/discounts/{id}`. Il corpo è quello della sezione 4 più
`idVoucher` (quello della lettura), con l'header `If-Match` (sezione 7):

```json
{
  "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02",
  "voucherName": "Ferragosto",
  "voucherCode": "FERRAGOSTO5",
  "isCodeRequired": true,
  "validityPeriods": [],
  "discountType": "fixed",
  "discountValue": 5,
  "discountScope": "all",
  "serviceCategories": [],
  "idSectors": [],
  "maxUseQuantity": null,
  "isEnabled": false
}
```

- **Restano com'erano**: canale, utilizzi già fatti, giorni e fasce di uno sconto che non ha periodi né prima né dopo il salvataggio.
- Nel registro una voce `catalog.discount_updated`, come oggi.
- Risposta: 204 senza corpo, con la nuova versione nell'header `ETag`. Il popup si chiude e la tabella si ricarica. Errori: "Regole comuni
  dei popup".

## 7. Controllo di versione sul salvataggio di modifica

Se due utenti modificano lo stesso sconto, vince chi salva per ultimo: il popup rimanda tutto lo sconto letto all'apertura e cancella,
senza che nessuno se ne accorga, quello che un altro utente ha cambiato nel frattempo. Il backend non ha un controllo di concorrenza sugli
sconti: nessun token in `DiscountConfiguration`, nessun `If-Match` in `PUT /api/catalog/discounts/{id}`. Il frontend chiede la
**concorrenza ottimistica** degli altri documenti, con un **codice di errore unico per tutte le API**: `resource.version_conflict`. È lo stesso
di `Listino - Frontend requests.md` (sezione 16): se lì è già fatto, qui si aggiungono solo le API 5 e 6.

**Non è quello che Booking ha già per le prenotazioni** (`Endpoints.cs:253-255`, `ReservationService.cs:114-115`): lì
l'`If-Match` è un numero, se manca o non si legge non si controlla niente, e il conflitto è 412 o 409
`booking.version_conflict`. Qui valgono le regole sotto: con un altro codice il frontend non rileggerebbe i dati.

### Cosa ci serve

- **Versione nella lettura** (sezione 5): il campo `version` (stringa opaca, sempre presente). Cambia ogni volta che cambiano i dati che il
  salvataggio scrive, anche quando li cambia un'altra API (per esempio `PUT /api/catalog/discounts/{id}`), e solo allora: non cambia per
  `used_count` e `updated_at`, altrimenti uno sconto usato mentre il popup è aperto farebbe perdere le modifiche. Non dipende dall'ordine in
  cui il database restituisce le righe figlie (oggi i settori non hanno un ordine, `DiscountRepository.WithChildren`).
- **Dati coperti**: nome, codice, `isCodeRequired`, periodi con giorni e fasce orarie, tipo, valore, ambito con categorie e settori, numero
  massimo di utilizzi e stato. Stanno in più tabelle: un token della sola riga di `catalog.pricing_discounts` (come `xmin`) non basta, e
  cambierebbe anche con `used_count`.
- **`If-Match` nel salvataggio**: il frontend manda la versione letta nell'header `If-Match: "<version>"`. Se non è più quella attuale, il
  backend non salva niente e risponde **409 `resource.version_conflict`**, senza `errors[]`. Senza `If-Match` risponde 428 `resource.precondition_required`: il
  frontend lo manda sempre.
- **`ETag` nella risposta**: il salvataggio riuscito risponde 204 con la nuova versione nell'header `ETag: "<version>"`.
- Il 409 si controlla **subito dopo il 404 dello sconto**, prima del codice già usato e degli utilizzi.
- **Controllo e salvataggio sono una cosa sola**: di due salvataggi nello stesso momento con lo stesso `If-Match` uno risponde 204 e l'altro
  409 `resource.version_conflict`; mai i dati di tutti e due mescolati, mai un 500.
- **Come farlo lo sceglie lo sviluppatore del backend** (un hash dei dati coperti, un contatore aggiornato da ogni API che li cambia...), nei
  limiti dei punti sopra: l'agente glielo chiede prima di scrivere codice. Il frontend tratta la versione come una stringa opaca e non la
  confronta mai.

### Cosa fa il frontend

Con 409 `resource.version_conflict` il popup si chiude, compare l'avviso "Nel frattempo un altro utente ha modificato questi dati: li abbiamo
ricaricati. Rifai le tue modifiche." e la tabella si ricarica; riaprendo la matita il popup rilegge lo sconto.

## Verifica

Con un token con `CatalogRead` e `CatalogPricing`:

1. `voucher-list` con ogni `sortField` nei due versi: ordine della sezione 1, sconti senza periodi in fondo per `validFrom` e `validTo`,
   "Sconto 2" prima di "Sconto 10"; `""` come `voucherName` crescente; uno sconto senza nome mostra il codice.
2. `voucher-list` con `pageSize` 25 o un `sortField` sconosciuto: 400 `validation.failed`. Ogni API senza token: 401; con un token senza
   il suo permesso: 403 `auth.forbidden`.
3. `delete-voucher-item` con due id validi: 204 e non ci sono più. Con uno valido e uno sconosciuto (o di un altro stabilimento): 404
   `pricing.discount_not_found` e il valido c'è ancora; lo stesso con un id `null` o non UUID. Con `[]`: 400 `validation.required` su
   `idVouchers`.
4. Un settore usato solo da uno sconto eliminato con `delete-voucher-item` si può eliminare (niente `discounts` in
   `catalog.sector_in_use`). Dopo l'eliminazione non resta nessuna riga figlia non eliminata, compresi i giorni e le fasce dei periodi.
   Lo stesso con `bulk-delete`, e per un settore usato solo da uno sconto eliminato con `bulk-delete` prima della modifica.
5. `duplicate-voucher-item` di uno sconto attivo e usato (`used_count` lo scrive Booking quando una prenotazione prende lo sconto): 204;
   la copia ha codice e nome con " copia", è spenta, con zero utilizzi e tutto il resto uguale, periodi, giorni e fasce compresi. Di
   nuovo: " copia 2". Con un codice di 60 caratteri: la copia ne ha al massimo 60.
6. Due `duplicate-voucher-item` dello stesso sconto nello stesso momento: due 204 e due codici diversi. Una chiamata con due sconti dello
   stesso codice di base ("ESTATE" e "ESTATE copia"): due copie con codici diversi.
7. `add-voucher-item` con il corpo della sezione 4: 204; `get-selected-item` lo rilegge uguale, periodo per periodo.
8. `add-voucher-item` con un codice già usato, anche in maiuscole diverse o con spazi ai lati: 409 `pricing.discount_code_taken` con `code`. Due
   richieste uguali nello stesso momento: una 204 e una 409, mai un 500 (anche con `POST /api/catalog/discounts`). Con il codice di uno
   sconto eliminato: 204. Con un codice salvato prima con uno spazio in fondo: 409, e il preventivo lo trova.
9. `add-voucher-item` con un codice di 61 caratteri o un nome di 121: 400 `validation.max_length`. Lo stesso con `POST /api/catalog/discounts`.
10. `add-voucher-item` con `validityPeriods` `[]` e `isCodeRequired` vero: 204; con `isCodeRequired` falso: 400 `validation.required`. Senza
    `isCodeRequired` o senza `isEnabled`: 400 `validation.invalid` su quel campo. Una fascia con `to` uguale a `from` o senza un'ora, un
    giorno 0 o 8, un periodo `null`, `discountValue` 12.345: 400 con il campo della tabella; `discountType` 0 o "percentage":
    400. Un giorno o un settore ripetuto: 204 e conta una volta. Mai un 500.
11. Il preventivo con il codice di uno sconto con due periodi (giugno lun-ven, agosto sab-dom): valido per un martedì di giugno, non per un
    sabato di giugno né per un martedì di agosto. Con una fascia oraria solo nel periodo di giugno, ad agosto l'ora non conta.
12. Uno sconto salvato prima della migrazione con giorni e fasce orarie vale negli stessi momenti di prima; `get-selected-item` li dà in ogni
    suo periodo. Senza giorni: `daysOfWeek` con tutti e sette. Se poi si salva con `validityPeriods` `[]`, vale in ogni data, in ogni giorno
    e a ogni ora. Uno sconto senza periodi ma con giorni (lunedì-venerdì), salvato prima: dopo la migrazione, dopo un salvataggio con
    `validityPeriods` `[]` e nella sua copia vale ancora solo dal lunedì al venerdì; dopo un salvataggio con un periodo valgono i giorni del
    periodo.
13. `PUT /api/catalog/discounts/{id}` e lo snapshot `price_catalog` dopo la modifica: come deciso in "API di oggi" e "Snapshot offline".
14. `update-voucher-item` con `maxUseQuantity` minore degli utilizzi: 422 `pricing.discount_max_uses_below_used` con `usedCount`; con `null`: 204
    e illimitato; con 3000000000: 400 `validation.failed`. Se gli utilizzi (impostati nel database di prova) crescono fra il controllo e il
    salvataggio: 422, mai un 500.
15. `update-voucher-item` di uno sconto `online_only`: il canale non cambia. Uno sconto `without_custom` con una categoria e un settore si
    rilegge uguale; salvato con `all`, categorie e settori sono vuoti. `custom` senza categorie e settori: 400 `validation.required` su
    `serviceCategories`. Con un settore di un altro stabilimento: 404 `catalog.sector_not_found` e lo sconto non cambia.
16. `get-selected-item` dà `version` (per esempio `v1`), la stessa a ogni lettura senza modifiche; `update-voucher-item` che cambia un campo con
    `If-Match: "v1"`: 204 con un `ETag` diverso, che è la versione della lettura dopo. Due nello stesso momento con `"v1"`: una 204, una 409.
    Lo stesso salvataggio di nuovo con `"v1"`: 409 `resource.version_conflict` e lo sconto non cambia, anche con un codice già usato;
    senza `If-Match`: 428 `resource.precondition_required`.
17. Cambiare solo una fascia oraria cambia la versione; cambiare `used_count` (nel database di prova) no.
18. `update-voucher-item` con un `idVoucher` di un altro stabilimento, eliminato, mancante o non UUID: 404 `pricing.discount_not_found`, anche con
    un `If-Match` qualunque. Lo stesso con `get-selected-item`.
19. Uno sconto `without_custom` senza categorie né settori, salvato prima della migrazione: dopo è `all` e sconta le stesse righe. Uno
    `custom` senza scelte si rilegge com'era.
20. Subito dopo la migrazione lo snapshot `price_catalog` di ogni stabilimento ha giorni e fasce di ogni periodo.
