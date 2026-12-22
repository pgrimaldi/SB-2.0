# API del modulo Payment

> Catalogo degli endpoint di `Module.Payment`:
> - incassi delle prenotazioni (data, nota, metodo facoltativo, modifica ed eliminazione);
> - pagina «Transazioni», con «Rimborsa»;
> - scadenziario;
> - tessere prepagate, anche usate dal sito;
> - impostazioni dei pagamenti e commissioni per canale;
> - pagamenti online con Stripe (seconda fase, 2026-12-15): collegamento del conto, pagamento dal sito, link di
>   pagamento, carta a garanzia, rimborsi sulla carta, webhook, carte salvate, riepilogo delle commissioni.
>
> Le parti con Stripe sono scritte ma non ancora provate con un conto Stripe di prova. Regole comuni in
> [pre/autenticazione-autorizzazione-dotnet.md](pre/autenticazione-autorizzazione-dotnet.md) e
> [pre/standard-risposta-api-dotnet.md](pre/standard-risposta-api-dotnet.md); dettaglio dei campi nello Swagger (*Payment
> API*). Decisioni del committente: `documentazione-locale/payment-da-chiarire.md` §2bis (fuori dal repo).

## Regole comuni

- **Prefisso**: `/api/payment`. Token utente obbligatorio; lo stabilimento è sempre quello del claim `property_id`
  (senza, 403 `payment.property_required`).
- **Tabelle** (`POST …-list`): corpo `{ page, pageSize, search, filters: [{ field, value: [..] }], sortField,
  sortDirection }`, pageSize 10/20/50/100, risposta `{ total, rows }` più i totali dove servono. Un campo di filtro o di
  ordinamento sconosciuto dà 400.
