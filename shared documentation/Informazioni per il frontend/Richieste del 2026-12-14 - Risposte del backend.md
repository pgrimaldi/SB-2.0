# Richieste del 2026-12-14: risposte del backend

Le risposte alle richieste arrivate fra il 9 e il 14 dicembre: le due pagine nuove (Magazzino e Prenotazioni), Account
e i residui delle pagine di Impostazioni. Per ogni punto: cosa abbiamo fatto e cosa cambia per voi. Gli errori hanno il
solito formato Problem Details con `code`.

Le modifiche sono nel codice del backend; su sb-dev arrivano con il prossimo rilascio. Vi avvisiamo quando c'è.

---

## 1. Cambi che rompono qualcosa: da fare subito

### 1.1 Niente più nome utente: si entra solo con l'email

Il committente ha deciso che il nome utente non esiste più: ogni account entra con la sua email, e l'email è unica fra
gli account non eliminati.

- **`POST /api/identity/auth/login`**: il campo `username` diventa **`email`**. Corpo:
  `{ "email": "...", "password": "...", "remember": false, "app": "hub" }`. Con il campo vecchio la risposta è 400
  `validation.failed` con `validation.required` su `email`.
- Il campo `username` **non c'è più** in `GET /api/identity/me`, nelle vecchie rotte `/api/identity/property-users`
  (risposte e richieste) e nella creazione del titolare di systemadmin.
- `user-combobox` di Gestione utenti: l'etichetta è nome e cognome oppure, se mancano, l'email.
- Errore tolto: `account.username_taken`.
- **Da fare**: il campo «Nome utente» sparisce dal popup Account, dalla maschera di accesso («Email») e dove altro lo
  mostrate. Le parti di `Account - Frontend requests.md` su «Email e nome utente» non servono più.

**Frontend**: fatto: l'accesso manda `email` (`LoginRequest`), il popup Account e Gestione utenti non hanno il
nome utente e il frontend non usa `account.username_taken`; `Account - Frontend requests.md` non ha richieste
aperte.

### 1.2 Email già usata: 409 anche dove prima non usciva

Ogni salvataggio che scrive l'email di un account (Gestione utenti, registrazione, systemadmin) risponde 409
`account.email_taken` se l'email è già di un altro account non eliminato, anche quando due salvataggi arrivano nello
stesso istante. È il codice che già gestite sotto il campo Email.

**Frontend**: fatto: il 409 `account.email_taken` va sotto il campo Email in Gestione utenti (aggiunta e modifica)
e nel popup Account. Registrazione e systemadmin il frontend non li ha.

---

## 2. Pagine nuove

### 2.1 Magazzino: `POST /api/catalog/inventory-items/warehouse-list`

Fatta come chiesta, con **due nomi diversi** per i campi della soglia, gli stessi di `inventory-items-list`:

| Nel documento | Nella risposta |
|---|---|
| `thresholdQuantity` | `lowStockThreshold` (int \| null) |
| `isThresholdWarningActive` | `lowStockAlertEnabled` (boolean) |

Quindi anche `sortField` accetta `lowStockThreshold` (non `thresholdQuantity`). Il resto è come nel documento:
`idArticle`, `name`, `totalQuantity`, `availableQuantity` (anche negativo), ricerca nel nome, ordine su tutte le pagine.

Da sapere: le **riserve senza cliente** e le **righe dei servizi** non impegnano articoli di magazzino; una prenotazione
online scaduta smette di contare quando passa il job delle scadenze (pochi minuti), non al secondo esatto.

**Frontend**: fatto: la pagina Magazzino legge `warehouse-list` con `lowStockThreshold` e `lowStockAlertEnabled`
(`WarehouseItem`) e ordina per nome, quantità totale e quantità disponibile.

### 2.2 Prenotazioni: `booking-list` ed `export-booking-list`

Fatte come chieste, con queste scelte:

