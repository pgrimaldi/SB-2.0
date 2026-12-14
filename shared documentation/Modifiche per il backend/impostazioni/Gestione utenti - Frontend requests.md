# Gestione utenti - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Gestione utenti** del gestionale funzioni come la vuole il
frontend: il controllo fra email e nome utente nei salvataggi degli utenti, due dettagli di ordine (dei controlli di
`get-selected-user` e delle voci del registro), i codici di azione del registro per le azioni che nessun modulo registra
ancora, gli utenti cancellati nel vecchio sistema, che oggi arrivano come attivi, e le ricerche con «_», «%» o «\», che
oggi non trovano niente in nessuna tabella. Il documento è pensato per chi li implementa (anche un agente).

La pagina è `/settings/user-management`; la schermata del registro è `/settings/user-management/logs`.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 2 | POST | `/api/identity/property-users/create-user`, `/api/identity/property-users/update-user` | Un'email uguale al nome utente di un altro account risponde 409 `account.email_taken` |
| 3 | GET | `/api/identity/property-users/get-selected-user` | Lo stabilimento del token si controlla prima dell'id |
| 5 | POST | `/api/audit/entries-list`, `/api/audit/export-log` | A parità di data, con `occurredAt` crescente, le voci più recenti prima |
| 9 | | Registro | I codici delle azioni che nessun modulo registra ancora |
| 10 | | Travaso dei dati | Gli utenti cancellati nel vecchio sistema non arrivano come attivi |
| 11 | | Tutte le ricerche (`search`) | «_», «%» e «\» nel testo cercato valgono come caratteri |

## 2. Email e nome utente

L'accesso cerca quello che si scrive sia tra le email sia tra i nomi utente (`AccountRepository.FindForLoginAsync`,
`Module.Identity/Infrastructure/Repositories/AccountRepository.cs:31-41`) e, se lo trova in due account, fa entrare
quello con l'ultimo accesso più recente. L'unicità invece oggi si controlla una colonna alla volta: `StaffService.CreateFromPanelAsync` e
`UpdateFromPanelAsync` controllano solo `EmailExistsAsync` (`StaffService.cs:101` e `:149`, `AccountRepository.cs:62-72`),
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
(`Module.Identity/Application/Services/StaffService.cs:120` e `:313-314`): con un token senza stabilimento e un `idUser`
che non è un GUID risponde 404 invece di 403. `UpdateFromPanelAsync` ha già l'ordine giusto (`RequirePropertyId` a
`:132`).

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
(`ReservationService.AddEntranceAsync`, `Module.Booking/Application/Services/ReservationService.cs:413-428`) solo quando
crea l'ingresso della postazione per oggi, come `RemoveEntranceAsync` scrive già `booking.entrance_removed` con
`line.SpotLabelSnapshot` (`:440`): se l'ingresso c'era già o la chiamata fallisce, nessuna voce. Il codice fa coppia con
`booking.entrance_removed` (`Shared/Contracts/Audit/AuditActionCodes.cs:192`).

## 10. Utenti cancellati nel vecchio sistema

Su DEV la tabella della pagina (`POST /api/identity/property-users/users-list`) mostra anche account con l'email nella
forma `del_<giorno>/<mese>/<anno>_<email>`, con il ruolo Amministratore o Bagnino; a volte la stessa email compare più
volte con date diverse. Il backend di oggi non scrive email così: `StaffService.DeleteAsync`
(`Module.Identity/Application/Services/StaffService.cs:268-276`) segna l'account come eliminato (`Account` è
`ISoftDeletable`, `BuildingBlocks.Infrastructure/Persistence/SoftDeleteInterceptor.cs`) e il filtro globale lo toglie da
tutte le letture (`ApplySoftDeleteQueryFilter`, `Module.Identity/Infrastructure/DbContext.cs:81`); l'email anonima che
usa è un'altra (`Account.AnonymizedEmail`, `Module.Identity/Domain/Entities/Account.cs:100`). Sono quindi account
cancellati nel vecchio sistema, arrivati con il travaso dei dati come account attivi (`deleted_at` `null`).