- **Versione**: le letture che poi si salvano restituiscono `version` (e l'header `ETag`); il salvataggio la vuole in
  `If-Match`. Versione superata: 409 `resource.version_conflict`; header mancante: 428 `resource.precondition_required`.
- **Operazioni su più elementi**: `{ ids }` (massimo 300), **tutto o niente**: se un elemento non va, non cambia niente
  e la risposta `{ succeeded: [], failed: [{ id, code }] }` dice quali.
- **Importi**: euro con due decimali, IVA compresa. Negli elenchi dei movimenti l'importo ha il segno: positivo se
  entra, negativo se esce.
- **Date**: giorni `YYYY-MM-DD` nel calendario italiano; istanti ISO 8601 UTC con `Z`.
- **Metodi di pagamento** (`mode`): `cash`, `credit_card` (carta al POS in spiaggia, «Carta POS offline»),
  `bank_transfer`, `other` si scelgono a mano; `prepaid_card`, `online_card` («Carta POS online», anche Apple Pay e
  Google Pay), `paypal`, `klarna`, `satispay` li scrive il programma. `null` = il gestore non ha indicato il metodo.
- **Doppio invio**: con l'header `Idempotency-Key` (al massimo 100 caratteri) un comando si esegue una volta sola per
  stabilimento; ripetuto, riceve la stessa risposta con `Idempotent-Replayed: true`. La stessa chiave su un'altra rotta:
  422 `payment.idempotency_key_reused`. Filtro comune con Booking (`BuildingBlocks`), tabella
  `payment.processed_commands`, chiavi tenute 7 giorni.
- **Audit**: ogni modifica scrive una voce `payment.*` nel registro.

## Permessi

| Permesso | Ruoli | Serve a |
|---|---|---|
| `payments.record` | superadmin, admin, user1, manager, cashoperator, dailycashoperator | registrare incassi (da Booking) |
| `payments.void` | come `payments.record` | modificare ed eliminare movimenti, anche di altri operatori; eliminare gli incassi con la prenotazione |
| `payments.refund` | superadmin, admin, user1, manager | rimborsare (la cassa non rimborsa) |
| `payments.read` | come `payments.record` | «Transazioni» ed export |
| `payments.reminders` | superadmin, admin, manager | scadenziario |
| `payments.settings` | superadmin, admin, user1 | impostazioni dei pagamenti |
| `payments.stripe` | superadmin | collegare e scollegare il conto Stripe: solo il titolare, è una configurazione che si fa una volta (mai da una sessione impersonata) |
| `payments.links` | come `payments.record` | link di pagamento, «Richieste di pagamento», «Richiedi pagamento» |
| `wallet.use` | come `payments.record` | elenco e dettaglio tessere, ricarica, addebito, annullo di un addebito |
| `wallet.manage` | superadmin, admin, user1, manager | aprire, eliminare e mandare una tessera |
| `platform.manage` | systemadmin | commissioni per canale e riepilogo delle commissioni |

Regole di visibilità:
- **user1** non vede i movimenti senza metodo: né nella prenotazione né in «Transazioni» (totali compresi).
- **Cassiere giornaliero** vede in «Transazioni» solo il giorno corrente; filtri di data diversi non valgono.
- **Licenza Basic**: nessun controllo nel backend, come per gli altri moduli (PROMEMORIA-85-1). La regola decisa è che
  con la Basic si registrano acconto e «Pagato» ma non si vedono «Transazioni» e riepiloghi.

## Incassi delle prenotazioni

Si registrano da Booking, che verifica la prenotazione:
- `POST /api/booking/reservations/{id}/payments` `{ amount, mode?, isDeposit, confirmOverBalance, date?, note? }`;
- spunta «Pagato» `{ mode? }`;
- pagamento del gruppo.

`mode` può essere `null`. `date` è il giorno scelto dal gestore: oggi vale adesso, un altro giorno vale mezzogiorno
italiano.

| Metodo e percorso | Permesso | Note |
|---|---|---|
| `GET /reservations/{reservationId}/entries` | `bookings.amounts` | movimenti visibili `{ id, type, mode, source, online, amount, occurredAt, note, recordedByUserId }` |
| `PUT /entries/{id}` | `payments.void` | modifica `{ amount, mode, date, note }`; risponde con la nuova versione del movimento |
| `DELETE /entries/{id}` | `payments.void` | elimina il movimento |

- **Eliminare e modificare**: il movimento non si cancella. L'eliminazione scrive il suo storno; la modifica scrive lo
  storno e la nuova versione (con un nuovo `id`). Movimenti eliminati o sostituiti e storni spariscono dagli elenchi e
  restano solo nel registro. Modificare o eliminare l'id di una versione vecchia agisce sulla versione in vigore.
- **Cosa si può eliminare o modificare**: incassi e acconti, anche online (i soldi restano su Stripe: il frontend
  avvisa). Non si possono eliminare né modificare i rimborsi (409 `payment.refund_not_voidable`), gli spostamenti di
  «Dividi conto» e le ricariche delle tessere (409 `payment.entry_not_voidable`). Su un movimento già eliminato: 409
  `payment.entry_already_voided`.
- **Pagamenti online**: il metodo non si modifica.
- Dopo ogni cambiamento Payment pubblica `ReservationPaymentsChanged` e Booking aggiorna pagato, acconto e residuo.
- **Eliminare la prenotazione con gli incassi**:
  - `POST /api/booking/reservations/bulk-delete` (o `DELETE /api/booking/reservations/{id}`) accetta
    `deletePayments`.
  - Vale solo senza rimborso: con `refund: true` dà 422 `booking.delete_payments_with_refund`. Serve
    `payments.void` (altrimenti 403 `booking.delete_payments_forbidden`).
  - Gli incassi spariscono da «Transazioni»; nessun denaro si muove.

## Transazioni

| Metodo e percorso | Permesso | Note |
|---|---|---|
| `POST /transaction-list` | `payments.read` | tabella con totali |
| `POST /export-transaction-list` | `payments.read` | `{ search, filters, sortField, sortDirection, format }`, `format` xlsx (predefinito), csv, pdf; oltre 20.000 righe 422 `payment.export_too_large` |
| `POST /transactions/bulk-delete` | `payments.void` | elimina più movimenti, tutto o niente |

**Che cosa compare**: tutti i movimenti di cassa dello stabilimento, cioè incassi, acconti, rimborsi e ricariche delle
tessere. Non compaiono le righe eliminate o sostituite, gli storni e gli spostamenti di «Dividi conto», che non muovono
denaro.

**Righe**: `{ id, occurredAt, reservationId, bookingNumber, customerId, customerName, spotLabels, type (deposit,
payment, refund, top_up), mode, online, amount, note, recordedByUserId, recordedByName }`.

**Ricerca**: nome del cliente (anche quello attuale in anagrafica), numero della prenotazione, postazioni.

**Filtri**:
- `type`;
- `mode` (`none` per i movimenti senza metodo);
- `online` (`true`/`false`);
- `operator` (id utenti);
- `dateFrom` e `dateTo` (giorni compresi).

**Ordinamento**: `date` (predefinito, dal più recente), `amount`, `customerName`, `bookingNumber`, `spotLabels`, `type`,
`mode`.

**Totali** (stessi filtri e ricerca): `{ in, out, net, byMode: [{ mode, amount }], byType: [{ type, amount }], online }`.
Il file li riporta in fondo.

## Scadenziario

Promemoria liberi di importi da ricevere (`receivable`) o da pagare (`payable`), senza legami con prenotazioni e
incassi: segnarli «Pagato» cambia solo lo stato.

| Metodo e percorso | Permesso | Note |
|---|---|---|
| `POST /reminder-list` | `payments.reminders` | tabella con totali |
| `GET /reminders/{id}` | `payments.reminders` | con `version` ed `ETag` |
| `POST /reminders` | `payments.reminders` | `{ kind?, customerId?, counterpartyName, description?, amount, dueDate, repeatEveryDays?, note?, status? }` → 201 |
| `PUT /reminders/{id}` | `payments.reminders` | tutti i campi, `If-Match` obbligatorio → `{ reminder, next }` |
| `PUT /reminders/{id}/status` | `payments.reminders` | `{ status: paid / unpaid }`, `If-Match` facoltativo → `{ reminder, next }` |
| `POST /reminders/bulk-delete` | `payments.reminders` | tutto o niente |

**Tabella**:
- filtri `status`, `kind`, `dueFrom`, `dueTo`;
- ricerca su `counterpartyName` e `description`;
- ordinamento `dueDate`, `amount`, `counterpartyName`, `status`, `kind` (predefinito: prima i non pagati, per
  scadenza);
- totali `{ receivableUnpaid, receivablePaid, payableUnpaid, payablePaid }`;
- `overdue` è vero se è scaduto e non pagato.

**Scadenza che si ripete** (`repeatEveryDays`): segnata pagata, ne nasce una nuova dopo quei giorni, e torna in `next`.

**Avvisi in campanella**:
- Destinatari: titolare, amministratore e manager.
- Quando: uno quando mancano meno di 24 ore alla scadenza, poi uno al giorno per 7 giorni dopo la scadenza, finché non
  è segnato pagato.
- Cambiando la data, gli avvisi ripartono.
- Li manda il job `payment.reminders` (`Payment:Jobs`) con l'evento `PaymentActivity` (`reminder_due_soon`,
  `reminder_overdue`). La campanella di Notification non è ancora fatta.