- **Export**: `format` `xlsx` (predefinito), `csv` o `pdf`. Il PDF ha in testa stabilimento e data di stampa. Le
  intestazioni sono nella lingua di `Accept-Language`. Nome del file: `prenotazioni-<aaaa-mm-gg>.<ext>`.
- **Tetto**: al massimo **20.000 righe**; oltre, 422 **`booking.export_too_large`** con `args.max` (nuovo codice da
  tradurre: «Troppe prenotazioni da esportare: restringi il periodo o la ricerca (massimo {{max}})»).
- `spotLabels` non contiene mai stringhe vuote.
- `paymentStatus`: filtro, ordine e valore mostrato usano la stessa regola.
- **Ricerca** (vale anche per `reservation-list`, `trash-list` e `GET /api/booking/reservations`): senza
  `customers.read` trova solo per numero di prenotazione e postazione; con `customers.read` ma senza
  `customers.contacts` anche per nome, ma non per email e telefono. Così chi non vede un dato non lo può dedurre
  cercando. Con i ruoli di oggi non cambia niente per nessuno: chi vede la lista ha tutti e due i permessi.
- **`reservation-list` e `trash-list`**: `sortField` `customerName` senza `customers.read` risponde ora 403
  `auth.forbidden`, come `booking-list`.

**Frontend**: fatto: la pagina Prenotazioni usa `booking-list` ed `export-booking-list` («Esporta» `xlsx`,
«Stampa» `pdf`), mostra `booking.export_too_large` con `args.max` nelle 7 lingue e ordina tutte le colonne: Cognome e
nome solo con `customers.read`, Totale e Da incassare solo con `bookings.amounts`. In Database e nel Cestino la
colonna Cliente si ordina solo con `customers.read`.

---

## 3. Account

- **Cambio password di un account senza password** (solo accesso social): `POST /api/identity/me/password` risponde
  422 **`auth.reauthentication_required`**. Prima impostava la password senza nessuna conferma; per averne una si usa
  «Password dimenticata», che passa dalla casella email. Vale anche per l'area cliente del sito.
- **Link per reimpostare la password**: quando l'email di un account cambia (anche da Gestione utenti), i link già
  mandati non valgono più. Un link vecchio risponde 400 `auth.reset_token_invalid`.
- **Vecchia `PUT /api/identity/property-users/{id}`**: quando cambia l'email chiude le sessioni dell'utente, come
  `update-user`.
- Il nuovo `PUT /api/identity/me` e il resto del documento Account sono fatti: vedi
  `Account, Configurazione Mappa e Mappa - Risposte del backend.md`.

**Frontend**: fatto: «Reimposta password» del popup Account mostra il 422 `auth.reauthentication_required` come
messaggio del popup e il popup Account salva con `PUT /api/identity/me`; la vecchia
`PUT /api/identity/property-users/{id}` il frontend non la usa. «Password dimenticata» nel gestionale non c'è
ancora: `auth.reset_token_invalid` si gestirà con lei.

---

## 4. Impostazioni

