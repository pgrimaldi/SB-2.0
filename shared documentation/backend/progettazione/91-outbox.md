# Outbox degli eventi fra moduli

> Come il backend consegna gli eventi da un modulo all'altro senza perderli: tabella per schema, regole di
> pubblicazione, consegna, ritentativi e dispatcher.
>
> Codice: `BuildingBlocks.Infrastructure/Messaging/`.
> Test: `BuildingBlocks.Infrastructure.Tests/OutboxTests.cs`.
> Collegati:
> - [20-jobs.md §5.1](20-jobs.md): passaggio a più istanze e a microservizi;
> - [85-promemoria.md](85-promemoria.md): PROMEMORIA-85-7 (limiti noti) e 85-23 (passi fra moduli fuori transazione).

---

## 1. Il problema

Un **evento** è l'avviso che un modulo manda agli altri. Esempi:
- «registrata un'azione»: Audit scrive la voce del registro;
- «cambiati gli incassi di una prenotazione»: Booking aggiorna i totali pagati;
- «tolte postazioni dalla mappa»: Booking annulla o ricollega le prenotazioni.

Prima dell'outbox l'evento si consegnava in memoria, dopo il salvataggio. Se il processo cadeva in mezzo, o se un
gestore andava in errore, l'evento era perso e ne restava solo una riga di log.

Con l'outbox l'evento si **scrive in una tabella prima di essere consegnato**. Una volta scritto non si perde: se la
consegna fallisce, si ritenta.

## 2. I pezzi