## Tessere prepagate

Una tessera per cliente e stabilimento.
- **Numero**: 16 caratteri esadecimali generati dal programma.
- **Credito**: non scade e non va mai sotto zero, salvo lo sharing.
- **Ricarica**: è un incasso con metodo, giorno e nota, e compare in «Transazioni» come `top_up`.
- **Addebito dal gestionale**: scala il credito e non è un pagamento della prenotazione.

| Metodo e percorso | Permesso | Note |
|---|---|---|
| `POST /prepaid-card-list` | `wallet.use` | `{ id, cardNumber, customerId, customerName, balance, openedAt, lastMovementAt }`; filtro `withCredit`; ordinamento `cardNumber`, `balance`, `openedAt`, `lastMovementAt`; ricerca per numero o nome |
| `GET /prepaid-cards/{id}` | `wallet.use` | dettaglio con email del titolare e ultimi 200 movimenti |
| `GET /prepaid-cards/by-customer/{customerId}` | `wallet.use` | la tessera del cliente; 204 se non ce l'ha |
| `POST /prepaid-cards` | `wallet.manage` | `{ customerId }` → 201; cliente senza email né telefono 422 `payment.prepaid_card_customer_without_contacts`; seconda tessera 409 `payment.prepaid_card_exists` |
| `POST /prepaid-cards/{id}/top-ups` | `wallet.use` | `{ amount, mode?, date?, note? }` |
| `POST /prepaid-cards/{id}/charges` | `wallet.use` | `{ amount, description }` oppure `{ amount, items: [{ description, quantity, unitPrice, saleItemId? }] }` (la somma delle voci deve fare `amount`, altrimenti 422 `payment.charge_items_mismatch`); credito insufficiente 422 `payment.prepaid_card_insufficient_credit` con `balance` |
| `POST /prepaid-cards/{id}/movements/{movementId}/reverse` | `wallet.use` | annullo di un addebito: il credito torna; una volta sola (409 `payment.prepaid_card_movement_not_reversible`) |
| `DELETE /prepaid-cards/{id}?confirm=true` | `wallet.manage` | con credito e senza `confirm` 409 `payment.prepaid_card_has_credit` con `balance`; confermando il credito si perde |
| `POST /prepaid-cards/{id}/send` | `wallet.manage` | email al titolare con numero e credito (422 `payment.prepaid_card_without_email`); WhatsApp e stampa li fa il frontend |
| `GET /me/prepaid-cards` | utente autenticato | area del cliente: tessere in tutti gli stabilimenti con saldo e movimenti |

**Movimenti**: `{ id, source, amount (+ credito, − addebito), balanceAfter, occurredAt, items, reversible }`.
Valori di `source`:
- `top_up`: ricarica;
- `service_consumption`: addebito;
- `resale_credit_earned`: credito dello sharing;
- `reversal`: annullo.

**Sharing**:
- Il giorno ripreso accredita la ricarica impostata dallo stabilimento, una volta sola per giorno. Se il cliente non ha
  ancora la tessera, si crea.
