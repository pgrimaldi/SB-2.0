# Gestione utenti

Rotta `/settings/user-management`, vista `views/settings/user-management/` (`UserManagement`). Sotto-pagina Log:
`/settings/user-management/logs`, vista `views/settings/user-management/user-management-logs/` (`UserManagementLogs`).

## Struttura

- Pagina tabella come Impostazioni magazzino (mixin `table-page`): `app-page-title` "Gestione Utenti", senza icona
  (manca quella della grafica), poi `app-table`.
- A destra del titolo, sopra "Aggiungi utente", il bottone "Vedi tutti i log" con la cartellina bianca
  `UserManagement_LogWhite.svg` (stesso disegno della "Log" di riga), che apre la schermata Log.

## Permessi

- Solo con `staff.manage`; il Log con `audit.read`. Senza, la pagina non è nel menu e il suo indirizzo porta alla prima
  pagina permessa. Vedi "Permessi" in `routing-e-autenticazione.md`.

## Tabella

- Colonne Email, Cellulare (prefisso con un solo `+` e numero, es. `+39 3401112201`, anche se il valore salvato ha già
  il `+`) e Tipo di account, tutte ordinabili.
- Tipo di account è `role`, enum `UserRole` con i codici dei ruoli del personale di `RoleCodes` del backend (es.
  `cashoperator`), tradotto con `management.settings.user_management.role.*`; un ruolo che il frontend non conosce
  mostra il suo codice.
- Barra di ricerca sotto il titolo (`isSearchable`, inviata come `search`); senza caselle.
- Azioni di riga:
  - "Log": bottone a parola (`TableRowAction.text`) con a sinistra la cartellina `UserManagement_Log.svg`; apre la
    schermata Log già filtrata su quell'utente.
  - Cestino e matita (`standardRowActions` con `delete` ed `edit`).
- Le righe che il backend non lascia gestire dal pannello (`isLocked`) non hanno il cestino e hanno la matita spenta,
  con il tooltip "Questo utente non si può modificare da qui" (`user_not_editable`): il Titolare (`superadmin`), i
  Website admin (`websiteadmin`) e l'utente collegato (`idUser` uguale all'`id` dell'utente del token). Sulle altre
  righe cestino e matita sono attivi.

## Elimina

- Il cestino apre la conferma di `app-delete-items-popup` ("Vuoi eliminare l'utente <email>?", testi
  `management.settings.user_management.delete`).
