# Sicurezza: modifiche del backend che riguardano il frontend

Il backend ha ricevuto una serie di correzioni di sicurezza. Qui c'è solo ciò che cambia per chi sviluppa il frontend:
nuovi errori, campi che possono arrivare vuoti, comportamenti visibili nell'interfaccia.

Gli errori hanno il solito formato Problem Details con `code` e, dove indicato, `args`.

---

## 1. Sessione e login

### 1.1 L'access token può smettere di valere prima della scadenza

Il backend rifiuta con **401 `auth.unauthenticated`** un access token ancora valido nei casi seguenti:

- all'utente è stato cambiato il ruolo o lo stabilimento;
- l'utente è stato cancellato;
- l'utente ha cambiato o reimpostato la password;
- è stato usato «disconnetti sessione» o «disconnetti tutto»;
- è stato riusato un refresh token già consumato (possibile furto);
- in impersonazione, l'utente che impersona non è più valido.

**Cosa deve fare il frontend:** su un 401 durante l'uso, una sola chiamata di refresh. Se il refresh riesce, si ripete
la richiesta con il token nuovo; se fallisce, si torna al login.

- Dopo un cambio di ruolo il refresh riesce e restituisce un token con il ruolo nuovo. **Vanno ricaricati i permessi**
  (`GET /api/identity/me`) e ricostruito il menu.
- Il logout normale di un dispositivo **non** tocca gli altri dispositivi.
- La connessione in tempo reale (`/hubs/property`) va riaperta con il token nuovo dopo il refresh.

### 1.2 Troppi tentativi di login: attesa crescente

Dopo alcune password sbagliate dallo stesso indirizzo, il login risponde **429 `auth.too_many_attempts`**:

- `args.retryAfterSeconds` contiene l'attesa in secondi, e c'è anche l'header `Retry-After`;
- l'attesa cresce a ogni errore successivo;
- durante l'attesa la password non viene nemmeno controllata: anche quella giusta riceve 429;
- con la password giusta, dopo l'attesa, il contatore riparte da zero.

Mostrare il messaggio con il tempo di attesa (es. «Riprova fra 40 secondi») e disabilitare il pulsante fino ad allora.
Lo stesso 429 può arrivare anche sul recupero password.

### 1.3 Secondo fattore (codice via email)

- **Systemadmin:** il login risponde **sempre** con la richiesta del secondo fattore (`twoFactorRequired` con il ticket
  `mfaToken`), anche se nessuno stabilimento ha il 2FA attivo. Il pannello di amministrazione deve gestire la schermata
  del codice.
- **Il ticket vale solo per la sua sfida.** Ogni nuovo login (anche ripetuto dall'utente) crea un ticket nuovo e rende
  inutile quello precedente: usare sempre l'ultimo `mfaToken` ricevuto, altrimenti si ottiene `auth.otp_invalid`.
- **Troppi codici sbagliati o troppe richieste di codice** in un'ora: **429 `auth.otp_locked`** (con
  `args.retryAfterSeconds` e `Retry-After`). L'account non può completare il secondo fattore per un periodo: va mostrato
  il messaggio con l'attesa.

### 1.4 Login social vietato a staff e systemadmin

Il login con Google, Apple o Facebook è ammesso solo per i clienti finali. Per un account dello staff o di piattaforma
risponde **403 `auth.social_login_not_allowed`**. Sull'hub e sul pannello di amministrazione i pulsanti social vanno
nascosti; nell'app cliente, se arriva questo errore, va mostrato il messaggio «accedi con email e password».

### 1.4 bis Login social dei clienti: account già esistenti

- **Facebook:** l'email che arriva da Facebook vale come **da verificare**. Se esiste già un account con quell'email, il
  login con Facebook risponde **409 `account.email_taken`**: va mostrato «esiste già un account con questa email, accedi
  con email e password». Un account nuovo creato con Facebook ha `emailVerified: false` e riceve il link di verifica
  (punto 1.7).
- **Google e Apple** su un account esistente con l'email **non verificata**: l'account passa a chi entra con Google o Apple.
  La password di prima viene tolta e le altre sessioni chiuse. In `GET /me` risulta `hasPassword: false`: se il cliente
  vuole anche una password, il profilo lo manda a «Password dimenticata».
- Chi aveva aperto quell'account con la password riceve **401** alla chiamata successiva e non riesce più a entrare
  (`auth.invalid_credentials`).

### 1.5 Impersonazione: operazioni vietate

Durante l'impersonazione rispondono **403 `auth.not_allowed_while_impersonating`**:

- gestione utenti (creare, modificare, cancellare, cambiare password o email di un utente);
- impostazioni di sicurezza dello stabilimento (2FA);
- accettazione dei contratti;
- cambio password e chiusura del proprio account (prima rispondevano `auth.forbidden`).

Conviene disabilitare queste azioni quando il token contiene il claim `act`, cioè quando `GET /me` indica
l'impersonazione.

### 1.6 Nome e cognome

