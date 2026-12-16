# Impostazioni: risposte del backend alle richieste del frontend

Risposta ai documenti in [Modifiche per il backend/impostazioni](../Modifiche%20per%20il%20backend/impostazioni/),
nella versione del 2026-11-30.

Documenti considerati: Configura mappa, Database, Gestione utenti, Impostazioni magazzino, Informazioni stabilimento,
Listino, Prenotazioni online, Sconti e voucher, Servizi, Settori e file, Sharing, Stagioni e periodi.
Non ancora considerati, perché i moduli Notification, FiscalPrint e Fiskaly non hanno ancora API: **Assistenza e
guide**, **Configurazione email**, **Fiscalizzazione**. Lo stesso vale per le voci di registro `cash.*` e `order.*` di
Gestione utenti.

Stato: al 2026-11-30 **nessuna richiesta è ancora implementata**, tranne `POST`/`DELETE /services/{id}/image` e
`POST /automatic-prices/{id}/image`, che c'erano già.

Il documento ha cinque parti:
1. **Accettato**: le richieste che il backend fa così come sono scritte, e le scelte prese dove i documenti dicevano "lo
   decide lo sviluppatore".
2. **Cambia rispetto alle richieste**: cosa il frontend deve modificare o aggiungere.
3. **Domande al frontend**.
4. **Decisioni del committente** (2026-12-01).
5. **Ordine di consegna previsto**.

---

## 1. Accettato

Tutte le richieste dei 12 documenti sono accettate, **tranne quanto scritto nella parte 2**. Sotto, le scelte prese dove
i documenti lasciavano la decisione al backend.

### Scelte comuni a tutte le pagine

| Tema | Scelta | Effetto per il frontend |
|---|---|---|
| Controllo di versione | `version` è una stringa opaca: per alcune pagine il numero di riga di PostgreSQL, per altre un hash dei dati della tab | Nessuno: va trattata come testo e rimandata in `If-Match` così com'è. Non va interpretata né confrontata |
| Due salvataggi nello stesso momento | Garantito "il primo 204/200, il secondo 409" (lock della riga durante il controllo) | Come richiesto |
| Ordine naturale dei nomi | Fatto nel database ("Gazebo 2" prima di "Gazebo 10") | Come richiesto |
| Tetto agli id nelle operazioni in blocco | **300** (eliminazione e duplicazione). Oltre: 400 `validation.max_items` con `args.max` = 300 | Disabilitare il bottone o avvisare oltre 300 elementi selezionati |
| Nomi o codici duplicati salvati nello stesso momento | Sempre il 409 di dominio del documento (`sector_name_taken`, `discount_code_taken`, `account.email_taken`…), mai 500 | Come richiesto |
| Riga di impostazioni eliminata | Vale come "mai salvata" (mappa, opzioni online, Sharing) | Come richiesto |

**Frontend**: fatto: con più di 300 elementi selezionati i popup di eliminazione e duplicazione avvisano e non chiamano l'API.

### Scelte per pagina

- **Gestione utenti**
  - Caselle "Abilita": salvate in Identity (strada 1 di §2, "Caselle «Abilita»"). Il contratto non cambia.
  - Email: si aggiunge l'indice unico (senza distinzione fra maiuscole e minuscole). Il contratto non cambia: 409
    `account.email_taken`.
  - `phone: null` in `update-user` cancella numero e prefisso, come chiesto. Inoltre il prefisso `+39` non viene più
    assegnato a chi non ha il cellulare: `phoneCountryCode` è `null` quando `phone` è `null`, anche nei dati esistenti.
- **Database**
  - L'affiliato con postazioni limitate vede in `reservation-list` e `trash-list` **solo** le prenotazioni con una sua
    postazione. Il filtro sta nella query, prima della paginazione, ed è applicato solo a chi ha le postazioni limitate.
    Vale anche per le API esistenti dell'elenco e del cestino.
  - `customerName` e `agreementName` si possono ordinare e cercare su tutto l'elenco, come richiesto: il backend tiene
    una copia dei nomi nella prenotazione.
  - `trash/restore` riporta allo stato di prima, come richiesto. Per le prenotazioni eliminate nel vecchio gestionale,
    che non aveva il cestino, si ricostruisce solo "confermata" o "in attesa". Se erano già annullate prima di essere
    eliminate, tornano confermate: il vecchio gestionale non permette di distinguerle.