- Con Elimina chiama l'API di cancellazione con lo spinner a pagina intera; se riesce, ricarica la tabella.
- Un errore va in "Operazione non riuscita": es. 404 `account.not_found` (utente che non c'è più), 422
  `account.cannot_modify_self` (riga dell'utente collegato), 403 `account.role_not_assignable` (ruolo che non si
  gestisce dal pannello). Dopo un 404 la tabella si ricarica (`(failed)` del popup), così l'utente sparisce.

## Popup "Aggiungi nuovo utente"

- Bottone "Aggiungi utente" → `app-user-add-item-popup`
  (`components/management/settings/user-management/user-add-item-popup/`), form `CreateUserRequest`, titolo con
  `app-section-title`.
- Campi:
  - Email (obbligatoria) con la casella "Abilita" accanto (`emailIsContact`): `emailAddress`, cioè una sola `@`, né
    all'inizio né alla fine, e al massimo 255 caratteri (`MAX_EMAIL_LENGTH`, il campo non accetta caratteri oltre),
    come il backend;
  - Prefisso: `app-filled-icon-select` largo 7rem con bandiera e prefisso. Voci di `PhonePrefixBehaviour`: tutti i paesi
    di `PhonePrefix`, l'Italia prima e già scelta, poi in ordine di nome nella lingua dell'app. Scrive in
    `phoneCountryCode` il prefisso senza `+` (es. `39`), mandato solo se c'è il numero;
  - Cellulare (`phone`): solo cifre e spazi, al massimo 32 caratteri, con la casella "Abilita" accanto
    (`phoneIsContact`). Le caselle "Abilita" restano sulla riga del campo anche con l'errore sotto il campo;
  - Password (obbligatoria), nascosta con l'occhietto (`autocomplete="new-password"`), al massimo 128 caratteri
    (`PASSWORD_MAX_LENGTH`, come il backend: il campo non accetta caratteri oltre);
  - Tipo di account (`role`, obbligatorio con l'asterisco, `required`): i ruoli che il backend permette di assegnare dal
    pannello, quindi senza Titolare e Website admin.
- Le caselle "Abilita" il backend oggi non le salva: la richiesta è nel documento delle richieste al backend della
  pagina (sezione 2).
- Accanto all'etichetta Password, la (i) (`app-icon-button` con `GeneralIcon_Info.svg` e `@include info.info-button`,
  nello spazio `appFilledTextFieldLabelAction`) apre `app-info-popup` con il titolo "Password" e le regole, una per riga:
  "Almeno 8 caratteri", "Almeno 1 Maiuscola", "Almeno 1 Minuscola", "Almeno 1 numero"
  (`management.settings.user_management.form.password_rules`).
- Le regole le controlla il form con `passwordRules(path.password, PASSWORD_MIN_LENGTH)` (costante 8 in
  `entities/settings/user-management/create-user-request.ts`, usata da entrambi i popup), con l'errore sotto il campo.
  Il backend chiede da 8 a 128 caratteri e una password non comune; maiuscola, minuscola e numero li controlla solo il
  frontend.
- "Salva" in basso a destra è spento finché il form non è valido (email o password mancanti, email non valida,
  password senza le regole, cellulare con caratteri diversi da cifre e spazi o più lungo di 32 caratteri, tipo di
  account non scelto) e durante la chiamata. Chiama la creazione con lo spinner sul bottone e i campi bloccati.
- Se riesce, il popup si chiude e la tabella si ricarica. Se fallisce, gli errori dei campi (`errors[]`) vanno sotto i
  campi (es. `validation.password_too_short`, `validation.max_length`); 409 `account.email_taken` va sotto Email e 422
  `account.role_not_assignable` sotto Tipo di account (`apiFieldError`); gli altri sopra il bottone.
- La password non resta in memoria dopo la chiusura: il form si svuota a ogni apertura e chiusura.
- Chiede prima di perdere i dati scritti (`UnsavedChangesBehaviour`).

## Popup "Modifica utente"

- La matita apre `app-user-edit-item-popup` (copia del popup di aggiunta, input `idUser`).
- All'apertura legge l'utente e riempie il form, con i campi bloccati durante la chiamata. Se la lettura fallisce
  (es. 404 `account.not_found`, 422 `account.cannot_modify_self` per l'utente collegato, 403
  `account.role_not_assignable` per un ruolo che non si gestisce dal pannello) il popup si chiude e compare
  `app-read-error-popup` con il messaggio del `code`, Chiudi e Riprova (per un 404 o un 403 solo Chiudi). Ogni errore della
  lettura e del salvataggio passa alla pagina con `(failed)`: dopo un 404 la tabella si ricarica.
- Il prefisso è quello letto; se l'utente ha il cellulare ma non il prefisso, la tendina mostra l'Italia e Salva manda
  `39`, cioè quello che l'utente vede.
- Campi, regole ed errori come nell'aggiunta, con il Tipo di account obbligatorio.
- La password non è obbligatoria: vuota (`null`) = resta quella salvata (testo "Password impostata: scrivi per
  cambiarla"); se scritta vale `passwordRules`.
- Salva è spento finché la lettura non è riuscita, finché il form non è valido e durante la chiamata. Manda tutti i
  campi del popup, cambiati o no; se riesce chiude il popup e ricarica la tabella.
- Controllo di versione: la lettura porta `version` (in `UserSelectedItem`) e il Salva la rimanda nell'header
  `If-Match`. Con 409 `resource.version_conflict` (un altro utente ha cambiato l'utente dopo la lettura) compare
  `app-version-conflict-popup`, il popup si chiude e la pagina ricarica la tabella (`reloadIfChanged`): si perdono le
  modifiche, anche la password scritta, e per rifarle l'utente riapre la matita, che legge l'utente com'è ora.
- Come nell'aggiunta, la password non resta in memoria dopo la chiusura.
- Chiede prima di perdere le modifiche (confronto con i dati caricati).

## Schermata Log

- Sotto-pagina di `SETTINGS_PAGES` come il Cestino del Database. Freccia indietro (a Gestione utenti) e
  `app-page-title` "Log" con la cartellina `UserManagement_LogTitle.svg` come icona, nel blu del titolo di Gestione
  utenti.
- `app-table` con, sotto il titolo, la tendina delle date, "Filtri", la ricerca ed "Esporta" e "Stampa" in fondo alla
  riga.
- Colonne: ID prenotazione, Nome completo, Postazione, Azione e Data e ora (ora locale). Tutte ordinabili tranne Azione:
  il backend ordina per codice, e i nomi tradotti sembrerebbero in disordine.
  Azione è il codice del backend tradotto con `management.settings.user_management.logs.actions.<modulo>.<azione>`, o il
  codice stesso se manca la traduzione.
- La ricerca accetta al massimo 100 caratteri, come in tutte le tabelle e come il backend del registro.

### Periodo

- `app-date-range-select`: Tutte le date, Oggi, Questa settimana (da lunedì a domenica), Ultimi sette giorni (oggi e i
  sei giorni prima), Ultimo mese e Ultimi sei mesi (dallo stesso giorno di uno o sei mesi fa a oggi), oppure due giorni
  scelti sul calendario della tendina con "Conferma".
- Il periodo va in `filters` come `datetimeFrom` / `datetimeTo` (`FilterField`, `dateRangeFilters`): mezzanotte UTC del
  primo giorno e 23:59:59.999 UTC dell'ultimo, senza conversione di fuso. Sono giorni, che il backend legge nel fuso
  dell'header `X-Time-Zone`, con l'ultimo giorno compreso. "Tutte le date" non manda nessuno dei due.

### Apertura da una riga

- "Log" di riga passa id ed email dell'utente nello stato della navigazione (`AuditLogUserState`,
  `{ logUser: { id, value } }`, mai nell'URL); la pagina Log li mette nel filtro Utente (chip "Utente: <email>",
  toglibile come gli altri).
- Solo in questo caso la pagina chiama `user-combobox`, una volta all'apertura: appena risponde, l'email lascia il posto
  al nome dell'utente con lo stesso id, nella chip e nella tendina, senza ricaricare la tabella (`filters` cambia solo se
  cambiano i valori). Se la chiamata fallisce o l'utente non è nella risposta, resta l'email.
- Finché quell'utente resta nel filtro, la tendina Utente del popup Filtri contiene solo lui (`onlyUsers` di
  `app-audit-log-filters-popup`), senza chiamare di nuovo `user-combobox`. Tolta la chip, con "Azzera filtri" o togliendo
  la spunta, la tendina torna a mostrare tutti gli utenti.