Nome e cognome non possono contenere indirizzi web (`https://`, `www.`, domini come `sito.it`), `@`, `<` o `>`,
né caratteri di controllo. L'errore di campo è **`validation.person_name_invalid`** (400 `validation.failed`). Vale per
la registrazione, il profilo, gli utenti dello staff e il titolare.

### 1.7 Verifica dell'email del cliente finale (app cliente)

Chi si registra entra subito, ma la sua email risulta **da verificare**. Finché non la verifica, nell'area cliente
(`GET /api/booking/me/reservations`) compaiono solo le prenotazioni fatte con l'account, **non** quelle registrate al banco
degli stabilimenti con la stessa email. Dopo la verifica compaiono anche quelle.

- `GET /api/identity/me` ha il nuovo campo **`emailVerified`** (booleano). Con `false` va mostrato un avviso del tipo
  «Conferma la tua email per vedere tutte le tue prenotazioni», con il pulsante «Invia di nuovo».
- Alla registrazione il backend manda un'email con il link **`{app cliente}/verify-email?token=…`**, valido **48 ore**.
  Quella pagina dell'app cliente (da creare) legge `token` e chiama, anche senza login:
  `POST /api/identity/auth/email/verify` con `{ "token": "…" }`.
  - **204**: email verificata. Se l'utente è loggato, ricaricare `GET /me` e le prenotazioni.
  - **400 `auth.email_verification_invalid`**: link scaduto, già usato o sostituito da uno più recente. Proporre
    «Invia di nuovo» (serve il login).
- «Invia di nuovo»: `POST /api/identity/me/email-verification` (loggati, nessun corpo) → **204**. Ogni nuovo link rende
  inutili i precedenti. Oltre 5 invii l'ora: **429 `auth.too_many_attempts`** con `args.retryAfterSeconds`. Durante
  l'impersonazione: 403 `auth.not_allowed_while_impersonating`.
- Contano come verifica anche il **reset della password** (il link arriva alla stessa casella) e il **login con Google,
  Apple o Facebook** quando il provider garantisce l'email. Per questi utenti `emailVerified` è già `true`.
- Gli account arrivati dal vecchio sistema risultano già verificati.

---

## 2. Form pubblici e prenotazione online

### 2.1 Limite di richieste (429)

Tutti gli endpoint pubblici senza login rispondono **429 `auth.too_many_attempts`** (lo stesso codice del limite sul login) se lo stesso indirizzo IP supera il
limite di richieste. Riguarda vetrina, ricerca, scheda della struttura, preventivo, snapshot pubblici, lookups e
contatore del banner.

- **Prenotazione online:** al massimo 10 invii ogni 10 minuti per indirizzo IP e per stabilimento.
- **Endpoint pubblici:** al massimo 600 richieste al minuto per indirizzo IP.

Gestire il 429 con un messaggio generico («troppe richieste, riprova fra poco») e senza ripetere la chiamata in
automatico.

### 2.2 Codici sconto

Dopo troppi codici sconto inesistenti provati dallo stesso indirizzo, il preventivo con un codice risponde
**429 `pricing.discount_code_locked`** fino alla fine della finestra. Senza codice il preventivo continua a funzionare.
Un codice sbagliato continua a dare `pricing.discount_not_valid`.

### 2.3 Prenotazione online

- **La verifica anti-robot (`humanToken`) va mandata sempre**, anche quando il cliente ha fatto il login. Prima per il
  cliente loggato si poteva omettere. La sfida si chiede a `GET /api/security/human-challenge`.
- **Massimo di postazioni per prenotazione** (regola dello stabilimento): oltre il limite **422
  `booking.online_spots_limit`** con `args.max`. Conviene leggere il massimo dalle regole online dello stabilimento e
  impedire la selezione prima dell'invio.
- **Limite di prenotazioni per giorno:** `booking.online_daily_limit` (con `args.max` e `args.day`) ora vale anche per
  chi prenota senza account con la stessa email o lo stesso telefono, anche se scritti in forma diversa (spazi, `+39`,
  maiuscole, `nome+1@`).
- Il nome del cliente (`customer.fullName`) segue le stesse regole del punto 1.6: errore di campo
  **`validation.person_name_invalid`**.
