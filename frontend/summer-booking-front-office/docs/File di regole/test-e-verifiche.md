# Test e verifiche

Comandi di verifica, cosa si testa, test indipendenti, Prettier, server di sviluppo, backend locale e checklist prima
della consegna.

## Comandi di verifica

- `npm run verify` è la verifica unica: lint, controllo delle chiavi di traduzione, controllo dei tipi dei test
  (`tsc -p tsconfig.spec.json --noEmit`, perché la build dei test non li controlla) e test unitari.
- Il controllo delle chiavi (`npm run check:translation-keys`, `scripts/check-translation-keys.mjs`) fallisce se una
  chiave scritta per intero nel codice (template, componenti, `kind` delle validazioni sotto `invalidate.`) non esiste
  in `it.json`, con file e riga. Le chiavi composte a runtime (es. `key + '.one.title'`) non le vede.
- Va lanciato in locale prima di consegnare una modifica. La pipeline (`buildspec.yml`, fase build) lo esegue prima
  della build: se fallisce non si pubblica nulla.
- Altri comandi standard: `npm run build:dev`, `npm run build:prod` quando pertinente, `npm run test:ci`,
  `npm run lint` (le regole del lint: vedi `architettura.md`).
- `npm run check:dependencies` (`npm audit --omit=dev --audit-level=high`) controlla le librerie che finiscono nel sito:
  fallisce se una ha una vulnerabilità nota alta o critica. La pipeline (`buildspec.yml`) lo esegue prima di
  `npm run verify`, e se fallisce non si pubblica nulla. Gli strumenti di sviluppo non bloccano: si guardano con
  `npm audit`. Se fallisce si aggiorna la libreria seguendo `architettura.md`, "Dipendenze".
- Su GitHub il workflow **Frontend CI** (`.github/workflows/frontend-ci.yml`) esegue `check:dependencies` e `verify` a
  ogni push su `dev` e `main` e a ogni pull request che tocca `frontend/`. Segnala l'errore sul commit, non pubblica e
  non blocca le pubblicazioni. I test girano su Linux e in UTC: quelli sulle date non dipendono dal fuso del computer.

## Cosa si testa

- Solo le chiamate alle API e i casi d'uso: flussi, errori, sicurezza, corse tra richieste.
- Un test non controlla mai la grafica: etichette, icone, classi CSS, posizioni, misure, testi mostrati, comportamenti
  propri di Material. La grafica si controlla a mano durante lo sviluppo e, una volta pulita, non si ritesta.
- Niente test ripetuti: un comportamento si prova in un solo test.
- I test di una pagina si scrivono quando la pagina è finita.

## Prova nel browser

- Ogni funzionalità aggiunta o cambiata si prova **sempre** anche nel browser, oltre ai test automatici: un test verde
  o la lettura del codice non bastano.
- Si provano tutti i suoi casi, non solo quello riuscito: gli errori del backend (per esempio il rinnovo senza le date
  della prossima stagione), i dati che mancano, i permessi, una o più righe scelte.
- Se i dati dei mock non arrivano a un caso, ci si arriva dall'app (per esempio rinnovando due volte la stessa
  prenotazione), passando da una pagina all'altra con i link: ricaricare rimette i mock com'erano. Se dall'app non si
  può, si finge la risposta dalla console del browser, senza cambiare i file.
- Un caso non provato nel browser si dichiara nel resoconto, con il motivo.
- Come si fa (porta, sessione finta, misure, lingue, pulizia): vedi `CLAUDE.md`, "Verifica nel browser".

## Test indipendenti fra loro

- Il builder dei test di Angular esegue i file senza isolamento (`isolate: false`): i file nello stesso processo
  condividono `window` (anche `localStorage`, `sessionStorage` e `lang`/`dir` di `<html>`), timer e spie.
- Un test non assegna mai direttamente un oggetto globale (`window.x = …`, anche `document`, `globalThis`,
  `navigator`): usa `vi.stubGlobal`, `vi.spyOn` o `vi.useFakeTimers`. Il lint blocca l'assegnazione diretta nei file
  `.spec.ts`.