### Popup Filtri

- `app-audit-log-filters-popup` (`components/management/settings/user-management/audit-log-filters-popup/`), copia di
  quello del Database: Azione e Utente a scelta multipla, Annulla / Applica. Largo 48rem, Azione più larga di Utente.
  Annulla e la X chiedono prima di perdere le scelte cambiate.
- Le azioni sono le 140 del catalogo `AUDIT_ACTIONS` (`components/management/settings/user-management/audit-actions.ts`):
  i codici che il backend scrive nel registro dello stabilimento (`AuditActionCodes`, categorie operatore e sicurezza:
  `identity.*`, `catalog.*`, `booking.*`, `payment.*`, `audit.*`), con un'icona `UserManagement_Action<Nome>.svg` o
  `GeneralIcon_CalendarFilled.svg` scelta per tipo di azione (aggiunta, modifica, eliminazione, duplicazione,
  ripristino, spostamento, pagamento, accesso…), nome tradotto in `logs.actions.<modulo>.<azione>` con l'icona prima
  (`SelectOption.icon`). Si possono scegliere tutte.
- Le azioni che nessun modulo registra ancora (`booking.arrival_reported`, `cash.*`, `order.*`) hanno già i testi ma non
  sono nel filtro: i loro codici sono nella sezione 9 del documento di richieste della pagina.
