# Account, Configurazione Mappa e Mappa: risposte del backend

Le risposte ai tre documenti `Account - Frontend requests.md`, `Configurazione Mappa - Frontend requests.md` e
`Mappa - Frontend requests.md`. Per ogni pagina: cosa è fatto come chiesto, cosa è diverso e cosa dovete fare voi. Gli
errori hanno il solito formato Problem Details con `code`.

Le modifiche sono nel codice del backend; su sb-dev arrivano con il prossimo rilascio. Per il nome utente tolto e il
login con `email` vedi `Richieste del 2026-12-14 - Risposte del backend.md`, sezione 1.

Due regole valgono per tutte e tre le pagine:

- **Senza `If-Match` la risposta è 428 `resource.precondition_required`**, non 409. Il 409 `resource.version_conflict`
  resta per la versione superata.
- **Il giorno di «oggi» è quello dello stabilimento**, non quello dell'header `X-Time-Zone`.

**Frontend**: fatto: i salvataggi di queste pagine (`PUT /api/identity/me` e `PUT /api/catalog/map/spots/{id}`) mandano
sempre `If-Match`, e il 428 mostra il suo messaggio come gli altri errori, non come conflitto. Per il giorno di «oggi»
niente da fare: la Mappa manda sempre il giorno mostrato in `date`.

---

## 1. Account

### `GET /api/identity/me`

Tutti i campi di prima, più:

| Campo | Tipo | Note |
|---|---|---|
| `emailIsContact`, `phoneIsContact` | boolean | Gli stessi valori di Gestione utenti |
| `dateBarShown` | boolean | Predefinito `true` |
| `futureOccupationDateHidden` | boolean | Predefinito `false` |
| `accountTwoFactorEnabled` | boolean | La 2FA scelta dall'utente per sé |
| `version` | string | Anche nell'header `ETag` |
| `subscription.licensePlanLabel` | string | Nella lingua di `Accept-Language` |

- `phoneCountryCode` arriva **senza `+`** (per esempio `"39"`), ed è `null` se non c'è il cellulare. Nel `PUT` va
  mandato senza `+` (con il `+` è accettato lo stesso).
- `version` cambia solo per i campi che il popup salva: non per lingua, ruolo, password o accessi. È diversa dalla
  versione di `get-selected-user` di Gestione utenti.

**Frontend**: fatto: il popup Account legge i campi nuovi (`Me`, `entities/account/me.ts`) e nel `PUT` rimanda il
prefisso senza `+` e la `version` letta in `If-Match`.

### `PUT /api/identity/me`

Come nel vostro documento, tranne:

- **In una sessione di impersonificazione** la risposta è 403 `auth.not_allowed_while_impersonating`, prima di ogni
  altro controllo: disabilitate «Salva» in impersonificazione. Le preferenze dell'utente le cambia l'utente.
- **Niente `username`** nel corpo.
- **Nuovo token dopo un cambio di email o di 2FA.** Le altre sessioni si chiudono e anche l'access token del
  dispositivo che ha salvato smette di valere, perché la revoca vale per tutto l'account. Per questo il 200 ha in più
  **`session: { accessToken, expiresIn, user }`** e un nuovo cookie del refresh: usate subito il nuovo `accessToken`.
  Senza cambio di email o 2FA `session` non c'è.
