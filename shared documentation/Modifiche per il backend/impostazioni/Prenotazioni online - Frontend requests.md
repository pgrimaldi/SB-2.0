# Prenotazioni online - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Prenotazioni online** del gestionale funzioni come la vuole il
frontend: due casi limite dei limiti di booking, il collegamento del conto Stripe, che arriva con il modulo Payment, e
lo `slug` dello stabilimento nella lettura delle opzioni. Il documento è pensato per chi lo implementa (anche un agente).

La pagina è `/settings/online-booking-configuration`: il collegamento a Stripe, i comandi per le opzioni della
prenotazione online e il codice iframe.

## Riepilogo

| # | Metodo | Rotta | Cosa fa |
|---|---|---|---|
| 3 | GET + PUT | `/api/catalog/online-settings` | I limiti di una riga di opzioni eliminata non contano più; il limite di una fila eliminata si legge con l'id della fila |
| 4 | POST | `/api/payment/connect-stripe` | API nuova: collega il conto Stripe con il `code` e lo `state` del ritorno da Stripe |
| 5 | GET + PUT | `/api/catalog/online-settings` | Lo `slug` dello stabilimento nella lettura delle opzioni, per il codice iframe |

## Regole comuni

- **Stabilimento**: lo prende dal token, come le altre API del gestionale: nessuna richiesta lo contiene.
- **JSON** in camelCase, con i nomi esatti di questo documento.
- **Errori** nel formato Problem Details del backend (`Boot/Web/ProblemDetailsWriter.cs`), con `code`, `traceId` ed
  `errors[]` quando ci sono.

## 3. GET + PUT `/api/catalog/online-settings`: limiti di booking

Due casi che non nascono dal gestionale, ma da importazioni o da salvataggi nello stesso momento.

### Riga delle opzioni eliminata

Con la riga di `property_online_booking_settings` eliminata (`deleted_at`), la `PUT` ne crea una nuova
(`OnlineSettingsService.cs:136`, in `Module.Catalog/Application/Services/`) e lascia vivi i limiti della riga eliminata.
`CountUsagesAsync` li conta ancora (`OnlineStayLimits`, filtrati solo per fila,
`Module.Catalog/Infrastructure/Repositories/SeasonSectorRepositories.cs:145`): la fila non si elimina, per regole che
nessuno vede più.

**Cosa ci serve**: salvando, i limiti della riga eliminata non contano più (come per periodi e postazioni). Se
eliminarli o filtrarli per riga non eliminata lo decide lo sviluppatore.

### Limite di una fila eliminata

Un limite di una fila eliminata si legge con l'id vuoto (`00000000-0000-0000-0000-000000000000`): `ToDtoAsync`
cerca la fila solo fra quelle non eliminate (`OnlineSettingsService.cs:429-434`). Salvarlo risponde comunque 404
`catalog.sector_not_found` (`:119-121`).

**Cosa ci serve**: il limite si legge con l'id di quella fila, così il 404 del salvataggio riguarda una fila vera e
l'utente sceglie un'altra fila o toglie la regola.

## 4. POST `/api/payment/connect-stripe`

Il gestore preme "Configura il tuo account Stripe" e va su Stripe Connect (OAuth, `scope=read_write`); Stripe lo rimanda al
gestionale con `code` e `state`. Il frontend manda tutti e due a questa API.

- **Dove**: nel gruppo `/api/payment` di `Module.Payment/Endpoints/Endpoints.cs`.
- **Prerequisiti**: oggi nel codice non c'è nessun pacchetto né configurazione Stripe (`PendingIntegrations.cs`); i disegni sono
  in 17-secrets.md (`Stripe__SecretKey`) e 35-integrazioni-esterne.md (`IPaymentGateway`). La chiave deve essere della stessa
  piattaforma e della stessa modalità (prova o produzione) del `client_id` del frontend. Pacchetto e configurazione li
  decide lo sviluppatore.
- **Permesso**: `catalog.settings`, salvo un permesso dedicato se lo decide il committente (parte 4 di
  `Informazioni per il frontend/Impostazioni - Risposte del backend.md`). Una sessione impersonata dal systemadmin riceve 403
  `auth.not_allowed_while_impersonating`, come le operazioni vietate durante l'impersonazione in Identity
  (`CurrentAccount.ForbidWhenImpersonated` in `Module.Identity/Application/Services/CurrentAccount.cs:29-33`, codice in
  `Module.Identity/Domain/IdentityErrors.cs:26`; come usarlo da Payment lo decide lo sviluppatore): non collega il conto
  che riceve i soldi.
