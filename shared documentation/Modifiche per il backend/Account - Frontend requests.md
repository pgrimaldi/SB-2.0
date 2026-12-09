# Account - Frontend requests

Le modifiche che il backend deve fare perché il popup **Account** del gestionale funzioni come lo vuole il frontend. Il
documento è pensato per chi le implementa (anche un agente): ogni sezione dice cosa cambiare, con risposta, regole ed
errori attesi.

Il popup si apre dall'ultima icona dell'header del gestionale (l'iniziale dell'utente), su ogni pagina. Mostra i dati
dell'utente collegato e le sue impostazioni:
- Nome utente, Email e Cellulare; sotto, in "Metodi di contatto", la casella "Abilita" del cellulare e quella dell'email;
- Licenza e Mesi rimanenti alla scadenza, solo da leggere;
- gli interruttori degli avvisi sonori (quattro), della mappa ("Visualizza barra delle date", "Nascondi data in cui una
  postazione libera sarà occupata in futuro"), dell'autenticazione a due fattori e della sezione news;
- il bottone "Reimposta password", che cambia la password dell'utente collegato.

Il frontend legge `GET /api/identity/me` una volta, appena si apre la sessione, e tiene la risposta in memoria: il popup
prende i dati da lì, senza altre chiamate. Per questo **tutti i dati del popup devono arrivare con `GET /api/identity/me`**.
Le sezioni 1-5 chiedono i dati che mancano nella lettura; la sezione 6 chiede che "Salva" salvi tutto il popup con una
sola API, `PUT /api/identity/me`; la sezione 7 chiede due controlli in più al cambio della password, `POST
/api/identity/me/password`.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | GET | `/api/identity/me` | Due campi in più, `emailIsContact` e `phoneIsContact`: le caselle "Abilita" dell'account |
| 2 | GET | `/api/identity/me` | Due campi in più, `dateBarShown` e `futureOccupationDateHidden`: le impostazioni della mappa dell'account |
| 3 | GET | `/api/identity/me` | Un campo in più, `accountTwoFactorEnabled`: la verifica in due passaggi del singolo account |
| 4 | GET | `/api/identity/me` | Un campo in più in `subscription`, `licensePlanLabel`: il nome del piano nella lingua della richiesta |
| 5 | GET | `/api/identity/me` | Un campo in più, `version`: la versione dei dati dell'account |
| 6 | PUT | `/api/identity/me` | Salva tutti i dati del popup tranne la password, con `If-Match`, la password attuale quando cambia l'email o il cellulare o si accende o si spegne la 2FA e, per una nuova email, il codice mandato al nuovo indirizzo |
| 7 | POST | `/api/identity/me/password` | "Reimposta password": i tentativi sbagliati della password attuale contati con quelli della sezione 6 e un avviso email dopo il cambio |

Nessuna rotta nuova. Le sezioni 1, 2 e 3 chiedono valori da salvare per ogni account, che oggi il backend non ha; le
sezioni 4 e 5 dati che il backend ha già o può calcolare; la sezione 6 allarga il corpo di un'API che c'è già; la sezione
7 aggiunge due controlli a un'API che c'è già, senza cambiarne corpo e risposta.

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
- Sezione 6: se il salvataggio è permesso in una sessione di impersonificazione (oggi `ForbidWhenImpersonated` vieta
  cambio password ed eliminazione) lo decide lo sviluppatore: l'agente glielo chiede prima di scrivere codice.
- Sezione 6: come contare i tentativi della password attuale (chiave, soglia, durata del blocco, con un conto separato
  da quello dell'accesso), come tenere il codice per la nuova email (per esempio un `AuthChallenge`) e il limite ai suoi
  invii, i testi delle email nuove, come chiudere le altre sessioni e come annullare i link per reimpostare la password
  lo decide lo sviluppatore, nei limiti della sezione: l'agente glielo chiede prima di scrivere codice.
- Sezione 6, "Email e nome utente": cosa fare degli account che nel database hanno già un nome utente uguale all'email
  di un altro lo decide lo sviluppatore, una volta per questo documento e per
  `impostazioni/Gestione utenti - Frontend requests.md` (sezione 2, "Email e nome utente"): l'agente glielo chiede prima
  di scrivere codice.
- Sezione 6, "Registro": i codici delle voci nuove sono una proposta. Li sceglie lo sviluppatore in
  `AuditActionCodes.Identity` (`Shared/Contracts/Audit/AuditActionCodes.cs`): l'agente glieli chiede prima di scrivere
  codice.
- Sezione 7: il conto dei tentativi è lo stesso della sezione 6 (chiave, soglia e durata si decidono una volta per tutte
  e due); il testo dell'avviso del cambio della password lo decide lo sviluppatore, nei limiti della sezione: l'agente
  glielo chiede prima di scrivere codice.
- Sezione 7: un account senza password (solo accesso social) oggi cambia la password senza nessuna conferma:
  `MeService.cs:132-134` controlla la password attuale solo se l'account ne ha una. Gli utenti creati da Gestione utenti
  una password l'hanno sempre (`create-user` la chiede). Se chiudere anche questo caso con 422
  `auth.reauthentication_required`, come nella sezione 6, lo decide lo sviluppatore, anche per l'area cliente del sito:
  l'agente glielo chiede prima di scrivere codice.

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
- `POST /api/identity/me/password` (`AccountEndpoints.cs:24`) chiama `MeService.ChangePasswordAsync`
  (`MeService.cs:126-146`) con `ChangePasswordRequest` (`currentPassword`, `newPassword`, `MeDtos.cs:40`). Controlla la
  password attuale (mancante o sbagliata: 422 `auth.current_password_incorrect`) e la nuova, da 8 a 128 caratteri e non
  troppo comune (`IdentityRules.NewPassword`, `Module.Identity/Application/Validators/IdentityRules.cs:16-21`); poi
  chiude tutte le sessioni dell'account (`RevokeAllAsync`) e ne apre una nuova per il dispositivo che l'ha chiesta, con
  la stessa durata ("Ricordami") di quella di prima, e risponde 200 come l'accesso: `AuthSessionResponse` con il nuovo
  cookie del refresh (`AuthEndpoints.cs:77-81`). In una sessione di impersonificazione risponde 403 `auth.forbidden`
  (`ForbidWhenImpersonated`, `MeService.cs:231-235`). Non conta i tentativi sbagliati della password attuale e non manda
  nessun avviso: `TransactionalEmailKind` non ha un'email per il cambio della password (`ITransactionalEmailSender.cs:3-20`).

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
| `emailIsContact` | boolean | **Nuovo.** Casella "Abilita" dell'email, in "Metodi di contatto" (sezione 1) |
| `phoneIsContact` | boolean | **Nuovo.** Casella "Abilita" del cellulare, in "Metodi di contatto" (sezione 1) |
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
- È **un'altra versione** da quella di `get-selected-user` (`impostazioni/Gestione utenti - Frontend requests.md`,
  sezione 10), anche se una parte dei dati è la stessa: ognuna cambia solo per i dati che scrive il suo popup. Quella di
  Gestione utenti non cambia per nome utente, nome e cognome, che invece qui ci sono; questa non cambia per il ruolo.
  Con una sola versione per tutte e due, un salvataggio del popup Account farebbe fallire per niente quello di un
  amministratore, e viceversa. Un dato che c'è in tutte e due (email, caselle "Abilita", prefisso, cellulare) le cambia
  tutte e due.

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
  "currentPassword": null,
  "emailCode": null
}
```

| Campo | Tipo | Regole |
|---|---|---|
| `username` | string \| null | Facoltativo (`null` lo toglie); al massimo 100 caratteri, come `CreateStaffUserRequestValidator`; unico: già di un altro account, come nome utente o come email, 409 `account.username_taken` (sotto, "Email e nome utente") |
| `email` | string | Obbligatoria, con il formato di un indirizzo e al massimo 255 caratteri (`OptionalEmail`); unica: già di un altro account, come email o come nome utente, 409 `account.email_taken` (sotto, "Email e nome utente") |
| `firstName`, `lastName` | string \| null | Al massimo 100 caratteri, come oggi |
| `phoneCountryCode` | string \| null | `PhonePrefix`, come oggi; il frontend lo manda `null` quando `phone` è `null`. Cambiare solo il prefisso non chiede la password (sotto) |
| `phone` | string \| null | `PhoneNumber`, come oggi |
| `emailIsContact`, `phoneIsContact` | boolean | Sezione 1 |
| `notificationSounds` | string[] | Codici di `NotificationSoundScope`, come `UpdatePreferencesRequestValidator`; vuoto = nessun suono |
| `dateBarShown`, `futureOccupationDateHidden` | boolean | Sezione 2 |
| `accountTwoFactorEnabled` | boolean | Sezione 3 |
| `newsSectionEnabled` | boolean | Come oggi in `PATCH /api/identity/me/preferences` |
| `currentPassword` | string \| null | Solo quando serve la conferma (sotto); altrimenti `null`, e il backend non la guarda. Al massimo 1024 caratteri, come `ChangePasswordRequestValidator` (`AccountValidators.cs:15`): oltre, 400 `validation.failed` con `validation.max_length` su `currentPassword` |
| `emailCode` | string \| null | Solo quando cambia l'email, nel secondo passo (sotto): solo cifre, come il `code` di `VerifyOtpRequestValidator` (`AuthValidators.cs:25`), altrimenti 400 `validation.failed` con `validation.invalid` su `emailCode`; altrimenti `null`, e il backend non lo guarda |

- Il frontend manda **sempre tutti i campi**: i valori letti con `GET /api/identity/me` e le modifiche dell'utente, mai
  solo i campi cambiati. I testi arrivano senza spazi ai lati; `username` e `phone` vuoti arrivano `null`.
- Il backend salva **tutto o niente**: con un errore non cambia nessun dato.
- Un campo con un valore non valido: 400 `validation.failed` con `errors[]`, un errore per campo con il nome del campo di
  questa tabella (per esempio `email` con `validation.email`, `username` con `validation.max_length` e `args.max`), come
  le altre API.

### Email e nome utente

L'accesso cerca quello che si scrive sia tra le email sia tra i nomi utente (`AccountRepository.FindForLoginAsync`,
`Module.Identity/Infrastructure/Repositories/AccountRepository.cs:23-33`) e, se lo trova in due account, fa entrare
quello con l'ultimo accesso più recente. L'unicità invece oggi si controlla una colonna alla volta (`EmailExistsAsync` e
`UsernameExistsAsync`, `AccountRepository.cs:54-64`): un utente può scegliersi come nome utente l'email di un altro, e
da quel momento chi scrive quell'email per entrare può finire sull'account sbagliato, e il suo proprietario non riesce
più a entrare.

- Nessun nome utente può essere uguale all'email di un altro account non eliminato, e nessuna email al nome utente di un
  altro, senza spazi ai lati e senza distinguere maiuscole, come `FindForLoginAsync`. Un nome utente che è già l'email
  di un altro: 409 `account.username_taken`; un'email che è già il nome utente di un altro: 409 `account.email_taken`.
  Sono i codici di oggi, che il frontend mostra sotto il loro campo.
- Vale per ogni API che scrive email o nome utente, non solo per questa: anche `create-user` e `update-user` di Gestione
  utenti (`impostazioni/Gestione utenti - Frontend requests.md`, sezione 2, "Email e nome utente"), `POST` e
  `PATCH /api/identity/property-users` e la registrazione dei clienti.
- Nello stesso account nome utente ed email possono essere uguali.

### Conferma con la password attuale

- `currentPassword` è obbligatoria quando **cambia l'email** (senza spazi ai lati e **senza distinguere maiuscole** è
  diversa da quella salvata, come `StaffService.UpdateAsync`, `StaffService.cs:96`: se cambiano solo le maiuscole non è
  un'email nuova, quindi niente password e niente codice, e resta l'email salvata), quando
  **cambia il cellulare** (`phone` senza spazi ai lati diverso da quello salvato, anche da vuoto a pieno o da pieno a
  vuoto; il prefisso da solo no: per esempio, a un cellulare salvato senza prefisso il frontend manda quello
  predefinito, `39`) o quando **cambia la 2FA dell'account** (`accountTwoFactorEnabled` diverso da quello salvato: si accende o si
  spegne). Così chi usa una sessione rubata non può mettere la sua email o il suo cellulare (e poi prendersi l'account
  con "password dimenticata") né accendere o togliere la verifica in due passaggi.
- Mancante o sbagliata: 422 `auth.current_password_incorrect`, come `MeService.ChangePasswordAsync` e
  `EnsureReauthenticatedAsync` (`MeService.cs:134` e `MeService.cs:210`), senza salvare niente. Un account senza password
  (solo accesso social): 422 `auth.reauthentication_required`.
- La password non finisce mai in log, registro o risposte.

### Limite ai tentativi della password attuale

- I tentativi con `currentPassword` sbagliata sono **contati per account**. Oggi nessuna conferma con la password
  attuale li conta (`MeService.cs:132-134` e `MeService.cs:205-210`), e le rotte di `/api/identity/me` non hanno nemmeno
  un limite per indirizzo IP: il limite di frequenza `RateLimitPolicies.Auth` c'è solo sulle rotte dell'accesso
  (`AuthEndpoints.cs:19`). Con una sessione rubata si potrebbero provare password all'infinito.
- Il conto è **separato da quello dell'accesso**, che usa la chiave `login:<quello che si scrive>`
  (`AuthService.LoginThrottleKey`, `AuthService.cs:69`). Il meccanismo può essere lo stesso (per esempio
  `ILoginThrottle`, `ISecurityServices.cs:64`, usato in `AuthService.cs:76-87` con la soglia `LockoutThreshold`), ma con
  un conto solo chi ha rubato una sessione potrebbe sbagliare apposta la password qui e bloccare l'accesso al
  proprietario.
- Raggiunta la soglia, finché il blocco dura il backend risponde 429 `auth.too_many_attempts`
  (`IdentityErrors.TooManyAttempts`) **senza controllare la password**, anche se è giusta, e non salva niente. Una
  password giusta prima della soglia azzera il conto, come `Reset` per l'accesso.

### Codice al nuovo indirizzo email

Quando l'email cambia la password giusta non basta: l'utente deve provare di leggere il nuovo indirizzo con un codice
mandato lì (OWASP Authentication Cheat Sheet, "Changing A User's Registered Email Address"). Il salvataggio diventa di
due passi, con la stessa API e lo stesso corpo.

- **Primo passo, `emailCode` `null`.** Se nessun altro controllo fallisce (ordine sotto), il backend **non salva
  niente**: annulla i codici di cambio email ancora aperti dell'account e ne crea uno nuovo, legato al nuovo indirizzo,
  con cifre, durata e tentativi come il codice del secondo passaggio dell'accesso. Per esempio come fa l'accesso
  (`AuthService.cs:231-243`): un `AuthChallenge` con lo scopo `AuthChallengePurpose.EmailChangeConfirmation`, che esiste
  già e nessuno usa (`AuthChallengePurpose.cs:11`), e `OtpDigits`, `OtpChallengeMinutes` e `OtpMaxAttempts`
  (`IdentityAuthOptions.cs:18-20`). Lo manda al **nuovo** indirizzo, nella lingua dell'account (sotto, "Le email
  nuove"): il codice e quanti minuti vale, nessun link. Risponde 202 con `expiresIn`, i secondi di validità del codice,
  come `TwoFactorRequiredResponse` dell'accesso:

  ```json
  {
    "emailCodeRequired": true,
    "expiresIn": 600
  }
  ```

- **Secondo passo, `emailCode` con il codice.** Stesso corpo e stesso `If-Match` del primo passo (il frontend rimanda
  tutto il modello e la password). Il backend rifà tutti i controlli; il codice vale solo se è quello di un codice
  aperto e usabile dell'account (`AuthChallenge.IsUsable`) legato allo **stesso** nuovo indirizzo del corpo, senza
  spazi ai lati e senza distinguere maiuscole. Se vale lo consuma e salva tutto: 200 come sotto. Sbagliato, scaduto,
  già usato, annullato o di un altro indirizzo: 422 `auth.otp_invalid`, senza salvare niente. Ogni codice sbagliato
  conta un tentativo (`AuthChallenge.RegisterFailedAttempt`): finiti i tentativi il codice non vale più, anche quello
  giusto. Il codice sbagliato è 422 e non 401, come invece risponde oggi `POST /api/identity/auth/login/verify-otp`
  (`AuthService.cs:135-147`): a ogni 401 il frontend rinnova il token e ripete la richiesta una volta, e lo stesso
  codice sbagliato conterebbe due tentativi. Per lo stesso motivo anche la password attuale sbagliata è 422.
- **Codice nuovo.** "Rimanda codice" del frontend rifà il primo passo: il codice di prima non vale più e ne arriva uno
  nuovo. Gli invii sono limitati per account, perché nessuno possa riempire di email un indirizzo altrui: oltre il
  limite 429 `auth.too_many_attempts`, senza mandare niente.
- Il codice non finisce mai in log, registro o risposte; nel registro va solo che è stato mandato, confermato o
  sbagliato (come `IdentityAudit.SecondFactorRequested` e `SecondFactorFailed`).
- Quando l'email non cambia, `emailCode` è `null` e il backend non lo guarda: il salvataggio è di un passo solo, come
  prima.

### Dopo un cambio dell'email o della 2FA

- **Avviso al vecchio indirizzo.** Quando l'email cambia, dopo il salvataggio (secondo passo, codice giusto) il backend
  manda all'indirizzo di prima un'email nella lingua dell'account (sotto, "Le email nuove"): l'email dell'account è
  cambiata, quando, il nuovo indirizzo in parte nascosto (per esempio `ma***@example.com`) e cosa fare se non è stato
  l'utente. Nessun link che cambi qualcosa.
- **Altre sessioni chiuse.** Quando cambia l'email o la 2FA dell'account, dopo il salvataggio il backend chiude tutte le
  altre sessioni dell'account (i loro refresh token), come fa il cambio password con `RevokeAllAsync`
  (`MeService.cs:140`), ma **non quella che ha salvato**: chi ha salvato resta dentro, gli altri dispositivi devono
  rifare l'accesso al prossimo refresh. La sessione che ha salvato si riconosce dal cookie del refresh che arriva con la
  richiesta: ha il path `/api/identity` (`RefreshCookie.cs:20`), quindi arriva anche a `PUT /api/identity/me`. È il modo
  in cui `GET /api/identity/me/sessions` segna la sessione corrente (`MeService.cs:148-157`): si tengono i refresh token
  della sua famiglia (`FamilyId`) e si chiudono gli altri. Senza il cookie si chiudono tutte.
- **Link per reimpostare la password annullati.** Quando l'email cambia, dopo il salvataggio il backend annulla i link
  per reimpostare la password ancora aperti dell'account, come fa già prima di mandarne uno nuovo
  (`AccountRecoveryService.cs:73-74`, `Invalidate` dei `AuthChallengePurpose.PasswordReset` aperti). Oggi restano validi
  fino a `PasswordResetMinutes`, 60 minuti (`IdentityAuthOptions.cs:21`), e `ResetPasswordAsync` non guarda a quale
  indirizzo erano stati mandati (`AccountRecoveryService.cs:96-101`): chi legge ancora la vecchia casella potrebbe
  cambiare la password e riprendersi l'account.
- **Avviso della 2FA spenta.** Quando la 2FA dell'account si spegne, dopo il salvataggio il backend manda all'indirizzo
  dell'account (a quello di prima, se nello stesso salvataggio cambia anche l'email) un'email nella lingua dell'account
  (sotto, "Le email nuove"): la verifica in due passaggi è stata spenta, quando e cosa fare se non è stato l'utente.
  Nessun link che cambi qualcosa. Accendendola non parte niente.

### Le email nuove

- Le email nuove di questo documento sono quattro: il codice al nuovo indirizzo, l'avviso al vecchio indirizzo e quello
  della 2FA spenta (questa sezione) e l'avviso del cambio della password (sezione 7). Per ognuna, per esempio, un nuovo
  `TransactionalEmailKind` (`Shared/Contracts/Notification/ITransactionalEmailSender.cs:3`), mandata come
  `AuthService.cs:243`.
- Ognuna ha il testo in tutte le lingue dell'app, `it`, `en`, `fr`, `es`, `de`, `zh` e `ar` (`AppLanguage`,
  `Shared/Localization/AppLanguage.cs:8-19`), e parte nella lingua dell'account. Oggi
  `SmtpTransactionalEmailSender.Render` ha i testi solo in italiano e in inglese
  (`Module.Notification/Infrastructure/ExternalApi/SmtpTransactionalEmailSender.cs:76`: ogni lingua diversa da `en`
  riceve l'italiano), e un tipo senza testo dà un'eccezione (`:109`), cioè un 500: ogni tipo nuovo va aggiunto lì con i
  suoi testi.
- Per gli avvisi un invio fallito (per esempio l'SMTP che non risponde) non annulla niente e **non cambia la risposta**,
  che resta 200: l'errore va solo nel log, senza il corpo dell'email, come per il benvenuto della registrazione
  (`RegistrationService.cs:102-115`). Oggi `SendMailAsync` (`SmtpTransactionalEmailSender.cs:70`) lancia l'eccezione, e
  chi lo chiama senza `try`, come `AuthService.cs:243`, risponde 500 anche se ha già salvato.

### Registro

- Oltre a quelle che il documento chiede già (il codice, sopra, e `IdentityAudit.PasswordChanged`, sezione 7), vanno nel
  registro, come `MeService.RecordAsync` (`MeService.cs:237-240`, categoria `Security`): l'email cambiata, la 2FA
  dell'account accesa o spenta, la password attuale sbagliata (qui e nella sezione 7) e il blocco per troppi tentativi,
  come `LoginFailed` e `LoginLocked` per l'accesso (`AuthService.cs:78` e `AuthService.cs:88`). Mai password né codici.
- I codici proposti, da confermare con lo sviluppatore: `identity.email_code_requested`, `identity.email_code_failed`,
  `identity.email_changed`, `identity.two_factor_enabled`, `identity.two_factor_disabled`,
  `identity.current_password_failed` e `identity.current_password_locked`. La schermata del registro mostra così come
  sono i codici che non conosce (`impostazioni/Gestione utenti - Frontend requests.md`, sezione 9): quando sono decisi,
  il frontend ne aggiunge i testi e li mette nel filtro.

### Versione

- Se `If-Match` non è la versione attuale (sezione 5), il backend non salva niente e risponde 409
  `resource.version_conflict`, senza `errors[]`; il frontend avvisa l'utente e rilegge `GET /api/identity/me`.
- `resource.version_conflict` è il codice comune chiesto anche dalle altre pagine, e oggi non c'è: `CommonErrorCodes`
  (`Shared/Contracts/Errors/CommonErrorCodes.cs:4-12`) non l'ha, e `booking.version_conflict`
  (`Module.Booking/Domain/BookingErrors.cs:55`) qui non va. Va aggiunto in `CommonErrorCodes`, una volta per tutte le
  pagine.
- Controllo e salvataggio sono una cosa sola: di due salvataggi nello stesso momento con lo stesso `If-Match` uno
  riesce e l'altro risponde 409 `resource.version_conflict`; mai i dati di tutti e due mescolati.
- Ordine dei controlli: 400 dei campi, poi 409 `resource.version_conflict`, poi (solo quando serve la password) 429
  `auth.too_many_attempts` e 422 della password, poi 409 `account.email_taken` e `account.username_taken`, poi (solo
  quando cambia l'email) il codice: 429 `auth.too_many_attempts` o 202 nel primo passo, 422 `auth.otp_invalid` nel
  secondo.

### Risposta

200 con lo stesso corpo di `GET /api/identity/me` (sezioni 1-5), già con i dati salvati e la nuova `version`, che va
anche nell'header `ETag: "<version>"`. Il frontend tiene questa risposta al posto della lettura precedente.

Quando cambia l'email e `emailCode` è `null`: 202 con `emailCodeRequired` ed `expiresIn` (sopra), senza `ETag`, con
niente salvato e la `version` di prima.

### Errori

| Stato | `code` | Quando | Cosa fa il frontend |
|---|---|---|---|
| 400 | `validation.failed` | Un campo non valido (`errors[]`) | L'errore sotto il suo campo |
| 401 | `auth.unauthenticated` | Senza token valido | Come per le altre API |
| 401 | `auth.session_expired` | L'account del token è stato cancellato nel frattempo (`CurrentAccount.GetAsync`, `CurrentAccount.cs:30`) | Come per le altre API |
| 409 | `resource.version_conflict` | `If-Match` mancante o non attuale | Avviso, chiude il popup e rilegge `GET /api/identity/me` |
| 409 | `account.email_taken` | Email già usata da un altro account, come email o come nome utente | L'errore sotto l'email |
| 409 | `account.username_taken` | Nome utente già usato da un altro account, come nome utente o come email | L'errore sotto il nome utente |
| 422 | `auth.current_password_incorrect` | Password attuale mancante o sbagliata | Chiude il popup della password e mostra "Credenziali non valide" in un popup d'errore; il popup Account resta aperto |
| 422 | `auth.reauthentication_required` | Account senza password | Chiude il popup della password e mostra il messaggio in un popup d'errore; il popup Account resta aperto |
| 422 | `auth.otp_invalid` | Codice del nuovo indirizzo sbagliato, scaduto, già usato o di un altro indirizzo | L'errore sotto il campo del codice; il popup del codice resta aperto |
| 429 | `auth.too_many_attempts` | Troppi tentativi sbagliati della password attuale o troppi codici chiesti | Dal popup della password: lo chiude e mostra il messaggio in un popup d'errore, il popup Account resta aperto. Dal popup del codice: l'errore sotto il campo del codice |

## 7. POST `/api/identity/me/password`: "Reimposta password"

### Cosa ci serve

"Reimposta password" del popup apre un piccolo popup con "Password attuale", "Nuova password" e "Ripeti nuova password"
e chiama questa API, che c'è già. Rotta, corpo, risposta, cookie e chiusura delle sessioni **restano come oggi**;
servono due cose in più, chieste da OWASP (Authentication Cheat Sheet, "Change Password Feature"; ASVS 5.0, 6.2.3 e
6.3.7): il limite ai tentativi della password attuale e un avviso dopo il cambio. Chi non ricorda la password attuale
esce e usa "Password dimenticata?" del login (`POST /api/identity/auth/password/forgot`), che non cambia.

### Richiesta

Come oggi, senza `If-Match`: la password non fa parte della versione (sezione 5).

```json
{
  "currentPassword": "<password attuale>",
  "newPassword": "<nuova password>"
}
```

| Campo | Tipo | Regole |
|---|---|---|
| `currentPassword` | string | Obbligatoria: mancante o sbagliata, 422 `auth.current_password_incorrect`; al massimo 1024 caratteri (`ChangePasswordRequestValidator`, `AccountValidators.cs:15`). Come oggi. Un account senza password (solo accesso social) oggi non la controlla (`MeService.cs:132-134`): vedi le scelte dello sviluppatore |
| `newPassword` | string | Da 8 a 128 caratteri, non troppo comune (`IdentityRules.NewPassword`). Come oggi. Maiuscola, minuscola e numero li controlla solo il frontend, come per la password di Gestione utenti |

Il frontend manda le due password così come sono scritte, senza togliere spazi.

### Limite ai tentativi della password attuale

- I tentativi con `currentPassword` sbagliata contano **nello stesso conto per account della sezione 6** ("Limite ai
  tentativi della password attuale"): chi usa una sessione rubata non deve poter provare password all'infinito, né
  raddoppiare i tentativi alternando le due API. Oggi `MeService.cs:132-134` non li conta.
- Raggiunta la soglia, finché il blocco dura il backend risponde 429 `auth.too_many_attempts`
  (`IdentityErrors.TooManyAttempts`) **senza controllare la password**, anche se è giusta, e non cambia niente. Una
  password giusta prima della soglia azzera il conto.

### Avviso dopo il cambio

- Dopo il cambio il backend manda all'indirizzo dell'account un'email nella lingua dell'account, con le regole della
  sezione 6, "Le email nuove" (i testi in tutte le lingue dell'app; un invio fallito non annulla il cambio e la risposta
  resta 200): la password è stata cambiata, quando, che le altre sessioni sono state chiuse e cosa fare se non è stato
  l'utente ("Password dimenticata?" dal login, l'assistenza). Mai la password e nessun link che cambi qualcosa.

### Cosa resta come oggi

- Il backend chiude tutte le sessioni dell'account e ne apre una nuova per il dispositivo che ha cambiato la password,
  con lo stesso "Ricordami", e risponde con il nuovo cookie del refresh. Il frontend tiene il nuovo access token; le
  altre schede dello stesso browser continuano con il cookie nuovo, gli altri dispositivi devono rifare l'accesso.
- La `version` di `GET /api/identity/me` non cambia (sezione 5): dopo il cambio della password "Salva" del popup
  Account funziona ancora con la versione letta prima.
- Ordine dei controlli: 403 dell'impersonificazione e 400 dei campi come oggi, poi 429 `auth.too_many_attempts`, poi
  422 `auth.current_password_incorrect`.
- La password non finisce mai in log, registro o risposte; nel registro resta `IdentityAudit.PasswordChanged`, come
  oggi, e la password attuale sbagliata e il blocco vanno nel registro come nella sezione 6 ("Registro").

### Risposta

200 come oggi, con lo stesso corpo di `POST /api/identity/auth/login` (`AuthSessionResponse`, `AuthDtos.cs:44`) e il
nuovo cookie del refresh (dati inventati):

```json
{
  "accessToken": "<nuovo access token>",
  "expiresIn": 604800,
  "user": {
    "id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c",
    "email": "sara.conti@example.com",
    "role": "admin",
    "propertyId": "8a1d4e2f-3b5c-4d6e-9f7a-0b1c2d3e4f5a"
  }
}
```

### Errori

| Stato | `code` | Quando | Cosa fa il frontend |
|---|---|---|---|
| 400 | `validation.failed` | `newPassword` troppo corta, troppo lunga o troppo comune (`validation.password_too_short`, `validation.password_too_long`, `validation.password_too_common`) o `currentPassword` oltre 1024 caratteri (`errors[]`) | L'errore sotto il suo campo |
| 401 | `auth.unauthenticated` | Senza token valido | Rinnova il token una volta e ripete; se la sessione è finita torna alla home, come per le altre API |
| 401 | `auth.session_expired` | L'account del token è stato cancellato nel frattempo (`CurrentAccount.cs:30`) | Come per le altre API |
| 403 | `auth.forbidden` | Sessione di impersonificazione | Il messaggio sopra i bottoni del popup |
| 422 | `auth.current_password_incorrect` | Password attuale mancante o sbagliata | "Credenziali non valide" sotto "Password attuale"; il popup resta aperto |
| 429 | `auth.too_many_attempts` | **Nuovo.** Troppi tentativi sbagliati della password attuale, contati con quelli della sezione 6 | Il messaggio sotto "Password attuale"; il popup resta aperto |

## Cosa fa il frontend

- Legge `GET /api/identity/me` appena si apre la sessione (dopo l'accesso, o alla riapertura dell'app con la sessione
  ancora valida) e di nuovo quando cambia la lingua, per il nome del piano. Tiene la risposta solo in memoria. Da
  `permissions` prende i permessi, come oggi.
- Il popup prende tutto da quella lettura, senza altre chiamate:
  - Nome utente, Email e Cellulare da `username`, `email` e `phone`; le caselle "Abilita" di "Metodi di contatto" da
    `phoneIsContact` ed `emailIsContact`;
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
  tutto il modello letto, le modifiche dell'utente e la `version` letta in `If-Match`. Con tutte e due le caselle di
  "Metodi di contatto" spente, o con quella del cellulare accesa e il cellulare vuoto, "Salva" resta spento: il frontend
  non manda mai `phoneIsContact` `true` con `phone` `null`. Accanto all'email, al cellulare e all'autenticazione a due
  fattori una (i) avvisa che cambiarli chiede la password. Se l'email o il cellulare sono cambiati o la 2FA
  dell'account si accende o si spegne, prima chiede la password attuale in un piccolo popup e la manda in
  `currentPassword`; la password non resta in memoria dopo la chiusura.
- Se l'email è cambiata la risposta è 202: si apre il popup del codice, "Ti abbiamo mandato un codice a <nuova email>.
  Vale N minuti." (N da `expiresIn`), con il campo del codice, "Rimanda codice", "Annulla" e "Conferma". "Conferma"
  rimanda tutto il modello, la password e `emailCode`; "Rimanda codice" lo rimanda con `emailCode` `null`. Il codice
  sbagliato e i troppi tentativi compaiono sotto il campo; ogni altra risposta chiude il popup del codice e fa quello
  che dice la tabella degli errori. Solo mentre il popup del codice è aperto il frontend tiene la password in memoria;
  chiudendolo non si salva niente e il popup Account resta aperto con le modifiche.
- Durante il salvataggio il bottone ha lo spinner e i campi sono in sola lettura. Se riesce tiene la risposta al posto
  della lettura, chiude il popup e mostra "I dati utente sono stati salvati con successo."; con "Ok" rilegge la mappa
  (`GET /api/catalog/map` e `GET /api/booking/map` del giorno mostrato). Con un errore fa quello che dice la tabella degli errori della sezione 6, gli altri
  errori sopra i bottoni.
- Con i mock "Salva" funziona già; con il backend vero, finché la sezione 6 non c'è, la risposta resta quella di oggi.
- "Reimposta password" apre un popup con "Password attuale", "Nuova password" (con una (i) che dice le regole) e
  "Ripeti nuova password". "Salva" è acceso quando i tre campi sono validi: la nuova password da 8 a 128 caratteri, con
  almeno una maiuscola, una minuscola e un numero, e quella ripetuta uguale. Chiama `POST /api/identity/me/password`
  (sezione 7) con le password così come sono scritte, aspettando il suo turno come le altre chiamate che riscrivono il
  cookie del refresh (accesso, rinnovo, uscita), e tiene il nuovo access token. Se riesce chiude il popup e mostra "La
  password è stata cambiata con successo. Sugli altri dispositivi bisognerà accedere di nuovo." con "Ok"; il popup
  Account resta aperto. Password sbagliata e troppi tentativi compaiono sotto "Password attuale", gli errori dei campi
  sotto i campi, gli altri sopra i bottoni. Le password non restano in memoria dopo la chiusura del popup.
- La schermata del registro (`/settings/user-management/logs`) mostra con il loro codice le voci nuove della sezione 6
  ("Registro") finché lo sviluppatore non ne ha confermato i codici; poi il frontend ne aggiunge i testi, in tutte le
  lingue, e le mette nel filtro.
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
   `GET /api/identity/me` subito dopo hanno il nome utente nuovo, gli altri campi come mandati e una `version` nuova, la
   stessa dell'header `ETag` della risposta.
9. Lo stesso `PUT` con la `version` vecchia risponde 409 `resource.version_conflict` e non cambia niente; senza
   `If-Match` lo stesso. Due `PUT` nello stesso momento con lo stesso `If-Match`: uno risponde 200, l'altro 409
   `resource.version_conflict`; mai un 500, mai i dati di tutti e due mescolati.
10. Con un'email diversa e `currentPassword` `null` o sbagliata risponde 422 `auth.current_password_incorrect` e non
    cambia niente; con la password giusta risponde 202 (punto 16). Con un cellulare diverso (anche tolto o messo dove
    non c'era) o accendendo o spegnendo `accountTwoFactorEnabled`: senza la password o con quella sbagliata lo stesso
    422, con la password giusta 200 con i valori nuovi. Cambiando solo altri campi, anche solo il prefisso del
    cellulare, la password non serve. Con l'email salvata scritta con altre maiuscole la password non serve, non parte
    nessun codice e l'email resta quella salvata.
11. Con l'email o il nome utente di un altro account risponde 409 `account.email_taken` o `account.username_taken`; lo
    stesso con un nome utente uguale all'email di un altro account (anche con altre maiuscole) o con un'email uguale al
    suo nome utente, e niente cambia. Con un'email senza formato, un nome utente di 101 caratteri o una
    `currentPassword` di 1025 caratteri, 400 `validation.failed` con l'errore sul campo.
12. Dopo il `PUT`, `notificationSounds`, `newsSectionEnabled` e i campi delle sezioni 1, 2 e 3 hanno i valori mandati,
    gli stessi che `get-selected-user` di Gestione utenti mostra per `emailIsContact` e `phoneIsContact`.
13. Dopo tanti `PUT` di fila con un cellulare diverso e `currentPassword` sbagliata quanti ne dice la soglia, il
    successivo risponde 429 `auth.too_many_attempts` anche con la password giusta e non cambia niente; finito il blocco,
    con la password giusta risponde 200. Durante il blocco l'accesso dello stesso account con la password giusta riesce:
    i due conti sono separati.
14. Dopo un `PUT` che cambia l'email, all'indirizzo di prima arriva l'avviso del cambio; un `PUT` che non cambia l'email
    non manda niente. Con l'SMTP che non risponde il `PUT` che cambia l'email risponde 200 lo stesso, con l'email nuova
    salvata, e nel log c'è l'errore senza il corpo dell'email.
15. Con due sessioni aperte dello stesso account, un `PUT` da una delle due che cambia l'email o la 2FA chiude l'altra
    (il suo refresh non riesce più) ma non quella che ha salvato (il suo refresh riesce).
16. Un `PUT` con un'email nuova, la password giusta ed `emailCode` `null` risponde 202 con `emailCodeRequired` `true` ed
    `expiresIn`; un `GET /api/identity/me` subito dopo ha l'email, gli altri campi e la `version` di prima; al nuovo
    indirizzo arriva il codice, al vecchio niente.
17. Lo stesso `PUT` con il codice giusto risponde 200 con l'email nuova e gli altri campi come mandati; con un codice
    sbagliato 422 `auth.otp_invalid` e nessun cambio; dopo `OtpMaxAttempts` codici sbagliati anche quello giusto
    risponde 422; lo stesso con il codice giusto ma scaduto.
18. Un secondo primo passo manda un codice nuovo e quello di prima non vale più; il codice mandato per un indirizzo non
    vale per un altro (422 `auth.otp_invalid`); oltre il limite degli invii il primo passo risponde 429
    `auth.too_many_attempts` e non manda niente.
19. Dopo tanti `POST /api/identity/me/password` di fila con `currentPassword` sbagliata quanti ne dice la soglia, il
    successivo risponde 429 `auth.too_many_attempts` anche con la password giusta e la password non cambia; finito il
    blocco, con la password giusta risponde 200. Lo stesso con i tentativi sbagliati divisi tra questa API e i `PUT`
    della sezione 6: il conto è uno solo.
20. Dopo un cambio riuscito all'indirizzo dell'account arriva l'avviso; con la password attuale sbagliata non arriva
    niente. Con l'SMTP che non risponde il cambio riesce lo stesso e risponde 200.
21. Dopo un cambio riuscito, come oggi, il refresh della sessione che l'ha chiesto riesce (nuovo cookie) e quello delle
    altre sessioni no; `GET /api/identity/me` ha la stessa `version` di prima e un `PUT /api/identity/me` con quella
    versione risponde 200.
22. Con un account in lingua `de` le email nuove (il codice e gli avvisi) arrivano in tedesco, e così nelle altre lingue
    dell'app: mai l'italiano al posto di un'altra lingua.
23. Un link per reimpostare la password chiesto prima di un cambio dell'email e usato dopo risponde 400
    `auth.reset_token_invalid` e la password non cambia.
24. Spegnendo `accountTwoFactorEnabled` all'indirizzo dell'account arriva l'avviso; accendendolo no.
25. Dopo i casi dei punti 10, 13, 16, 17, 19 e 24 il registro ha le voci della sezione 6 ("Registro"): codice mandato o
    sbagliato, email cambiata, 2FA accesa o spenta, password attuale sbagliata, blocco; mai password né codici.
26. Le due versioni sono separate: dopo un `PUT /api/identity/me` che cambia solo il nome utente, `get-selected-user` di
    Gestione utenti per quell'account ha la stessa `version` di prima; dopo un `update-user` che cambia solo il ruolo,
    `GET /api/identity/me` ha la stessa `version`; dopo uno che cambia il cellulare cambiano tutte e due.
27. Con il token di un account cancellato nel frattempo, `PUT /api/identity/me` e `POST /api/identity/me/password`
    rispondono 401 `auth.session_expired`.
