# Account

Popup `app-account-popup` (`components/management/account-popup/`, `AccountPopup`), aperto dall'ultima icona
dell'header del gestionale (l'iniziale dell'utente, `ManagementHeader`) su ogni pagina del gestionale. Testi
`management.account.*`. I dati sono quelli di `GET /api/identity/me` (`Me`, `entities/account/me.ts`), letti da
`MeBehaviour` quando si apre la sessione: all'apertura il popup non fa chiamate. Il form è `AccountSettings`
(`entities/account/account-settings.ts`); "Salva" chiama `PUT /api/identity/me` (`UpdateMeRequest`,
`entities/account/update-me-request.ts`).

## Struttura

- Titolo "Account" centrato e la X (prima icona di `pathIcon`, disegnata da `BasePopup`).
- Campi: Nome utente su tutta la riga; Email (obbligatoria) e Cellulare, ognuno con la casella "Abilita" accanto.
- Licenza e Mesi rimanenti alla scadenza: solo testo, non modificabili.
- Tre sezioni di interruttori (`app-toggle`):
  - Avvisi sonori: nuove prenotazioni da gestionale, nuove prenotazioni online, nuove prenotazioni di servizi da
    gestionale, nuove prenotazioni di servizi online;
  - Impostazioni mappa: "Visualizza barra delle date", con la (i) che apre `app-info-popup`, che mostra o nasconde la
    barra dei giorni della Mappa (`docs/Pagine/mappa.md`), e "Nascondi data in cui una postazione libera sarà occupata
    in futuro", che la Mappa non usa ancora;
  - Altre impostazioni: "Autenticazione a due fattori" e "Abilita sezione news".
- Bottoni "Reimposta password", "Torna alla mappa" e "Salva" su una riga; uno sotto l'altro quando il popup è più
  stretto di 32rem (container query `account-popup`).

## Comportamento

- A ogni apertura il form riparte da `Me`: Nome utente, Email e Cellulare da `username`, `email` e `phone`, le
  caselle "Abilita" da `emailIsContact` e `phoneIsContact`, i quattro avvisi sonori da `notificationSounds` (acceso se
  c'è il suo codice, `NotificationSoundScope`), gli interruttori da `dateBarShown`, `futureOccupationDateHidden`,
  `accountTwoFactorEnabled` e `newsSectionEnabled`. Licenza e Mesi rimanenti sono `licensePlanLabel` e `monthsToExpiry`
  di `subscription`, vuoti senza abbonamento.
- I campi nuovi (caselle "Abilita", impostazioni della mappa, 2FA dell'account, nome del piano, `version`) sono chiesti
  al backend in `shared documentation/Modifiche per il backend/Account - Frontend requests.md`: finché mancano, le
  caselle e gli interruttori restano spenti e la Licenza è vuota. I mock li hanno già.
- Finché la lettura non è riuscita i campi sono spenti. Se è fallita, all'apertura il popup si chiude e compare
  `app-read-error-popup` con "Riprova" (senza per 403 e 404), che rilegge `GET /api/identity/me` e riapre il popup.
- "Salva" è acceso quando la lettura è riuscita e i campi sono validi. Manda con `PUT /api/identity/me` tutto quello che
  è stato letto con le modifiche (nome, cognome e prefisso come letti; testi senza spazi ai lati, Nome utente e Cellulare
  vuoti come `null`; il prefisso solo con un numero, quello italiano se non ce n'era uno; i quattro avvisi sonori come
  `notificationSounds`) e la `version` letta in `If-Match`. Durante la chiamata il bottone gira e i campi, la X e
  "Torna alla mappa" sono spenti. Se va bene il popup si chiude e `MeBehaviour` tiene la risposta al posto della lettura.
- Se cambia l'email (senza spazi ai lati) o si spegne "Autenticazione a due fattori", prima di salvare si apre
  `app-account-password-popup` (`components/management/account-password-popup/`, testi
  `management.account.password_popup.*`), che chiede la password attuale e la manda come `currentPassword`. Una password
  sbagliata (`auth.current_password_incorrect`) o un account senza password (`auth.reauthentication_required`) restano
  sotto il campo, con il popup aperto; per ogni altra risposta il popup della password si chiude e la password non resta
  in memoria. Senza questi cambi `currentPassword` è `null`.
- Errori di "Salva": `account.email_taken` sotto Email, `account.username_taken` sotto Nome utente, gli errori dei campi
  (`errors[]`) sotto il loro campo, gli altri in rosso sopra i bottoni. 409 `resource.version_conflict`: il popup si
  chiude, compare l'avviso di conflitto (`app-version-conflict-popup`) e `MeBehaviour` rilegge `GET /api/identity/me`.
- "Reimposta password" non fa niente: vedi "Popup Account" in `docs/TODO.md`.
- Validazioni, con gli errori sotto i campi: Nome utente al massimo `USERNAME_MAX_LENGTH` (100) caratteri; Email
  obbligatoria (`requiredText`), con il formato di un indirizzo (`emailAddress`) e al massimo `MAX_EMAIL_LENGTH`;
  Cellulare facoltativo, solo cifre e spazi, al massimo `PHONE_MAX_LENGTH` (`phoneNumberWithoutPrefix`).
- La X e "Torna alla mappa", con modifiche non salvate, chiedono prima di perderle (`UnsavedChangesBehaviour`). "Torna alla mappa"
  chiude il popup e apre `/beachmap`.