| Pezzo | Ruolo |
|---|---|
| `OutboxMessage` + `OutboxModel.AddOutbox` | Riga e mappatura della tabella `outbox_messages`, identica in ogni schema |
| `OutboxPublisher` | Implementa `IIntegrationEventPublisher`: decide dove scrivere l'evento e se consegnarlo subito |
| `OutboxDelivery` | Consegna un evento ai suoi gestori e calcola l'esito (consegnato, da ritentare, fermato) |
| `OutboxDispatcher` | Servizio in background: consegna gli eventi rimasti in coda e i ritentativi |
| `OutboxSignal` | Il «campanello»: il publisher sveglia il dispatcher senza aspettare il giro successivo |
| `IntegrationEventTypes` | Elenco dei tipi di evento (dall'assembly `Shared`), per ricostruire un evento dal JSON |
| `OutboxRegistration` | `AddOutboxMessaging` nell'host, `AddModuleOutbox<TContext>(schema)` in ogni modulo |

## 3. La tabella

Una per modulo, nel suo schema: `booking.outbox_messages`, `payment.outbox_messages`, … (migration `AddOutbox` nei 12
moduli).

| Colonna | Significato |
|---|---|
| `id` | L'`EventId` dell'evento |
| `event_type` | Nome completo del tipo, per esempio `Shared.Contracts.Payment.ReservationPaymentsChanged` |
| `payload` | L'evento in JSON (`jsonb`) |
| `occurred_at`, `created_at` | Istante dell'evento e della scrittura in outbox |
| `next_attempt_at` | Da quando il dispatcher può prenderlo |
| `attempts` | Tentativi falliti |
| `delivered_handlers` | Gestori che lo hanno già ricevuto (`text[]`) |
| `last_error` | Ultimo errore di consegna |
| `processed_at` | Consegnato a tutti i gestori |
| `failed_at` | Tentativi esauriti: non si ritenta più |

Ci sono due indici parziali:
- `ix_<schema>_outbox_messages_due` su `next_attempt_at`, per gli eventi ancora da consegnare;
- `ix_<schema>_outbox_messages_processed` su `processed_at`, per la pulizia.

## 4. Cosa succede a `PublishAsync`

Il codice dei moduli chiama sempre `PublishAsync(evento)`. Il publisher guarda **il modulo che pubblica**:
- di norma è il modulo del namespace del contratto, `Shared.Contracts.<Modulo>`;
- per `AuditEntryRecorded` è il modulo della voce (`SourceModule`).

Poi guarda in che stato è il contesto di quel modulo nella richiesta.

### 4.1 Dentro la propria transazione, o prima del proprio salvataggio

Vale quando il contesto del modulo ha una transazione aperta o modifiche non ancora salvate:
- l'evento si aggiunge a quel contesto e **si salva nello stesso commit** dell'azione;
- se l'azione va in rollback o non si salva, l'evento non esiste;
- lo consegna il dispatcher, svegliato dal campanello, circa 150 ms dopo il commit;
- a fine richiesta, un evento aggiunto ma mai salvato produce un avviso nel log («pubblicato ma mai salvato»). Il
  motivo è un'azione fallita, ed è giusto così, oppure un chiamante che non salva, ed è un difetto.

È l'unico caso **atomico**: azione ed evento esistono insieme o non esistono.

### 4.2 Dopo il proprio salvataggio (il caso più comune)

- L'evento si salva da solo, con un suo commit, nell'outbox del modulo.
- Si consegna **subito, nella stessa richiesta**, come prima dell'outbox: i gestori vedono l'utente corrente, e le loro
  modifiche finiscono nella risposta.
- Se tutti i gestori riescono, la riga diventa «consegnata»; se uno fallisce, resta da ritentare e il dispatcher viene
  svegliato.
- Azione ed evento sono due commit vicini: se il processo cade proprio fra i due, l'evento manca. Per l'atomicità si
  pubblica prima di salvare (§4.1).

### 4.3 La transazione di un altro modulo non conta

Esempio: la spunta «Pagato».
1. Booking apre una transazione e chiama Payment.
2. Payment salva l'incasso con il proprio contesto, poi pubblica `ReservationPaymentsChanged`.
3. Il contesto di Payment non ha transazioni né modifiche in sospeso, quindi vale §4.2: l'evento si consegna subito.
4. Il gestore di Booking aggiorna i totali dentro la transazione di Booking, e la risposta li contiene.

Se l'evento si legasse alla transazione di Booking succederebbero due cose sbagliate:
- la risposta uscirebbe con i totali vecchi;
- un rollback di Booking cancellerebbe l'evento di un incasso già salvato da Payment.

### 4.4 Modulo non riconosciuto

Vale se il namespace dell'evento non corrisponde a un modulo con outbox. L'evento si lega:
1. al primo contesto in transazione;
2. altrimenti al primo con modifiche in sospeso;
3. altrimenti si salva nel contesto usato dalla richiesta e si consegna subito.

Se l'host non ha moduli con outbox (strumenti, test), l'evento si consegna direttamente, senza tabella.

## 5. Consegna e ritentativi

- I gestori (`IIntegrationEventHandler<TEvento>`) vengono chiamati **uno alla volta**. Se uno fallisce, gli altri
  ricevono comunque l'evento.
- `delivered_handlers` ricorda chi l'ha già ricevuto: a un nuovo tentativo si chiamano solo i gestori che avevano
  fallito.
- **Attesa dopo un errore:** 15 s al primo, poi raddoppia a ogni tentativo fino a 1 ora.
- **Dopo 10 tentativi** l'evento si ferma: `failed_at` valorizzato, errore nel log. Resta in tabella per l'analisi e
  non viene più ripreso.

## 6. Il dispatcher

- Gira nell'host web (`OutboxDispatcher`, registrato da `AddOutboxMessaging`). Si sveglia ogni 5 s, oppure subito
  quando suona il campanello.
- **Una sola istanza lavora.** A ogni giro prende l'advisory lock `outbox.dispatcher`
  (`BuildingBlocks.Infrastructure/Persistence/JobLock.cs`); se lo tiene un'altra istanza, salta il giro.
- **Per ogni modulo** legge fino a 50 eventi con `processed_at` e `failed_at` vuoti e `next_attempt_at` già passato.
  Li consegna in ordine di creazione, ciascuno in uno scope suo.
- **L'evento si ricostruisce dal JSON** con il nome del tipo. Un tipo sconosciuto (evento rinominato o spostato) ferma
  l'evento con `failed_at`.
- **Niente doppia consegna.** Un evento che la richiesta consegna da sé (§4.2) diventa visibile al dispatcher solo dopo
  30 s (`ImmediateDeliveryGrace`). Se nel frattempo la richiesta l'ha consegnato, il dispatcher non lo vede mai.
- **Pulizia.** Una volta all'ora cancella gli eventi consegnati da più di 7 giorni.

## 7. Configurazione (sezione `Outbox`)

| Chiave | Default | Significato |
|---|---|---|
| `PollInterval` | 5 s | Intervallo fra due giri del dispatcher, oltre ai risvegli |
| `ImmediateDeliveryGrace` | 30 s | Pausa prima che il dispatcher prenda un evento in consegna immediata |
| `MaxAttempts` | 10 | Tentativi falliti dopo i quali l'evento si ferma |
| `FirstRetryDelay` | 15 s | Attesa dopo il primo errore (poi raddoppia) |
| `MaxRetryDelay` | 1 h | Tetto dell'attesa fra due tentativi |
| `KeepProcessedFor` | 7 giorni | Quanto restano in tabella gli eventi consegnati |

## 8. Regole per chi scrive codice

1. **Gestori idempotenti.** Per via dei ritentativi, lo stesso `EventId` può arrivare due volte. Audit scarta i doppioni
   con un indice unico sull'id dell'evento; gli altri gestori devono dare lo stesso risultato se ripetuti.
2. **Per l'atomicità si pubblica prima di salvare**, o dentro la propria transazione. È la regola per i moduli nuovi
   (Payment, Fiskaly); il codice esistente che pubblica dopo il salvataggio funziona com'è (§4.2).
3. **Gli eventi stanno in `Shared.Contracts.<Modulo>`**, con il modulo che li pubblica nel namespace: da lì il
   publisher capisce di chi sono.
4. **Non si rinomina né si sposta un evento** mentre ce ne sono in coda: il dispatcher non li ricostruirebbe più.
   Prima si svuota la coda.
5. **Un gestore non deve contare sull'utente corrente.** Nella consegna immediata c'è, in quella del dispatcher no.
6. **Modulo nuovo, due righe:**
   - `modelBuilder.AddOutbox(Schema)` in `OnModelCreating`, dopo `HasDefaultSchema`;
   - `services.AddModuleOutbox<DbContext>(DbContext.Schema)` nella registrazione della persistenza.
   
   Poi una migration del modulo.

## 9. Limiti noti

- **Utente corrente nella consegna del dispatcher.** Ritentativi ed eventi salvati con l'azione si consegnano senza
  richiesta. Oggi riguarda `MapSpotsChangedHandler` e `ReservationPaymentsChangedHandler` di Booking: la loro voce di
  audit risulterebbe senza operatore.
- **Pubblicazione dopo il salvataggio.** Restano due commit; i casi da sistemare sono censiti in PROMEMORIA-85-23.
- **Dati personali nel payload.** Gli eventi contengono nomi ed email e restano 7 giorni, con una pulizia tecnica che
  non passa da `privacy_retention_policies`. Da confermare o da aggiungere come policy.

## 10. Microservizi

Quando un modulo diventa un servizio separato:
- **la tabella c'è già**: l'outbox è nel suo schema, che si sposta con lui;
- **cambia il dispatcher**: invece di chiamare i gestori nello stesso processo, pubblica su una coda (SQS);
- **i gestori non cambiano**: sono già idempotenti sull'`EventId`, e la consegna «almeno una volta» di una coda non
  cambia il loro contratto;
- **la consegna immediata nella stessa richiesta (§4.2) sparisce**: un servizio non chiama i gestori di un altro, quindi
  i loro effetti arrivano in modo asincrono e la risposta non li contiene più. Prima dell'estrazione vanno rivisti i
  punti in cui la risposta conta su un gestore di un altro modulo (per esempio i totali pagati dopo «Pagato»).