Così compaiono nella tabella, nella combobox degli utenti (`user-combobox`, `StaffService.ComboboxAsync`) e nei filtri
del registro, e il titolare può modificarli come utenti veri. L'accesso cerca anche fra i nomi utente
(`AccountRepository.FindForLoginAsync`, `Module.Identity/Infrastructure/Repositories/AccountRepository.cs:31-41`): se
questi account hanno ancora un nome utente e una password, chi li usava può ancora entrare.

**Cosa ci serve**: gli account cancellati nel vecchio sistema non arrivano come attivi, né nei travasi futuri né in quelli
già fatti. Come riconoscerli (il prefisso `del_` o un dato del vecchio sistema) e se travasarli come eliminati
(`deleted_at` valorizzato) o non travasarli lo decide lo sviluppatore: l'agente glielo chiede, insieme al controllo su
nome utente e password di quelli già travasati.

Il frontend non cambia: mostra gli utenti che il backend restituisce.

## 11. Ricerche con «_», «%» e «\»

Il testo della ricerca delle tabelle (`search`) deve trovare «_», «%» e «\» come caratteri. Oggi un testo che ne contiene
uno non trova niente: su DEV, in questa pagina, `users-list` con `"search": "del_"` risponde `{"total":0,"rows":[]}`,
mentre con `"del"` restituisce anche gli account `del_…` della sezione 10. Il frontend manda il testo come è scritto
(senza spazi ai lati, da 3 caratteri in su).

`LikePattern.Contains` e `StartsWith` mettono `\` davanti a `\`, `%` e `_`
(`BuildingBlocks.Infrastructure/Persistence/LikePattern.cs:10`), ma nessuna chiamata a `EF.Functions.ILike` passa il
carattere di escape. Con Npgsql.EntityFrameworkCore.PostgreSQL 10.0.3 (`BuildingBlocks.Infrastructure.csproj:42`),
`EF.Functions.ILike(a.Email, pattern)` diventa `a."Email" ILIKE @pattern ESCAPE ''`, che toglie a `\` il valore di escape:
«del_» cerca quindi `del\` seguito da un carattere qualsiasi. `EF.Functions.ILike(a.Email, pattern, "\\")` diventa
`ILIKE @pattern ESCAPE '\'` e il testo si cerca com'è.

- **Ogni** `EF.Functions.ILike` con un pattern di `LikePattern` passa come terzo argomento il carattere di escape `"\\"`,
  da una costante pubblica di `LikePattern`, così il carattere che mette `Escape` e quello della query sono lo stesso.
- Oggi sono 40 chiamate in 13 file (su alcune righe ce n'è più di una), tutte in `Infrastructure/Repositories/` del modulo:

| Modulo | File | Righe |
|---|---|---|
| `Module.Audit` | `AuditEntryRepository.cs` | 77, 78, 79 |
| `Module.Booking` | `BookingGroupRepository.cs` | 43 |
| `Module.Booking` | `ReservationRepository.cs` | 97, 468, 469, 471 |
| `Module.Catalog` | `AgreementRepository.cs` | 20 |
| `Module.Catalog` | `CatalogRepositories.cs` | 194 |
| `Module.Catalog` | `DiscountRepository.cs` | 26, 48 |
| `Module.Catalog` | `PlatformRepository.cs` | 23, 24 |
| `Module.Catalog` | `PriceListRepository.cs` | 22, 74 |
| `Module.Catalog` | `PublicCatalogRepository.cs` | 25, 26, 127, 143 |
| `Module.Catalog` | `SeasonSectorRepositories.cs` | 98 |
| `Module.Catalog` | `ServiceCatalogRepository.cs` | 23, 112, 138, 161 |
| `Module.Identity` | `AccountRepository.cs` | 86 |
| `Module.Identity` | `CustomerRepository.cs` | 42, 86, 87, 88, 89 |

Il frontend non cambia.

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
6. Dopo il travaso, `users-list` e `user-combobox` non restituiscono account con l'email che inizia per `del_`, e
   l'accesso con il nome utente di un account cancellato nel vecchio sistema risponde 401 `auth.invalid_credentials`.
7. Con due account `a_b@example.com` e `axb@example.com`, `users-list` con `"search": "a_b"` restituisce solo il primo e
   con `"search": "a%b"` nessuno dei due; lo stesso vale per le altre ricerche della sezione 11.