- Se il giorno viene tolto, il credito torna indietro anche se è già stato speso: la tessera può andare in negativo,
  ed è l'unico caso.

## Impostazioni e commissioni

| Metodo e percorso | Permesso | Note |
|---|---|---|
| `GET /settings` | `payments.settings` | `{ availableOnlineMethods, disabledOnlineMethods, consumptionVatRate, version }` |
| `PUT /settings` | `payments.settings` | `{ disabledOnlineMethods, consumptionVatRate }`, `If-Match` |
| `GET /admin/properties/{propertyId}/commission` | `platform.manage` | `{ beachSite, beachIframe, servicesSite, servicesIframe, paymentLink }`, ognuno `{ rate, fixedFee, exempt }` |
| `PUT /admin/properties/{propertyId}/commission` | `platform.manage` | stessi campi, `If-Match`; percentuale 0–50, fisso 0–100 |

- **Metodi online offerti da Summer Booking**: in configurazione (`Payment:Online:Methods`, predefiniti `card`,
  `apple_pay`, `google_pay`, `paypal`, `klarna`, `satispay`). Lo stabilimento ne può spegnere alcuni.
- **IVA dei consumi** delle casse esterne che arrivano senza aliquota: 10% di base.
- **Commissione per canale**:
  - I tavoli usano `paymentLink`, l'app usa i canali del sito.
  - `exempt` = Summer Booking non prende niente.
  - Senza riga valgono i predefiniti: 6% + 0,50 €, nessuno esente.

## Job ed eventi

- **`payment.reminders`**: avvisi dello scadenziario. Intervallo e preavviso in `Payment:Jobs` (`RemindersEvery`,
  `ReminderNotice`).
- **`payment.webhooks`**: elabora gli eventi di Stripe registrati dal webhook (`WebhooksEvery`, 10 secondi).
- **`payment.online`** (`OnlineEvery`, 1 minuto):
  - link scaduti (pagamento chiuso, email al cliente, avviso al gestore, prenotazione annullata se richiesto);
  - promemoria dei link 12 ore prima della scadenza;
  - blocco della carta a garanzia 2 giorni prima dell'inizio;
  - rilascio delle garanzie dopo il giorno successivo alla fine;
  - rilettura dei blocchi scaduti su Stripe;
  - carte salvate non usate da 24 mesi: cliente cancellato su Stripe con le carte, poi il profilo;
  - pulizia di `stripe_connect_states` scaduti e `processed_commands` oltre 7 giorni.
- **Pubblica**:
  - `ReservationPaymentsChanged` (Booking aggiorna i totali);
  - `PaymentActivity` (campanella): anche `payment_link_expired`, `refund_failed`, `guarantee_declined`,
    `guarantee_expired`, `dispute_opened`.
- **Riceve**: `ResaleCreditEarned`, `ResaleCreditReversed` (tessera dello sharing).

## Schema (migration del 2026-12-14)

- **`ledger_entries`**:
  - nuove colonne `note`, `booking_number_snapshot`, `spot_labels_snapshot` (per cercare e ordinare «Transazioni»
    senza leggere Booking) e `replaces_entry_id` (modifica; unica);
  - `payment_mode` senza valore predefinito (un incasso senza metodo resta `NULL`);
  - nuovi valori `top_up` in `ledger_entry_type` e `prepaid_card`, `online_card`, `paypal`, `klarna`, `satispay` in
    `payment_mode` (anche in `booking.payment_mode`).
- **`gateway_commission_settings`**:
  - una riga per stabilimento con 5 canali × (`_rate`, `_fixed_fee`, `_exempt`) al posto di `online_rate`,
    `iframe_rate`, `fixed_fee_amount`, `exemption`;
  - i valori di prima sono stati copiati (sito, app e link dalla percentuale online, iframe dalla percentuale iframe),
    nessuno esente;
  - la utility di migrazione 01 è allineata.
- **Nuove tabelle**:
  - `due_reminders` (scadenziario);
  - `payment_settings` (metodi online spenti, IVA dei consumi).
- **`wallet_transactions`**: indici unici sull'offerta dello sharing e sull'annullo di un movimento.

## Schema (migration del 2026-12-15, `StripeOnlinePayments`)

- **`transaction_charges`**: `amount` (parte dello stabilimento), `routing` (`destination`/`direct`), `channel`,
  `is_deposit`, carta salvata e cliente Stripe, `hold_at`/`capture_before`/`release_at` della garanzia,
  `refunded_amount`, `request_link_id`, nomi copiati (prenotazione, cliente, stabilimento, città) per il riepilogo;
  nuovi valori `payment_link`, `off_session_charge`, `confirmation_hold` e `card_saved`. Sui pagamenti migrati
  `amount` = incassato meno commissione e `routing` = `destination` solo se il vecchio gestionale aveva la commissione
  (dato quasi sempre assente: un rimborso di un vecchio pagamento può non riuscire e si fa a mano). Utility 01 allineata.