- Una prenotazione fatta senza account crea sempre una scheda cliente nuova, con origine **`online_booking`**. Nella
  rubrica del gestionale compare questo nuovo valore di origine (serve la traduzione dell'etichetta).

---

## 3. Gestionale: permessi e dati visibili

### 3.1 Nuovi permessi in `GET /me`

| Permesso | Ruoli | Cosa abilita |
|---|---|---|
| `payments.refund` | superadmin, admin, user1, manager, cassa, cassa giornaliera | eliminare una prenotazione **con rimborso** o con annullo degli scontrini |
| `payments.void` | superadmin, admin, manager | annullare (stornare) un movimento di cassa |

- L'affiliato può ancora eliminare le sue prenotazioni, ma **senza rimborso**. Le caselle «rimborsa» e «annulla
  scontrini» vanno nascoste senza `payments.refund`; altrimenti la risposta è **403 `booking.refund_forbidden`** (sempre
  403, prima di ogni altro controllo sulla combinazione delle due opzioni).
- Il pulsante di annullo dei movimenti va mostrato solo con `payments.void`. La cassa e la cassa giornaliera non lo
  hanno più.

### 3.2 Nome e contatti del cliente possono essere `null`

Nome, email e telefono del cliente arrivano `null` a chi non ha i permessi per vederli:

| Dato | Serve | Non lo vedono |
|---|---|---|
| nome del cliente | `customers.read` | bagnino avanzato, affiliato |
| email e telefono | `customers.contacts` | bagnino, bagnino avanzato, cassa, cassa giornaliera, affiliato |

Vale per: dettaglio della prenotazione (`customer.fullName`, `email`, `phoneCountryCode`, `phone`), elenchi e tabelle
(`customerName`), mappa e planner, gruppi (`customerNames` può essere vuoto), sharing, orfani e relativo PDF.
L'interfaccia deve mostrare un segnaposto (es. «—») e non andare in errore.

### 3.3 Prenotazioni: nuovi errori

| Codice | Status | Quando |
|---|---|---|
| `booking.payment_forbidden` | 403 | creazione di una prenotazione con `paidWith` («pagato») senza `payments.record` |
| `booking.pricing_forbidden` | 403 | «Dividi conto» in modalità manuale senza `bookings.pricing` (user1, affiliato); cambiare solo il **tipo** di uno sconto o di un incremento, o l'etichetta dell'incremento, senza permesso prezzi |
| `booking.spot_not_allowed` | 403 | l'affiliato toglie da una prenotazione una riga su una postazione che non è sua |
| `booking.already_marked_paid` | 409 | due «Pagato» contemporanei: il secondo trova la spunta già messa |

### 3.4 Prezzo a mano dei servizi senza permesso prezzi

Per chi non ha `bookings.pricing` (user1, affiliato), salvando una prenotazione con un servizio che ha già un prezzo a
mano, il servizio va rimandato con il nuovo campo **`lineId`** (l'`id` della riga presa da `services[]` del dettaglio
più recente). La riga deve restare uguale in servizio, variante, giorno, quantità e importo. Senza `lineId`, o con la
riga cambiata, la risposta è **403 `booking.pricing_forbidden`**. Gli `id` delle righe cambiano a ogni salvataggio:
usare sempre il dettaglio appena ricevuto.

### 3.5 Affiliato: solo le sue postazioni

Per un utente con postazioni assegnate:

- prenotazioni senza postazioni create da altri: **404** (anche nella sincronizzazione);
- gruppi: vede solo quelli con almeno una sua prenotazione, e dentro solo le sue; rinominare o eliminare un gruppo
  richiede di vederne tutte le prenotazioni;
- crediti sharing di un cliente senza sue prenotazioni: **404 `booking.customer_not_found`**;
- togliere una riserva su una postazione non sua: **404 `booking.hold_not_found`**;
- movimenti di una prenotazione che non vede (`GET /api/payment/reservations/{id}/entries`): **404
  `payment.reservation_not_found`**.

---

## 4. Movimenti di cassa: annullo con storno

`DELETE /api/payment/entries/{id}`:

- richiede **`payments.void`** (prima bastava `payments.record`);
- **non cancella più** il movimento: crea un movimento di storno con verso opposto. La lista dei movimenti mostra
  entrambi, collegati dai nuovi campi **`reversesEntryId`** (sullo storno) e **`reversedByEntryId`** (sull'originale).
  L'interfaccia deve mostrarli come coppia (es. originale barrato e storno sotto) e non permettere un secondo annullo;
- **409 `payment.entry_already_voided`** se il movimento è già stornato;
- **409 `payment.refund_not_voidable`** se si tenta di annullare un rimborso;
- **409 `payment.entry_not_voidable`** per storni, movimenti non manuali o senza prenotazione.

La spunta «Pagato» della prenotazione si toglie da sola quando l'incassato cala (storno, rimborso, conto diviso).

---

## 5. Catalogo: snapshot e scheda dello stabilimento

### 5.1 Snapshot riservati

- `GET /api/catalog/snapshots/agreement_catalog` risponde **403 `auth.forbidden`** a chi non ha `agreements.manage`
  (oggi solo superadmin, admin e manager). Gli altri ruoli non devono chiederlo.
- `property_management_config`: per chi non ha `revenue.manage` il campo `data.revenue` **manca**. Il frontend deve
  gestirne l'assenza. L'ETag è diverso fra la versione completa e quella filtrata: nessun problema di cache.

### 5.2 Sito e social dello stabilimento

Website, Facebook e Instagram accettano solo indirizzi web:

- `https://…` e `http://…` sono accettati così come sono;
- un indirizzo senza schema (`www.sito.it`, `facebook.com/pagina`) è accettato e **salvato con `https://` davanti**: il
  valore restituito dopo il salvataggio può essere diverso da quello inviato;
- qualunque altro schema (`javascript:`, `data:`, `mailto:`…) dà errore di campo **`invalid`** (400
  `validation.failed`).

Nel rendere questi link usare comunque solo `href` http/https (difesa in profondità).
