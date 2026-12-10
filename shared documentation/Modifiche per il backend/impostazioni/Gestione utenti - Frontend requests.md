# Gestione utenti - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Gestione utenti** del gestionale funzioni come la vuole il
frontend: il controllo fra email e nome utente nei salvataggi degli utenti, due dettagli di ordine (dei controlli di
`get-selected-user` e delle voci del registro) e i codici di azione del registro per le azioni che nessun modulo registra
ancora. Il documento è pensato per chi li implementa (anche un agente).

La pagina è `/settings/user-management`; la schermata del registro è `/settings/user-management/logs`.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 2 | POST | `/api/identity/property-users/create-user`, `/api/identity/property-users/update-user` | Un'email uguale al nome utente di un altro account risponde 409 `account.email_taken` |
| 3 | GET | `/api/identity/property-users/get-selected-user` | Lo stabilimento del token si controlla prima dell'id |
| 5 | POST | `/api/audit/entries-list`, `/api/audit/export-log` | A parità di data, con `occurredAt` crescente, le voci più recenti prima |
| 9 | | Registro | I codici delle azioni che nessun modulo registra ancora |

## 2. Email e nome utente

L'accesso cerca quello che si scrive sia tra le email sia tra i nomi utente (`AccountRepository.FindForLoginAsync`,
`Module.Identity/Infrastructure/Repositories/AccountRepository.cs:25-35`) e, se lo trova in due account, fa entrare
quello con l'ultimo accesso più recente. L'unicità invece oggi si controlla una colonna alla volta: `StaffService.CreateFromPanelAsync` e
`UpdateFromPanelAsync` controllano solo `EmailExistsAsync` (`StaffService.cs:100` e `:147`, `AccountRepository.cs:56-66`),
che guarda solo le email: `create-user` e `update-user` accettano un'email uguale al nome utente di un altro account, e
da quel momento chi scrive quel testo per entrare può finire sull'account sbagliato, e il suo proprietario non riesce
più a entrare.

- Un'email uguale al nome utente di un altro account non eliminato, senza spazi ai lati e senza distinguere maiuscole
  (come `FindForLoginAsync`), risponde 409 `account.email_taken`, come un'email già usata, e niente cambia.
- La regola è quella di `../Account - Frontend requests.md` (sezione 6, "Email e nome utente"), che vale per ogni API
  che scrive email o nome utente. Cosa fare degli account che nel database hanno già un nome utente uguale all'email di
  un altro lo decide lo sviluppatore, una volta per tutti e due i documenti: l'agente glielo chiede prima di scrivere
  codice.

Il frontend mostra `account.email_taken` sotto il campo Email, come oggi.

## 3. `get-selected-user`: ordine dei controlli

L'ordine è quello comune (`Informazioni per il frontend/Impostazioni - Risposte del backend.md`, punto 2.12): prima lo
stabilimento del token (403 `account.property_required`), poi l'utente (404 `account.not_found`). Oggi
`StaffService.GetSelectedAsync` legge l'id con `ParseUserId` prima di `GetManageableAsync`
(`Module.Identity/Application/Services/StaffService.cs:119` e `:308-309`): con un token senza stabilimento e un `idUser`
che non è un GUID risponde 404 invece di 403. `UpdateFromPanelAsync` ha già l'ordine giusto (`RequirePropertyId` a
`:130`).

## 5. Registro: ordine a parità di data

Con una colonna ordinata, a parità di valore vengono prima le voci più recenti (`occurredAt`, poi `idAuditEntry`,
decrescenti), come fa già `AuditEntryRepository.Sort` per le altre colonne
(`Module.Audit/Infrastructure/Repositories/AuditEntryRepository.cs:108`). Con `sortField` `occurredAt` e
`sortDirection` `ascending`, le voci con lo stesso `occurredAt` vanno quindi per `idAuditEntry` decrescente; oggi vanno
per id crescente (`ThenBy(e => e.Id)`, `:101-102`). Vale per `entries-list` e per il file di `export-log`, che usano lo
stesso ordine.

## 9. Codici di azione del registro

La schermata del registro traduce e filtra le azioni con i codici di `AuditActionCodes`
(`Shared/Contracts/Audit/AuditActionCodes.cs`). Di un codice che non conosce mostra il codice, e non lo ha nel filtro.

- **I codici che ci sono non si rinominano** e non se ne aggiungono altri per le stesse azioni.
- **Le azioni che oggi nessuno registra**, quando i loro moduli le scriveranno, usano **questi codici** (categoria
  `Operator`, come le azioni degli operatori di oggi), che il frontend ha già tradotto:

| Codice | Testo del frontend (italiano) | Modulo |
|---|---|---|
| `booking.entrance_added` | Ingresso segnalato | Prenotazioni (`Module.Booking`) |
| `cash.pre_bill_printed` | Preconto stampato | Cassa e stampa fiscale (`Module.FiscalPrint` / `Module.Fiskaly`) |
| `cash.receipt_printed` | Scontrino stampato | Cassa e stampa fiscale (`Module.FiscalPrint` / `Module.Fiskaly`) |
| `order.marked_done` | Ordine segnalato come evaso | Ordini |
| `order.marked_not_done` | Ordine segnalato come non evaso | Ordini |

Se un'azione non serve o il backend ne vuole un'altra, va deciso insieme: il frontend allinea il suo elenco. Per ogni
voce, `bookingNumber` e `spotLabel` sono valorizzati quando l'azione riguarda una prenotazione o una postazione, come per
le altre voci.

`booking.entrance_added` è «Segnala ingresso» del pannello della prenotazione, non il check-in (che ha già
`booking.reservation_checked_in`). La scrive `POST /api/booking/reservations/{id}/entrances`
(`ReservationService.AddEntranceAsync`, `Module.Booking/Application/Services/ReservationService.cs:401-416`) solo quando
crea l'ingresso della postazione per oggi, come `RemoveEntranceAsync` scrive già `booking.entrance_removed` con
`line.SpotLabelSnapshot` (`:428`): se l'ingresso c'era già o la chiamata fallisce, nessuna voce. Il codice fa coppia con
`booking.entrance_removed` (`Shared/Contracts/Audit/AuditActionCodes.cs:190`).

## Verifica

1. `create-user` con un'email uguale al nome utente di un altro account (anche con maiuscole diverse o spazi ai lati):
   409 `account.email_taken` e nessun account creato. `update-user` che cambia l'email in quella: 409 e niente cambia.
2. `get-selected-user` con un token senza stabilimento e `idUser` `"abc"`: 403 `account.property_required`.
3. Due voci con lo stesso `occurredAt`, `sortField` `occurredAt` e `sortDirection` `ascending`: viene prima quella con
   `idAuditEntry` più alto, in `entries-list` e nel file di `export-log`.
4. I codici della sezione 9, quando i loro moduli registrano le azioni, sono quelli della tabella, con la categoria
   `Operator`, e `GET /api/audit/action-codes` li restituisce.
5. `POST /api/booking/reservations/{id}/entrances` su una postazione senza ingresso oggi: una voce
   `booking.entrance_added` con `bookingNumber` e `spotLabel` della postazione; la stessa chiamata ripetuta nello stesso
   giorno non scrive una seconda voce.