- **`gateway_connected_accounts`**: il conto Stripe non è più unico (stesso titolare); `owner_user_id`,
  `connected_by_user_id`.
- **`customer_gateway_profiles`**: un cliente Stripe per account cliente, sulla piattaforma.
- **`request_links`**: `purpose`, `is_deposit`, email, lingua, promemoria, nomi copiati.
- **`transaction_refunds`**: `ledger_entry_id`, `refunds_commission`, `is_external`.
- **`webhook_events`**: `account_id`, `next_attempt_at`.
- **Nuova tabella** `stripe_connect_states`.

## Schema (migration del 2026-12-16, `GroupPaymentLinks`)

- **`request_links`**: `group_public_id` e `group_name_snapshot` (link di gruppo).
- **Nuova tabella** `request_link_allocations`: quota di ogni prenotazione in un link di gruppo (owned del link,
  `ON DELETE CASCADE`, unica per link e prenotazione).

## Pagamenti online (Stripe)

### Configurazione

Sezione `Payment:Stripe`, chiavi dai segreti dell'ambiente (mai nel repository):

| Chiave | Cosa |
|---|---|
| `SecretKey` | chiave segreta della piattaforma; senza, i pagamenti online non sono attivi |
| `PublishableKey` | chiave pubblica, restituita al front con i pagamenti |
| `ClientId` | id dell'applicazione Connect (`ca_…`), per scollegare i conti |
| `WebhookSecret`, `ConnectWebhookSecret` | segreti dei due endpoint webhook (piattaforma e conti collegati) |
| `PayPageUrl` | pagina di pagamento dei link, con `{id}` (predefinita `https://www.summerbooking.it/pay/{id}`) |

Il canale iframe lo dichiara la pagina del riquadro (`channel=iframe`), come nel vecchio gestionale: niente codice per
stabilimento, gli stabilimenti non cambiano il codice incollato sul loro sito.

Metodi offerti a tutti in `Payment:Online:Methods`. La versione dell'API Stripe è quella fissata da Stripe.net 53.2.0.
In locale i webhook arrivano con Stripe CLI (`stripe listen --forward-to localhost:5000/api/payment/webhooks/stripe`
e `--forward-connect-to`).

### Come passano i soldi