- **Ordine dei controlli**:
  1. 403 dell'impersonificazione;
  2. 400 dei campi;
  3. 428 e poi 409 `resource.version_conflict`;
  4. solo se serve la password: 429 `auth.too_many_attempts` (con l'header `Retry-After`), poi 422
     `auth.reauthentication_required` o `auth.current_password_incorrect`;
  5. 409 `account.email_taken`;
  6. solo se cambia l'email: il codice. Nel primo passo 429 per troppi invii, altrimenti 202; nel secondo passo 422
     `auth.otp_invalid`.
- **Limiti**: 5 tentativi sbagliati della password attuale, poi attese crescenti. Il conto è uno solo per `PUT /me`,
  `POST /me/password` e `DELETE /me`, separato da quello dell'accesso. Al massimo 5 codici per la nuova email in un'ora.
  Il tentativo che fa scattare l'attesa risponde ancora 422; dal successivo, finché l'attesa dura, 429.
- `phoneIsContact` vero senza `phone`: 400 con `validation.invalid` su `phoneIsContact`.
- Per gli account cliente le caselle «Abilita», i suoni, la mappa, le novità e la 2FA si ignorano.

**Frontend**: fatti il corpo senza `username` (`UpdateMeRequest`), il nuovo access token di `session` usato subito
(`AuthBehaviour.renewWith`), gli errori di password, tentativi e codice dell'email, e il cellulare obbligatorio quando
la sua casella «Abilita» è accesa (`invalidate.account.contact_phone_required`). Da fare, insieme
all'impersonificazione, che il frontend non ha ancora: «Salva» spento in impersonificazione. Oggi il 403
`auth.not_allowed_while_impersonating` compare tradotto sopra i bottoni.

### Email nuove

Il codice al nuovo indirizzo, l'avviso al vecchio indirizzo, l'avviso della 2FA spenta e l'avviso del cambio password.
**Per ora i testi sono in italiano e in inglese**: un account in un'altra lingua le riceve in inglese. Le altre lingue
arriveranno con il modulo delle notifiche. Un avviso che non parte non cambia la risposta, che resta 200; il codice per
la nuova email invece deve partire, altrimenti la risposta è un errore e l'utente riprova.

### 2FA dell'account: prima gestite il secondo passaggio del login

La 2FA per singolo account è facoltativa e vale insieme a quella dello stabilimento: basta una delle due. Chi la accende
deve passare da `POST /api/identity/auth/login/verify-otp`, con il codice, ogni volta che entra (e può ricevere 429
`auth.otp_locked`). **Mostrate l'interruttore solo dopo aver gestito quel passaggio nel login**: altrimenti chi lo
accende resta fuori dal gestionale.

**Frontend**: fatto così: l'interruttore «Autenticazione a due fattori» c'è, ma si può solo spegnere: letto spento è
disabilitato (`account-popup.ts`). Si potrà accendere quando il login gestirà
`POST /api/identity/auth/login/verify-otp`, che il frontend non chiama ancora. Resta visibile e spento per scelta,
così si vede che è da riprendere; nessuno lo può accendere finché il login non gestisce il codice.

### `POST /api/identity/me/password` e `DELETE /api/identity/me`

- Stesso contatore dei tentativi del `PUT` (429 `auth.too_many_attempts`).
- Dopo il cambio della password arriva l'avviso via email.
- Un account senza password (solo accesso social) riceve 422 `auth.reauthentication_required`.
- **Regole della password**: il backend segue NIST 800-63B (da 8 a 128 caratteri, non troppo comune) e non impone
  maiuscole, minuscole e numeri. Se il popup li impone, una password creata da Gestione utenti o dal reset può essere
  rifiutata dal popup anche se è valida. Vi consigliamo di togliere quel controllo.

**Frontend**: fatto: la nuova password chiede solo da 8 a 128 caratteri, come Gestione utenti (`PASSWORD_MIN_LENGTH` e
`PASSWORD_MAX_LENGTH`); una password troppo comune la rifiuta il backend, con `validation.password_too_common` sotto
Nuova password.

### Registro

Voci nuove, categoria Security: `identity.email_code_requested`, `identity.email_code_failed`, `identity.email_changed`,
`identity.two_factor_enabled`, `identity.two_factor_disabled`, `identity.current_password_failed`,
`identity.current_password_locked`. Mai password né codici. Le restituisce `GET /api/audit/action-codes`.

**Frontend**: fatto: le sette voci hanno il loro testo nelle 7 lingue, nella schermata Log di Gestione utenti
(`management.settings.user_management.logs.actions.identity.*`).

---

## 2. Configurazione Mappa

### Fatto come chiesto

- **`GET /api/catalog/inventory-articles`**: ogni articolo ha `isArea`; è vero per `ticket`, `sunbed_area`,
  `umbrella_area`, `parking_area` e `cabin_area`.
- **Il Ticket è un'area**: vuole `areaSeatCount` come le altre aree. Prenotare un Ticket vuol dire prenotare dei posti:
  il pannello della prenotazione deve mandare i posti come per le altre aree.
- **Area senza massimo**: `areaSeatCount` `null` è ammesso per le aree e vuol dire «nessun limite». Nella `PUT`, che
  manda il modello completo, `null` su un'area **toglie** il massimo.
- **`MapSpotDto`** ha `isArea` e `version`.
- **`PUT /api/catalog/map/spots/{id}`** cambia anche `spotType` ed elemento spiaggia, con `If-Match` (428 / 409) ed
  `ETag`. Gli spostamenti (`placements`) non cambiano la versione.
  - Tipo diverso con prenotazioni da oggi in poi (contano anche quelle nel cestino e le riserve manuali): 409
    `map.spot_booked`.
  - Ordine degli errori: 428, poi stabilimento (403/404), poi 400, poi 404 della postazione, poi 409 della versione,
    poi gli altri.

**Frontend**: fatti le aree, Ticket compreso, riconosciute da `isArea` di articoli e postazioni; «Max» facoltativo
(vuoto manda `null`); `PUT /api/catalog/map/spots/{id}` con tutto il modello e la `version` della postazione in
`If-Match`; il 409 `map.spot_booked` in `app-alert-popup`. Da fare i posti del Ticket nella nuova prenotazione dal
gestionale, che non c'è ancora; il dettaglio della prenotazione rimanda già `seats` per ogni riga con `isArea` vero.

### Diverso dal documento

- **Max di un'area sotto i posti già prenotati**: avviso con forzatura, come per il magazzino. La `PUT` risponde 409
  **`map.area_overbooked`** con `args { day, seats }`, il giorno futuro con più posti prenotati e quanti sono. Se
  l'utente conferma, rimandate la stessa richiesta con **`?force=true`**: il salvataggio passa e le prenotazioni restano
  come sono. Il committente ha scelto così.
- **Elementi spiaggia su più caselle**: il committente ha scelto di tenere l'elemento **unico che copre il rettangolo**
  (per esempio un bar 2×2 è un solo bar grande), non ripetuto in ogni casella. La sezione 5 del documento non si fa:
  la creazione resta quella di oggi.
- **Codici degli elementi spiaggia**: `code` c'è in `GET /api/catalog/map` (`beachElements`) e in
  `GET /api/catalog/map/beach-elements`, con i codici del vostro documento: `walkway_1`, `walkway_2`, `walkway_3`,
  `lawn`, `shower`, `lifeguard`, `plant`, `bar`, `entrance`, `tower`. Gli elementi aggiunti dal systemadmin hanno `code`
  `null`.
- **Icone degli elementi spiaggia: domanda per voi.** Le icone servono anche al sito pubblico e all'app, che non hanno
  le vostre: le vogliamo caricare anche nel backend, così `iconUrl` è pieno per tutti. Ci mandate i file, compresi
  Bar, Ingresso e Torretta? E questo riapre le API 1-3 di `impostazioni/Configura mappa`, che avevamo rinviato?

**Frontend**: fatti l'avviso «Area già prenotata» per il 409 `map.area_overbooked`, che con la conferma rimanda la
stessa richiesta con `force=true`; un solo elemento spiaggia sul rettangolo delle caselle scelte (il pannello controlla
che sia un rettangolo prima di chiamare); le icone del frontend scelte dal `code` (`beachElementIconOf`). Alla domanda
sulle icone: sì, i 10 PNG, compresi Bar, Ingresso e Torretta, sono in
`shared documentation/Modifiche per il backend/Icone elementi spiaggia/` (sezione 1 di
`Configurazione Mappa - Frontend requests.md`). E sì, le API 1-3 di
`impostazioni/Configura mappa - Frontend requests.md`, con il controllo di versione della sezione 4, si possono fare
ora: nomi e immagini di sfondi e icone sono definitivi, in `shared documentation/Modifiche per il backend/Icone mappa/`
(87 file).

---

## 3. Mappa

### `GET /api/booking/map?date=&to=`

- `to` è facoltativo: senza, un giorno solo. Al massimo **62 giorni**, come il planner. Con `to` prima di `date` o
  oltre 62 giorni: 422 `validation.out_of_range` con `args.maxDays`.
- Risposta `{ date, to, occupants, released, freeSpots }`.
- In ogni `occupants`: **`from`** e **`to`** (date della riga o della riserva) e **`channel`** (`customer` o
  `manager`; `null` per le riserve).
- Su un intervallo: `isFirstDay` e `isLastDay` sono veri se `from` o `to` cadono nei giorni chiesti; **`enteredToday`
  vuol dire «ingresso in almeno uno dei giorni chiesti»**. Con un giorno solo è come oggi.
- `released[]` ha anche `date`.
- **`freeSpots: [{ spotId, nextOccupiedDate }]`**, nuovo: le postazioni libere nei giorni chiesti (non aree, prenotabili,
  senza righe di prenotazione; una postazione con solo una riserva conta come libera), con il primo giorno **dopo
  `to`** in cui una prenotazione la occupa, oppure `null`. È il dato per «Nascondi data in cui una postazione libera
  sarà occupata in futuro». Non tiene conto di mattina e pomeriggio.

**Frontend**: fatto: la pagina usa `from`, `to` e `channel` di `occupants` (date del riquadro e prenotazioni online) e
manda solo `date`, un giorno. Fatto anche `freeSpots`: la Mappa scrive `nextOccupiedDate` sotto ogni postazione libera,
e «Nascondi data in cui una postazione libera sarà occupata in futuro» del popup Account lo toglie.

### `GET /api/booking/map/reservations?date=&to=` (nuova)

Il dettaglio breve di tutte le prenotazioni dei giorni chiesti, in una chiamata **separata** dalla mappa, da fare in
parallelo. La mappa resta leggera, e la rileggete a ogni evento in tempo reale. Stessi limiti di giorni e stesso
permesso (`bookings.read`).

Ogni voce:
- `id`;
- `customer { id, fullName }`, con il nome solo per chi ha il permesso;
- `paymentStatus`;
- `amounts { total, deposit, balanceDue }`, solo con `bookings.amounts`;
- `note`, `noteUpdatedAt`, `noteUpdatedByName`;
- `customerTags`;
- `lines[]`;
- `services[]`;
- `group`.

Sono gli stessi valori del dettaglio completo `GET /api/booking/reservations/{id}`.

- **`agreementPartnerName` di una convenzione eliminata è `null`**, come nella pagina Database. Se vi serve il nome
  storico ditecelo: lo cambiamo per tutte e due le pagine insieme.
- **Note salvate sul dispositivo**: le note possono contenere dati delicati (per esempio di salute). Il committente
  accetta che bagnino e affiliato le vedano, a condizione che il gestionale cancelli i dati salvati sul dispositivo
  all'uscita e comunque dopo pochi giorni. Confermateci che lo fate.

**Frontend**: fatto: il dettaglio breve si legge in parallelo con la mappa (`BookingMapService.day`); gli eventi in
tempo reale il frontend non li ha ancora. Il nome storico della convenzione eliminata ci serve: è chiesto nella sezione
1 di `Mappa - Frontend requests.md`. Finché manca, il pannello mostra «Convenzione eliminata».

**Frontend**: confermato per quello che il gestionale fa oggi: non salva sul dispositivo nessun dato delle prenotazioni.
Le risposte dell'API non entrano nella cache HTTP del browser (`noStoreInterceptor`, con `withFetch()`), il service
worker conserva solo codice, immagini, font e traduzioni (`ngsw-config.json`, senza `dataGroups`), e `localStorage` e
`sessionStorage` tengono solo la lingua, i segni della sessione e lo `state` di Stripe: le note restano nella memoria
della pagina finché è aperta. La Mappa senza rete è solo pianificata (oggi e domani, cancellati all'uscita). L'header
`Cache-Control: no-store` nelle risposte dell'API è chiesto nella sezione 2 di `Mappa - Frontend requests.md`.

### `noteUpdatedByName`

In `ReservationDto` (e quindi nel dettaglio breve), dopo `noteUpdatedBy`:
- per una nota scritta dallo staff, il nome dell'operatore;
- per una nota scritta dal cliente in una prenotazione online, il nome dalla scheda del cliente, filtrato per
  permesso come il resto;
- in ogni altro caso `null`, e **mai l'email del cliente**.

**Frontend**: fatto: sotto le note il pannello della prenotazione mostra «Ultima modifica» con `noteUpdatedAt` e
`noteUpdatedByName`.

### Da allineare

- Il «pallino rosso» di primo giorno senza check-in: la specifica dice `isFirstDay && !isCheckedIn`, il gestionale usa
  solo `!isCheckedIn`.

**Frontend**: fatto: il pallino rosso c'è solo con `isFirstDay` vero e `isCheckedIn` falso (`awaitsCheckIn` in
`views/beachmap/beachmap.ts`), nei riquadri e con le prenotazioni nascoste.