- **Stagioni e periodi**
  - Il blocco "una scrittura alla volta" (§4) vale anche per `PUT /api/catalog/season`.
  - Il salvataggio di un periodo **mantiene** il `tier` delle righe che restano; `custom` solo per le righe nuove.
  - Il contatore delle `key` cambia rispetto a §3: vedi la parte 2, punto 2.14.
- **Informazioni stabilimento**
  - §7, sezione e ordine dei servizi: i valori iniziali si caricano dopo il travaso dei dati, non nella migration. Il
    contratto non cambia.
  - §2, preavviso e trattenute: se il preavviso nuovo supera una trattenuta già salvata, il salvataggio risponde **422
    `catalog.notice_exceeds_penalty`** con `args` della trattenuta in conflitto (`{ "hours": N }`, le ore della trattenuta), e niente cambia. Le
    trattenute non vengono mai tolte da sole. Il messaggio va sotto il campo del preavviso: va modificata prima la
    trattenuta.
  - §8 (`PetsPolicy`) e §9 (link https) accettati.
- **Impostazioni magazzino**
  - §4: gli articoli già salvati con avviso acceso e soglia 0 o vuota vengono corretti una volta, con l'avviso spento,
    così il popup si può salvare.
  - Abbassare la quantità o eliminare un articolo impegnato da prenotazioni: avviso e forzatura, vedi 4.7.
- **Listino §18**: un listino "solo online" non si vende dal gestionale, ma resta valido nelle prenotazioni che lo hanno
  già, rinnovo compreso (confermato dal committente, 4.5).
- **Servizi orari**: massimo per fascia e fasce fisse per singola disponibilità valgono dalla prossima prenotazione o
  modifica. Le prenotazioni già fatte non si ricalcolano.

**Frontend**: fatti il 422 `catalog.notice_exceeds_penalty`, sotto il campo del preavviso, e il Magazzino (4.7).

---

## 2. Cambia rispetto alle richieste

Per ogni punto: la richiesta originale (link) e cosa fare.

### 2.1 HTML dei campi formattati: il backend lo ripulisce

