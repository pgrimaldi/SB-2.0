# Account

Popup `app-account-popup` (`components/management/account-popup/`, `AccountPopup`), aperto dall'ultima icona
dell'header del gestionale (l'iniziale dell'email dell'utente, `MeBehaviour.email`, `ManagementHeader`) su ogni
pagina del gestionale. Testi
`management.account.*`. I dati sono quelli di `GET /api/identity/me` (`Me`, `entities/account/me.ts`), letti da
`MeBehaviour` quando si apre la sessione: all'apertura il popup non fa chiamate. Il form è `AccountSettings`
(`entities/account/account-settings.ts`); "Salva" chiama `PUT /api/identity/me` (`UpdateMeRequest`,
`entities/account/update-me-request.ts`).

## Struttura

- Titolo "Account" centrato e la X (prima icona di `pathIcon`, disegnata da `BasePopup`).
- Campi, ognuno su tutta la riga: Email (obbligatoria, da sinistra a destra anche in arabo: `isCodeField`) e
  Cellulare (facoltativo). Accanto alle etichette Email e Cellulare una (i) apre `app-info-popup`: cambiarli chiederà la password come controllo di sicurezza, e per
  l'email anche un codice mandato al nuovo indirizzo (`management.account.email_info`, `management.account.phone_info`).
- Sezione "Metodi di contatto" (`management.account.contact_methods`): due righe `app-form-row`, Cellulare ed Email, con
  la casella "Abilita" a destra. Almeno una delle due deve essere accesa: altrimenti sotto le righe compare
  `invalidate.account.contact_method_required`. Con la casella del Cellulare accesa il numero è obbligatorio: vuoto,
  sotto il campo Cellulare compare `invalidate.account.contact_phone_required`. In tutti e due i casi "Salva" è spento,
  e l'errore si vede subito anche quando arriva così dalla lettura.
- Licenza e Mesi rimanenti alla scadenza: solo testo, non modificabili.
- Tre sezioni di interruttori (`app-toggle`):
  - Avvisi sonori: nuove prenotazioni da gestionale, nuove prenotazioni online, nuove prenotazioni di servizi da
    gestionale, nuove prenotazioni di servizi online;
  - Impostazioni mappa: "Visualizza barra delle date", con la (i) che apre `app-info-popup`, che mostra o nasconde la
    barra dei giorni della Mappa (`docs/Pagine/mappa.md`), e "Nascondi data in cui una postazione libera sarà occupata
    in futuro", che la Mappa non usa ancora;
  - Altre impostazioni: "Autenticazione a due fattori", con la (i) che apre `app-info-popup`: attivarla o disattivarla
    chiederà la password come controllo di sicurezza (`management.account.other.two_factor_info`); "Abilita sezione
    news".
  - "Autenticazione a due fattori" si spegne ma non si accende: letta spenta, l'interruttore è spento (`disabled`) e
    non si clicca. Accesa, chiuderebbe fuori l'utente finché il login non chiede il codice del secondo passaggio
    (`POST /api/identity/auth/login/verify-otp`); quando il login lo farà, l'interruttore si riaccende.
- Bottoni "Reimposta password", "Torna alla mappa" e "Salva": tutti su una riga quando ci stanno, altrimenti tutti uno
  sotto l'altro (`appRowOrStack`, in ogni lingua e a ogni larghezza).

## Comportamento

- Il popup vive nell'header, che resta: a ogni cambio di pagina (anche con Indietro e Avanti del browser) si chiude
  con i popup che ha aperto. Chiuso non tiene niente: riaperto prima che la lettura arrivi (es. dopo un conflitto di
  versione) i campi sono vuoti e spenti.
- A ogni apertura il form si riempie una volta sola da `Me`, senza gli errori del backend rimasti sotto i campi: se
  `MeBehaviour` rilegge mentre è aperto, le modifiche restano e "Salva" rimanda quello che si vede, con la sua
  `version` (dati più nuovi danno il conflitto, mai una sovrascrittura). Email e Cellulare da `email` e `phone`, la
  casella
  "Abilita" di Metodi di contatto da `phoneIsContact` ed `emailIsContact`, i quattro avvisi sonori da `notificationSounds` (acceso se c'è il suo codice,
  `NotificationSoundScope`), gli interruttori da `dateBarShown`, `futureOccupationDateHidden`, `accountTwoFactorEnabled`
  e `newsSectionEnabled`. Licenza e Mesi rimanenti sono `licensePlanLabel` e `monthsToExpiry`
  di `subscription`, vuoti senza abbonamento.
