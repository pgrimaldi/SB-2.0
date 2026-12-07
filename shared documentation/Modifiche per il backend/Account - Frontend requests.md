# Account - Frontend requests

Le modifiche che il backend deve fare perché il popup **Account** del gestionale funzioni come lo vuole il frontend. Il
documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con risposta, regole ed
errori attesi.

Il popup si apre dall'ultima icona dell'header del gestionale (l'iniziale dell'utente), su ogni pagina. Mostra i dati
dell'utente collegato e le sue impostazioni:
- Nome utente, Email e Cellulare, con la casella "Abilita" accanto a Email e Cellulare;
- Licenza e Mesi rimanenti alla scadenza, solo da leggere;
- gli interruttori degli avvisi sonori (quattro), della mappa ("Visualizza barra delle date", "Nascondi data in cui una
  postazione libera sarà occupata in futuro"), dell'autenticazione a due fattori e della sezione news.

Il frontend legge `GET /api/identity/me` una volta, appena si apre la sessione, e tiene la risposta in memoria: il popup
prende i dati da lì, senza altre chiamate. Per questo **tutti i dati del popup devono arrivare con `GET /api/identity/me`**.
Le sezioni 1-5 chiedono i dati che mancano nella lettura; la sezione 6 chiede che "Salva" salvi tutto il popup con una
sola API, `PUT /api/identity/me`.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/identity/me` | Due campi in più, `emailIsContact` e `phoneIsContact`: le caselle "Abilita" dell'account |
| 2 | GET | `/api/identity/me` | Due campi in più, `dateBarShown` e `futureOccupationDateHidden`: le impostazioni della mappa dell'account |
| 3 | GET | `/api/identity/me` | Un campo in più, `accountTwoFactorEnabled`: la verifica in due passaggi del singolo account |
| 4 | GET | `/api/identity/me` | Un campo in più in `subscription`, `licensePlanLabel`: il nome del piano nella lingua della richiesta |
| 5 | GET | `/api/identity/me` | Un campo in più, `version`: la versione dei dati dell'account |
| 6 | PUT | `/api/identity/me` | Salva tutti i dati del popup tranne la password, con `If-Match` e la password attuale quando cambia l'email o si spegne la 2FA |

Nessuna rotta nuova. Le sezioni 1, 2 e 3 chiedono valori da salvare per ogni account, che oggi il backend non ha; le
sezioni 4 e 5 dati che il backend ha già o può calcolare; la sezione 6 allarga il corpo di un'API che c'è già.

## Scelte che l'agente chiede allo sviluppatore

- I nomi dei campi sono una proposta: se lo sviluppatore ne preferisce altri, l'agente glielo chiede prima di scrivere
  codice e il frontend si allinea. I valori e le regole delle sezioni sono fissi.
- Sezione 1: dove salvare le caselle "Abilita" è la stessa scelta di `impostazioni/Gestione utenti - Frontend
  requests.md`, sezione 2, "Caselle Abilita" (due colonne di `identity.access_users` oppure il modulo Notification). Se
  è già stata fatta, vale quella; altrimenti l'agente la chiede allo sviluppatore, una volta per tutti e due i documenti.
- Sezioni 2 e 3: dove salvare i valori (per esempio colonne di `identity.access_users`, come `news_section_enabled`) lo
  decide lo sviluppatore: l'agente glielo chiede prima di scrivere codice.
- Sezione 3: come la verifica dell'account si combina all'accesso con quella dello stabilimento lo decide lo
  sviluppatore, nei limiti della sezione: l'agente glielo chiede prima di scrivere codice.
- Sezione 5: come calcolare la versione lo decide lo sviluppatore, nei limiti della sezione: l'agente glielo chiede
  prima di scrivere codice.
- Sezione 6: oggi `PUT /api/identity/me` riceve solo quattro campi e svuota quelli `null`. Se altri client (per esempio
  l'area cliente del sito) la usano già, come farli funzionare ancora (per esempio campi nuovi che, se mancano, restano
  com'erano, e `If-Match` chiesto solo al gestionale) lo decide lo sviluppatore: l'agente glielo chiede prima di
  scrivere codice. Il gestionale manda sempre tutti i campi e `If-Match`.
- Sezione 6: se limitare i tentativi della password attuale (per esempio con la politica `RateLimitPolicies.Auth` degli
  accessi, con 429 `auth.too_many_attempts`, che il frontend mostra già) e se il salvataggio è permesso in una sessione
  di impersonificazione (oggi `ForbidWhenImpersonated` vieta cambio password ed eliminazione) lo decide lo
  sviluppatore: l'agente glielo chiede prima di scrivere codice.

## Come è oggi

- `GET /api/identity/me` (`Module.Identity/Endpoints/AccountEndpoints.cs:17`) chiama `MeService.GetAsync`
  (`Module.Identity/Application/Services/MeService.cs:72`) e risponde con `MeDto`
  (`Module.Identity/Application/Dtos/MeDtos.cs:11`). Vuole solo un token valido: senza, 401 `auth.unauthenticated`.
- `MeDto` ha già `email`, `username`, `firstName`, `lastName`, `phoneCountryCode`, `phone`, `language`, `permissions`,
  `notificationSounds` (i codici degli avvisi sonori attivi, `NotificationSoundScope`), `newsSectionEnabled` e
  `subscription` (`SubscriptionSummaryDto`, `MeDtos.cs:35`, `null` senza abbonamento), che il frontend usa così come
  sono.
- Le caselle "Abilita" non sono salvate: `StaffService` le manda solo nell'evento `StaffContactChannelsChanged`, che
  nessun modulo gestisce (vedi `impostazioni/Gestione utenti - Frontend requests.md`, sezione 2).
- Le impostazioni della mappa non esistono.
- `twoFactorEnabled` di `MeDto` è l'impostazione di tutto lo stabilimento (`PropertySecuritySettings.IsTwoFactorEnabled`,
  letta in `MeService.cs:80`), che si cambia con `PUT /api/identity/property-security-settings` e il permesso
  `security.manage`. All'accesso il secondo passaggio lo chiede solo quella (`AuthService.RequiresSecondFactorAsync`,
  `Module.Identity/Application/Services/AuthService.cs:224`). Un valore del singolo account non c'è.
- `subscription` ha solo il codice del piano (`licensePlanCode`, per esempio `premium`). I nomi tradotti ci sono già, in
  `LicensePlanTranslation.Label` (`LicensePlan.Translations`, `Module.Identity/Domain/Entities/LicensePlan.cs:15`); la
  lingua della richiesta il backend la legge con `IRequestLanguage` (`Shared/Localization/IRequestLanguage.cs:4`, header
  `Accept-Language`, che il frontend manda sempre).
- Nessuna versione: `identity.access_users` non ha un token di concorrenza (vedi anche
  `impostazioni/Gestione utenti - Frontend requests.md`, sezione 10).

## Risposta che ci serve

Tutti i campi di oggi **restano come sono**, con gli stessi valori; in più quelli segnati "Nuovo" nella tabella. Esempio
(dati inventati, con i campi di oggi accorciati):

```json
{
  "id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c",
  "email": "sara.conti@example.com",
  "username": "sara.conti",
  "firstName": "Sara",
  "lastName": "Conti",
  "phoneCountryCode": "39",
  "phone": "333 123 4567",
  "emailIsContact": true,
  "phoneIsContact": false,
  "language": "it",
  "permissions": ["catalog.read", "bookings.read"],
  "notificationSounds": ["management_booking", "online_booking"],
  "dateBarShown": true,
  "futureOccupationDateHidden": false,
  "newsSectionEnabled": true,
  "twoFactorEnabled": false,
  "accountTwoFactorEnabled": false,
  "subscription": {
    "licensePlanCode": "premium",
    "licensePlanLabel": "Premium",
    "status": "active",
    "startsAt": "2026-03-01T00:00:00Z",
    "endsAt": "2027-03-01T00:00:00Z",
    "monthsToExpiry": 2
  },
  "version": "6f1d0c2a9b3e"
}
```

| Campo | Tipo | Descrizione |
|---|---|---|
| `emailIsContact` | boolean | **Nuovo.** Casella "Abilita" accanto all'email (sezione 1) |
| `phoneIsContact` | boolean | **Nuovo.** Casella "Abilita" accanto al cellulare (sezione 1) |
| `dateBarShown` | boolean | **Nuovo.** "Visualizza barra delle date" (sezione 2) |
| `futureOccupationDateHidden` | boolean | **Nuovo.** "Nascondi data in cui una postazione libera sarà occupata in futuro" (sezione 2) |
| `accountTwoFactorEnabled` | boolean | **Nuovo.** Verifica in due passaggi del singolo account (sezione 3) |
| `subscription.licensePlanLabel` | string | **Nuovo.** Nome del piano nella lingua della richiesta (sezione 4) |
| `version` | string | **Nuovo.** Versione opaca dei dati dell'account (sezione 5) |

## 1. Caselle "Abilita": `emailIsContact` e `phoneIsContact`

### Cosa ci serve

- Sono le stesse caselle "Abilita" che `impostazioni/Gestione utenti - Frontend requests.md` (sezione 2) chiede di
  salvare per ogni account con `create-user` e `update-user`: **gli stessi valori salvati**, non una copia separata.
  `GET /api/identity/me` restituisce quelli dell'account del token, gli stessi che `get-selected-user` restituisce per
  quell'account.
- Mai `null`: `false` per un account che non le ha mai ricevute.

## 2. Impostazioni della mappa: `dateBarShown` e `futureOccupationDateHidden`

### Cosa ci serve

- Due valori salvati **per ogni account** (non per lo stabilimento): ogni utente sceglie per sé come vedere la Mappa.
- `dateBarShown`: "Visualizza barra delle date", la barra con i giorni sopra la mappa. Vale `true` per un account che
  non l'ha mai cambiato: la barra si vede.
- `futureOccupationDateHidden`: "Nascondi data in cui una postazione libera sarà occupata in futuro". Vale `false` per
  un account che non l'ha mai cambiato.
- Mai `null`.

## 3. Verifica in due passaggi dell'account: `accountTwoFactorEnabled`

### Cosa ci serve

- Un valore salvato **per ogni account**: l'utente decide la sua verifica in due passaggi. Vale `false` per un account
  che non l'ha mai cambiato; mai `null`.
- Con `accountTwoFactorEnabled` `true`, l'accesso di quell'account chiede il secondo passaggio, con la stessa risposta
  di oggi (`TwoFactorRequiredResponse`, poi `POST /api/identity/auth/login/verify-otp`).
- L'impostazione dello stabilimento resta com'è: `twoFactorEnabled` di `MeDto` non cambia significato, e con lo
  stabilimento che la chiede l'accesso chiede il secondo passaggio a tutti i suoi utenti, come oggi, qualunque sia
  `accountTwoFactorEnabled`.

## 4. Nome del piano: `subscription.licensePlanLabel`

### Cosa ci serve

- In `subscription` un campo in più, `licensePlanLabel`: `Label` della traduzione del piano (`LicensePlanTranslation`)
  nella lingua della richiesta (`IRequestLanguage`). Il frontend lo mostra così com'è accanto a "Licenza".
- Senza la traduzione in quella lingua, quella della lingua predefinita del backend; senza nemmeno quella, il codice del
  piano. Mai `null` quando c'è `subscription`.
- `subscription` resta `null` senza abbonamento, come oggi; gli altri suoi campi restano come sono.

## 5. Versione dei dati dell'account: `version`

### Cosa ci serve

- Il campo `version` (stringa opaca, mai `null`). Il frontend la tiene con il resto della lettura e la rimanda con
  "Salva" nell'header `If-Match` (sezione 6).
- Copre tutti i dati che `PUT /api/identity/me` scrive (sezione 6): `username`, `email`, `firstName`, `lastName`,
  `phoneCountryCode`, `phone`, `notificationSounds`, `newsSectionEnabled` e i campi nuovi delle sezioni 1, 2 e 3.
- Cambia ogni volta che cambia uno di quei dati, con qualunque API (per esempio `PUT /api/identity/me`,
  `PATCH /api/identity/me/preferences` o le API di Gestione utenti), e solo allora: non per la password, l'ultimo
  accesso o le sessioni.
- Può essere la stessa versione di `get-selected-user` (`impostazioni/Gestione utenti - Frontend requests.md`, sezione
  10) solo se copre anche questi dati: lo decide lo sviluppatore.

## 6. PUT `/api/identity/me`: tutto il popup con un salvataggio

### Cosa ci serve

"Salva" del popup chiama **solo questa API**, che salva in una volta tutti i dati del popup **tranne la password** (la
password resta `POST /api/identity/me/password`). Oggi `PUT /api/identity/me` (`AccountEndpoints.cs:20`,
`MeService.UpdateProfileAsync`) salva solo `firstName`, `lastName`, `phoneCountryCode` e `phone`
(`UpdateProfileRequest`, `MeDtos.cs:37`); avvisi sonori e sezione news si salvano con
`PATCH /api/identity/me/preferences`, nome utente, email, caselle "Abilita", impostazioni della mappa e 2FA dell'account
non si salvano con nessuna API. Rotta e metodo restano gli stessi.

### Richiesta

Header `If-Match: "<version>"` con la `version` letta (sezione 5). Corpo:

```json
{
  "username": "sara.conti",
  "email": "sara.conti@example.com",
  "firstName": "Sara",
  "lastName": "Conti",
  "phoneCountryCode": "39",
  "phone": "333 123 4567",
  "emailIsContact": true,
  "phoneIsContact": false,
  "notificationSounds": ["management_booking", "online_booking"],
  "dateBarShown": true,
  "futureOccupationDateHidden": false,
  "accountTwoFactorEnabled": false,
  "newsSectionEnabled": true,
  "currentPassword": null
}
```

| Campo | Tipo | Regole |
|---|---|---|
| `username` | string \| null | Facoltativo (`null` lo toglie); al massimo 100 caratteri, come `CreateStaffUserRequestValidator`; unico: già di un altro account, 409 `account.username_taken` (come `StaffService.UpdateAsync`) |
| `email` | string | Obbligatoria, con il formato di un indirizzo e al massimo 255 caratteri (`OptionalEmail`); unica: già di un altro account, 409 `account.email_taken` (come `StaffService.UpdateAsync`) |
| `firstName`, `lastName` | string \| null | Al massimo 100 caratteri, come oggi |
| `phoneCountryCode` | string \| null | `PhonePrefix`, come oggi |
| `phone` | string \| null | `PhoneNumber`, come oggi |
| `emailIsContact`, `phoneIsContact` | boolean | Sezione 1 |
| `notificationSounds` | string[] | Codici di `NotificationSoundScope`, come `UpdatePreferencesRequestValidator`; vuoto = nessun suono |
| `dateBarShown`, `futureOccupationDateHidden` | boolean | Sezione 2 |
| `accountTwoFactorEnabled` | boolean | Sezione 3 |
| `newsSectionEnabled` | boolean | Come oggi in `PATCH /api/identity/me/preferences` |
| `currentPassword` | string \| null | Solo quando serve la conferma (sotto); altrimenti `null`, e il backend non la guarda |

- Il frontend manda **sempre tutti i campi**: i valori letti con `GET /api/identity/me` e le modifiche dell'utente, mai
  solo i campi cambiati. I testi arrivano senza spazi ai lati; `username` e `phone` vuoti arrivano `null`.
- Il backend salva **tutto o niente**: con un errore non cambia nessun dato.
- Un campo con un valore non valido: 400 `validation.failed` con `errors[]`, un errore per campo con il nome del campo di
  questa tabella (per esempio `email` con `validation.email`, `username` con `validation.max_length` e `args.max`), come
  le altre API.

### Conferma con la password attuale

- `currentPassword` è obbligatoria quando **cambia l'email** (senza spazi ai lati è diversa da quella salvata) o quando
  **si spegne la 2FA dell'account** (`accountTwoFactorEnabled` passa da `true` a `false`). Così chi usa una sessione
  rubata non può mettere la sua email (e poi prendersi l'account con "password dimenticata") né togliere la verifica
  in due passaggi.
- Mancante o sbagliata: 422 `auth.current_password_incorrect`, come `MeService.ChangePasswordAsync` e
  `EnsureReauthenticatedAsync` (`MeService.cs:134` e `MeService.cs:210`), senza salvare niente. Un account senza password
  (solo accesso social): 422 `auth.reauthentication_required`.
- La password non finisce mai in log, registro o risposte.

### Versione

- Se `If-Match` non è la versione attuale (sezione 5), il backend non salva niente e risponde 409
  `resource.version_conflict`, senza `errors[]`; il frontend avvisa l'utente e rilegge `GET /api/identity/me`.
- Controllo e salvataggio sono una cosa sola: di due salvataggi nello stesso momento con lo stesso `If-Match` uno
  riesce e l'altro risponde 409 `resource.version_conflict`; mai i dati di tutti e due mescolati.
- Ordine dei controlli: 400 dei campi, poi 409 `resource.version_conflict`, poi 422 della password, poi 409
  `account.email_taken` e `account.username_taken`.

### Risposta

200 con lo stesso corpo di `GET /api/identity/me` (sezioni 1-5), già con i dati salvati e la nuova `version`, che va
anche nell'header `ETag: "<version>"`. Il frontend tiene questa risposta al posto della lettura precedente.

### Errori

| Stato | `code` | Quando | Cosa fa il frontend |
|---|---|---|---|
| 400 | `validation.failed` | Un campo non valido (`errors[]`) | L'errore sotto il suo campo |
| 401 | `auth.unauthenticated` | Senza token valido | Come per le altre API |
| 409 | `resource.version_conflict` | `If-Match` mancante o non attuale | Avviso, chiude il popup e rilegge `GET /api/identity/me` |
| 409 | `account.email_taken` | Email di un altro account | L'errore sotto l'email |
| 409 | `account.username_taken` | Nome utente di un altro account | L'errore sotto il nome utente |
| 422 | `auth.current_password_incorrect` | Password attuale mancante o sbagliata | L'errore sotto il campo della password |
| 422 | `auth.reauthentication_required` | Account senza password | L'errore sotto il campo della password |

## Cosa fa il frontend

- Legge `GET /api/identity/me` appena si apre la sessione (dopo l'accesso, o alla riapertura dell'app con la sessione
  ancora valida) e di nuovo quando cambia la lingua, per il nome del piano. Tiene la risposta solo in memoria. Da
  `permissions` prende i permessi, come oggi.
- Il popup prende tutto da quella lettura, senza altre chiamate:
  - Nome utente, Email e Cellulare da `username`, `email` e `phone`; le caselle "Abilita" da `emailIsContact` e
    `phoneIsContact`;
  - Licenza da `subscription.licensePlanLabel` e Mesi rimanenti alla scadenza da `subscription.monthsToExpiry`, vuoti
    senza `subscription`;
  - i quattro avvisi sonori da `notificationSounds` (acceso se il codice c'è: `management_booking`, `online_booking`,
    `management_service_booking`, `online_service_booking`);
  - gli interruttori della mappa da `dateBarShown` e `futureOccupationDateHidden`, l'autenticazione a due fattori da
    `accountTwoFactorEnabled`, la sezione news da `newsSectionEnabled`.
- Finché i campi nuovi mancano, le loro caselle e i loro interruttori restano spenti e la Licenza è vuota.
- Se la lettura è fallita, all'apertura il popup non si apre: compare il messaggio dell'errore con "Riprova" (senza per
  403 e 404), che rilegge `GET /api/identity/me`. Finché la lettura non riesce i campi restano in sola lettura.
- "Salva" è acceso quando la lettura è riuscita e i campi sono validi, e chiama `PUT /api/identity/me` (sezione 6) con
  tutto il modello letto, le modifiche dell'utente e la `version` letta in `If-Match`. Se l'email è cambiata o la 2FA
  dell'account si spegne, prima chiede la password attuale in un piccolo popup e la manda in `currentPassword`; la
  password non resta in memoria dopo la chiusura.
- Durante il salvataggio il bottone ha lo spinner e i campi sono in sola lettura. Se riesce tiene la risposta al posto
  della lettura e chiude il popup; con un errore fa quello che dice la tabella degli errori della sezione 6, gli altri
  errori sopra i bottoni.
- Con i mock "Salva" funziona già; con il backend vero, finché la sezione 6 non c'è, la risposta resta quella di oggi.
- La barra delle date della Mappa si vede solo con `dateBarShown` `true`, e anche quando il campo manca (come oggi con il
  backend vero). La data di occupazione futura non c'è ancora: `futureOccupationDateHidden` per ora compare solo nel
  popup.
- Il secondo passaggio dell'accesso il frontend non lo gestisce ancora (si farà più avanti): oggi un account che lo
  richiede non entra dal gestionale.

## Verifica

Con un token valido di un utente del pannello:

1. `GET /api/identity/me` risponde 200 con tutti i campi di oggi, con gli stessi valori di prima della modifica, e in
   più `emailIsContact`, `phoneIsContact`, `dateBarShown`, `futureOccupationDateHidden`, `accountTwoFactorEnabled`,
   `version` e, con l'abbonamento, `subscription.licensePlanLabel`.
2. Per un account mai modificato: `emailIsContact` e `phoneIsContact` `false`, `dateBarShown` `true`,
   `futureOccupationDateHidden` `false`, `accountTwoFactorEnabled` `false`.
3. Dopo un `update-user` di Gestione utenti che mette `emailIsContact` `true` a quell'account,
   `GET /api/identity/me` con il suo token ha `emailIsContact` `true`, come `get-selected-user`.
4. Con `accountTwoFactorEnabled` `true` l'accesso di quell'account risponde con `twoFactorRequired` `true`, anche con lo
   stabilimento che non la chiede; con lo stabilimento che la chiede la risponde a tutti, come oggi.
5. Con `Accept-Language: en` e un piano con la traduzione inglese, `licensePlanLabel` è il `Label` inglese; con una
   lingua senza traduzione, quello della lingua predefinita; senza abbonamento `subscription` è `null`.
6. Due letture senza modifiche in mezzo hanno la stessa `version`; dopo un `PATCH /api/identity/me/preferences` che
   cambia `newsSectionEnabled` la `version` è diversa; dopo un cambio di password o un nuovo accesso è la stessa.
7. Senza token valido la risposta è 401 `auth.unauthenticated`, come oggi.
8. `PUT /api/identity/me` con tutti i campi, l'`If-Match` letto e un nome utente nuovo risponde 200: la risposta e un
   `GET /api/identity/me` subito dopo hanno il nome utente nuovo, gli altri campi come mandati e una `version` nuova.
9. Lo stesso `PUT` con la `version` vecchia risponde 409 `resource.version_conflict` e non cambia niente; senza
   `If-Match` lo stesso.
10. Con un'email diversa e `currentPassword` `null` o sbagliata risponde 422 `auth.current_password_incorrect` e non
    cambia niente; con la password giusta risponde 200 con l'email nuova. Lo stesso spegnendo
    `accountTwoFactorEnabled`; accendendolo, o cambiando altri campi, la password non serve.
11. Con l'email o il nome utente di un altro account risponde 409 `account.email_taken` o `account.username_taken`;
    con un'email senza formato o un nome utente di 101 caratteri, 400 `validation.failed` con l'errore sul campo.
12. Dopo il `PUT`, `notificationSounds`, `newsSectionEnabled` e i campi delle sezioni 1, 2 e 3 hanno i valori mandati,
    gli stessi che `get-selected-user` di Gestione utenti mostra per `emailIsContact` e `phoneIsContact`.