- **Richiesta**: `{ "code": "ac_...", "state": "..." }`; `code` da 1 a 500 caratteri.
- **`state`**: lo emette e lo controlla il backend, come ha scelto lo sviluppatore (2.2 di
  `Informazioni per il frontend/Impostazioni - Risposte del backend.md`): `POST /api/payment/stripe-connect-state` →
  `{ "state": "…" }`, firmato, legato a utente e stabilimento, valido una volta sola e per 10 minuti. Il frontend lo
  chiederà prima di andare su Stripe Connect e lo metterà nell'URL (oggi lo genera da sé: cambia insieme alla pagina di
  ritorno da Stripe).
- **Cosa fa**: controlla che lo stabilimento esista (come farlo da Payment lo decide lo sviluppatore), scambia il `code` con Stripe (token OAuth di Connect) con la chiave segreta
  della piattaforma, che sta solo nel backend, e salva il conto in `payment.gateway_connected_accounts` per lo stabilimento del
  token: `StripeAccountId`, `ConnectedAt`, `RevokedAt` `null`, `ChargesEnabled`, `PayoutsEnabled` e `OnboardingState`, che si
  ricava dallo stato del conto letto da Stripe (la regola, e cosa fare se quella lettura fallisce, le decide lo sviluppatore).
  - Nessuna riga, o riga eliminata: si crea.
  - Lo stesso conto di prima, anche revocato: si aggiorna la riga.
  - Un **conto diverso**: i profili dei clienti (`payment.customer_gateway_profiles`) sono legati alla riga e i loro `cus_…`
    vivono sul conto vecchio. Non devono restare validi per il conto nuovo: come trattarli, se tenere la riga vecchia come
    revocata e quali eventi pubblicare lo decide lo sviluppatore.
- **I token di Stripe non si salvano** (come dice `analisi-post/db/payment/payment_gateway_connected_accounts.md`): si lavora con
  la chiave della piattaforma e l'id del conto.
- **Nessun nuovo tentativo automatico** dello scambio: il `code` vale una volta sola. Il gestore standard della resilienza
  (35-integrazioni-esterne.md, `AddStandardResilienceHandler`) qui va senza ritentativi. Mai `deauthorize` dopo un 409:
  staccherebbe il conto dell'altro stabilimento.
- **"Niente cambia" vale per il database**: se l'errore arriva dopo lo scambio, su Stripe il collegamento c'è già. Dopo una
  risposta persa il frontend rilegge `get-stripe-information` prima di mostrare l'errore.
- **Risposta**: 200 con il solo id del conto, come `get-stripe-information`.
- **Registro**: una voce `payment.stripe_account_connected` (categoria `Operator`), con l'id del conto precedente e di quello nuovo
  fra i metadati. Il frontend la aggiungerà alle azioni del Log.
- **Sicurezza**: `code`, token e chiavi non compaiono mai in risposte, log o registro.
- **Chiamate insieme**: due chiamate per lo stesso stabilimento, o due stabilimenti con lo stesso conto, non danno mai un 500
  (`uq_payment_gateway_connected_accounts_property` e `..._stripe_account`): con due conti diversi vince uno solo.
- **Conto revocato altrove**: `uq_payment_gateway_connected_accounts_stripe_account` guarda solo `deleted_at`, quindi una riga
  revocata di un altro stabilimento occupa ancora il conto. Non deve bloccare il collegamento: come liberarlo (indice o
  eliminazione logica) lo sceglie lo sviluppatore.