| Pagina | Fatto | Per voi |
|---|---|---|
| Database | Ricerca senza il tetto dei 10.000 clienti; ricerca anche col nome attuale della postazione; oltre 300 id `validation.max_items` con `args.max` | Niente. Il tetto lo togliamo senza la sottoquery proposta: un modulo non legge le tabelle di un altro. Lo stesso codice esce ora da **tutte** le operazioni in blocco di Booking con tetto 300 (anche gruppi, riserve, pagamenti di gruppo) |
| Database, nomi vuoti | Su sb-dev le prenotazioni non avevano la copia dei nomi (il DB era stato caricato prima delle colonne): **riempite il 2026-12-14** | Niente |
| Gestione utenti | Stabilimento controllato prima dell'id in `get-selected-user`; registro a parità di data con le voci più recenti prima; utenti cancellati nel vecchio sistema ora arrivano eliminati | Niente |
| Gestione utenti, codici del registro | `booking.entrance_added` aggiunto (lo scrive «Segnala ingresso» quando crea l'ingresso). `cash.*` e `order.*`: nomi accettati, ma entrano in `GET /api/audit/action-codes` solo quando i loro moduli scriveranno quelle azioni, altrimenti comparirebbero nel filtro senza voci | Tenete i testi; i codici di cassa e ordini compariranno da soli |
| Tutte le tabelle | Le ricerche con «_», «%» e «\» trovano quei caratteri | Niente |
| Informazioni stabilimento, link dei file | In sviluppo ogni origine dei file ha il suo indirizzo `https://`; il backend non parte se a un'origine usata manca l'indirizzo, così un link `null` non può più succedere in silenzio | Niente |
| Informazioni stabilimento, servizi | Vedi 4.1 | |
| Listino | Il salvataggio toglie anche i prezzi intermedi di file e periodi eliminati; primo settore cambiato → `pricing.first_sector_changed`; lingue ripetute scritte con spazi → 400, mai 500 (anche negli altri form con le traduzioni) | Niente |
| Sconti e voucher | La duplicazione non dà mai errore per il codice; il 409 `pricing.discount_code_taken` ha sempre `args.code` | Niente |
| Settori e file | I settori abilitati di un articolo aggiuntivo non bloccano l'eliminazione della fila; la duplicazione dell'articolo funziona subito e la copia non si porta dietro la fila eliminata | Niente |
| Stagioni e periodi | Oltre 300 intervalli `validation.max_items` con `args.max` | Niente |
| Prenotazioni online | Limiti di una riga di opzioni eliminata non contano; limite di una fila eliminata letto con l'id vero; **`slug`** in `GET`/`PUT /api/catalog/online-settings` | Potete smettere di chiamare `GET /api/catalog/property-info`. `connect-stripe` arriva con il modulo Payment |
| Configura mappa | Ancora rimandata | |

**Frontend**, Database: niente da fare: Database e Prenotazioni con più di 300 prenotazioni scelte avvisano e non
chiamano l'API; gruppi, riserve e pagamenti di gruppo il frontend non li ha ancora.

**Frontend**, Gestione utenti, codici del registro: fatto: i testi di `booking.entrance_added`, `cash.*` e
`order.*` ci sono nelle 7 lingue; il filtro Azione del Log ha tutti i 151 codici operatore e sicurezza di
`AuditActionCodes`.

**Frontend**, Prenotazioni online: fatto: il codice dell'iframe prende `slug` da
`GET /api/catalog/online-settings` e `GET /api/catalog/property-info` non si chiama più; `connect-stripe` si
collegherà con il modulo Payment.

### 4.1 «Cibo vegano» e «Cibo senza glutine»

Il committente ha approvato la separazione:

- La voce «Cibo vegano - Cibo senza glutine» non c'è più; al suo posto **«Cibo vegano» e «Cibo senza glutine»**, nella
  stessa sezione, una dopo l'altra, con i nomi nelle 7 lingue. Un salvataggio che rimanda l'`idService` della voce
  vecchia risponde 404 `resource.not_found`.
- Gli stabilimenti che avevano la voce vecchia (46) si ritrovano **spuntate tutte e due** le voci nuove.
- La colonna `name` del catalogo resta in inglese, come per tutte le voci: è il nome di riserva quando manca una
  traduzione. Voi mostrate il nome tradotto, come oggi.
- **Domanda per voi**: il committente vuole avvisare i titolari con un suggerimento nell'**area novità**. Nel backend
  l'area novità oggi non ha contenuti, c'è solo l'interruttore `newsSectionEnabled`. Avete già un posto nel gestionale
  dove mostrare testi del genere, o va progettata?

**Frontend**: niente da fare per le due voci: Informazioni stabilimento mostra i nomi tradotti che manda il backend
e i mock hanno già «Cibo vegano» e «Cibo senza glutine».

**Frontend**, domanda sull'area novità: la risposta arriva dopo il confronto con il committente.