- **Commissione**: la calcola il server per canale (`beach_site`, `beach_iframe`, `services_site`, `services_iframe`,
  `payment_link`; i tavoli usano il link, l'app il sito), in aggiunta all'importo e mai rimborsata, salvo il pagamento
  arrivato tardi con la postazione già presa.
- **Con commissione**: pagamento sul conto di Summer Booking, girato allo stabilimento meno la commissione; i costi di
  Stripe sono di Summer Booking.
- **Esente**: pagamento diretto sul conto dello stabilimento, senza commissione (il front apre Stripe.js con
  `stripeAccount`).
- **Carta a garanzia e carte salvate**: sempre sul conto di Summer Booking (con la commissione del canale, zero se
  esente), così la carta salvata vale per tutti gli stabilimenti.
- **Contestazioni**: sui pagamenti passati da Summer Booking l'importo e il costo della contestazione si riprendono
  dallo stabilimento e tornano se la contestazione è vinta; se il recupero non riesce, voce nel registro della
  piattaforma (`payment.dispute_recovery_failed`) per il recupero a mano.

### Collegamento del conto (permesso `payments.stripe`)

| Metodo | Rotta | Note |
|---|---|---|
| GET | `/get-stripe-information` | id del conto (`"acct_…"`) o `null`; permesso `catalog.settings` |
| POST | `/stripe-connect-state` | `{ state, expiresAt }`: da mettere nell'indirizzo OAuth di Stripe; vale 10 minuti, una volta, per quell'utente e stabilimento |
| POST | `/connect-stripe` | `{ code, state }` → id del conto; 403 da sessione impersonata |
| DELETE | `/stripe-account` | scollega: annulla i link aperti; 409 `payment.stripe_disconnect_blocked` con importi bloccati o rimborsi in corso |

- Lo stesso conto si collega solo a stabilimenti dello **stesso titolare**; altrimenti 409 `payment.stripe_account_taken`.
- Scollegando, l'accesso al conto si toglie su Stripe solo se nessun altro stabilimento lo usa.
- Se il titolare toglie l'accesso da Stripe, il conto si scollega da tutti gli stabilimenti (webhook).

### Webhook

`POST /webhooks/stripe` (senza login): firma verificata sul corpo così com'è con i due segreti; l'evento si registra
una volta sola e si risponde subito; il job lo elabora rileggendo l'oggetto da Stripe, con fino a 8 tentativi.
Eventi gestiti:
- `payment_intent.succeeded`, `.amount_capturable_updated`, `.payment_failed`, `.canceled`, `.processing`;
- `setup_intent.succeeded`;
- `charge.refunded`, `charge.refund.updated`, `refund.updated`, `refund.failed`;
- `charge.dispute.created`, `charge.dispute.closed`;
- `account.updated`, `account.application.deauthorized`.

Gli altri restano registrati come «ignorati». Il ritorno del browser non conferma niente da solo.

### Pagamento dal sito

La prenotazione online (`POST /api/booking/public/{slug}/reservations`, [90-api-booking.md](90-api-booking.md)) apre il
pagamento e restituisce in `payment` `clientSecret`, `sessionId`, `intentKind`, `commission`, `total`, `stripeAccount`,
`methods`. Il front usa il Payment Element di Stripe.

| Metodo online | Cosa succede |
|---|---|
| `pay_now` | incasso di tutto il totale più la commissione |
| `deposit_half` | incasso dell'acconto (percentuale dello stabilimento, Catalog) più la commissione |
| prenotazione da confermare | con `pay_now`/`deposit_half` l'importo si **blocca** alla richiesta, si incassa alla conferma del gestore, si libera al rifiuto o alla scadenza; solo carta |
| `pay_at_property` (carta a garanzia) | carta salvata (`intentKind = setup`); importo bloccato dal job 2 giorni prima dell'inizio, subito se mancano meno di 2 giorni; carta che scade prima del blocco non accettata |
| `pay_at_property_prepaid` | tessera (numero + email del titolare): il credito si scala subito e la prenotazione risulta pagata; con l'annullo il credito torna tutto |

Rotte pubbliche (senza login, con limite per indirizzo):

| Metodo | Rotta | Note |
|---|---|---|
| GET | `/public/properties/{propertyId}/commission?amount=&channel=site\|iframe&servicesOnly=` | `{ amount, commission, total }` da mostrare prima di pagare |
| GET | `/public/checkouts/{sessionId}` | stato del pagamento per la pagina di ritorno (se aperto, si rilegge da Stripe) |
| POST | `/public/checkouts/{sessionId}/started` | il cliente ha premuto «Paga»: postazioni tenute fino a 10 minuti |

Cliente registrato: `saveCard` salva la carta, `savedCardId` paga con una salvata. Carte: `GET /me/cards`,
`DELETE /me/cards/{id}`.

### Link di pagamento (permesso `payments.links`)

| Metodo | Rotta | Note |
|---|---|---|
| POST | `/reservations/{id}/payment-links` | `{ amount, expiresAt?, cancelReservationOnExpiry, sendEmail, email?, language?, atBookingCreation? }`; con `atBookingCreation: true` (link mandato insieme alla prenotazione appena creata) il link ha origine `booking_creation` e Booking segna la prenotazione per il filtro «Online» |
| POST | `/payment-request-list` | «Richieste di pagamento»: tabella con totali per stato; filtri `status`, `dateFrom`, `dateTo`; la ricerca trova anche il nome del gruppo |
| POST | `/payment-links/{id}/resend` | `{ email? }`; solo link in attesa |
| POST | `/payment-links/bulk-delete` | in attesa = annullato; pagato, scaduto o annullato = tolto dall'elenco |
| GET | `/public/links/{id}` | pagina pubblica: stabilimento, prenotazione, importo, commissione, totale, stato; per un link di gruppo `groupName` e `shares` (`bookingNumber`, `amount`) |
| POST | `/public/links/{id}/checkout` | apre (o riprende) il pagamento per il Payment Element |

- L'importo non supera il residuo; meno del residuo = acconto.
- Scadenza: 24 ore se non indicata, al massimo 60 giorni.
- Commissione del canale `payment_link`.
- Un link nuovo annulla quello aperto della stessa prenotazione; un incasso registrato in cassa lo annulla.
- Alla scadenza: email al cliente, campanella al gestore e, se richiesto, prenotazione annullata. Se il cliente paga
  dopo, vale come pagamento arrivato tardi: conferma se le postazioni sono libere, altrimenti rimborso totale.
- Promemoria al cliente 12 ore prima.
- Dopo la conferma del gestore di una richiesta senza blocco, Booking manda il link nell'email di conferma.

#### Link di gruppo

Un link solo per più prenotazioni di un gruppo, pagato da una persona per tutte. Si crea da Booking:
`POST /api/booking/groups/{id}/payment-links` ([`90-api-booking.md`](90-api-booking.md)), che divide l'importo come il
«Pagamento unico» e chiama Payment con il contratto `IGroupPaymentLinks`.

- Ogni quota non supera il residuo della sua prenotazione (`payment.payment_link_over_balance` con `balance` e
  `reservationId`); ogni prenotazione deve essere attiva (`payment.reservation_not_active` con `reservationId`).
  Scadenza, email e conto Stripe come per il link di una prenotazione.
- Numero, cliente, email e lingua del link sono quelli della prenotazione di chi paga (`reservationId` del link); le
  postazioni sono di tutte, le date vanno dalla prima all'ultima. La scadenza non annulla nessuna prenotazione.
- Nell'elenco e nella risposta: `groupName` e `shares` (`reservationId`, `bookingNumber`, `amount`); per il link di una
  prenotazione `groupName` è null e `shares` vuoto.
- Pagato: un incasso online per ogni prenotazione con la sua quota (stesso metodo, acconto se il link lo è) e il
  «pagato» aggiornato su ognuna. Una prenotazione annullata nel frattempo riceve indietro la sua quota sulla carta.
- Annullato tutto quando una delle sue prenotazioni viene annullata, incassata in cassa o riceve un altro link; un link
  di gruppo nuovo annulla i link aperti delle sue prenotazioni.

### Carta a garanzia e «Richiedi pagamento»

| Metodo | Rotta | Permesso | Note |
|---|---|---|---|
| GET | `/reservations/{id}/online-payments` | `payments.read` | pagamenti online della prenotazione (senza commissione) |
| POST | `/reservations/request-payment` | `payments.links` | `{ reservationIds }` (max 300) → per prenotazione `outcome` |
| POST | `/reservations/{id}/table-deposits/retain` | `payments.links` | `{ chargeIds? }` (id da `online-payments`, null = tutte) → per caparra `outcome` (`captured`, `charged`, `link_sent`, `failed`, `not_available`) |

**Caparra dei tavoli** (`table_deposit`): un pagamento per tavolo prenotato online con la caparra, commissione del
canale `payment_link`, sempre sul conto di Summer Booking. La carta è quella del pagamento della prenotazione (salvata
per l'uso senza il cliente) oppure, senza altro da pagare, una carta salvata apposta (`intentKind: setup`). Si blocca 3
giorni prima dell'inizio della fascia (job dei blocchi), si libera all'inizio del giorno dopo; il gestore la trattiene
solo per intero, fino a fine giornata. Carta rifiutata al blocco: link al cliente per un'altra carta entro 24 ore, poi
la prenotazione si annulla (come la carta a garanzia).

`outcome`:
- `captured`: incassato l'importo bloccato;
- `charged`: blocco scaduto o non ancora fatto, addebitata la carta salvata;
- `link_sent`: la banca chiede la conferma del cliente, mandato un link;
- `failed`: carta rifiutata;
- `not_available`: nessuna carta a garanzia.

Blocco rifiutato dalla banca: il cliente riceve un link per dare un'altra carta entro 24 ore (poi la prenotazione si
annulla), il gestore l'avviso. Il blocco si libera da solo dopo il giorno successivo alla fine.

### Rimborsi

- **Dalla prenotazione** (eliminazione con rimborso, rifiuto, annullo del cliente): la parte online parte sulla carta
  (`refundPendingOnline` resta solo per i pagamenti senza pagamento Stripe, da restituire a mano); la tessera torna
  sempre tutta.
- **«Rimborsa» da «Transazioni»**: `POST /entries/{id}/refund` `{ amount?, mode?, note? }` (permesso
  `payments.refund`). Pagamento online: parte sulla carta, al massimo la parte dello stabilimento ancora da rimborsare
  (`status = pending`). Se il rimborso sulla carta non è riuscito, il gestore registra la restituzione fatta a mano con
  `mode` (`cash`, `bank_transfer`…). Altri incassi: uscita con lo stesso metodo (`status = recorded`).
- **Non riuscito**: l'uscita si storna, campanella al gestore (`refund_failed`).
- **Fatto dalla dashboard di Stripe**: arriva dal webhook e si registra da solo.
- **Pagamento di un link di gruppo**: si rimborsa per prenotazione, al massimo la sua quota ancora da rimborsare (i
  suoi incassi del pagamento meno le uscite collegate allo stesso pagamento). «Rimborsa» e il rimborso dalla
  prenotazione scrivono l'uscita sulla prenotazione giusta. Un rimborso fatto dalla dashboard va alle quote in ordine,
  ognuna fino al suo rimborsabile; se poi non riesce si stornano tutte le sue uscite.

### Riepilogo delle commissioni (systemadmin)

`POST /admin/commission-list` (permesso `platform.manage`): una riga per pagamento online riuscito con cliente, giorno
del pagamento, date della prenotazione, totale senza e con commissione, commissione, stabilimento, città, canale;
totali su tutte le righe filtrate. Filtri `propertyId` (più id), `channel`, `dateFrom`, `dateTo`, `totalMin`,
`totalMax`.

## Non ancora fatto

- Prove con un conto Stripe di prova (pagamento, blocchi, rimborsi, webhook con Stripe CLI).
- Caparra dei tavoli: se il gestore cambia i tavoli di una prenotazione online, le caparre già aperte restano come
  erano.
- Scontrino automatico dopo il pagamento online (Fiskaly).
- Campanella: l'handler di `PaymentActivity` in Notification è ancora vuoto.
- Quello che spetta agli altri moduli è in `documentazione-locale/payment-note-per-altri-moduli.md` e
  `fiskaly-note-per-il-modulo.md` (fuori dal repo).

## Errori del modulo

| Codice | Stato | Quando |
|---|---|---|
| `payment.property_required` | 403 | token senza stabilimento |
| `payment.entry_not_found` | 404 | movimento inesistente o non visibile |
| `payment.entry_not_voidable` | 409 | movimento che non si modifica né si elimina |
| `payment.refund_not_voidable` | 409 | rimborso |
| `payment.entry_already_voided` | 409 | già eliminato o modificato da un'altra richiesta |
| `payment.invalid_amount` | 422 | importo non valido |
| `payment.invalid_mode` | 422 | metodo sconosciuto |
| `payment.export_too_large` | 422 | file oltre le righe massime (`max`) |
| `payment.reminder_not_found` | 404 | promemoria inesistente |
| `payment.prepaid_card_not_found` | 404 | tessera inesistente o eliminata |
| `payment.prepaid_card_exists` | 409 | il cliente ha già una tessera |
| `payment.prepaid_card_customer_not_found` | 404 | cliente inesistente |
| `payment.prepaid_card_customer_without_contacts` | 422 | cliente senza email né telefono |
| `payment.prepaid_card_insufficient_credit` | 422 | credito insufficiente (`balance`) |
| `payment.prepaid_card_has_credit` | 409 | eliminazione con credito senza conferma (`balance`) |
| `payment.prepaid_card_movement_not_found` | 404 | movimento della tessera inesistente |
| `payment.prepaid_card_movement_not_reversible` | 409 | non è un addebito o è già annullato |
| `payment.prepaid_card_without_email` | 422 | invio senza email del titolare |
| `payment.charge_items_mismatch` | 422 | voci dell'addebito che non fanno l'importo |
| `booking.delete_payments_with_refund` | 422 | `deletePayments` insieme al rimborso |
| `booking.delete_payments_forbidden` | 403 | `deletePayments` senza `payments.void` |
| `auth.not_allowed_while_impersonating` | 403 | collegamento Stripe da una sessione impersonata |
| `payment.stripe_code_invalid` | 422 | codice OAuth non valido o già usato |
| `payment.stripe_state_invalid` | 422 | `state` inventato, scaduto, già usato o di un altro utente/stabilimento |
| `payment.stripe_account_taken` | 409 | conto già collegato a uno stabilimento di un altro titolare |
| `payment.stripe_unavailable` | 503 | Stripe non risponde o non è configurato |
| `payment.stripe_not_connected` | 404 | scollegamento senza conto |
| `payment.stripe_disconnect_blocked` | 409 | importi bloccati o rimborsi in corso |
| `payment.online_unavailable` | 422 | stabilimento senza conto Stripe attivo o senza metodi online |
| `payment.checkout_not_found` | 404 | pagamento inesistente |
| `payment.payment_link_not_found` | 404 | link inesistente |
| `payment.payment_link_not_payable` | 409 | link pagato, annullato o scaduto |
| `payment.payment_link_over_balance` | 422 | importo oltre il residuo (`balance`) |
| `payment.payment_link_expiry_invalid` | 422 | scadenza passata o oltre 60 giorni (`maxDays`) |
| `payment.payment_link_without_email` | 422 | invio senza email del cliente |
| `payment.reservation_not_active` | 409 | prenotazione annullata o nel cestino |
| `payment.entry_not_refundable` | 409 | non è un incasso o è già rimborsato tutto |
| `payment.refund_over_available` | 422 | rimborso oltre il rimborsabile (`available`) |
| `payment.refund_mode_required` | 422 | «Rimborsa» su un incasso senza metodo («incassi precedenti» del vecchio gestionale): serve `mode` |
| `payment.card_declined` | 422 | la banca ha rifiutato (`reason`: codice Stripe) |
| `payment.saved_card_not_found` | 404 | carta salvata inesistente o di un altro cliente |
| `payment.prepaid_card_invalid` | 422 | numero ed email non corrispondono a una tessera attiva |
| `payment.idempotency_key_invalid` | 400 | `Idempotency-Key` oltre 100 caratteri |
| `payment.idempotency_key_reused` | 422 | stessa `Idempotency-Key` usata su un'altra rotta o con un altro metodo |