- I campi nuovi (`emailIsContact` e `phoneIsContact`, impostazioni della mappa, 2FA dell'account, nome del piano,
  `version`) sono chiesti al backend in `shared documentation/Modifiche per il backend/Account - Frontend requests.md`:
  finché mancano, le caselle e gli interruttori restano spenti e la Licenza è vuota, tranne "Visualizza barra delle
  date", acceso come la barra della Mappa (`dateBarShown` mancante vale acceso). I mock li hanno già.
- Finché la lettura non è riuscita i campi sono spenti. Se è fallita, all'apertura il popup si chiude e compare
  `app-read-error-popup` con "Riprova" (senza per 403 e 404), che rilegge `GET /api/identity/me` e riapre il popup.
- "Salva" è acceso quando la lettura è riuscita e i campi sono validi. Senza modifiche (l'email conta senza maiuscole,
  come per il backend) chiude il popup senza chiamate. Altrimenti manda con `PUT /api/identity/me` tutto quello che
  è stato letto con le modifiche (nome, cognome e prefisso come letti; testi senza spazi ai lati, Cellulare vuoto
  come `null`; il prefisso solo con un numero, quello italiano se non ce n'era uno; i quattro avvisi
  sonori come `notificationSounds`) e la `version` letta in `If-Match`. Durante la chiamata il bottone gira, i campi
  sono in sola lettura e la X, "Reimposta password" e "Torna alla mappa" sono spenti. Se va bene il popup si chiude, `MeBehaviour` tiene la risposta al posto della
  lettura e compare `app-message-popup` con "I dati utente sono stati salvati con successo." e "Ok"
  (`management.account.saved`): Ok (o la X) lo chiude e la Mappa si rilegge (`ManagementFiltersBehaviour.mapReload`).
- Se cambia l'email (senza spazi ai lati e senza distinguere maiuscole, come il backend) o il cellulare (senza spazi ai
  lati) o si accende o si spegne "Autenticazione a due fattori", prima di salvare si apre `app-account-password-popup`
  (`components/management/account-password-popup/`, testi `management.account.password_popup.*`), che chiede la
  password attuale (al massimo `CURRENT_PASSWORD_MAX_LENGTH`, 1024 caratteri) e la manda come `currentPassword`. Con
  ogni risposta il popup della password si chiude e la password non resta in memoria. Una password sbagliata
  (`auth.current_password_incorrect`, "Credenziali non valide") o un account senza password
  (`auth.reauthentication_required`) o troppi tentativi sbagliati (`auth.too_many_attempts`, chiesto al backend)
  compaiono in `app-alert-popup` ("Operazione non riuscita"); il popup Account resta aperto con le modifiche. Senza
  questi cambi `currentPassword` è `null`.