- `src/test-setup.ts` (in `angular.json`, `setupFiles`; escluso dalla build dell'app in `tsconfig.app.json`) dopo ogni
  test annulla stub, spie e timer finti, svuota `localStorage` e `sessionStorage` e rimette `lang`/`dir` di `<html>`.
- Lo stesso file dà a `<dialog>` i metodi che jsdom non ha (`showModal`, `close`), che cambiano solo `open`: li usa
  `app-page-spinner`. Dà anche uno `scrollIntoView` che non fa niente: lo usa `showFirstError`.
- Motivo: un oggetto globale lasciato a metà fa fallire a caso, secondo l'ordine dei file, i test di altri file.
- Vitest tiene ogni `vi.fn` in memoria fino all'ultimo test, insieme alle variabili della funzione che l'ha creata e
  all'oggetto su cui è stata chiamata. Nei test di una pagina le funzioni finte dei servizi si creano quindi in una
  funzione a parte, che non vede la pagina (`apiMocks` in `reservation-detail.spec.ts`).
- Motivo: se una funzione finta vede la pagina, ogni pagina creata resta in memoria e la build di pubblicazione si
  ferma con `JavaScript heap out of memory`.

## Prettier

- Solo sui file modificati, con `--end-of-line auto`.
- Mai su tutta `src/app`.

## Server di sviluppo

- Il server su `localhost:4200` lo avvia e lo ferma l'utente: non si avvia, non si ferma, non si cita e non si danno
  link verso di esso. Come fare le verifiche nel browser: vedi `CLAUDE.md`.

## Mock e backend vero

- `npm start` (`ng serve`): frontend con i mock. È il modo normale di lavorare.
- `npm run start:backend`: frontend contro il backend vero, con la configurazione `local-backend` di `angular.json`:
  - build di sviluppo senza mock: `mock-interceptors.ts` è sostituito da `mock-interceptors.none.ts`;
  - proxy `proxy.local-backend.json`, che manda `/api` a `http://localhost:5197`, la porta fissa del profilo `http`
    del backend. Il proxy esiste solo in `ng serve`: la build di produzione non lo usa.
- In Visual Studio il backend va avviato con il profilo `http`, non con IIS Express, che rimanda a https e non legge i
  segreti locali.
- Le chiamate restano sulla stessa origine del frontend, così il cookie del rinnovo (Path `/api/identity`) funziona.
- Il backend deve accettare quell'origine: `http://localhost:4200` è in `Auth:AllowedOrigins` di
  `Boot/appsettings.Development.json` del backend; `http://localhost:4300` sta solo nei segreti locali di .NET
  (`dotnet user-secrets` sul progetto `Boot`, fuori dal repository).
- Per un test vicino al reale, nei segreti locali anche il cookie del rinnovo ha i valori di produzione
  (`Auth:RefreshCookie:Name` = `__Secure-sb_rt`, `Auth:RefreshCookie:Secure` = `true`): Chrome accetta i cookie
  `Secure` su `http://localhost`.
- Le pagine il cui backend non ha ancora le API rispondono con errori finché il backend non le aggiunge.

## Prove sull'app pubblicata

- L'accesso lo fa l'utente nel browser integrato; la password non si scrive e non si chiede in chat.
- Di norma si prova solo quello che non scrive dati: navigazione, caricamento, dati mostrati, errori in console e
  nelle chiamate, layout e lingue.
- Scrivere, caricare o modificare dati solo nelle pagine e nelle azioni che l'utente indica, quando lo dice; le
  eliminazioni si confermano una per una.
- Email e password non si modificano mai, nemmeno nelle pagine dove scrivere è permesso.

## Checklist prima della consegna

- La modifica risponde soltanto alla richiesta corrente; nessun elemento è stato anticipato.
- Asset e testi sono locali e traducibili.
- Non esistono import diretti di librerie UI fuori dai wrapper.
- Desktop e mobile sono stati controllati rispetto al riferimento, con un controllo visivo proporzionato al rischio.
- `npm run verify` e la build passano.
- `.gitignore` resta adeguato.
- Nessun secret, output generato o riferimento locale nella documentazione pubblica o di deploy.
- Se la pagina è pubblica, la review SEO (vedi `seo.md`) è stata fatta prima di dichiararla completata.