- L'elenco scorre, è largo quanto il nome più lungo e mai meno del campo, con ogni nome su una riga sola in ogni lingua
  (`isPanelSizedToOptions` di `app-filled-multi-select`).
- Gli utenti arrivano da `user-combobox` a ogni apertura (`DropdownList`), con la tendina vuota finché arriva la
  risposta. Se la lettura fallisce, sotto il campo Utente compare il messaggio del `code`, la tendina non mostra la sua
  dicitura e aprirla (`(openRequest)`) rilegge la lista.
- Azioni e utenti sono in ordine alfabetico nella lingua corrente, qualunque sia l'ordine della risposta.
- Le scelte (`AuditLogFilters`) vanno in `filters` come `actionCode` e `idUser` (`FilterField`, un oggetto per campo,
  valori alternativi), compaiono come chip sotto la ricerca ("Azione: …", "Utente: …", "Più opzioni" con più scelte, X
  per toglierle) e il numero delle chip compare sul bottone Filtri, come nel Database.
- "Azzera filtri" (`app-filter-chips` nello spazio `appTableFilterBar`) compare con una chip, un periodo o una ricerca e
  svuota tutto: filtri del popup, `dateRange` a `null` e `table.clearSearch()`.

### Esporta e Stampa

- Chiamano le API di export e stampa con gli stessi filtri che la tabella sta mostrando (`AuditLogFiltersRequest`:
  `search`, `filters`, `sortField`, `sortDirection`, presi da `table.currentRequest()`, senza pagina), con lo spinner
  sul bottone e l'altro spento.
- Il file ricevuto si salva con `FileDownloadBehaviour` (nome da `Content-Disposition`, di riserva `log.xlsx` /
  `log-print.xlsx`).
  Stampa ed Esporta ricevono lo stesso file Excel (`xlsx`), che l'utente stampa dal suo programma.
- Un errore mostra in "Operazione non riuscita" il messaggio del suo codice (`ErrorTextBehaviour`, testi `error.`),
  es. 422 `audit.export_too_large` con il numero di voci (`args.total`) e il massimo (`args.max`). Le due API non hanno
  mock.

## API

`IdentityService` (lo stabilimento lo prende il backend dal token), mock in `services/mocks/identity/identity.mock.ts`:

- `POST /api/identity/property-users/users-list` (`usersList`): corpo standard delle tabelle, risposta `Page<UserItem>`.
- `POST /api/identity/property-users/create-user` (`createUser`): corpo `CreateUserRequest`; risposta 201 con l'utente creato
  (`UserSelectedItem`), che il popup non usa.
- `GET /api/identity/property-users/get-selected-user?idUser=…` (`selectedUser`): risposta `UserSelectedItem` con `version`, mai la
  password.
- `POST /api/identity/property-users/update-user` (`updateUser(request, version)`): corpo `UpdateUserRequest`, sempre con tutti i
  campi del popup, e header `If-Match` con la versione letta; risposta 200 con l'utente aggiornato, che il popup non
  usa, e l'header `ETag` della nuova versione (`updateUser` restituisce la versione); 409
  `resource.version_conflict`.
- `DELETE /api/identity/property-users/{id}` (`deleteUser(idUser)`): API del backend così com'è, id nell'indirizzo,
  risposta 204.
- `POST /api/identity/property-users/user-combobox` (`userCombobox`): POST senza corpo, risposta `ComboboxItem[]` (`{ id, value }`):
  gli utenti della tendina Utente del popup Filtri e il nome dell'utente aperto da una riga.

`AuditService`, mock in `services/mocks/audit/audit.mock.ts`:

- `POST /api/audit/entries-list` (`entriesList`): corpo standard delle tabelle, risposta `Page<AuditEntryItem>`.
- `POST /api/audit/export-log` (`exportLog`) e `POST /api/audit/print-log` (`printLog`): corpo
  `AuditLogFiltersRequest`, risposta un file, senza mock.

Tutte tranne `DELETE /api/identity/property-users/{id}` sono API nuove, con i requisiti nel documento
`shared documentation/Modifiche per il backend/impostazioni/Gestione utenti - Frontend requests.md`.