- Con una nuova email o la 2FA cambiata il backend chiude tutte le sessioni dell'account, anche l'access token di
  questa scheda: `PUT /api/identity/me` passa da `AuthBehaviour.renewWith`, come il cambio della password (vedi "Una
  chiamata del cookie alla volta" in `docs/File di regole/sicurezza.md`), e la scheda usa subito il nuovo access token
  di `session` della risposta (`SavedMe`). `MeBehaviour` tiene la risposta senza `session`.
- Se cambia l'email il backend non salva niente e risponde 202 (`EmailCodeRequired`): ha mandato un codice al nuovo
  indirizzo. Si apre `app-account-email-code-popup` (`components/management/account-email-code-popup/`, testi
  `management.account.email_code_popup.*`): "Ti abbiamo mandato un codice a <email>. Vale N minuti." (N da
  `expiresIn`), il campo Codice (solo cifre, da 4 a 10, `invalidate.account.email_code_digits`; tastierino numerico sui
  telefoni, `isDigitsField`), "Rimanda codice",
  "Annulla" e "Conferma". "Conferma" rimanda tutto il modello con la password e `emailCode`; "Rimanda codice" lo
  rimanda con `emailCode` `null` e, se riesce, svuota il campo e dice che è arrivato un nuovo codice. Codice sbagliato
  o scaduto (`auth.otp_invalid`), troppi tentativi (`auth.too_many_attempts`) ed errori (`errors[]`, es. un 400) solo
  sul codice compaiono sotto il campo; ogni altra risposta chiude il popup del codice e fa come "Salva". La password
  resta in memoria (`AccountPopup`) solo mentre il popup del codice è aperto; chiudendolo non si salva
  niente e il popup Account resta aperto con le modifiche.
- Errori di "Salva": `account.email_taken` sotto Email, gli errori dei campi (`errors[]`) sotto il loro campo, caselle e interruttori compresi, gli altri in rosso sopra i bottoni (es.
  `validation.person_name_invalid` su `firstName` o `lastName`, che il popup rimanda come letti senza mostrarli). 409 `resource.version_conflict`: il popup si
  chiude, compare l'avviso di conflitto (`app-version-conflict-popup`) e `MeBehaviour` rilegge `GET /api/identity/me`.
- "Reimposta password" (spento durante il salvataggio) apre `app-account-reset-password-popup`
  (`components/management/account-reset-password-popup/`, testi `management.account.reset_password_popup.*`, form
  `PasswordChange`): titolo "Reimposta password", Password attuale, Nuova password (con la (i) delle regole) e Ripeti
  nuova password, ognuna con l'occhio per mostrarla, poi "Annulla" e "Salva".
  - Validazioni sotto i campi: tutti obbligatori; Password attuale al massimo `CURRENT_PASSWORD_MAX_LENGTH` (1024)
    caratteri; Nuova password da `PASSWORD_MIN_LENGTH` (8) a `PASSWORD_MAX_LENGTH` (128) caratteri, con almeno una
    maiuscola, una minuscola e un numero (`passwordRules`, come Gestione utenti); Ripeti nuova password uguale alla
    nuova, confrontata così com'è scritta (`invalidate.account.password_mismatch`).
  - "Salva" è acceso con i campi validi e chiama `POST /api/identity/me/password` (`ChangePasswordRequest`) con le due
    password così come sono scritte, tramite `AuthBehaviour.renew`: il backend chiude tutte le sessioni dell'account e
    ne apre una nuova qui, e il frontend tiene il nuovo access token (vedi "Una chiamata del cookie alla volta" in
    `docs/File di regole/sicurezza.md`). Durante la chiamata il bottone gira e i campi sono in sola lettura.
  - Se va bene il popup si chiude e compare `app-message-popup` con "La password è stata cambiata con successo. Sugli
    altri dispositivi bisognerà accedere di nuovo." e "Ok"; il popup Account resta aperto, con le sue modifiche.
  - Password attuale sbagliata (`auth.current_password_incorrect`, "Credenziali non valide") e troppi tentativi
    (`auth.too_many_attempts`) sotto Password attuale; gli errori dei campi (`errors[]`) sotto il loro campo; gli altri
    (es. 403 `auth.forbidden` in una sessione di impersonificazione) in rosso sopra i bottoni. Il popup resta aperto con
    quello che è stato scritto.
  - La X, Esc, il clic fuori e "Annulla", con qualcosa scritto, chiedono prima di perderlo; chiuso il popup le password
    non restano in memoria.
  - Il limite ai tentativi e l'avviso email dopo il cambio sono chiesti al backend nella sezione 7 di `shared
    documentation/Modifiche per il backend/Account - Frontend requests.md`.
- Validazioni, con gli errori sotto i campi: Email obbligatoria (`requiredText`), con il formato di un indirizzo (`emailAddress`) e al massimo `MAX_EMAIL_LENGTH`;
  Cellulare facoltativo, solo cifre e spazi, al massimo `PHONE_MAX_LENGTH` (`phoneNumberWithoutPrefix`).
- La X e "Torna alla mappa", con modifiche non salvate, chiedono prima di perderle (`UnsavedChangesBehaviour`). "Torna alla mappa"
  chiude il popup e apre `/beachmap`.