| Status | `code` | Quando |
|---|---|---|
| 401 | `auth.unauthenticated` | Token assente, scaduto o non valido |
| 403 | `auth.forbidden` | Utente senza il permesso |
| 403 | `auth.not_allowed_while_impersonating` | Sessione impersonata |
| 403 / 404 | `payment.property_required` / `catalog.property_not_found` | Token senza stabilimento / stabilimento che non esiste più |
| 400 | `validation.failed` | `code` assente, vuoto (`validation.required`) o oltre 500 caratteri (`validation.max_length`) |
| 422 | `payment.stripe_code_invalid` | Stripe rifiuta il `code` (`invalid_grant`: scaduto, già usato, di un'altra piattaforma): niente cambia |
| 422 | `payment.stripe_state_invalid` | `state` mancante, scaduto, già usato o di un altro utente o stabilimento: niente cambia |
| 409 | `payment.stripe_account_taken` | Il conto è già collegato, e non revocato, a uno stabilimento di un altro proprietario (lo stesso conto su più stabilimenti dello stesso proprietario è ammesso): niente cambia |
| 503 | `payment.stripe_unavailable` | Stripe non risponde, risponde 429 o 5xx, o scade il tempo: niente cambia |

Un altro errore di Stripe (per esempio la chiave della piattaforma sbagliata) è un 500 come gli altri errori non gestiti, senza
dettagli nella risposta.

La pagina di ritorno del frontend arriverà insieme a questa API, quando sarà registrato in Stripe l'indirizzo di ritorno.

## 5. GET + PUT `/api/catalog/online-settings`: `slug` dello stabilimento

Il codice iframe della pagina si compone con lo `slug` dello stabilimento, il suo indirizzo sul sito pubblico. Oggi il
frontend lo legge con `GET /api/catalog/property-info` (`Module.Catalog/Endpoints/PropertyInfoEndpoints.cs:20`), che
restituisce tutta la scheda dello stabilimento (`PropertyInfoDto`) per un campo solo ed è una delle rotte vecchie che
il backend vuole togliere (domanda 6 della parte 3 di `Informazioni per il frontend/Impostazioni - Risposte del backend.md`).

**Cosa ci serve**: `OnlineSettingsPageDto` (`Module.Catalog/Application/Dtos/OnlineSettingsDtos.cs:65`), che la pagina
legge già con `GET /api/catalog/online-settings` (`OnlineSettingsService.GetPageAsync`,
`Module.Catalog/Application/Services/OnlineSettingsService.cs:95`), ha in più il campo **`slug`** (stringa o `null`): lo
stesso valore di `PropertyInfoDto.Slug`, `null` se lo stabilimento non ce l'ha.

```json
{
  "isEnabled": true,
  "slug": "lido-azzurro",
  "version": "4182"
}
```

(Gli altri campi restano come sono; l'esempio mostra solo il campo nuovo.)

- È solo in lettura: da questa pagina lo `slug` non si modifica.
- Anche la risposta della `PUT` (la stessa `OnlineSettingsPageDto`) lo ha.
- Il corpo della `PUT` non lo ha: il frontend manda solo i campi che si salvano. Se un client lo mandasse, il backend lo
  ignora, come oggi i campi in più del corpo (nel backend non c'è `UnmappedMemberHandling`).
- Nessun errore nuovo.

Quando il backend lo avrà fatto, il frontend smette di chiamare `GET /api/catalog/property-info`.

## Verifica

Sezione 3:

1. Riga delle opzioni eliminata con un limite sulla fila 2: dopo una `PUT` senza limiti, la fila 2 si elimina (204).
2. Limite di una fila eliminata: la `GET` lo restituisce con l'id di quella fila; la `PUT` che lo rimanda risponde 404
   `catalog.sector_not_found`.

Sezione 4, con un conto di prova di Stripe:

3. Con un `code` valido: 200 con `acct_…`, e `get-stripe-information` risponde con lo stesso id; nel registro c'è una voce.
   Senza `code`: 400. Utente senza permesso: 403 `auth.forbidden`; sessione impersonata: 403
   `auth.not_allowed_while_impersonating`. Con Stripe irraggiungibile: 503 e niente cambia.
4. Un `code` già usato: 422 `payment.stripe_code_invalid` (prima va controllato su Stripe se riusarlo revoca il collegamento:
   in quel caso la prova si fa con un `code` scaduto).
5. Il conto già collegato a uno stabilimento di un altro proprietario: 409 `payment.stripe_account_taken`, nessuna riga cambia e l'altro
   stabilimento resta collegato. Lo stesso conto su una riga revocata di un altro stabilimento: 200.
6. Riga revocata dello stesso stabilimento: si riattiva. Riga eliminata: ne nasce una nuova. Un conto diverso: i profili dei
   clienti del vecchio conto non si usano più.
7. Due chiamate insieme, per lo stesso stabilimento e per due: nessun 500 e una sola riga per stabilimento. Nei log non
   compaiono `code`, token o chiavi.
8. Senza `state`, con uno `state` scaduto, già usato o emesso per un altro utente o stabilimento: 422
   `payment.stripe_state_invalid` e niente cambia.

Sezione 5:

9. `GET /api/catalog/online-settings` di uno stabilimento con lo slug: `slug` uguale a quello di
   `GET /api/catalog/property-info`; di uno stabilimento senza: `slug` `null`.
10. `PUT /api/catalog/online-settings` con le opzioni lette: 200 e la risposta ha lo `slug` salvato; con uno `slug` in più
    nel corpo, lo slug salvato non cambia.