**Richiesta**: [Informazioni stabilimento, API 1 (righe 168-174)](../Modifiche%20per%20il%20backend/impostazioni/Informazioni%20stabilimento%20-%20Frontend%20requests.md#L168):
*"deve continuare ad accettarlo così"*; lo stesso per `sectionTitle` e `usefulInfo`
([Prenotazioni online, righe 69-70](../Modifiche%20per%20il%20backend/impostazioni/Prenotazioni%20online%20-%20Frontend%20requests.md#L69))
e per le descrizioni di servizi e listini.

**Cosa cambia**: questi testi finiscono sul sito pubblico. Chi chiama l'API senza passare dall'editor potrebbe salvare
script (XSS). Il backend accetta l'HTML ma **toglie tutto quello che non è nella lista dell'editor TipTap**:
- tag `p`, `br`, `strong`, `em`, `u`, `ul`, `ol`, `li`, `a`;
- `a` con `href` solo `http:`, `https:` e `mailto:`, più `target`, `title`, `class`; con `target="_blank"` viene forzato
  `rel="noopener noreferrer"`;
- `ol` con `start` e `type`.

La lunghezza massima si controlla prima della pulizia.

**Per il frontend**: niente, l'HTML di TipTap passa intatto. Se l'editor in futuro produce altri tag (tabelle, immagini,
colori, titoli), vanno concordati prima, altrimenti spariscono al salvataggio.

**Frontend**: niente da fare: l'editor (`rich-text-field`) usa solo `p`, `br`, `strong`, `em`, `u`, `ul`, `ol`, `li` e `a`, e il `rel` dei link (`noopener noreferrer nofollow`) resta com'è.

### 2.2 Stripe: lo `state` lo emette il backend

**Richiesta**: [Prenotazioni online §4 (righe 420-476)](../Modifiche%20per%20il%20backend/impostazioni/Prenotazioni%20online%20-%20Frontend%20requests.md#L420).

**Cosa cambia**
- **Nuova API** `POST /api/payment/stripe-connect-state` → `{ "state": "…" }`. Lo `state` è firmato dal backend, legato
  a utente e stabilimento, valido una volta sola e per 10 minuti. Il frontend lo mette nell'URL di Stripe Connect al
  posto di quello che genera oggi.
- `POST /api/payment/connect-stripe` riceve `{ "code": "ac_…", "state": "…" }`. Uno `state` mancante, scaduto, già usato
  o di un altro utente o stabilimento dà **422 `payment.stripe_state_invalid`**.

  Motivo: senza questo controllo, qualcuno può far collegare allo stabilimento di un altro il **proprio** conto Stripe,
  e ricevere gli incassi online.
- **409 `payment.stripe_account_taken`** solo se il conto è già collegato a uno stabilimento di **un altro
  proprietario**. Lo stesso conto su più stabilimenti dello stesso proprietario è ammesso (decisione del committente).
- **Permesso**: probabilmente un permesso dedicato invece di `catalog.settings` (parte 4). Il blocco delle sessioni
  impersonate resta.

**Frontend**: da fare, con la pagina di ritorno da Stripe e il modulo Payment: oggi il frontend genera lo `state` da sé. La sezione 4 di `Prenotazioni online - Frontend requests.md` è già allineata a questo punto.

### 2.3 `If-Match` mancante: 428, non 409

**Richiesta**: tutte le sezioni "Controllo di versione", per esempio
[Configura mappa §4 (righe 451 e 551)](../Modifiche%20per%20il%20backend/impostazioni/Configura%20mappa%20-%20Frontend%20requests.md#L451).

**Cosa cambia**
- Versione superata: **409 `resource.version_conflict`**, come richiesto.
- `If-Match` **mancante o illeggibile**: **428 `resource.precondition_required`**. Non è un conflitto ma un header
  dimenticato: con il 409 l'utente vedrebbe "qualcun altro ha modificato i dati" e rifarebbe le modifiche inutilmente.
- Eccezione, come richiesto: il primo salvataggio quando i dati non esistono ancora.

**Per il frontend**: il 428 non va mostrato come conflitto. È un errore di programmazione, da trattare come errore
generico.

**Frontend**: fatto: il 428 si mostra come errore generico, non come conflitto.

### 2.4 Lingua principale esplicita invece di `Accept-Language`

**Richiesta**: [Servizi, "Nome e descrizione nelle lingue" (righe 798-812)](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L798)
e [Listino §5](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md#L453): nome e
descrizione obbligatori nella lingua di `Accept-Language`.

**Cosa cambia**: la validazione non può dipendere da un header, perché lo stesso salvataggio sarebbe valido o no secondo
chi lo fa. Ogni servizio, prezzo automatico, servizio tavoli, pacchetto e articolo aggiuntivo ha un campo
**`defaultLanguage`** (`it`, `en`, `fr`, `de`, `es`, `ar`, `zh`):
- nelle `create-*` è obbligatorio: il frontend lo valorizza con la lingua dell'utente;
- negli `update-*` della tab con i nomi si può cambiare;
- nelle letture c'è sempre: i dati già esistenti sono `it`.

Regola: il nome è obbligatorio nella `defaultLanguage`. La descrizione no, salvo diversa indicazione del frontend.
`Accept-Language` resta per scegliere in quale lingua mostrare i nomi nelle tabelle e nelle tendine.

**Frontend**: fatto per i pacchetti del Listino (gli articoli aggiuntivi nel backend non hanno `defaultLanguage`, `PriceListPanelDtos.cs`) e per servizi, prezzi automatici e servizi tavoli. Nel pannello dei servizi la descrizione resta obbligatoria nella lingua principale, che la modifica non cambia.

### 2.5 Listino: il "primo settore" non entra nella versione

**Richiesta**: [Listino §16 (righe 1248-1252)](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md#L1248).

**Cosa cambia**: se la versione includesse il primo settore, riordinare o eliminare un settore darebbe un 409 su
**tutti** i pacchetti aperti. Invece:
- `update-package` e `update-additional-services-article-item` ricevono **`idFirstSector`**: l'id del settore che il
  pannello ha usato come "Fila 1", letto da `sector-combobox`;
- se non è più il primo settore: **409 `pricing.first_sector_changed`**, da trattare come un conflitto di versione
  (ricarica il pannello).

**Frontend**: fatto: i quattro salvataggi mandano `idFirstSector`; il 409 `pricing.first_sector_changed` si tratta come un conflitto di versione.

### 2.6 Listino: `isSectorRestricted` esplicito

**Richiesta**: [Listino §5 (riga 569)](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md#L569):
limitato se `idSectors` non è vuoto; e ["Dati già salvati" (righe 693-720)](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md#L693):
un listino limitato senza righe non si vende in nessun settore.

**Cosa cambia**: le due regole si contraddicono. Il listino limitato senza settori si legge con `idSectors: []` e al
primo Salva diventerebbe vendibile ovunque. Pacchetti e articoli aggiuntivi hanno un campo **`isSectorRestricted`** in
lettura e in scrittura, indipendente da `idSectors`. Con `isSectorRestricted: true` e `idSectors: []` il listino non si
vende in nessun settore.

**Frontend**: fatto.

### 2.7 Listino: `dayQuantity` resta 1-90

**Richiesta**: [Listino, errori dei pannelli (riga 440)](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md#L440).

**Cosa cambia**: niente per il frontend, si conferma 1-90. Il backend oggi accetta fino a 366 e torna a 90. Nei dati non
esistono prezzi intermedi oltre i 90 giorni, quindi il caso "dati oltre 90 non restituiti ma conservati" non si
presenta e non va gestito.

**Frontend**: niente da fare: i prezzi intermedi arrivano già fino a 90 giorni (`MAX_INTERMEDIATE_PRICE_DAY_QUANTITY`).

### 2.8 Enum come codici snake_case

**Richiesta**: i documenti nuovi usano i nomi .NET degli enum, per esempio
[Informazioni stabilimento (riga 72)](../Modifiche%20per%20il%20backend/impostazioni/Informazioni%20stabilimento%20-%20Frontend%20requests.md#L72)
(`petPolicy`: `Allowed`), Servizi (`Monday`, le `BarCategory`), le tabelle (`Ascending`).

**Cosa cambia**: le API già esistenti, che il frontend usa, espongono gli enum come **codici snake_case**: `allowed`,
`not_allowed`, `on_request`, `monday`, `ascending`, `management_booking`. Con i nomi .NET lo stesso dato avrebbe due
forme secondo l'API (`allowed` in `GET /property-info`, `Allowed` in `bathhouse-configuration-general`). Le API nuove
usano **sempre i codici snake_case**, in lettura e in scrittura. Un valore sconosciuto dà 400 `validation.invalid`.

**Per il frontend**: una tabella di corrispondenza per enum. Riguarda quasi tutti i documenti, quindi va deciso prima che
il backend scriva le API nuove (parte 3).

**Frontend**: fatto (domanda 2).

### 2.9 Un solo file per esportare e stampare il registro

**Richiesta**: [Gestione utenti §7](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md#L636)
e [§8](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md#L736): `print-log` ed
`export-log` danno lo stesso file Excel.

**Cosa cambia**: una sola API, **`POST /api/audit/export-log`**, con un campo `format` (`xlsx`; `pdf` se in futuro
serve un documento da stampare). Niente `print-log`. Per il bottone "Stampa" il frontend può stampare la tabella dal
browser, oppure scaricare lo stesso file.

**Frontend**: fatto: "Esporta" chiama `export-log` senza `format` (Excel), niente `print-log`; "Stampa" è spento finché non si decide cosa deve fare (domanda 5).

### 2.10 Il registro usa il fuso dello stabilimento

**Richiesta**: [Gestione utenti §5, "Periodo" (righe 491-517)](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md#L491)
e [§7 (riga 693)](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md#L693):
fuso dall'header `X-Time-Zone`.

**Cosa cambia**: i giorni del filtro, le date del file e il nome del file seguono il **fuso dello stabilimento** (oggi
`Europe/Rome`), non quello del dispositivo. Così lo stesso filtro dà lo stesso risultato a tutti gli utenti.
`X-Time-Zone` si può continuare a mandare, ma il backend lo ignora. Il resto di §5 (giorni presi dai primi 10
caratteri) resta com'è.

**Frontend**: fatto: il periodo va come giorni (mezzanotte UTC del primo, 23:59:59.999 UTC dell'ultimo) e i documenti dicono il fuso dello stabilimento; `X-Time-Zone` resta in tutte le chiamate.

### 2.11 Sessioni chiuse anche quando cambia l'email

**Richiesta**: [Gestione utenti §4, "Sessioni dell'utente modificato" (righe 380-390)](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md#L380).

**Cosa cambia**: le sessioni si chiudono se cambia la password, il ruolo **o l'email**. L'email è il nome con cui si
accede: se il titolare la cambia, chi era collegato con la vecchia deve rientrare. Per cellulare e caselle non si
chiudono, come richiesto.

**Frontend**: fatto: per il frontend non cambia niente (chi rientra trova la sessione chiusa); allineati i documenti.

### 2.12 Ordine degli errori, uguale per tutte le API

**Richiesta**: le tabelle "Errori" dei documenti mettono il 400 prima di 403/404 dello stabilimento e della risorsa, e
alcuni 404/422 intrecciati, per esempio
[Servizi (righe 831-846)](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L831) e
[Magazzino §3 (righe 305-317)](../Modifiche%20per%20il%20backend/impostazioni/Impostazioni%20magazzino%20-%20Frontend%20requests.md#L305).

**Cosa cambia**: un ordine unico: **401 → 403 permesso → 403/404 stabilimento → 400 corpo → 404 risorsa → 409 versione
→ 404/422 riferimenti e regole**.
- Le regole che dipendono da dati salvati, come la soglia fino alla nuova quantità del Magazzino, diventano **422** e
  arrivano dopo il 404.
- Per il frontend cambia solo quale errore si vede per primo quando ce n'è più d'uno. I codici restano quelli dei
  documenti, tranne questi casi di 400 → 422, che verranno elencati nella documentazione delle API.

**Frontend**: fatto.

### 2.13 Rotte vecchie tolte dopo il passaggio

**Richiesta**: le API nuove sostituiscono quelle esistenti per le stesse operazioni, per esempio
[Magazzino (riga 74)](../Modifiche%20per%20il%20backend/impostazioni/Impostazioni%20magazzino%20-%20Frontend%20requests.md#L74)
e `edit-warehouse-item`, i `delete-*-item` accanto ai `bulk-delete`.

**Cosa cambia**: le rotte vecchie equivalenti restano finché il frontend non è passato alle nuove, poi **vengono
tolte**, per non avere due API con regole diverse per la stessa cosa. Sito pubblico, app e utility esclusi, se le
usano. Il frontend deve segnalare quando una pagina è passata alle API nuove.

Fino ad allora vale lo stesso codice d'errore nelle due versioni: per i servizi offerti, 404 `resource.not_found` anche
in `PUT /amenities` ([Informazioni stabilimento, righe 385-387](../Modifiche%20per%20il%20backend/impostazioni/Informazioni%20stabilimento%20-%20Frontend%20requests.md#L385)).

**Frontend**: fatto: le pagine delle Impostazioni sono passate alle API nuove; le rotte vecchie che il frontend chiama ancora sono nella risposta 6.

### 2.14 Stagioni: un solo contatore di `key` per le due stagioni e periodi "corrispondenti"

**Richiesta**: [Stagioni §3, "La `key` di un periodo eliminato non si riusa" (riga 292)](../Modifiche%20per%20il%20backend/impostazioni/Stagioni%20e%20periodi%20-%20Frontend%20requests.md#L292),
con due contatori separati, e il ["Da sapere" sul rinnovo (riga 287)](../Modifiche%20per%20il%20backend/impostazioni/Stagioni%20e%20periodi%20-%20Frontend%20requests.md#L287).

**Cosa cambia**
- Il rinnovo, come già deciso, prezza i giorni della stagione successiva con i prezzi del periodo corrente che ha **la
  stessa `key`**. Con due contatori separati, periodi senza relazione possono avere la stessa `key`.
- Il backend usa **un solo contatore** per le due stagioni: un periodo nuovo, di qualunque stagione, ha sempre una `key`
  mai usata.
- `POST /api/catalog/next-season/tariff-periods` accetta un campo facoltativo **`continuesPeriodKey`**: la `key` del
  periodo corrente di cui il nuovo è la continuazione. Se è valorizzato, il periodo nuovo prende quella `key` (se nella
  stagione successiva non è già usata; altrimenti 409 `pricing.period_key_taken`).
- Senza `continuesPeriodKey` il periodo non ha corrispondente, e il rinnovo dei giorni che cadono lì risponde
  `booking.renewal_period_missing`, come già previsto.
- La lettura dei periodi della stagione successiva restituisce `continuesPeriodKey` (la `key` stessa, se esiste un
  periodo corrente con quella `key`; altrimenti `null`).
- I periodi esistenti non cambiano: oggi le `key` delle due stagioni coincidono già per costruzione.

**Per il frontend**: nel popup di un periodo della stagione successiva serve una tendina facoltativa "Corrisponde al
periodo", con i periodi della stagione corrente (parte 3).

**Frontend**: fatto (domanda 3).

### 2.15 Altri punti delle specifiche

- **Servizi Bar e Servizi, `weekdays` e `maxPerSlot`**
  ([riga 777](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L777)): se i dati
  salvati non sono conformi, la lettura restituisce comunque `[]` e `null`. Il pannello li rimanda come letti e il
  salvataggio non fallisce.
- **Servizi orari, id delle fasce**
  ([righe 1572-1577](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L1572)): il
  frontend deve rimandare **sempre** l'id delle fasce esistenti. Una fascia tolta dal pannello ma usata da prenotazioni
  non si elimina: 409 `service.time_slot_in_use` con `args` (`timeSlot`, `bookings`).
- **Stagioni, righe "tutte le file"**
  ([riga 251](../Modifiche%20per%20il%20backend/impostazioni/Stagioni%20e%20periodi%20-%20Frontend%20requests.md#L251)):
  eliminando il periodo si eliminano anche quelle righe dei listini, così non restano prezzi orfani. Per il frontend non
  cambia niente.
- **Servizi tavoli, `averageMealMinutes` facoltativo**
  ([righe 2011-2023](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L2011)):
  accettato, senza durata il tavolo resta occupato 1 ora e 30 (4.1).
- **Configura mappa §1-3** (sfondi e icone per nome,
  [righe 51-116](../Modifiche%20per%20il%20backend/impostazioni/Configura%20mappa%20-%20Frontend%20requests.md#L51)):
  **rimandati** finché la configurazione della mappa non è definita. Quando si faranno, il backend avrà un suo catalogo
  di sfondi e icone con un codice fisso: il frontend manderà il codice e riceverà codice e indirizzo dell'immagine, che
  servono anche al sito pubblico e all'app. Si fanno subito, invece:
  - il controllo di versione sulle API di mappa esistenti;
  - i limiti 1-50 per le righe e 1-80 per le colonne;
  - la mappa eliminata trattata come mai salvata.

**Frontend**: fatti `weekdays` e `maxPerSlot` rimandati come letti, gli id delle fasce di Servizi orari e il 409 `service.time_slot_in_use` (avviso con durata, orari della disponibilità e prenotazioni). In Configura mappa il frontend legge `backgroundVersion` e `configurationVersion` e li rimanda in `If-Match` nei due salvataggi, con i limiti 1-50 e 1-80. Configura mappa §1-3: la configurazione della mappa è definita, i nomi di sfondi e icone sono quelli definitivi e le immagini sono in `Modifiche per il backend/Icone mappa/`; le sezioni 1-4 di `Configura mappa - Frontend requests.md` si possono fare. Per `averageMealMinutes` vedi 4.1.

---

## 3. Domande al frontend

1. **`booking.arrival_reported`**
   ([Gestione utenti §9, riga 799](../Modifiche%20per%20il%20backend/impostazioni/Gestione%20utenti%20-%20Frontend%20requests.md#L799)):
   cosa indica "Ingresso segnalato"? Se è il check-in, esiste già `booking.reservation_checked_in` e si usa quello. Se è
   un'azione diversa, serve sapere quando avviene e chi la fa.
2. **Enum snake_case** (2.8): confermate il passaggio? Riguarda quasi tutte le API nuove ed è il primo punto da chiudere.
3. **Stagioni** (2.14): va bene la tendina "Corrisponde al periodo" con `continuesPeriodKey`?
4. **`defaultLanguage`** (2.4): la descrizione deve essere obbligatoria nella lingua principale, o basta il nome?
5. **Registro** (2.9): per "Stampa" basta lo stesso Excel, oppure serve un PDF?
6. **Rotte vecchie** (2.13): quali pagine o client usano ancora le API esistenti che le nuove sostituiscono?

**Risposte del frontend**:

1. Non è il check-in: è «Segnala ingresso» del pannello della prenotazione (`POST /api/booking/reservations/{id}/entrances`), che l'operatore con il permesso `bookings.checkin` fa su una postazione, per il giorno. Al posto di `booking.arrival_reported` il registro ha `booking.entrance_added`, scritto quando l'ingresso si aggiunge: il frontend ne ha il testo, ma l'azione non è ancora nel filtro Azione del Log (`AUDIT_ACTIONS`).
2. Sì: il frontend usa già i codici snake_case, in lettura e in scrittura.
3. Sì: la tendina c'è nel popup dei periodi della stagione successiva.
4. Per il backend basta il nome: la descrizione resta facoltativa. Nel pannello dei servizi il frontend la chiede comunque nella lingua principale (2.4).
5. Per ora basta lo stesso Excel: "Stampa" è spento e il file si scarica con "Esporta". Se servirà un PDF, lo chiederemo nel documento delle richieste di Gestione utenti.
6. Le pagine delle Impostazioni non chiamano più le rotte vecchie che hanno un'API nuova: `GET /`, `POST /` e `PATCH /{userId}` di `/api/identity/property-users`; `GET /`, `POST /`, `PUT /{id}`, `DELETE /{id}` e `bulk-delete` di `/api/catalog/inventory-items`; `PUT /` e `PUT /amenities` di `/api/catalog/property-info`; lista, lettura, creazione, modifica, eliminazione e duplicazione REST di `/services`, `/automatic-prices`, `/table-services`, `/price-lists` e `/discounts`; `GET /` e `DELETE /{id}` di `/sectors`. Se servono al sito pubblico o all'app lo sa il backend. Il frontend chiama ancora, e vanno tenute perché non hanno un'API nuova: `DELETE /api/identity/property-users/{userId}` (Gestione utenti), `GET /api/catalog/inventory-items/{id}` (Impostazioni magazzino), `POST /api/catalog/sectors` e `PUT /sectors/{id}` (Settori e file), `POST` e `DELETE /services/{id}/image`, `POST` e `DELETE /automatic-prices/{id}/image` (Servizi). `GET /api/catalog/property-info` il gestionale non la chiama più: lo `slug` di Prenotazioni online arriva da `GET /api/catalog/online-settings`.

---

## 4. Decisioni del committente

Il committente ha risposto il 2026-12-01. Resta aperto solo il **collegamento Stripe**: chi lo può fare (solo titolare
e amministratore?) e con quale permesso
([Prenotazioni online §4](../Modifiche%20per%20il%20backend/impostazioni/Prenotazioni%20online%20-%20Frontend%20requests.md#L420)).

I codici degli enum sotto sono scritti nella forma della 2.8, che attende la vostra conferma.

### 4.1 Servizi tavoli: durata del pasto facoltativa

[Servizi, tavoli (righe 2011-2023)](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L2011):
accettato. `averageMealMinutes` può essere `null`. Senza durata il tavolo resta occupato **1 ora e 30**: lo calcola il
backend, l'API restituisce `null` com'è salvato. Nel pannello conviene dirlo vicino al campo («se vuoto: 1 ora e 30»).

**Frontend**: fatto: il campo è facoltativo (la voce "Nessuna durata" manda `null`) e la (i) accanto al campo dice
che senza durata il tavolo resta occupato 1 ora e 30.

### 4.2 Database: `bookingTypology`

[Database §1 (riga 102)](../Modifiche%20per%20il%20backend/impostazioni/Database%20-%20Frontend%20requests.md#L102):
una sola tipologia per prenotazione, calcolata **solo dai giorni** prenotati (primo e ultimo compresi), non dal pacchetto.

| Codice | Regola |
|---|---|
| `seasonal` | Abbonamento stagionale, qualunque sia la durata. Ha la precedenza sulle altre |
| `daily` | 1 giorno |
| `seven_days` | Esattamente 7 giorni |
| `fourteen_days` | Esattamente 14 giorni |
| `monthly` | Da 28 a 31 giorni |
| `multi_day` | Tutte le altre durate (8 e 15 giorni compresi) |

**Frontend**: fatto: il filtro della tipologia usa questi sei codici.

### 4.3 Prenotazioni online: blocco in ore

[Prenotazioni online §3 (riga 320)](../Modifiche%20per%20il%20backend/impostazioni/Prenotazioni%20online%20-%20Frontend%20requests.md#L320):
- le ore si contano dalla **mezzanotte** che apre il giorno prenotato, nell'ora dello stabilimento. Con 12 ore, per il
  giorno 10 si prenota online fino alle 12:00 del 9; con 24 ore, fino alla mezzanotte tra l'8 e il 9;
- il sito e l'app **non** ricevono il blocco per disabilitare i giorni nel calendario: basta l'errore quando il cliente
  prova a prenotare. Preventivo e prenotazione online rispondono 422 **`pricing.online_booking_too_late`** con
  `args.hours`, come gli altri errori sulle date (`pricing.same_day_not_allowed`).

**Frontend**: niente da fare nel gestionale: "Blocco prenotazioni online" resta la scelta delle ore (`OnlineBookingBlock`); l'errore `pricing.online_booking_too_late` riguarda il sito e l'app.

### 4.4 Sconti: giorni e fasce per ogni periodo

[Sconti (riga 252)](../Modifiche%20per%20il%20backend/impostazioni/Sconti%20e%20voucher%20-%20Frontend%20requests.md#L252):
accettato, con la struttura del documento. In più:
- gli sconti esistenti arrivano con gli stessi giorni e fasce copiati su ogni periodo;
- i periodi dello stesso sconto **non si sovrappongono**: 422 **`pricing.discount_periods_overlap`** con `args` dei due
  periodi in conflitto. Conviene segnalarlo già nel pannello;
- una prenotazione a cavallo di più periodi ha lo sconto se ogni suo giorno rispetta le regole del proprio periodo. Per
  il frontend non cambia niente: lo decide il preventivo.

**Frontend**: fatto: il pannello segnala già i periodi sovrapposti, sotto il loro "al"; il 422 va sotto l'elenco dei periodi.

### 4.5 Listino "solo online"

[Listino §18](../Modifiche%20per%20il%20backend/impostazioni/Listino%20-%20Frontend%20requests.md#L1317): confermato.
Resta valido modificando dal gestionale una prenotazione che lo ha, e nel rinnovo.

**Frontend**: niente da fare: i pannelli dei pacchetti e degli articoli aggiuntivi hanno già "solo online" (`isOnlineOnly`).

### 4.6 Servizi orari

[Servizi (riga 1538)](../Modifiche%20per%20il%20backend/impostazioni/Servizi%20-%20Frontend%20requests.md#L1538):
confermato. Le regole nuove delle fasce valgono dalle prossime prenotazioni e modifiche; quelle già fatte restano come
sono.

**Frontend**: niente da fare: le fasce si rimandano come lette e il 409 `service.time_slot_in_use` si mostra nel pannello (2.15).

### 4.7 Magazzino: articolo impegnato da prenotazioni

[Magazzino §4](../Modifiche%20per%20il%20backend/impostazioni/Impostazioni%20magazzino%20-%20Frontend%20requests.md#L321)
e [§5](../Modifiche%20per%20il%20backend/impostazioni/Impostazioni%20magazzino%20-%20Frontend%20requests.md#L388):
cambia rispetto a oggi. Il gestionale avvisa e lascia forzare.
- Abbassando la quantità sotto quella impegnata da prenotazioni future, o eliminando un articolo che queste usano, il
  backend risponde 409 **`inventory.item_booked`** con `args` `{ bookings, committed }`: numero di prenotazioni
  coinvolte e quantità massima impegnata in un giorno.
- Il pannello mostra l'avviso e, se il gestore conferma, rimanda la stessa richiesta con **`force=true`**: in query su
  `edit-warehouse-item`, nel corpo (`"force": true`) su `delete-warehouse-item`.
- Dopo aver forzato, le prenotazioni restano come sono; le nuove vedono solo la quantità rimasta.
- `inventory.item_in_use` resta com'è: articolo usato nei **listini**, eliminazione bloccata e non forzabile.

**Frontend**: fatto: avviso "Articolo già prenotato" e stessa richiesta con `force=true`.

---

## 5. Ordine di consegna previsto

1. **Basi comuni**: controllo di versione, tabelle, ordine naturale, operazioni in blocco, errori di duplicato. Le
   prime pagine a usarle saranno Impostazioni magazzino e Settori e file.
2. **Correzioni**: prezzo stagionale a 0 nel preventivo, "Ammessi" che diventa "Non ammessi", righe figlie degli sconti
   eliminati, mappa e impostazioni eliminate che danno 500.
3. **Sharing, Settori e file, Impostazioni magazzino, Gestione utenti** (salvo `booking.arrival_reported`).
4. **Informazioni stabilimento, Prenotazioni online, Database**.
5. **Stagioni e periodi, Sconti e voucher, Servizi, Listino**.
6. **Configura mappa §1-3** quando la configurazione è definita; **Stripe** con il modulo Payment.

Le API nuove che usano gli enum partono dopo la risposta alla domanda 2 della parte 3.

**Frontend**: la domanda 2 ha la sua risposta (parte 3); la configurazione della mappa è definita, quindi Configura mappa §1-3 si può fare (vedi 2.15).
