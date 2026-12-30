# API Summer Booking

Elenco di tutte le API usate dal frontend, divise per sezione: rotta, payload e risposta, in JSON e in tabella con un esempio per ogni property. I dati degli esempi sono inventati. Errori, header e regole comuni sono in `API_CONTRACTS.docx`.

Ogni chiamata, tranne `/api/identity/auth/login`, `/api/identity/auth/refresh` e `/api/identity/auth/logout`, porta l'header `Authorization: Bearer <accessToken>`.

## /auth

### POST `/api/identity/auth/login`

Accesso.

#### Payload

```json
{
  "email": "mario.rossi@example.com",
  "password": "password-digitata",
  "remember": true,
  "app": "hub"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `email` | string | `mario.rossi@example.com` |
| `password` | string | `password-digitata` |
| `remember` | boolean | `true` |
| `app` | string | `hub` |

#### Response

Stato: 200 OK.

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.firma-di-esempio",
  "expiresIn": 604800,
  "user": {
    "id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c",
    "email": "mario.rossi@example.com",
    "role": "manager",
    "propertyId": "5b1f3c7e-2d4a-4e8b-9c1d-7a6e5f4b3c2d"
  }
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `accessToken` | string | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.firma-di-esempio` |
| `expiresIn` | number (intero) | `604800` |
| `user` | AuthUser (oggetto) | `{"id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c", "email": "mario.rossi@example.com", "role": "manager", "propertyId": "5b1f3c7e-2d4a-4e8b-9c1d-7a6e5f4b3c2d"}` |
| `user.id` | string (UUID) | `0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c` |
| `user.email` | string | `mario.rossi@example.com` |
| `user.role` | string | `manager` |
| `user.propertyId` | string (UUID) | `5b1f3c7e-2d4a-4e8b-9c1d-7a6e5f4b3c2d` |
| `Set-Cookie (header)` | cookie HttpOnly del refresh token | `sb_rt=<refresh-token>; HttpOnly; Secure; SameSite=Strict; Path=/api/identity; Max-Age=2592000` |

Stato: 200 OK, con la verifica in due passaggi attiva: senza sessione né cookie. Il frontend non la gestisce ancora: non
apre la sessione, non tiene `mfaToken` e il popup resta aperto con il messaggio `error.client.two_factor_unsupported`.

```json
{
  "twoFactorRequired": true,
  "mfaToken": "mfa-token-di-esempio",
  "expiresIn": 300
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `twoFactorRequired` | boolean | `true` |
| `mfaToken` | string | `mfa-token-di-esempio` |
| `expiresIn` | number (intero, secondi di validità di `mfaToken`) | `300` |

### POST `/api/identity/auth/refresh`

Rinnovo del token.

#### Payload

Nessun corpo: la richiesta porta solo il cookie del refresh token, inviato dal browser in automatico.

#### Response

Stato: 200 OK.

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.firma-di-esempio",
  "expiresIn": 604800,
  "user": {
    "id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c",
    "email": "mario.rossi@example.com",
    "role": "manager",
    "propertyId": "5b1f3c7e-2d4a-4e8b-9c1d-7a6e5f4b3c2d"
  }
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `accessToken` | string | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.firma-di-esempio` |
| `expiresIn` | number (intero) | `604800` |
| `user` | AuthUser (oggetto) | `{"id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c", "email": "mario.rossi@example.com", "role": "manager", "propertyId": "5b1f3c7e-2d4a-4e8b-9c1d-7a6e5f4b3c2d"}` |
| `user.id` | string (UUID) | `0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c` |
| `user.email` | string | `mario.rossi@example.com` |
| `user.role` | string | `manager` |
| `user.propertyId` | string (UUID) | `5b1f3c7e-2d4a-4e8b-9c1d-7a6e5f4b3c2d` |
| `Set-Cookie (header)` | cookie HttpOnly del refresh token | `sb_rt=<refresh-token>; HttpOnly; Secure; SameSite=Strict; Path=/api/identity; Max-Age=2592000` |

### POST `/api/identity/auth/logout`

Uscita.

#### Payload

Nessun corpo: la richiesta porta solo il cookie del refresh token, inviato dal browser in automatico.

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

| Property | Tipo | Esempio |
|---|---|---|
| `Set-Cookie (header)` | cancella il cookie del refresh token | `sb_rt=; HttpOnly; Secure; SameSite=Strict; Path=/api/identity; Max-Age=0` |

## /identity

### GET `/api/identity/me`

Utente collegato: permessi e dati del popup Account, letti quando si apre la sessione.

#### Payload

Nessun corpo e nessun parametro: è una GET, l'utente viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c",
  "email": "sara.conti@example.com",
  "firstName": "Sara",
  "lastName": "Conti",
  "phoneCountryCode": "39",
  "phone": "333 123 4567",
  "emailIsContact": true,
  "phoneIsContact": false,
  "language": "it",
  "profilePictureUrl": null,
  "role": "manager",
  "propertyId": "8d2f4b6a-1c3e-4a5b-9c7d-2e4f6a8b0c1d",
  "permissions": [
    "customers.read",
    "customers.contacts",
    "customers.write",
    "catalog.read",
    "inventory.read",
    "agreements.manage",
    "revenue.manage",
    "bookings.read",
    "bookings.list",
    "bookings.planner",
    "bookings.amounts",
    "bookings.write",
    "bookings.move",
    "bookings.online",
    "bookings.pricing",
    "bookings.checkin",
    "bookings.delete",
    "payments.record"
  ],
  "hasPassword": true,
  "loginMethod": "normal",
  "notificationSounds": [
    "management_booking",
    "online_booking"
  ],
  "dateBarShown": true,
  "futureOccupationDateHidden": false,
  "newsSectionEnabled": true,
  "isResourceScopeRestricted": false,
  "resourceScopes": [],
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
  "allFeaturesUnlocked": true,
  "impersonatedBy": null,
  "version": "6f1d0c2a9b3e"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `email` | string | `sara.conti@example.com` |
| `firstName` | string \| null | `Sara` |
| `lastName` | string \| null | `Conti` |
| `phoneCountryCode` | string \| null | `39` |
| `phone` | string \| null | `333 123 4567` |
| `emailIsContact` | boolean | `true` |
| `phoneIsContact` | boolean | `false` |
| `language` | string | `it` |
| `permissions` | string[] | `["customers.read", "customers.contacts", "customers.write", "catalog.read", "inventory.read", "agreements.manage", "revenue.manage", "bookings.read", "bookings.list", "bookings.planner", "bookings.amounts", "bookings.write", "bookings.move", "bookings.online", "bookings.pricing", "bookings.checkin", "bookings.delete", "payments.record"]` |
| `notificationSounds` | string[] (enum NotificationSoundScope) | `["management_booking", "online_booking"]` |
| `dateBarShown` | boolean | `true` |
| `futureOccupationDateHidden` | boolean | `false` |
| `accountTwoFactorEnabled` | boolean | `false` |
| `newsSectionEnabled` | boolean | `true` |
| `subscription` | SubscriptionSummary (oggetto) \| null | `{"licensePlanCode": "premium", "licensePlanLabel": "Premium", "monthsToExpiry": 2}` |
| `subscription.licensePlanCode` | string | `premium` |
| `subscription.licensePlanLabel` | string | `Premium` |
| `subscription.monthsToExpiry` | number | `2` |
| `version` | string | `6f1d0c2a9b3e` |

### PUT `/api/identity/me`

Popup Account: "Salva", tutti i dati tranne la password. Header `If-Match` con la `version` letta; `currentPassword`
solo quando cambia l'email o il cellulare o si accende o si spegne la 2FA dell'account, altrimenti `null`. Con `phone`
`null`, `phoneIsContact` è sempre `false`: con la casella accesa il frontend chiede il numero. Una nuova email si salva
in due passi: con `emailCode` `null` il backend non salva niente, manda un codice al nuovo indirizzo e risponde 202;
poi lo stesso corpo con il codice in `emailCode` salva tutto.

#### Payload

```json
{
  "email": "sara.conti@example.com",
  "firstName": "Sara",
  "lastName": "Conti",
  "phoneCountryCode": "39",
  "phone": "333 123 4567",
  "emailIsContact": true,
  "phoneIsContact": false,
  "notificationSounds": [
    "management_booking",
    "online_booking"
  ],
  "dateBarShown": true,
  "futureOccupationDateHidden": false,
  "accountTwoFactorEnabled": false,
  "newsSectionEnabled": true,
  "currentPassword": null,
  "emailCode": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `email` | string | `sara.conti@example.com` |
| `firstName` | string \| null | `Sara` |
| `lastName` | string \| null | `Conti` |
| `phoneCountryCode` | string \| null | `39` |
| `phone` | string \| null | `333 123 4567` |
| `emailIsContact` | boolean | `true` |
| `phoneIsContact` | boolean | `false` |
| `notificationSounds` | string[] (enum NotificationSoundScope) | `["management_booking", "online_booking"]` |
| `dateBarShown` | boolean | `true` |
| `futureOccupationDateHidden` | boolean | `false` |
| `accountTwoFactorEnabled` | boolean | `false` |
| `newsSectionEnabled` | boolean | `true` |
| `currentPassword` | string \| null | `null` |
| `emailCode` | string \| null | `null` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/identity/me`, con i dati salvati e la nuova `version` (anche nell'header
`ETag`). Dopo una nuova email (con il codice) o la 2FA accesa o spenta il backend chiude tutte le
sessioni dell'account, anche l'access token di questo browser: la risposta ha in più `session` (`AuthSession`:
`accessToken`, `expiresIn` e `user`, come il login) e un nuovo cookie del refresh, e il frontend usa subito il nuovo
`accessToken` (`AuthBehaviour.renewWith`). Senza questi cambi `session` non c'è.

Stato: 202 Accepted, con una nuova email ed `emailCode` `null`: niente salvato, il codice è stato mandato al nuovo
indirizzo.

```json
{
  "emailCodeRequired": true,
  "expiresIn": 600
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `emailCodeRequired` | boolean | `true` |
| `expiresIn` | number (secondi di validità del codice) | `600` |

### POST `/api/identity/me/password`

Popup Account: "Reimposta password". Le due password vanno così come sono scritte, senza togliere spazi; "Ripeti nuova
password" resta nel frontend. Il backend chiude tutte le sessioni dell'account e ne apre una nuova per questo browser,
con un nuovo cookie del refresh token: il frontend la manda nel turno del lucchetto del cookie (`AuthBehaviour.renew`)
e tiene il nuovo access token.

#### Payload

```json
{
  "currentPassword": "Vecchia-Password1",
  "newPassword": "Nuova-Password1"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `currentPassword` | string | `Vecchia-Password1` |
| `newPassword` | string | `Nuova-Password1` |

#### Response

Stato: 200 OK: lo stesso corpo di POST `/api/identity/auth/login`, con il nuovo cookie del refresh token.

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.firma-di-esempio",
  "expiresIn": 604800,
  "user": {
    "id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c",
    "email": "sara.conti@example.com",
    "role": "manager",
    "propertyId": "8d2f4b6a-1c3e-4a5b-9c7d-2e4f6a8b0c1d"
  }
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `accessToken` | string | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.firma-di-esempio` |
| `expiresIn` | number (intero) | `604800` |
| `user` | AuthUser (oggetto) | `{"id": "0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c", "email": "sara.conti@example.com", "role": "manager", "propertyId": "8d2f4b6a-1c3e-4a5b-9c7d-2e4f6a8b0c1d"}` |
| `user.id` | string (UUID) | `0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c` |
| `user.email` | string | `sara.conti@example.com` |
| `user.role` | string | `manager` |
| `user.propertyId` | string (UUID) | `8d2f4b6a-1c3e-4a5b-9c7d-2e4f6a8b0c1d` |
| `Set-Cookie (header)` | cookie HttpOnly del nuovo refresh token | `sb_rt=<refresh-token>; HttpOnly; Secure; SameSite=Strict; Path=/api/identity; Max-Age=2592000` |

### POST `/api/identity/property-users/users-list`

Gestione utenti: elenco.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "example.com",
  "filters": [],
  "sortField": "email",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `example.com` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `email` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d01",
      "email": "giulia.ferri@example.com",
      "phoneCountryCode": "39",
      "phone": "3401112201",
      "role": "superadmin"
    },
    {
      "idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d02",
      "email": "marco.bianchi@example.com",
      "phoneCountryCode": "39",
      "phone": "3401112202",
      "role": "admin"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | UserItem[] (array di oggetti) | `[{"idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d01", "email": "giulia.ferri@example.com", "phoneCountryCode": "39", "phone": "3401112201", "role": "superadmin"}, {"idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d02", "email": "marco.bianchi@example.com", "phoneCountryCode": "39", "phone": "3401112202", "role": "admin"}]` |
| `rows[].idUser` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d01` |
| `rows[].email` | string | `giulia.ferri@example.com` |
| `rows[].phoneCountryCode` | string \| null | `39` |
| `rows[].phone` | string \| null | `3401112201` |
| `rows[].role` | string (enum UserRole) | `superadmin` |

### POST `/api/identity/property-users/create-user`

Gestione utenti: nuovo utente.

#### Payload

```json
{
  "email": "nuovo.utente@example.com",
  "emailIsContact": true,
  "password": "Sabbia-2026",
  "phoneCountryCode": "39",
  "phone": "3401112299",
  "phoneIsContact": false,
  "role": "waiter"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `email` | string | `nuovo.utente@example.com` |
| `emailIsContact` | boolean | `true` |
| `password` | string | `Sabbia-2026` |
| `phoneCountryCode` | string \| null | `39` |
| `phone` | string \| null | `3401112299` |
| `phoneIsContact` | boolean | `false` |
| `role` | string (enum UserRole) | `waiter` |

#### Response

Stato: 201 Created (l'utente creato).

```json
{
  "idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d15",
  "email": "nuovo.utente@example.com",
  "emailIsContact": true,
  "phoneCountryCode": "39",
  "phone": "3401112299",
  "phoneIsContact": false,
  "role": "waiter"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idUser` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d15` |
| `email` | string | `nuovo.utente@example.com` |
| `emailIsContact` | boolean | `true` |
| `phoneCountryCode` | string \| null | `39` |
| `phone` | string \| null | `3401112299` |
| `phoneIsContact` | boolean | `false` |
| `role` | string (enum UserRole) | `waiter` |

### GET `/api/identity/property-users/get-selected-user?idUser={idUser}`

Gestione utenti: dati di un utente.

#### Payload

Nessun corpo: è una GET, l'utente va nella query string.

```text
/api/identity/property-users/get-selected-user?idUser=3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03
```

| Property | Tipo | Esempio |
|---|---|---|
| `idUser` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03` |

#### Response

Stato: 200 OK.

```json
{
  "idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03",
  "email": "sara.conti@example.com",
  "emailIsContact": true,
  "phoneCountryCode": "39",
  "phone": "3401112203",
  "phoneIsContact": true,
  "role": "manager",
  "version": "4a685fa7"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idUser` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03` |
| `email` | string | `sara.conti@example.com` |
| `emailIsContact` | boolean | `true` |
| `phoneCountryCode` | string \| null | `39` |
| `phone` | string \| null | `3401112203` |
| `phoneIsContact` | boolean | `true` |
| `role` | string (enum UserRole) | `manager` |
| `version` | string | `4a685fa7` |

### POST `/api/identity/property-users/update-user`

Gestione utenti: modifica utente.

#### Payload

```json
{
  "idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03",
  "email": "sara.conti@example.com",
  "emailIsContact": true,
  "password": "Spiaggia-2027",
  "phoneCountryCode": "41",
  "phone": "79 123 45 67",
  "phoneIsContact": false,
  "role": "manager"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idUser` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03` |
| `email` | string | `sara.conti@example.com` |
| `emailIsContact` | boolean | `true` |
| `password` | string \| null | `Spiaggia-2027` |
| `phoneCountryCode` | string \| null | `41` |
| `phone` | string \| null | `79 123 45 67` |
| `phoneIsContact` | boolean | `false` |
| `role` | string (enum UserRole) | `manager` |

#### Response

Stato: 200 OK (l'utente aggiornato).

```json
{
  "idUser": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03",
  "email": "sara.conti@example.com",
  "emailIsContact": true,
  "phoneCountryCode": "41",
  "phone": "79 123 45 67",
  "phoneIsContact": false,
  "role": "manager"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idUser` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d03` |
| `email` | string | `sara.conti@example.com` |
| `emailIsContact` | boolean | `true` |
| `phoneCountryCode` | string \| null | `41` |
| `phone` | string \| null | `79 123 45 67` |
| `phoneIsContact` | boolean | `false` |
| `role` | string (enum UserRole) | `manager` |

### DELETE `/api/identity/property-users/{id}`

Gestione utenti: elimina utente.

#### Payload

Nessun corpo: l'id dell'utente va nell'indirizzo e lo stabilimento viene dal token.

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/identity/property-users/user-combobox`

Gestione utenti: utenti del filtro dei log.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d09",
    "value": "Anna Caruso"
  },
  {
    "id": "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d01",
    "value": "Giulia Ferri"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d09` |
| `value` | string | `Anna Caruso` |

## /audit

### POST `/api/audit/entries-list`

Gestione utenti: log.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "ferri",
  "filters": [
    {
      "field": "datetimeFrom",
      "value": [
        "2026-10-17T00:00:00.000Z"
      ]
    },
    {
      "field": "datetimeTo",
      "value": [
        "2026-10-23T23:59:59.999Z"
      ]
    },
    {
      "field": "actionCode",
      "value": [
        "catalog.map_spots_created",
        "catalog.season_updated"
      ]
    },
    {
      "field": "idUser",
      "value": [
        "3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d01"
      ]
    }
  ],
  "sortField": "occurredAt",
  "sortDirection": "descending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `ferri` |
| `filters[]` | PageFilter[] (array di oggetti) | `[{"field": "datetimeFrom", "value": ["2026-10-17T00:00:00.000Z"]}, {"field": "datetimeTo", "value": ["2026-10-23T23:59:59.999Z"]}, {"field": "actionCode", "value": ["catalog.map_spots_created", "catalog.season_updated"]}, {"field": "idUser", "value": ["3b8f1c2d-5e6a-4b7c-9d0e-1f2a3b4c5d01"]}]` |
| `filters[].field` | string | `datetimeFrom` |
| `filters[].value` | string[] (array di stringhe, almeno una) | `["2026-10-17T00:00:00.000Z"]` |
| `sortField` | string | `occurredAt` |
| `sortDirection` | string (enum SortDirection) | `descending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idAuditEntry": "1287",
      "bookingNumber": "1234",
      "actorName": "Giulia Ferri",
      "spotLabel": "A1",
      "actionCode": "catalog.map_spots_created",
      "occurredAt": "2026-10-23T11:11:00.000Z"
    },
    {
      "idAuditEntry": "1265",
      "bookingNumber": "2741",
      "actorName": "Giulia Ferri",
      "spotLabel": "D2",
      "actionCode": "catalog.season_updated",
      "occurredAt": "2026-10-17T14:05:00.000Z"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | AuditEntryItem[] (array di oggetti) | `[{"idAuditEntry": "1287", "bookingNumber": "1234", "actorName": "Giulia Ferri", "spotLabel": "A1", "actionCode": "catalog.map_spots_created", "occurredAt": "2026-10-23T11:11:00.000Z"}, {"idAuditEntry": "1265", "bookingNumber": "2741", "actorName": "Giulia Ferri", "spotLabel": "D2", "actionCode": "catalog.season_updated", "occurredAt": "2026-10-17T14:05:00.000Z"}]` |
| `rows[].idAuditEntry` | string | `1287` |
| `rows[].bookingNumber` | string \| null | `1234` |
| `rows[].actorName` | string \| null | `Giulia Ferri` |
| `rows[].spotLabel` | string \| null | `A1` |
| `rows[].actionCode` | string | `catalog.map_spots_created` |
| `rows[].occurredAt` | string (data e ora ISO 8601 UTC) | `2026-10-23T11:11:00.000Z` |

### POST `/api/audit/export-log`

Gestione utenti: esporta log.

#### Payload

```json
{
  "search": "ferri",
  "filters": [
    {
      "field": "datetimeFrom",
      "value": [
        "2026-10-20T00:00:00.000Z"
      ]
    },
    {
      "field": "datetimeTo",
      "value": [
        "2026-10-26T23:59:59.999Z"
      ]
    }
  ],
  "sortField": "occurredAt",
  "sortDirection": "descending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `search` | string | `ferri` |
| `filters[]` | PageFilter[] (array di oggetti) | `[{"field": "datetimeFrom", "value": ["2026-10-20T00:00:00.000Z"]}, {"field": "datetimeTo", "value": ["2026-10-26T23:59:59.999Z"]}]` |
| `filters[].field` | string | `datetimeFrom` |
| `filters[].value` | string[] (array di stringhe, almeno una) | `["2026-10-20T00:00:00.000Z"]` |
| `sortField` | string | `occurredAt` |
| `sortDirection` | string (enum SortDirection) | `descending` |

#### Response

Stato: 200 OK.

Il corpo è il file (binario), non JSON.

| Header | Esempio |
|---|---|
| `Content-Type` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |
| `Content-Disposition` | `attachment; filename="log-2026-10-26.xlsx"` |

### POST `/api/catalog/inventory-items/warehouse-list`

Magazzino: elenco articoli.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "lettino",
  "filters": [],
  "sortField": "name",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `lettino` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `name` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idArticle": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
      "name": "Lettino",
      "totalQuantity": 120,
      "availableQuantity": 84,
      "lowStockThreshold": 10,
      "lowStockAlertEnabled": true
    },
    {
      "idArticle": "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b",
      "name": "Lettino XL",
      "totalQuantity": 16,
      "availableQuantity": 16,
      "lowStockThreshold": 4,
      "lowStockAlertEnabled": false
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | WarehouseItem[] (array di oggetti) | `[{"idArticle": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c", "name": "Lettino", "totalQuantity": 120, "availableQuantity": 84, "lowStockThreshold": 10, "lowStockAlertEnabled": true}, {"idArticle": "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b", "name": "Lettino XL", "totalQuantity": 16, "availableQuantity": 16, "lowStockThreshold": 4, "lowStockAlertEnabled": false}]` |
| `rows[].idArticle` | string (UUID) | `8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c` |
| `rows[].name` | string | `Lettino` |
| `rows[].totalQuantity` | number (intero) | `120` |
| `rows[].availableQuantity` | number (intero) | `84` |
| `rows[].lowStockThreshold` | number (intero) \| null | `10` |
| `rows[].lowStockAlertEnabled` | boolean | `true` |

## /database

### POST `/api/booking/reservations/reservation-list`

Database: elenco prenotazioni.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "rossi",
  "filters": [
    {
      "field": "datetimeFrom",
      "value": [
        "2026-07-01T00:00:00.000Z"
      ]
    },
    {
      "field": "datetimeTo",
      "value": [
        "2026-08-31T23:59:59.999Z"
      ]
    },
    {
      "field": "bookingTypology",
      "value": [
        "daily",
        "seven_days"
      ]
    },
    {
      "field": "agreementBooking",
      "value": [
        "yes",
        "no"
      ]
    },
    {
      "field": "idAffiliatedHotel",
      "value": [
        "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
        "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42"
      ]
    },
    {
      "field": "paymentStatus",
      "value": [
        "paid",
        "partial"
      ]
    }
  ],
  "sortField": "dateFrom",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `rossi` |
| `filters[]` | PageFilter[] (array di oggetti) | `[{"field": "datetimeFrom", "value": ["2026-07-01T00:00:00.000Z"]}, {"field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"]}, {"field": "bookingTypology", "value": ["daily", "seven_days"]}, {"field": "agreementBooking", "value": ["yes", "no"]}, {"field": "idAffiliatedHotel", "value": ["5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41", "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42"]}, {"field": "paymentStatus", "value": ["paid", "partial"]}]` |
| `filters[].field` | string | `datetimeFrom` |
| `filters[].value` | string[] (array di stringhe, almeno una) | `["2026-07-01T00:00:00.000Z"]` |
| `sortField` | string | `dateFrom` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "customerName": "Mario Rossi",
      "reservationKind": "spot",
      "dateFrom": "2026-07-05T00:00:00.000Z",
      "dateTo": "2026-07-12T00:00:00.000Z",
      "agreementName": "Hotel Esempio",
      "reservationStatus": "confirmed",
      "isTrashed": false
    },
    {
      "idBooking": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "customerName": "Anna Rossi",
      "reservationKind": "service",
      "dateFrom": "2026-08-02T00:00:00.000Z",
      "dateTo": "2026-08-02T00:00:00.000Z",
      "agreementName": "Hotel Miramare",
      "reservationStatus": "pending",
      "isTrashed": false
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | ExistingBookingItem[] (array di oggetti) | `[{"idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "customerName": "Mario Rossi", "reservationKind": "spot", "dateFrom": "2026-07-05T00:00:00.000Z", "dateTo": "2026-07-12T00:00:00.000Z", "agreementName": "Hotel Esempio", "reservationStatus": "confirmed", "isTrashed": false}, {"idBooking": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01", "customerName": "Anna Rossi", "reservationKind": "service", "dateFrom": "2026-08-02T00:00:00.000Z", "dateTo": "2026-08-02T00:00:00.000Z", "agreementName": "Hotel Miramare", "reservationStatus": "pending", "isTrashed": false}]` |
| `rows[].idBooking` | string (UUID) | `3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70` |
| `rows[].customerName` | string \| null | `Mario Rossi` |
| `rows[].reservationKind` | string (enum ReservationKind) \| null | `spot` |
| `rows[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-07-05T00:00:00.000Z` |
| `rows[].dateTo` | string (ISO 8601, UTC) \| null | `2026-07-12T00:00:00.000Z` |
| `rows[].agreementName` | string \| null | `Hotel Esempio` |
| `rows[].reservationStatus` | string (enum ReservationStatus) \| null | `confirmed` |
| `rows[].isTrashed` | boolean | `false` |

### POST `/api/catalog/agreement-partners/agreement-partner-combobox`

Database e Prenotazioni: hotel convenzionati per le tendine. In Prenotazioni è la tendina "Prenotazioni con convenzioni" del popup Filtri (`ReservationsService.agreementPartnerCombobox`), letta a ogni apertura del popup; se la chiamata fallisce, sotto la tendina compare l'errore e aprendola si rilegge.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
    "value": "Hotel Miramare"
  },
  {
    "id": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42",
    "value": "Hotel 5 stelle"
  },
  {
    "id": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a43",
    "value": "Hotel Sun"
  },
  {
    "id": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a44",
    "value": "Beach Hotel"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41` |
| `value` | string | `Hotel Miramare` |

### POST `/api/catalog/agreement-partners/agreement-price-list-combobox`

Dettaglio prenotazione e Nuova prenotazione: i listini e i voucher degli hotel convenzionati (`PriceListService.agreementPriceListCombobox`), letti all'apertura della pagina. Con un hotel che ha un suo listino, Pacchetto e articoli aggiuntivi della postazione sono i suoi; con il Voucher si scelgono anche il pacchetto e gli articoli del voucher. Non ha prezzi: si vedono con `POST /api/catalog/quotes`. Permesso `catalog.read`. È chiesta al backend (sezione 32 di `Dettaglio prenotazione - Frontend requests.md`): finché non c'è, con il backend vero si può solo tenere o togliere l'hotel che c'è già.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "idAgreementPartner": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
    "priceList": {
      "packages": [
        {
          "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a01",
          "value": "Ombrellone e 2 lettini hotel"
        }
      ],
      "additionals": [
        {
          "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a04",
          "value": "Sdraio hotel",
          "packages": [
            {
              "idPackage": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a01",
              "maxQuantity": 2
            }
          ]
        }
      ]
    },
    "voucher": {
      "packages": [
        {
          "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a05",
          "value": "Voucher ombrellone",
          "minBookingDays": 3
        }
      ],
      "additionals": []
    }
  },
  {
    "idAgreementPartner": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42",
    "priceList": null,
    "voucher": {
      "packages": [
        {
          "id": "6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a08",
          "value": "Voucher base",
          "minBookingDays": null
        }
      ],
      "additionals": []
    }
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAgreementPartner` | string (UUID) | `5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41` |
| `priceList` | AgreementPriceList (oggetto) \| null (senza pacchetti suoi) | `{…}` |
| `priceList.packages` | ComboboxItem[] (`id` e `value`) | `[…]` |
| `priceList.additionals` | PriceListAdditional[] (come in `additional-item-combobox`) | `[…]` |
| `voucher` | VoucherPriceList (oggetto) \| null (senza voucher) | `{…}` |
| `voucher.packages`, `voucher.additionals` | come in `priceList`, con in più `minBookingDays` | `[…]` |
| `minBookingDays` | number (intero) \| null (i giorni minimi della prenotazione) | `3` |

### POST `/api/booking/cleanup/move-to-trash`

Database: conferma della cancellazione con la password.

#### Payload

```json
{
  "ids": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
    "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"
  ],
  "password": "password-digitata"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ids` | string[] (UUID, da 1 a 300) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"]` |
| `password` | string (al massimo 256 caratteri) | `password-digitata` |

#### Response

Stato: 200 OK.

```json
{
  "succeeded": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"
  ],
  "failed": [
    {
      "id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "code": "booking.reservation_not_found"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `succeeded` | string[] (UUID) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"]` |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) | `[{"id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01", "code": "booking.reservation_not_found"}]` |
| `failed[].id` | string (UUID) | `7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `failed[].code` | string | `booking.reservation_not_found` |

### POST `/api/booking/trash/trash-list`

Database: elenco del cestino.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "lilla",
  "filters": [
    {
      "field": "datetimeFrom",
      "value": [
        "2026-06-01T00:00:00.000Z"
      ]
    },
    {
      "field": "datetimeTo",
      "value": [
        "2026-06-30T23:59:59.999Z"
      ]
    },
    {
      "field": "bookingTypology",
      "value": [
        "multi_day"
      ]
    },
    {
      "field": "agreementBooking",
      "value": [
        "yes"
      ]
    },
    {
      "field": "idAffiliatedHotel",
      "value": [
        "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41"
      ]
    },
    {
      "field": "paymentStatus",
      "value": [
        "unpaid"
      ]
    }
  ],
  "sortField": "customerName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `lilla` |
| `filters[]` | PageFilter[] (array di oggetti) | `[{"field": "datetimeFrom", "value": ["2026-06-01T00:00:00.000Z"]}, {"field": "datetimeTo", "value": ["2026-06-30T23:59:59.999Z"]}, {"field": "bookingTypology", "value": ["multi_day"]}, {"field": "agreementBooking", "value": ["yes"]}, {"field": "idAffiliatedHotel", "value": ["5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41"]}, {"field": "paymentStatus", "value": ["unpaid"]}]` |
| `filters[].field` | string | `datetimeFrom` |
| `filters[].value` | string[] (array di stringhe, almeno una) | `["2026-06-01T00:00:00.000Z"]` |
| `sortField` | string | `customerName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 1,
  "rows": [
    {
      "idBooking": "9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
      "customerName": "Roberto Lilla",
      "reservationKind": "spot",
      "dateFrom": "2026-06-05T00:00:00.000Z",
      "dateTo": "2026-06-07T00:00:00.000Z",
      "agreementName": "Hotel Miramare",
      "reservationStatus": "cancelled",
      "isTrashed": true
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `1` |
| `rows[]` | ExistingBookingItem[] (array di oggetti) | `[{"idBooking": "9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d", "customerName": "Roberto Lilla", "reservationKind": "spot", "dateFrom": "2026-06-05T00:00:00.000Z", "dateTo": "2026-06-07T00:00:00.000Z", "agreementName": "Hotel Miramare", "reservationStatus": "cancelled", "isTrashed": true}]` |
| `rows[].idBooking` | string (UUID) | `9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d` |
| `rows[].customerName` | string \| null | `Roberto Lilla` |
| `rows[].reservationKind` | string (enum ReservationKind) \| null | `spot` |
| `rows[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-06-05T00:00:00.000Z` |
| `rows[].dateTo` | string (ISO 8601, UTC) \| null | `2026-06-07T00:00:00.000Z` |
| `rows[].agreementName` | string \| null | `Hotel Miramare` |
| `rows[].reservationStatus` | string (enum ReservationStatus) \| null | `cancelled` |
| `rows[].isTrashed` | boolean | `true` |

### POST `/api/booking/trash/empty`

Database: svuota il cestino.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "purged": 3
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `purged` | number (intero) | `3` |

### POST `/api/booking/trash/restore`

Database: ripristina dal cestino.

#### Payload

```json
{
  "ids": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
    "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ids` | string[] (UUID, da 1 a 300) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"]` |

#### Response

Stato: 200 OK.

```json
{
  "succeeded": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"
  ],
  "failed": [
    {
      "id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "code": "booking.restore_window_expired"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `succeeded` | string[] (UUID) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"]` |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) | `[{"id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01", "code": "booking.restore_window_expired"}]` |
| `failed[].id` | string (UUID) | `7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `failed[].code` | string | `booking.restore_window_expired` |

### POST `/api/booking/trash/purge`

Database: elimina definitivamente dal cestino.

#### Payload

```json
{
  "ids": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
    "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ids` | string[] (UUID, da 1 a 300) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"]` |

#### Response

Stato: 200 OK.

```json
{
  "succeeded": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"
  ],
  "failed": [
    {
      "id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "code": "booking.reservation_not_in_trash"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `succeeded` | string[] (UUID) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"]` |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) | `[{"id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01", "code": "booking.reservation_not_in_trash"}]` |
| `failed[].id` | string (UUID) | `7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `failed[].code` | string | `booking.reservation_not_in_trash` |

## /taxation

### POST `/api/fiscalprint/printers/printer-list`

Fiscalizzazione: stampanti.

#### Payload

```json
{
  "page": 1,
  "pageSize": 5,
  "search": "",
  "filters": [],
  "sortField": "",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `5` |
| `search` | string | `""` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `""` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idPrinter": "5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60",
      "printerName": "EPSON - 1",
      "printerIP": "192.0.2.10",
      "printerMode": "fiscal",
      "isEnabled": false
    },
    {
      "idPrinter": "9a4e6b2c-1d3f-4e5a-8b7c-2f6d1e3a4b50",
      "printerName": "EPSON - 2",
      "printerIP": "192.0.2.11",
      "printerMode": "orders",
      "isEnabled": true
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | PrinterItemListResponse[] (array di oggetti) | `[{"idPrinter": "5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60", "printerName": "EPSON - 1", "printerIP": "192.0.2.10", "printerMode": "fiscal", "isEnabled": false}, {"idPrinter": "9a4e6b2c-1d3f-4e5a-8b7c-2f6d1e3a4b50", "printerName": "EPSON - 2", "printerIP": "192.0.2.11", "printerMode": "orders", "isEnabled": true}]` |
| `rows[].idPrinter` | string (UUID) | `5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60` |
| `rows[].printerName` | string | `EPSON - 1` |
| `rows[].printerIP` | string \| null | `192.0.2.10` |
| `rows[].printerMode` | string (enum PrinterMode) | `fiscal` |
| `rows[].isEnabled` | boolean | `false` |

### POST `/api/fiscalprint/printers/set-is-active`

Fiscalizzazione: attivazione di una stampante.

#### Payload

```json
{
  "idPrinter": "5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60",
  "isEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPrinter` | string (UUID) | `5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60` |
| `isEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/fiscalprint/printers/add-printer`

Fiscalizzazione: aggiunta di una stampante.

#### Payload

```json
{
  "printerName": "EPSON - 3",
  "printerIP": "192.0.2.12",
  "printerPort": 9100,
  "printerModel": "fp_81",
  "printerMode": "fiscal",
  "isSsl": false,
  "departmentVatRates": [
    22,
    10,
    null,
    null,
    null
  ],
  "firstHeader": "Bagno Esempio",
  "secondHeader": "Via del Mare 1",
  "footer": "Grazie e arrivederci"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `printerName` | string (al massimo 120 caratteri) | `EPSON - 3` |
| `printerIP` | string (al massimo 255 caratteri) | `192.0.2.12` |
| `printerPort` | number (intero, 1-65535) | `9100` |
| `printerModel` | string (enum PrinterModel) | `fp_81` |
| `printerMode` | string (enum PrinterMode) | `fiscal` |
| `isSsl` | boolean | `false` |
| `departmentVatRates` | (number \| null)[] (5 elementi) | `[22, 10, null, null, null]` |
| `firstHeader` | string \| null (al massimo 160 caratteri) | `Bagno Esempio` |
| `secondHeader` | string \| null (al massimo 160 caratteri) | `Via del Mare 1` |
| `footer` | string \| null (al massimo 160 caratteri) | `Grazie e arrivederci` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/fiscalprint/printers/delete-printer`

Fiscalizzazione: eliminazione di una stampante.

#### Payload

```json
{
  "idPrinter": "5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPrinter` | string (UUID) | `5f0c2a1e-8b3d-4c6f-9a2e-1d7b3c4e5f60` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/fiskaly/download-guide-electronic-receipt`

Fiscalizzazione: guida dello scontrino elettronico.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

Il corpo è il file della guida (binario), non JSON.

| Header | Esempio |
|---|---|
| `Content-Type` | `application/pdf` |
| `Content-Disposition` | `attachment; filename="guida-scontrino-elettronico.pdf"` |

### POST `/api/fiskaly/electronic-receipt-activation`

Fiscalizzazione: attivazione dello scontrino elettronico.

#### Payload

```json
{
  "isElectronicReceiptAccepted": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isElectronicReceiptAccepted` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/fiskaly/save-electronic-receipt-account`

Fiscalizzazione: account dello scontrino elettronico.

#### Payload

```json
{
  "companyName": "Bagno Esempio Srl",
  "companyAddress": "Via del Mare",
  "streetNumber": "1",
  "postalCode": "00100",
  "city": "Roma",
  "country": "Italia",
  "taxCode": "XXXXXXXXXXXXXXXX",
  "revenueAgencyCode": "AE00000000",
  "vatNumber": "00000000000",
  "pin": "0000000000",
  "password": "password-digitata"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `companyName` | string (al massimo 128 caratteri) | `Bagno Esempio Srl` |
| `companyAddress` | string (al massimo 128 caratteri) | `Via del Mare` |
| `streetNumber` | string (al massimo 16 caratteri) | `1` |
| `postalCode` | string (al massimo 5 caratteri) | `00100` |
| `city` | string (al massimo 128 caratteri) | `Roma` |
| `country` | string | `Italia` |
| `taxCode` | string (al massimo 16 caratteri) | `XXXXXXXXXXXXXXXX` |
| `revenueAgencyCode` | string | `AE00000000` |
| `vatNumber` | string (al massimo 13 caratteri) | `00000000000` |
| `pin` | string \| null | `0000000000` |
| `password` | string \| null | `password-digitata` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/fiskaly/electronic-receipt`

Fiscalizzazione: scontrino elettronico.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

Il corpo è solo il testo dei termini e condizioni in HTML, come stringa JSON (tra virgolette, Content-Type application/json), nella lingua dell'header Accept-Language; null se il testo non c'è.

```json
"<h4>Generale</h4><p>Testo dei termini e condizioni…</p>"
```

## /sharing

### GET `/api/booking/sharing/settings`

Sharing: impostazioni generali.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "isEnabled": true,
  "minBookingDays": 3,
  "seasonalOnly": false,
  "allArticles": true,
  "absencesAsSharing": true,
  "manualCreditEnabled": false,
  "manualCreditUnitsPerDay": 1,
  "manualCreditAmount": 2.5,
  "voucherCreditEnabled": true,
  "voucherCreditAmount": 5.5,
  "cardTopUpEnabled": false,
  "cardTopUpAmount": 10,
  "version": "106cb2d0"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `minBookingDays` | number (intero, 1-366) \| null | `3` |
| `seasonalOnly` | boolean | `false` |
| `allArticles` | boolean | `true` |
| `absencesAsSharing` | boolean | `true` |
| `manualCreditEnabled` | boolean | `false` |
| `manualCreditUnitsPerDay` | number (intero, 0-1000) | `1` |
| `manualCreditAmount` | number (decimale, €, 0-100.000) | `2.5` |
| `voucherCreditEnabled` | boolean | `true` |
| `voucherCreditAmount` | number (decimale, €, 0-100.000) | `5.5` |
| `cardTopUpEnabled` | boolean | `false` |
| `cardTopUpAmount` | number (decimale, €, 0-100.000) | `10` |
| `version` | string | `106cb2d0` |

### PUT `/api/booking/sharing/settings`

Sharing: salvataggio delle impostazioni.

#### Payload

```json
{
  "isEnabled": true,
  "minBookingDays": 3,
  "seasonalOnly": false,
  "allArticles": true,
  "absencesAsSharing": true,
  "manualCreditEnabled": false,
  "manualCreditUnitsPerDay": 1,
  "manualCreditAmount": 2.5,
  "voucherCreditEnabled": true,
  "voucherCreditAmount": 5.5,
  "cardTopUpEnabled": false,
  "cardTopUpAmount": 10
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `minBookingDays` | number (intero, 1-366) \| null | `3` |
| `seasonalOnly` | boolean | `false` |
| `allArticles` | boolean | `true` |
| `absencesAsSharing` | boolean | `true` |
| `manualCreditEnabled` | boolean | `false` |
| `manualCreditUnitsPerDay` | number (intero, 0-1000) | `1` |
| `manualCreditAmount` | number (decimale, €, 0-100.000) | `2.5` |
| `voucherCreditEnabled` | boolean | `true` |
| `voucherCreditAmount` | number (decimale, €, 0-100.000) | `5.5` |
| `cardTopUpEnabled` | boolean | `false` |
| `cardTopUpAmount` | number (decimale, €, 0-100.000) | `10` |

#### Response

Stato: 200 OK (le impostazioni salvate).

```json
{
  "isEnabled": true,
  "minBookingDays": 3,
  "seasonalOnly": false,
  "allArticles": true,
  "absencesAsSharing": true,
  "manualCreditEnabled": false,
  "manualCreditUnitsPerDay": 1,
  "manualCreditAmount": 2.5,
  "voucherCreditEnabled": true,
  "voucherCreditAmount": 5.5,
  "cardTopUpEnabled": false,
  "cardTopUpAmount": 10,
  "version": "6b0c41e7"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `minBookingDays` | number (intero, 1-366) \| null | `3` |
| `seasonalOnly` | boolean | `false` |
| `allArticles` | boolean | `true` |
| `absencesAsSharing` | boolean | `true` |
| `manualCreditEnabled` | boolean | `false` |
| `manualCreditUnitsPerDay` | number (intero, 0-1000) | `1` |
| `manualCreditAmount` | number (decimale, €, 0-100.000) | `2.5` |
| `voucherCreditEnabled` | boolean | `true` |
| `voucherCreditAmount` | number (decimale, €, 0-100.000) | `5.5` |
| `cardTopUpEnabled` | boolean | `false` |
| `cardTopUpAmount` | number (decimale, €, 0-100.000) | `10` |
| `version` | string | `6b0c41e7` |

## /vouchers

### POST `/api/catalog/discounts/voucher-list`

Sconti e voucher: elenco.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "g",
  "filters": [],
  "sortField": "validFrom",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `g` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `validFrom` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01",
      "voucherName": "Giugno",
      "validFrom": "2026-06-01T00:00:00.000Z",
      "validTo": "2026-06-30T00:00:00.000Z",
      "discountType": "percentage",
      "discountValue": 12.5
    },
    {
      "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f04",
      "voucherName": "Clienti abituali",
      "validFrom": null,
      "validTo": null,
      "discountType": "fixed",
      "discountValue": 15
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | VoucherItem[] (array di oggetti) | `[{"idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01", "voucherName": "Giugno", "validFrom": "2026-06-01T00:00:00.000Z", "validTo": "2026-06-30T00:00:00.000Z", "discountType": "percentage", "discountValue": 12.5}, {"idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f04", "voucherName": "Clienti abituali", "validFrom": null, "validTo": null, "discountType": "fixed", "discountValue": 15}]` |
| `rows[].idVoucher` | string (UUID) | `6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01` |
| `rows[].voucherName` | string | `Giugno` |
| `rows[].validFrom` | string (data ISO 8601 UTC) \| null | `2026-06-01T00:00:00.000Z` |
| `rows[].validTo` | string (data ISO 8601 UTC) \| null | `2026-06-30T00:00:00.000Z` |
| `rows[].discountType` | string (enum DiscountType) | `percentage` |
| `rows[].discountValue` | number (decimale) | `12.5` |

### POST `/api/catalog/discounts/delete-voucher-item`

Sconti e voucher: eliminazione.

#### Payload

```json
{
  "idVouchers": [
    "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01",
    "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idVouchers` | string[] (UUID, da 1 a 300) | `["6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01", "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/discounts/duplicate-voucher-item`

Sconti e voucher: duplicazione.

#### Payload

```json
{
  "idVouchers": [
    "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idVouchers` | string[] (UUID, da 1 a 300) | `["6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/discounts/add-voucher-item`

Sconti e voucher: aggiunta.

#### Payload

```json
{
  "voucherName": "Estate",
  "voucherCode": "ESTATE15",
  "isCodeRequired": true,
  "validityPeriods": [
    {
      "validFrom": "2026-08-01T00:00:00.000Z",
      "validTo": "2026-08-31T00:00:00.000Z",
      "daysOfWeek": [
        1,
        2,
        3
      ],
      "timeSlots": [
        {
          "from": "09:00",
          "to": "12:00"
        },
        {
          "from": "15:00",
          "to": "17:00"
        }
      ]
    },
    {
      "validFrom": "2026-09-01T00:00:00.000Z",
      "validTo": "2026-09-15T00:00:00.000Z",
      "daysOfWeek": [
        6,
        7
      ],
      "timeSlots": []
    }
  ],
  "discountType": "percentage",
  "discountValue": 12.5,
  "discountScope": "custom",
  "serviceCategories": [
    "bar",
    "normal"
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "maxUseQuantity": 1,
  "isEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `voucherName` | string | `Estate` |
| `voucherCode` | string | `ESTATE15` |
| `isCodeRequired` | boolean | `true` |
| `validityPeriods[]` | VoucherValidityPeriod[] (array di oggetti, al massimo 50) | `[{"validFrom": "2026-08-01T00:00:00.000Z", "validTo": "2026-08-31T00:00:00.000Z", "daysOfWeek": [1, 2, 3], "timeSlots": [{"from": "09:00", "to": "12:00"}, {"from": "15:00", "to": "17:00"}]}, {"validFrom": "2026-09-01T00:00:00.000Z", "validTo": "2026-09-15T00:00:00.000Z", "daysOfWeek": [6, 7], "timeSlots": []}]` |
| `validityPeriods[].validFrom` | string (data ISO 8601 UTC) | `2026-08-01T00:00:00.000Z` |
| `validityPeriods[].validTo` | string (data ISO 8601 UTC) | `2026-08-31T00:00:00.000Z` |
| `validityPeriods[].daysOfWeek` | number[] (interi da 1 a 7, almeno uno) | `[1, 2, 3]` |
| `validityPeriods[].timeSlots[]` | VoucherTimeSlot[] (array di oggetti, al massimo 20, anche vuoto) | `[{"from": "09:00", "to": "12:00"}, {"from": "15:00", "to": "17:00"}]` |
| `validityPeriods[].timeSlots[].from` | string (HH:mm, 24 ore) | `09:00` |
| `validityPeriods[].timeSlots[].to` | string (HH:mm, 24 ore) | `12:00` |
| `discountType` | string (enum DiscountType) | `percentage` |
| `discountValue` | number (decimale) | `12.5` |
| `discountScope` | string (enum DiscountScope) | `custom` |
| `serviceCategories` | string[] (enum DiscountServiceCategory, anche vuoto) | `["bar", "normal"]` |
| `idSectors` | string[] (UUID, anche vuoto) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `maxUseQuantity` | number (intero, 1-2.147.483.647) \| null | `1` |
| `isEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/discounts/update-voucher-item`

Sconti e voucher: modifica.

#### Payload

```json
{
  "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02",
  "voucherName": "Estate 2026",
  "voucherCode": "ESTATE20",
  "isCodeRequired": true,
  "validityPeriods": [
    {
      "validFrom": "2026-08-01T00:00:00.000Z",
      "validTo": "2026-08-31T00:00:00.000Z",
      "daysOfWeek": [
        1,
        2,
        3
      ],
      "timeSlots": [
        {
          "from": "09:00",
          "to": "12:00"
        },
        {
          "from": "15:00",
          "to": "17:00"
        }
      ]
    },
    {
      "validFrom": "2026-09-01T00:00:00.000Z",
      "validTo": "2026-09-15T00:00:00.000Z",
      "daysOfWeek": [
        6,
        7
      ],
      "timeSlots": []
    }
  ],
  "discountType": "percentage",
  "discountValue": 20,
  "discountScope": "all",
  "serviceCategories": [],
  "idSectors": [],
  "maxUseQuantity": null,
  "isEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idVoucher` | string (UUID) | `6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02` |
| `voucherName` | string | `Estate 2026` |
| `voucherCode` | string | `ESTATE20` |
| `isCodeRequired` | boolean | `true` |
| `validityPeriods[]` | VoucherValidityPeriod[] (array di oggetti, al massimo 50) | `[{"validFrom": "2026-08-01T00:00:00.000Z", "validTo": "2026-08-31T00:00:00.000Z", "daysOfWeek": [1, 2, 3], "timeSlots": [{"from": "09:00", "to": "12:00"}, {"from": "15:00", "to": "17:00"}]}, {"validFrom": "2026-09-01T00:00:00.000Z", "validTo": "2026-09-15T00:00:00.000Z", "daysOfWeek": [6, 7], "timeSlots": []}]` |
| `validityPeriods[].validFrom` | string (data ISO 8601 UTC) | `2026-08-01T00:00:00.000Z` |
| `validityPeriods[].validTo` | string (data ISO 8601 UTC) | `2026-08-31T00:00:00.000Z` |
| `validityPeriods[].daysOfWeek` | number[] (interi da 1 a 7, almeno uno) | `[1, 2, 3]` |
| `validityPeriods[].timeSlots[]` | VoucherTimeSlot[] (array di oggetti, al massimo 20, anche vuoto) | `[{"from": "09:00", "to": "12:00"}, {"from": "15:00", "to": "17:00"}]` |
| `validityPeriods[].timeSlots[].from` | string (HH:mm, 24 ore) | `09:00` |
| `validityPeriods[].timeSlots[].to` | string (HH:mm, 24 ore) | `12:00` |
| `discountType` | string (enum DiscountType) | `percentage` |
| `discountValue` | number (decimale) | `20` |
| `discountScope` | string (enum DiscountScope) | `all` |
| `serviceCategories` | string[] (enum DiscountServiceCategory, anche vuoto) | `[]` |
| `idSectors` | string[] (UUID, anche vuoto) | `[]` |
| `maxUseQuantity` | number (intero, 1-2.147.483.647) \| null | `null` |
| `isEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/discounts/get-selected-item?idVoucher={idVoucher}`

Sconti e voucher: dati per la modifica.

#### Payload

Nessun corpo: è una GET, l'id dello sconto/voucher va nella query string.

```text
/api/catalog/discounts/get-selected-item?idVoucher=6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02
```

| Property | Tipo | Esempio |
|---|---|---|
| `idVoucher` | string (UUID) | `6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02` |

#### Response

Stato: 200 OK.

```json
{
  "idVoucher": "6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02",
  "voucherName": "Ferragosto",
  "voucherCode": "FERRAGOSTO5",
  "isCodeRequired": true,
  "validityPeriods": [
    {
      "validFrom": "2026-08-12T00:00:00.000Z",
      "validTo": "2026-08-16T00:00:00.000Z",
      "daysOfWeek": [
        1,
        2,
        3,
        4,
        5
      ],
      "timeSlots": [
        {
          "from": "09:00",
          "to": "13:00"
        },
        {
          "from": "15:00",
          "to": "19:00"
        }
      ]
    }
  ],
  "discountType": "fixed",
  "discountValue": 5,
  "discountScope": "without_custom",
  "serviceCategories": [
    "additional"
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "maxUseQuantity": null,
  "isEnabled": false,
  "version": "bf1aac8c"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idVoucher` | string (UUID) | `6d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f02` |
| `voucherName` | string \| null | `Ferragosto` |
| `voucherCode` | string | `FERRAGOSTO5` |
| `isCodeRequired` | boolean | `true` |
| `validityPeriods[]` | VoucherValidityPeriod[] (array di oggetti, anche vuoto) | `[{"validFrom": "2026-08-12T00:00:00.000Z", "validTo": "2026-08-16T00:00:00.000Z", "daysOfWeek": [1, 2, 3, 4, 5], "timeSlots": [{"from": "09:00", "to": "13:00"}, {"from": "15:00", "to": "19:00"}]}]` |
| `validityPeriods[].validFrom` | string (data ISO 8601 UTC) | `2026-08-12T00:00:00.000Z` |
| `validityPeriods[].validTo` | string (data ISO 8601 UTC) | `2026-08-16T00:00:00.000Z` |
| `validityPeriods[].daysOfWeek` | number[] (interi da 1 a 7, almeno uno) | `[1, 2, 3, 4, 5]` |
| `validityPeriods[].timeSlots[]` | VoucherTimeSlot[] (array di oggetti, al massimo 20, anche vuoto) | `[{"from": "09:00", "to": "13:00"}, {"from": "15:00", "to": "19:00"}]` |
| `validityPeriods[].timeSlots[].from` | string (HH:mm, 24 ore) | `09:00` |
| `validityPeriods[].timeSlots[].to` | string (HH:mm, 24 ore) | `13:00` |
| `discountType` | string (enum DiscountType) | `fixed` |
| `discountValue` | number (decimale) | `5` |
| `discountScope` | string (enum DiscountScope) | `without_custom` |
| `serviceCategories` | string[] (enum DiscountServiceCategory, anche vuoto) | `["additional"]` |
| `idSectors` | string[] (UUID, anche vuoto) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `maxUseQuantity` | number (intero) \| null | `null` |
| `isEnabled` | boolean | `false` |
| `version` | string | `bf1aac8c` |

## /booking

### GET `/api/booking/map?date={date}`

Mappa: postazioni occupate, lasciate e libere del giorno. `BookingMapService.day` la legge in parallelo con `GET /api/booking/map/reservations`.

#### Payload

Nessun corpo: è una GET, il giorno va nella query string.

```text
/api/booking/map?date=2027-07-15
```

| Property | Tipo | Esempio |
|---|---|---|
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |

#### Response

Stato: 200 OK.

```json
{
  "date": "2027-07-15",
  "occupants": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "dayPart": "full_day",
      "from": "2027-07-01",
      "to": "2027-07-31",
      "kind": "reservation",
      "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
      "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
      "holdId": null,
      "bookingNumber": "LDM-0042",
      "customerName": "Giulia Ferri",
      "paymentStatus": "partial",
      "balanceDue": 45.0,
      "isSeasonal": true,
      "channel": "customer",
      "isFirstDay": false,
      "isLastDay": false,
      "isCheckedIn": true,
      "isCheckedOut": false,
      "enteredToday": true,
      "seats": 1,
      "hasNote": false
    },
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01",
      "dayPart": "morning",
      "from": "2027-07-15",
      "to": "2027-07-15",
      "kind": "hold",
      "reservationId": null,
      "lineId": null,
      "holdId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5c01",
      "bookingNumber": null,
      "customerName": null,
      "paymentStatus": null,
      "balanceDue": null,
      "isSeasonal": false,
      "channel": null,
      "isFirstDay": true,
      "isLastDay": true,
      "isCheckedIn": false,
      "isCheckedOut": false,
      "enteredToday": false,
      "seats": 1,
      "hasNote": false
    }
  ],
  "released": [],
  "freeSpots": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
      "nextOccupiedDate": "2027-07-20"
    },
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01",
      "nextOccupiedDate": null
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |
| `occupants[]` | MapOccupant[] (array di oggetti) | `[{"spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02", "dayPart": "full_day", "from": "2027-07-01", "to": "2027-07-31", "kind": "reservation", "reservationId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00", "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00", "holdId": null, "bookingNumber": "LDM-0042", "customerName": "Giulia Ferri", "paymentStatus": "partial", "balanceDue": 45.0, "isSeasonal": true, "channel": "customer", "isFirstDay": false, "isLastDay": false, "isCheckedIn": true, "isCheckedOut": false, "enteredToday": true, "seats": 1, "hasNote": false}, {"spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01", "dayPart": "morning", "from": "2027-07-15", "to": "2027-07-15", "kind": "hold", "reservationId": null, "lineId": null, "holdId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5c01", "bookingNumber": null, "customerName": null, "paymentStatus": null, "balanceDue": null, "isSeasonal": false, "channel": null, "isFirstDay": true, "isLastDay": true, "isCheckedIn": false, "isCheckedOut": false, "enteredToday": false, "seats": 1, "hasNote": false}]` |
| `occupants[].spotId` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02` |
| `occupants[].dayPart` | string (enum DayPart) | `full_day` |
| `occupants[].from` | string (data, AAAA-MM-GG) | `2027-07-01` |
| `occupants[].to` | string (data, AAAA-MM-GG) | `2027-07-31` |
| `occupants[].kind` | string (enum MapOccupantKind) | `reservation` |
| `occupants[].reservationId` | string (UUID) \| null | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00` |
| `occupants[].lineId` | string (UUID) \| null | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00` |
| `occupants[].holdId` | string (UUID) \| null | `null` |
| `occupants[].bookingNumber` | string \| null | `LDM-0042` |
| `occupants[].customerName` | string \| null | `Giulia Ferri` |
| `occupants[].paymentStatus` | string (enum PaymentStatus) \| null | `partial` |
| `occupants[].balanceDue` | number \| null | `45.0` |
| `occupants[].isSeasonal` | boolean | `true` |
| `occupants[].channel` | string (enum BookingChannel) \| null | `customer` |
| `occupants[].isFirstDay` | boolean | `false` |
| `occupants[].isLastDay` | boolean | `false` |
| `occupants[].isCheckedIn` | boolean | `true` |
| `occupants[].isCheckedOut` | boolean | `false` |
| `occupants[].enteredToday` | boolean | `true` |
| `occupants[].seats` | number | `1` |
| `occupants[].hasNote` | boolean | `false` |
| `released[]` | MapReleased[] (array di oggetti) | `[]` |
| `freeSpots[]` | MapFreeSpot[] (array di oggetti) | `[{"spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03", "nextOccupiedDate": "2027-07-20"}, {"spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01", "nextOccupiedDate": null}]` |
| `freeSpots[].spotId` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03` |
| `freeSpots[].nextOccupiedDate` | string (data, AAAA-MM-GG) \| null | `2027-07-20` |

### GET `/api/booking/map/reservations?date={date}`

Mappa: i dati del pannello di ogni prenotazione del giorno, letti da `BookingMapService.day` in parallelo con `GET /api/booking/map`. Stesso permesso, `bookings.read`.

#### Payload

Nessun corpo: è una GET, il giorno va nella query string.

```text
/api/booking/map/reservations?date=2027-07-15
```

| Property | Tipo | Esempio |
|---|---|---|
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00",
    "customer": {
      "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f6c00",
      "fullName": "Giulia Ferri"
    },
    "paymentStatus": "partial",
    "amounts": {
      "total": 636.1,
      "deposit": 591.1,
      "balanceDue": 45.0
    },
    "note": "Cliente abituale: preferisce la prima fila.",
    "noteUpdatedAt": "2027-07-14T14:30:00Z",
    "noteUpdatedByName": "Luca Verdi",
    "customerTags": [
      "pets",
      "arrow_up"
    ],
    "lines": [
      {
        "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
        "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
        "spotLabel": "91",
        "sectorName": "Fila 4",
        "from": "2027-07-01",
        "to": "2027-07-31",
        "packageName": "Ombrellone e 2 lettini",
        "amount": 465.0,
        "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
        "agreementPartnerName": "Hotel Miramare",
        "additionals": [
          {
            "name": "sdraio",
            "quantity": 1,
            "amount": 155.0
          }
        ]
      }
    ],
    "services": [
      {
        "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d00",
        "kind": "bar",
        "name": "caffè",
        "quantity": 1,
        "date": "2027-07-01",
        "slotStart": null,
        "slotEnd": null,
        "amount": 1.1
      },
      {
        "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d01",
        "kind": "hourly",
        "name": "Pedalò",
        "quantity": 1,
        "date": "2027-07-31",
        "slotStart": "14:00:00",
        "slotEnd": "15:00:00",
        "amount": 15.0
      }
    ],
    "group": {
      "id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5e00",
      "name": "Prenotazioni estate Giulia Ferri",
      "reservationCount": 3
    }
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5a00` |
| `customer` | ReservationCustomer (oggetto) \| null | `{"id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f6c00", "fullName": "Giulia Ferri"}` |
| `customer.id` | string (UUID) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f6c00` |
| `customer.fullName` | string \| null | `Giulia Ferri` |
| `paymentStatus` | string (enum PaymentStatus) | `partial` |
| `amounts` | ReservationAmounts (oggetto) \| null | `{"total": 636.1, "deposit": 591.1, "balanceDue": 45.0}` |
| `amounts.total` | number (decimale) | `636.1` |
| `amounts.deposit` | number (decimale) | `591.1` |
| `amounts.balanceDue` | number (decimale) | `45.0` |
| `note` | string \| null | `Cliente abituale: preferisce la prima fila.` |
| `noteUpdatedAt` | string (data e ora UTC, ISO 8601) \| null | `2027-07-14T14:30:00Z` |
| `noteUpdatedByName` | string \| null | `Luca Verdi` |
| `customerTags` | string[] (anche vuoto) | `["pets", "arrow_up"]` |
| `lines[]` | ReservationLine[] (array di oggetti) | `[{"id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00", "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02", "spotLabel": "91", "sectorName": "Fila 4", "from": "2027-07-01", "to": "2027-07-31", "packageName": "Ombrellone e 2 lettini", "amount": 465.0, "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41", "agreementPartnerName": "Hotel Miramare", "additionals": [{"name": "sdraio", "quantity": 1, "amount": 155.0}]}]` |
| `lines[].id` | string (UUID) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00` |
| `lines[].spotId` | string (UUID) \| null | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02` |
| `lines[].spotLabel` | string \| null | `91` |
| `lines[].sectorName` | string \| null | `Fila 4` |
| `lines[].from` | string (data, AAAA-MM-GG) | `2027-07-01` |
| `lines[].to` | string (data, AAAA-MM-GG) | `2027-07-31` |
| `lines[].packageName` | string \| null | `Ombrellone e 2 lettini` |
| `lines[].amount` | number (decimale; prezzo del pacchetto, senza gli aggiuntivi) \| null | `465.0` |
| `lines[].agreementPartnerId` | string (UUID) \| null | `5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41` |
| `lines[].agreementPartnerName` | string \| null | `Hotel Miramare` |
| `lines[].additionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) | `[{"name": "sdraio", "quantity": 1, "amount": 155.0}]` |
| `lines[].additionals[].name` | string | `sdraio` |
| `lines[].additionals[].quantity` | number (intero) | `1` |
| `lines[].additionals[].amount` | number (decimale) \| null | `155.0` |
| `services[]` | ReservationService[] (array di oggetti, anche vuoto) | `[{"id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d00", "kind": "bar", "name": "caffè", "quantity": 1, "date": "2027-07-01", "slotStart": null, "slotEnd": null, "amount": 1.1}, {"id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d01", "kind": "hourly", "name": "Pedalò", "quantity": 1, "date": "2027-07-31", "slotStart": "14:00:00", "slotEnd": "15:00:00", "amount": 15.0}]` |
| `services[].id` | string (UUID) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d00` |
| `services[].kind` | string (enum ReservationServiceKind) | `bar` |
| `services[].name` | string | `caffè` |
| `services[].quantity` | number (intero) | `1` |
| `services[].date` | string (data, AAAA-MM-GG) \| null | `2027-07-01` |
| `services[].slotStart` | string (HH:mm:ss) \| null | `null` |
| `services[].slotEnd` | string (HH:mm:ss) \| null | `null` |
| `services[].amount` | number (decimale) \| null | `1.1` |
| `group` | ReservationGroup (oggetto) \| null | `{"id": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5e00", "name": "Prenotazioni estate Giulia Ferri", "reservationCount": 3}` |
| `group.id` | string (UUID) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5e00` |
| `group.name` | string | `Prenotazioni estate Giulia Ferri` |
| `group.reservationCount` | number (intero) | `3` |

### GET `/api/booking/availability?from={from}&to={to}&dayPart={dayPart}`

Dettaglio prenotazione: postazioni libere per una prenotazione nuova o da spostare (`BookingMapService.availability`), con `bookings.read`. La chiamano "Scegli postazione" di "Nuova prenotazione" e "Scegli sulla mappa" di "Aggiungi postazione" (popup `app-map-spots-popup`) a ogni apertura, in parallelo con `GET /api/catalog/map`: nel popup si scelgono le postazioni `free` e `held`; le `occupied` e quelle che la risposta non ha restano visibili, sbiadite e spente. La chiama anche "Sposta prenotazione" (popup `app-reservation-move-popup`), con i giorni salvati della postazione: lì una `occupied` con giorni fuori da `busyDays` è a strisce e si sceglie per quei giorni, ed è spenta anche la postazione attuale. Allo stesso modo la usa la mappa di "Impostazioni stagionale" (popup `app-reservation-season-map`), con i giorni scelti per il cambio di postazione. "Aggiungi postazione" e "Impostazioni stagionale" la richiamano quando le date cambiano dopo aver scelto la postazione. La pagina la chiama quando cambiano i giorni o la parte del giorno di una postazione: se è `occupied` l'errore compare nel suo riquadro e Salva è spento.

#### Payload

Nessun corpo: è una GET, giorni e parte del giorno vanno nella query string.

```text
/api/booking/availability?from=2027-07-15&to=2027-07-16&dayPart=full_day
```

| Property | Tipo | Esempio |
|---|---|---|
| `from` | string (data, AAAA-MM-GG) | `2027-07-15` |
| `to` | string (data, AAAA-MM-GG) | `2027-07-16` |
| `dayPart` | string (enum DayPart) | `full_day` |
| `excludeReservationId` | string (UUID), facoltativo | `0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21` |

`excludeReservationId` lo mandano "Aggiungi postazione", "Impostazioni stagionale" e il controllo dei giorni cambiati di una prenotazione già salvata: i suoi giorni non contano come occupati.

Tutti i giorni insieme possono essere al massimo 366: oltre, o con `to` prima di `from`, 422 `validation.out_of_range` con `args.maxDays`.

#### Response

Stato: 200 OK.

```json
[
  {
    "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
    "status": "free",
    "busyDays": []
  },
  {
    "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
    "status": "occupied",
    "busyDays": [
      "2027-07-16"
    ]
  },
  {
    "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e01",
    "status": "held",
    "busyDays": [
      "2027-07-15",
      "2027-07-16"
    ]
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `spotId` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03` |
| `status` | string (enum SpotAvailabilityStatus) | `free` |
| `busyDays` | string[] (date, AAAA-MM-GG) | `[]` |

### POST `/api/booking/reservations/booking-list`

Prenotazioni: elenco prenotazioni della tabella, con i soli campi della pagina. `total` e `balanceDue` sono `null` senza il permesso `bookings.amounts`. Le prenotazioni annullate che non sono nel cestino restano nella tabella: `reservationStatus` `cancelled` (la colonna Stato scrive "Annullata"), `balanceDue` `null`, `paymentStatus` com'è; nel filtro `paymentStatus` (`unpaid`, `partial`, `paid`, `cancelled`) escono solo con `cancelled`; vengono dopo le pagate ordinando per `paymentStatus` e sempre in fondo per `balanceDue`; tutto questo sulle annullate è chiesto al backend (`Modifiche per il backend/prenotazioni/Prenotazioni - Frontend requests.md`, sezione 6). Senza `customers.read` `customerName` è `null` e ordinare per `customerName` dà 403 `auth.forbidden`: la colonna Cognome e nome si ordina solo con quel permesso.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "rossi",
  "filters": [
    {
      "field": "datetimeFrom",
      "value": [
        "2026-07-01T00:00:00.000Z"
      ]
    },
    {
      "field": "datetimeTo",
      "value": [
        "2026-08-31T23:59:59.999Z"
      ]
    }
,
    {
      "field": "paymentStatus",
      "value": [
        "unpaid",
        "partial"
      ]
    },
    {
      "field": "seasonalBooking",
      "value": [
        "no"
      ]
    },
    {
      "field": "idAffiliatedHotel",
      "value": [
        "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41"
      ]
    },
    {
      "field": "idGroup",
      "value": [
        "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a72"
      ]
    },
    {
      "field": "expiring",
      "value": [
        "next_seven_days"
      ]
    },
    {
      "field": "online",
      "value": [
        "yes",
        "payment_link"
      ]
    },
    {
      "field": "voucherBooking",
      "value": [
        "yes"
      ]
    },
    {
      "field": "reservationKind",
      "value": [
        "spot"
      ]
    }
  ],
  "sortField": "dateFrom",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `rossi` |
| `filters[]` | PageFilter[] (array di oggetti; campi `datetimeFrom`, `datetimeTo`, `paymentStatus`, `seasonalBooking`, `idAffiliatedHotel`, `idGroup`, `expiring`, `online`, `voucherBooking`, `reservationKind`, ognuno al più una volta) | `[{"field": "datetimeFrom", "value": ["2026-07-01T00:00:00.000Z"]}, {"field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"]}, {"field": "paymentStatus", "value": ["unpaid", "partial"]}, {"field": "seasonalBooking", "value": ["no"]}, {"field": "idAffiliatedHotel", "value": ["5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41"]}, {"field": "idGroup", "value": ["7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a72"]}, {"field": "expiring", "value": ["next_seven_days"]}, {"field": "online", "value": ["yes", "payment_link"]}, {"field": "voucherBooking", "value": ["yes"]}, {"field": "reservationKind", "value": ["spot"]}]` |
| `filters[].field` | string | `datetimeFrom` |
| `filters[].value` | string[] (array di stringhe, senza doppioni; una sola per `datetimeFrom`, `datetimeTo`, `seasonalBooking`, `expiring`, `voucherBooking`, `reservationKind`) | `["2026-07-01T00:00:00.000Z"]` |
| `sortField` | string | `dateFrom` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "customerName": "Mario Rossi",
      "dateFrom": "2026-07-05T00:00:00.000Z",
      "dateTo": "2026-07-12T00:00:00.000Z",
      "paymentStatus": "partial",
      "reservationStatus": "confirmed",
      "spotLabels": [
        "A4",
        "B4"
      ],
      "total": 200.0,
      "balanceDue": 100.0
    },
    {
      "idBooking": "8a2b4c6d-1e3f-4a5b-9c7d-0e1f2a3b4c5d",
      "customerName": "Sara Neri",
      "dateFrom": "2026-07-02T00:00:00.000Z",
      "dateTo": "2026-07-02T00:00:00.000Z",
      "paymentStatus": "unpaid",
      "reservationStatus": "cancelled",
      "spotLabels": [],
      "total": 45.0,
      "balanceDue": null
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | ReservationItem[] (array di oggetti) | `[{"idBooking": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "customerName": "Mario Rossi", "dateFrom": "2026-07-05T00:00:00.000Z", "dateTo": "2026-07-12T00:00:00.000Z", "paymentStatus": "partial", "reservationStatus": "confirmed", "spotLabels": ["A4", "B4"], "total": 200.0, "balanceDue": 100.0}, {"idBooking": "8a2b4c6d-1e3f-4a5b-9c7d-0e1f2a3b4c5d", "customerName": "Sara Neri", "dateFrom": "2026-07-02T00:00:00.000Z", "dateTo": "2026-07-02T00:00:00.000Z", "paymentStatus": "unpaid", "reservationStatus": "cancelled", "spotLabels": [], "total": 45.0, "balanceDue": null}]` |
| `rows[].idBooking` | string (UUID) | `3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70` |
| `rows[].customerName` | string \| null | `Mario Rossi` |
| `rows[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-07-05T00:00:00.000Z` |
| `rows[].dateTo` | string (ISO 8601, UTC) \| null | `2026-07-12T00:00:00.000Z` |
| `rows[].paymentStatus` | string (enum PaymentStatus: `paid`, `partial`, `unpaid`) | `partial` |
| `rows[].reservationStatus` | string (enum ReservationStatus: `pending`, `confirmed`, `cancelled`) | `confirmed` |
| `rows[].spotLabels` | string[] (anche vuoto) | `["A4", "B4"]` |
| `rows[].total` | number \| null | `200.0` |
| `rows[].balanceDue` | number \| null (anche per le annullate) | `100.0` |

### POST `/api/booking/reservations/export-booking-list`

Prenotazioni: "Esporta" e "Stampa" (`ReservationsService.exportBookingList`), con la ricerca, i filtri e l'ordinamento che la tabella sta mostrando, senza pagina. "Esporta" chiede `xlsx` e salva il file; "Stampa" chiede `pdf` e lo mostra in una nuova scheda, aperta vuota al clic, dove il browser lo stampa. Il PDF ha in testa lo stabilimento e la data di stampa. "Annullata" al posto dello stato del pagamento e Da incassare vuoto per le annullate sono chiesti al backend (`Prenotazioni - Frontend requests.md`, sezione 6). Oltre 20.000 prenotazioni: 422 `booking.export_too_large` con `args.max`.

#### Payload

```json
{
  "search": "rossi",
  "filters": [
    {
      "field": "datetimeFrom",
      "value": [
        "2026-07-01T00:00:00.000Z"
      ]
    },
    {
      "field": "datetimeTo",
      "value": [
        "2026-08-31T23:59:59.999Z"
      ]
    },
    {
      "field": "paymentStatus",
      "value": [
        "unpaid",
        "partial"
      ]
    }
  ],
  "sortField": "dateFrom",
  "sortDirection": "ascending",
  "format": "pdf"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `search` | string | `rossi` |
| `filters[]` | PageFilter[] (array di oggetti; gli stessi campi di `booking-list`) | `[{"field": "datetimeFrom", "value": ["2026-07-01T00:00:00.000Z"]}, {"field": "datetimeTo", "value": ["2026-08-31T23:59:59.999Z"]}, {"field": "paymentStatus", "value": ["unpaid", "partial"]}]` |
| `filters[].field` | string | `datetimeFrom` |
| `filters[].value` | string[] (array di stringhe, almeno una) | `["2026-07-01T00:00:00.000Z"]` |
| `sortField` | string | `dateFrom` |
| `sortDirection` | string (enum SortDirection) | `ascending` |
| `format` | string (enum BookingListExportFormat: `xlsx`, `pdf`) | `pdf` |

#### Response

Stato: 200 OK.

Il corpo è il file (binario), non JSON.

| Header | Esempio |
|---|---|
| `Content-Type` | `application/pdf` |
| `Content-Disposition` | `attachment; filename="prenotazioni-2026-07-15.pdf"` |

### POST `/api/booking/reservations/bulk-delete`

Prenotazioni: sposta nel cestino le prenotazioni di una riga o delle righe scelte (`ReservationsService.deleteReservations`); la chiama anche "Cancella prenotazione" di "Cosa vuoi fare?" del Dettaglio prenotazione, con il suo solo id e lo stesso popup, e se riesce la pagina torna a quella da cui si è aperta. Se almeno una ha un incasso, il popup di annullamento sceglie fra "Annulla le transazioni" (`refund` e `voidReceipts` `true`: rimborso degli incassi e annullo degli scontrini, solo con `payments.refund`) e il voucher (`isVoucher` `true`, anche lui solo con `payments.refund`), con una percentuale (`voucherPercentageValue`) o uno sconto esistente della tendina "Voucher e sconti esistenti" (`idVoucher`), sempre uno solo dei due; senza voucher `isVoucher` è `false` e gli altri due `null`, senza incassi anche `refund` e `voidReceipts` sono `false`. I link di pagamento ancora da pagare delle prenotazioni si annullano sempre. Con `voucherPercentageValue` il backend crea per ogni prenotazione con un incasso un codice monouso valido fino al 31 dicembre; con `idVoucher` manda il codice di quello sconto ai clienti con un incasso, o a quelli di `voucherReservationIds` anche senza incassi, e lo sconto resta com'è. Annullando più prenotazioni con uno sconto esistente il popup chiede chi lo riceve e li manda in `voucherReservationIds`; le altre si annullano senza sconto. Le prenotazioni di un cliente che deve ricevere il codice ma non ha un'email restano in `failed` con `booking.voucher_email_required`: il popup chiede l'indirizzo e ripete la chiamata con le sole prenotazioni che ne hanno uno, in `ids`, in `voucherEmails` e, se c'era, in `voucherReservationIds`. Alla fine mostra i `vouchers` dati. Il frontend legge `succeeded`, `failed`, `vouchers`, `refundPendingOnline`, `refundPendingManual` e `pendingRefunds`. Uno sconto non più usabile dà 422 `pricing.discount_not_usable`, uno che non c'è più 404 `pricing.discount_not_found`: nessuna prenotazione va nel cestino.

#### Payload

```json
{
  "ids": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
    "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"
  ],
  "refund": false,
  "voidReceipts": false,
  "isVoucher": true,
  "voucherPercentageValue": 15.5,
  "voucherEmails": [
    {
      "reservationId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "email": "mario.rossi@example.com"
    }
  ],
  "idVoucher": null,
  "voucherReservationIds": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ids` | string[] (UUID, da 1 a 300) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"]` |
| `refund` | boolean (rimborso degli incassi; sempre uguale a `voidReceipts`; solo senza voucher) | `false` |
| `voidReceipts` | boolean (annullo degli scontrini; sempre uguale a `refund`; solo senza voucher) | `false` |
| `isVoucher` | boolean (un voucher al posto del rimborso; solo con `refund` e `voidReceipts` `false`) | `true` |
| `voucherPercentageValue` | number o null (maggiore di 0, al massimo 100, 2 decimali; solo con `isVoucher` `true` e `idVoucher` `null`) | `15.5` |
| `voucherEmails[]` | VoucherEmail[] (array di oggetti, una voce per prenotazione) o null (nessun indirizzo da dare; solo con `isVoucher` `true`) | `[{"reservationId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "email": "mario.rossi@example.com"}]` |
| `voucherEmails[].reservationId` | string (UUID, uno di `ids`) | `3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70` |
| `voucherEmails[].email` | string (email, al massimo 255 caratteri) | `mario.rossi@example.com` |
| `idVoucher` | string (UUID) o null (uno sconto di `discount-combobox`; solo con `isVoucher` `true` e `voucherPercentageValue` `null`) | `null` |
| `voucherReservationIds` | string[] (UUID, alcuni di `ids`, almeno uno e senza doppioni: chi riceve lo sconto; solo con `idVoucher` e più prenotazioni) o null | `null` |

#### Response

Stato: 200 OK.

```json
{
  "succeeded": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"
  ],
  "failed": [
    {
      "id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "code": "booking.reservation_not_found"
    }
  ],
  "refunded": 0,
  "refundPendingOnline": 0,
  "receiptsVoided": 0,
  "receiptsVoidPending": 0,
  "vouchers": [
    {
      "reservationId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "bookingNumber": "2026-000123",
      "code": "V-FUT449PW",
      "amount": 4.5,
      "validUntil": "2026-12-31",
      "email": "mario.rossi@example.com",
      "emailSent": true,
      "voucherId": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e21",
      "discountType": "fixed"
    }
  ],
  "refundPendingManual": 0,
  "pendingRefunds": []
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `succeeded` | string[] (UUID) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70"]` |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) | `[{"id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01", "code": "booking.reservation_not_found"}]` |
| `failed[].id` | string (UUID) | `7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `failed[].code` | string | `booking.reservation_not_found` |
| `refunded` | number (non letto) | `0` |
| `refundPendingOnline` | number (€; incassi online che Stripe non può rimborsare, da restituire a mano) | `0` |
| `receiptsVoided` | number (intero, non letto) | `0` |
| `receiptsVoidPending` | number (intero, non letto) | `0` |
| `vouchers[]` | CancellationVoucher[] (array di oggetti, anche vuoto) | `[{"reservationId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "bookingNumber": "2026-000123", "code": "V-FUT449PW", "amount": 4.5, "validUntil": "2026-12-31", "email": "mario.rossi@example.com", "emailSent": true, "voucherId": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e21", "discountType": "fixed"}]` |
| `vouchers[].reservationId` | string (UUID) | `3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70` |
| `vouchers[].bookingNumber` | string (non letto) | `2026-000123` |
| `vouchers[].code` | string | `V-FUT449PW` |
| `vouchers[].amount` | number (€ o percentuale, come dice `discountType`) | `4.5` |
| `vouchers[].validUntil` | string (data, `yyyy-MM-dd`) \| null (sconto esistente senza scadenza) | `2026-12-31` |
| `vouchers[].email` | string | `mario.rossi@example.com` |
| `vouchers[].emailSent` | boolean (`false`: email non partita, il codice va detto al cliente) | `true` |
| `vouchers[].voucherId` | string (UUID, non letto) | `5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e21` |
| `vouchers[].discountType` | string (enum DiscountType: percentage, fixed) | `fixed` |
| `refundPendingManual` | number (€; incassi registrati senza metodo, da restituire a mano) | `0` |
| `pendingRefunds[]` | PendingRefund[] (array di oggetti, anche vuoto; quanto resta da restituire a mano di ogni prenotazione; chiesto al backend, `Prenotazioni - Frontend requests.md`, sezione 4) | `[{"reservationId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "amount": 410}]` |
| `pendingRefunds[].reservationId` | string (UUID) | `3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70` |
| `pendingRefunds[].amount` | number (€) | `410` |

### POST `/api/booking/reservations/renew`

Prenotazioni: rinnova per la stagione successiva le prenotazioni di una riga o delle righe scelte (`ReservationsService.renewReservations`); la chiama anche "Rinnova prenotazione" di "Cosa vuoi fare?" del Dettaglio prenotazione, con il suo solo id. Sempre dopo il popup "Vuoi rinnovare per la stagione successiva?" (No e Sì). Esegue quello che può: ogni prenotazione si salva da sola e quelle non rinnovate tornano in `failed` con il motivo; la pagina le elenca nel popup "Impossibile effettuare il rinnovo della prenotazione" (`app-failure-popup`) con nome, date e motivo, e se alcune sono riuscite dice quante ("Rinnovate 2 prenotazioni su 3"). Se sono riuscite tutte compare "Rinnovo della prenotazione effettuato con successo" (`app-centered-message-popup`; al plurale "delle prenotazioni"). Senza le date della stagione successiva risponde 422 `booking.next_season_missing` e non rinnova niente: lo stesso popup mostra il messaggio. È l'API del backend così com'è; permesso `bookings.move`.

#### Payload

```json
{
  "ids": [
    "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
    "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ids` | string[] (UUID, da 1 a 300) | `["3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01"]` |

#### Response

Stato: 200 OK.

```json
{
  "succeeded": [
    {
      "sourceId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70",
      "reservationId": "5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e80",
      "bookingNumber": "LDM-0043",
      "total": 780.0
    }
  ],
  "failed": [
    {
      "id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "code": "booking.already_renewed",
      "args": null
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `succeeded[]` | RenewedDto[] (array di oggetti, anche vuoto; se ne legge solo il numero) | `[{"sourceId": "3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70", "reservationId": "5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e80", "bookingNumber": "LDM-0043", "total": 780.0}]` |
| `succeeded[].sourceId` | string (UUID, la prenotazione rinnovata; non letto) | `3d1e5f7a-9b2c-4d6e-8f1a-2b3c4d5e6f70` |
| `succeeded[].reservationId` | string (UUID, la prenotazione nuova; non letto) | `5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e80` |
| `succeeded[].bookingNumber` | string (non letto) | `LDM-0043` |
| `succeeded[].total` | number o null (null senza `bookings.amounts`; non letto) | `780.0` |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) | `[{"id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01", "code": "booking.already_renewed", "args": null}]` |
| `failed[].id` | string (UUID) | `7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `failed[].code` | string | `booking.already_renewed` |
| `failed[].args` | object o null (non letto) | `null` |

### POST `/api/booking/groups/group-combobox`

Prenotazioni: gruppi dello stabilimento per la tendina "Gruppo" del popup Filtri (`ReservationsService.groupCombobox`), letta a ogni apertura del popup; se la chiamata fallisce, sotto la tendina compare l'errore e aprendola si rilegge. Permesso `bookings.read`; ordinati per nome.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a73",
    "value": "Famiglia Bianchi"
  },
  {
    "id": "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a71",
    "value": "Gruppo Mario Rossi"
  },
  {
    "id": "7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a72",
    "value": "Hotel 5 Stelle"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a73` |
| `value` | string | `Famiglia Bianchi` |

### POST `/api/catalog/discounts/discount-combobox`

Prenotazioni: sconti e voucher di Impostazioni → Sconti e voucher per la tendina "Voucher e sconti esistenti" del popup del cestino (`ReservationsService.discountCombobox`), letta a ogni apertura del popup con un incasso; se la chiamata fallisce, sotto la tendina compare l'errore e aprendola si rilegge. L'`id` scelto va in `idVoucher` di `bulk-delete`. Permesso `catalog.read`; solo gli sconti che un cliente può ancora usare (con un codice, attivi, non scaduti e con utilizzi rimasti), con il nome, o il codice se non c'è, ordinati per nome. I voucher dati con una cancellazione oggi ci sono ancora: toglierli è chiesto al backend (`Modifiche per il backend/prenotazioni/Prenotazioni - Frontend requests.md`, sezione 5).

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e11",
    "value": "Estate 2026",
    "maxUses": 100,
    "usedCount": 12,
    "remainingUses": 88
  },
  {
    "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e12",
    "value": "PROMO10",
    "maxUses": null,
    "usedCount": 4,
    "remainingUses": null
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e11` |
| `value` | string | `Estate 2026` |
| `maxUses` | number (intero) \| null (senza limite; non letto) | `100` |
| `usedCount` | number (intero, non letto) | `12` |
| `remainingUses` | number (intero) \| null (senza limite) | `88` |

### POST `/api/catalog/discounts/discount-code-combobox`

Dettaglio prenotazione: i codici sconto per la tendina del popup "Applica codice sconto"
(`ReservationsService.discountCodeCombobox`), letta a ogni apertura del popup; se la chiamata fallisce, sotto la tendina
compare l'errore e aprendola si rilegge. La prima voce, "Nessun codice", la aggiunge il frontend, e il codice della
prenotazione è una voce anche se non è più attivo. Il `value` scelto va in `discountCode` della PUT della prenotazione.
Permesso `catalog.read`; solo gli sconti attivi con un codice da digitare, ordinati per codice. I voucher dati con una
cancellazione oggi ci sono ancora: toglierli è chiesto al backend (`Modifiche per il backend/prenotazioni/Dettaglio
prenotazione - Frontend requests.md`, sezione 7).

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e14",
    "value": "ESTATE10"
  },
  {
    "id": "5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e12",
    "value": "PROMO10"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5d8e2a10-4c3b-4a9f-8e2d-1b0c9a8f7e14` |
| `value` | string (il codice) | `ESTATE10` |

### GET `/api/booking/reservations?spotId={spotId}&page={page}&pageSize={pageSize}&sortBy=from&sortDir=desc`

Dettaglio prenotazione: "Storico" di "Cosa vuoi fare?" (`ReservationsService.spotHistory`), dal popup
`app-spot-history-popup`. Una pagina delle prenotazioni di una postazione, passate, in corso e future, dalla più
recente. Quelle nel cestino non ci sono; quelle annullate senza passare dal cestino (dal cliente, rifiutate, scadute)
sì, e il popup scrive "Annullata" al posto di `balanceDue`. Permesso `bookings.list`.

#### Payload

Nessun corpo: è una GET, i valori vanno nella query string e lo stabilimento viene dal token.

```text
/api/booking/reservations?spotId=7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02&page=1&pageSize=10&sortBy=from&sortDir=desc
```

| Property | Tipo | Esempio |
|---|---|---|
| `spotId` | string (UUID; `lines[].spotId`) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02` |
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `sortBy` | string (sempre `from`, il primo giorno) | `from` |
| `sortDir` | string (sempre `desc`) | `desc` |

#### Response

Stato: 200 OK. Il backend manda anche altri campi della prenotazione, che il frontend non legge.

```json
{
  "total": 2,
  "page": 1,
  "pageSize": 10,
  "items": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000006",
      "status": "confirmed",
      "customerName": "Paolo Viola",
      "from": "2027-07-14",
      "to": "2027-08-14",
      "spotLabels": [
        "A1",
        "B1"
      ],
      "total": 820.0,
      "balanceDue": 410.0
    },
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000001",
      "status": "cancelled",
      "customerName": "Gianni Riva",
      "from": "2027-06-01",
      "to": "2027-06-30",
      "spotLabels": [
        "A1"
      ],
      "total": 750.0,
      "balanceDue": 750.0
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (prenotazioni di tutte le pagine) | `2` |
| `items[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000006` |
| `items[].status` | string (enum ReservationStatus: pending, confirmed, cancelled) | `confirmed` |
| `items[].customerName` | string \| null | `Paolo Viola` |
| `items[].from` | string (data, AAAA-MM-GG) \| null | `2027-07-14` |
| `items[].to` | string (data, AAAA-MM-GG) \| null | `2027-08-14` |
| `items[].spotLabels` | string[] (tutte le postazioni della prenotazione) | `["A1", "B1"]` |
| `items[].total` | number (€) \| null senza `bookings.amounts` | `820.0` |
| `items[].balanceDue` | number (€) \| null senza `bookings.amounts` | `410.0` |

Errori (in `app-read-error-popup`, al posto del popup): 403 `auth.forbidden` senza `bookings.list` (la voce è già
spenta) e 500 `server.unexpected`.

### GET `/api/booking/reservations/{id}`

Dettaglio prenotazione: la prenotazione aperta dalla freccia della tabella Prenotazioni (`ReservationsService.reservation`), letta all'apertura della pagina e di nuovo con Riprova. Permesso `bookings.read`; header `ETag` con la versione, che c'è anche nel corpo (`version`). Senza il permesso `bookings.amounts` `amounts` è null; senza i permessi dei contatti i dati del cliente sono null ma l'oggetto `customer` resta; `customer` null è un utente generico. `lines[].additionals[].priceListId` null è un articolo fuori listino (importato dal vecchio gestionale), in sola lettura nella pagina; è chiesto al backend (`Modifiche per il backend/prenotazioni/Dettaglio prenotazione - Frontend requests.md`, sezione 6): oggi per gli articoli di magazzino arriva il codice del magazzino. `guests` con cellulare ed email è chiesto nella sezione 16 dello stesso documento: oggi il backend dà solo i nomi (string[]), che la pagina accetta.

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo e lo stabilimento viene dal token (header `Authorization: Bearer <accessToken>`, come ogni chiamata).

```text
/api/booking/reservations/5e1a7c30-2b4d-4c6e-8f9a-000000000001
```

#### Response

Stato: 200 OK.

```json
{
  "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000001",
  "bookingNumber": "LDM-0042",
  "reservationCode": "K7P2QXMN",
  "status": "confirmed",
  "cancellationReason": "customer",
  "channel": "manager",
  "isSeasonal": false,
  "from": "2027-07-14",
  "to": "2027-08-14",
  "customer": {
    "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000101",
    "fullName": "Paolo Viola",
    "email": "cliente06@example.com",
    "phoneCountryCode": "+39",
    "phone": "3401112206",
    "isBlacklisted": false,
    "marketingConsent": "granted"
  },
  "paymentStatus": "partial",
  "amounts": {
    "subtotal": 820.0,
    "codeDiscount": 10.0,
    "discountCode": "ESTATE10",
    "manualDiscount": {
      "type": "percentage",
      "value": 5.0,
      "label": null
    },
    "manualDiscountAmount": 40.5,
    "surcharge": {
      "type": "amount",
      "value": 10.0,
      "label": "Pulizia cabina"
    },
    "surchargeAmount": 10.0,
    "priceOverride": 780.0,
    "total": 780.0,
    "deposit": 390.0,
    "paid": 390.0,
    "balanceDue": 390.0,
    "creditAmount": 15.0,
    "prevalentPaymentMode": "cash",
    "isMarkedPaid": false
  },
  "note": "Preferisce la prima fila.",
  "noteUpdatedAt": "2027-07-12T13:30:00Z",
  "noteUpdatedBy": "5e1a7c30-2b4d-4c6e-8f9a-000000000901",
  "customerTags": [
    "pets",
    "arrow_up"
  ],
  "guests": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-7b0000000601",
      "fullName": "Marta Viola",
      "phoneCountryCode": "+39",
      "phone": "3405550101",
      "email": "marta.viola@example.com"
    }
  ],
  "lines": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000201",
      "lineNumber": "1",
      "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
      "spotLabel": "A6",
      "spotType": "umbrella",
      "sectorId": "5e1a7c30-2b4d-4c6e-8f9a-000000000203",
      "sectorName": "Fila 1",
      "from": "2027-07-14",
      "to": "2027-07-29",
      "dayPart": "full_day",
      "seats": 1,
      "isArea": false,
      "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204",
      "packageName": "Ombrellone e 2 lettini",
      "manualPrice": 380.0,
      "amount": 385.0,
      "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
      "agreementPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000205",
      "voucherPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000206",
      "voucherName": "Voucher ombrellone",
      "voucherAmount": 15.0,
      "voucherAdditionals": [],
      "additionals": [
        {
          "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301",
          "name": "Sdraio",
          "quantity": 1,
          "dates": [
            "2027-07-15"
          ],
          "amount": 20.0
        }
      ],
      "enteredToday": true,
      "releasedDays": [
        {
          "offerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000401",
          "date": "2027-07-20",
          "dayPart": "full_day",
          "kind": "sharing",
          "state": "reassigned",
          "excludesFromPrice": true,
          "takenByReservationId": "5e1a7c30-2b4d-4c6e-8f9a-000000000402"
        }
      ],
      "freedDates": []
    }
  ],
  "checkedInAt": "2027-07-14T08:05:00Z",
  "checkedOutAt": "2027-08-14T18:10:00Z",
  "isTrashed": false,
  "trashedAt": "2027-08-20T09:00:00Z",
  "createdAt": "2027-06-20T10:00:00Z",
  "createdBy": "5e1a7c30-2b4d-4c6e-8f9a-000000000901",
  "updatedAt": "2027-07-12T13:30:00Z",
  "updatedByName": "Giulia Ferri",
  "warnings": [
    "inventory_low"
  ],
  "group": {
    "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000902",
    "name": "Famiglia Viola",
    "reservationCount": 2
  },
  "isRenewal": false,
  "isSplitPart": false,
  "kind": "spot",
  "services": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000501",
      "serviceId": "5e1a7c30-2b4d-4c6e-8f9a-000000000502",
      "kind": "hourly",
      "name": "Pedalò",
      "variant": "Due posti",
      "quantity": 1,
      "date": "2027-07-14",
      "slotStart": "14:00:00",
      "slotEnd": "15:00:00",
      "timeSlotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000503",
      "amount": 15.0,
      "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
      "isPaidWithCard": false
    }
  ],
  "tables": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000601",
      "tableServiceId": "5e1a7c30-2b4d-4c6e-8f9a-000000000602",
      "name": "Pranzo in terrazza",
      "date": "2027-07-15",
      "slotStart": "13:00:00",
      "slotEnd": "14:30:00",
      "covers": 4,
      "tableSeats": [
        4
      ],
      "depositDue": 20.0
    }
  ],
  "extras": [],
  "receipts": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000701",
      "issuedAt": "2027-07-14T11:12:00Z",
      "amount": 390.0,
      "isCancelled": false
    }
  ],
  "entrances": [
    {
      "enteredAt": "2027-07-16T08:00:00Z",
      "spotLabel": "A6",
      "sectorName": "Fila 1"
    }
  ],
  "moves": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000000801",
      "from": "2027-07-30",
      "to": "2027-07-30",
      "fromSpotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
      "fromSpotLabel": "A6",
      "fromSectorName": "Fila 1",
      "toSpotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000207",
      "toSpotLabel": "B6",
      "toSectorName": "Fila 2",
      "movedAt": "2027-07-13T17:40:00Z"
    }
  ],
  "version": 7
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000001` |
| `bookingNumber` | string | `LDM-0042` |
| `reservationCode` | string | `K7P2QXMN` |
| `status` | string (enum ReservationStatus: pending, confirmed, cancelled) | `confirmed` |
| `cancellationReason` | string (enum CancellationReason) \| null | `customer` |
| `channel` | string (enum BookingChannel: customer, manager) | `manager` |
| `isSeasonal` | boolean | `false` |
| `from` | string (data, AAAA-MM-GG) \| null | `2027-07-14` |
| `to` | string (data, AAAA-MM-GG) \| null | `2027-08-14` |
| `customer` | ReservationCustomer (oggetto) \| null | `{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000101", "fullName": "Paolo Viola", "email": "cliente06@example.com", "phoneCountryCode": "+39", "phone": "3401112206", "isBlacklisted": false, "marketingConsent": "granted"}` |
| `customer.id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000101` |
| `customer.fullName` | string \| null | `Paolo Viola` |
| `customer.email` | string \| null | `cliente06@example.com` |
| `customer.phoneCountryCode` | string \| null | `+39` |
| `customer.phone` | string \| null | `3401112206` |
| `customer.isBlacklisted` | boolean | `false` |
| `customer.marketingConsent` | string (enum MarketingConsentStatus: unknown, granted, withdrawn) \| null (null anche per chi non è fra i contatti marketing) | `granted` |
| `paymentStatus` | string (enum PaymentStatus: paid, partial, unpaid) | `partial` |
| `amounts` | ReservationAmounts (oggetto) \| null | `{"subtotal": 820.0, "codeDiscount": 10.0, "discountCode": "ESTATE10", "manualDiscount": {"type": "percentage", "value": 5.0, "label": null}, "manualDiscountAmount": 40.5, "surcharge": {"type": "amount", "value": 10.0, "label": "Pulizia cabina"}, "surchargeAmount": 10.0, "priceOverride": 780.0, "total": 780.0, "deposit": 390.0, "paid": 390.0, "balanceDue": 390.0, "creditAmount": 15.0, "prevalentPaymentMode": "cash", "isMarkedPaid": false}` |
| `amounts.subtotal` | number (decimale) | `820.0` |
| `amounts.codeDiscount` | number (decimale) | `10.0` |
| `amounts.discountCode` | string \| null | `ESTATE10` |
| `amounts.manualDiscount` | AdjustmentInput (oggetto) \| null | `{"type": "percentage", "value": 5.0, "label": null}` |
| `amounts.manualDiscount.type` | string (enum AdjustmentType: percentage, amount) | `percentage` |
| `amounts.manualDiscount.value` | number (decimale) | `5.0` |
| `amounts.manualDiscount.label` | string \| null (sempre null: il backend non la tiene) | `null` |
| `amounts.manualDiscountAmount` | number (decimale) | `40.5` |
| `amounts.surcharge` | AdjustmentInput (oggetto) \| null | `{"type": "amount", "value": 10.0, "label": "Pulizia cabina"}` |
| `amounts.surcharge.type` | string (enum AdjustmentType: percentage, amount) | `amount` |
| `amounts.surcharge.value` | number (decimale) | `10.0` |
| `amounts.surcharge.label` | string \| null | `Pulizia cabina` |
| `amounts.surchargeAmount` | number (decimale) | `10.0` |
| `amounts.priceOverride` | number (decimale) \| null | `780.0` |
| `amounts.total` | number (decimale) | `780.0` |
| `amounts.deposit` | number (decimale) | `390.0` |
| `amounts.paid` | number (decimale) | `390.0` |
| `amounts.balanceDue` | number (decimale) | `390.0` |
| `amounts.creditAmount` | number (decimale) | `15.0` |
| `amounts.prevalentPaymentMode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) \| null | `cash` |
| `amounts.isMarkedPaid` | boolean | `false` |
| `note` | string \| null | `Preferisce la prima fila.` |
| `noteUpdatedAt` | string (ISO 8601, UTC) \| null | `2027-07-12T13:30:00Z` |
| `noteUpdatedBy` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000901` |
| `customerTags` | string[] | `["pets", "arrow_up"]` |
| `guests[]` | ReservationGuest[] (array di oggetti) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-7b0000000601", "fullName": "Marta Viola", "phoneCountryCode": "+39", "phone": "3405550101", "email": "marta.viola@example.com"}]` |
| `guests[].id` | string | `5e1a7c30-2b4d-4c6e-8f9a-7b0000000601` |
| `guests[].fullName` | string | `Marta Viola` |
| `guests[].phoneCountryCode` | string \| null | `+39` |
| `guests[].phone` | string \| null | `3405550101` |
| `guests[].email` | string \| null | `marta.viola@example.com` |
| `lines[]` | ReservationLine[] (array di oggetti) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000201", "lineNumber": "1", "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202", "spotLabel": "A6", "spotType": "umbrella", "sectorId": "5e1a7c30-2b4d-4c6e-8f9a-000000000203", "sectorName": "Fila 1", "from": "2027-07-14", "to": "2027-07-29", "dayPart": "full_day", "seats": 1, "isArea": false, "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204", "packageName": "Ombrellone e 2 lettini", "manualPrice": 380.0, "amount": 385.0, "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41", "agreementPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000205", "voucherPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000206", "voucherName": "Voucher ombrellone", "voucherAmount": 15.0, "voucherAdditionals": [], "additionals": [{"priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301", "name": "Sdraio", "quantity": 1, "dates": ["2027-07-15"], "amount": 20.0}], "enteredToday": true, "releasedDays": [{"offerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000401", "date": "2027-07-20", "dayPart": "full_day", "kind": "sharing", "state": "reassigned", "excludesFromPrice": true, "takenByReservationId": "5e1a7c30-2b4d-4c6e-8f9a-000000000402"}]}]` |
| `lines[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000201` |
| `lines[].lineNumber` | string | `1` |
| `lines[].spotId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000202` |
| `lines[].spotLabel` | string \| null | `A6` |
| `lines[].spotType` | string \| null | `umbrella` |
| `lines[].sectorId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000203` |
| `lines[].sectorName` | string \| null | `Fila 1` |
| `lines[].from` | string (data, AAAA-MM-GG) | `2027-07-14` |
| `lines[].to` | string (data, AAAA-MM-GG) | `2027-07-29` |
| `lines[].dayPart` | string (enum DayPart: full_day, morning, afternoon) | `full_day` |
| `lines[].seats` | number (intero) | `1` |
| `lines[].isArea` | boolean | `false` |
| `lines[].priceListId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000204` |
| `lines[].packageName` | string \| null | `Ombrellone e 2 lettini` |
| `lines[].manualPrice` | number (decimale) \| null | `380.0` |
| `lines[].amount` | number (decimale; quello che il cliente paga per il pacchetto, senza gli aggiuntivi e senza quello che copre il voucher) \| null | `385.0` |
| `lines[].agreementPartnerId` | string (UUID) \| null | `5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41` |
| `lines[].agreementPriceListId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000205` |
| `lines[].voucherPriceListId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000206` |
| `lines[].voucherName` | string \| null (chiesto al backend con i due che seguono, sezione 33 di `Dettaglio prenotazione - Frontend requests.md`) | `Voucher ombrellone` |
| `lines[].voucherAmount` | number (decimale; quanto del pacchetto copre il voucher) \| null | `15.0` |
| `lines[].voucherAdditionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto; gli articoli del voucher, che paga l'hotel) | `[]` |
| `lines[].additionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) | `[{"priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301", "name": "Sdraio", "quantity": 1, "dates": ["2027-07-15"], "amount": 20.0}]` |
| `lines[].additionals[].priceListId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000301` |
| `lines[].additionals[].name` | string | `Sdraio` |
| `lines[].additionals[].quantity` | number (intero) | `1` |
| `lines[].additionals[].dates` | string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno) | `["2027-07-15"]` |
| `lines[].additionals[].amount` | number (decimale) \| null | `20.0` |
| `lines[].enteredToday` | boolean | `true` |
| `lines[].releasedDays[]` | ReleasedDay[] (array di oggetti, anche vuoto) | `[{"offerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000401", "date": "2027-07-20", "dayPart": "full_day", "kind": "sharing", "state": "reassigned", "excludesFromPrice": true, "takenByReservationId": "5e1a7c30-2b4d-4c6e-8f9a-000000000402"}]` |
| `lines[].releasedDays[].offerId` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000401` |
| `lines[].releasedDays[].date` | string (data, AAAA-MM-GG) | `2027-07-20` |
| `lines[].releasedDays[].dayPart` | string (enum DayPart: full_day, morning, afternoon) | `full_day` |
| `lines[].releasedDays[].kind` | string (enum ReleaseKind: sharing, absence) | `sharing` |
| `lines[].releasedDays[].state` | string (enum ResaleOfferState: available, reassigned, withdrawn) | `reassigned` |
| `lines[].releasedDays[].excludesFromPrice` | boolean | `true` |
| `lines[].releasedDays[].takenByReservationId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000402` |
| `lines[].freedDates[]` | string[] (date, AAAA-MM-GG, anche vuoto; i giorni da oggi in poi già liberati dal check-out, senza quelli di `releasedDays`; chiesto al backend, `Dettaglio prenotazione - Frontend requests.md`, sezione 19) | `["2027-07-28", "2027-07-29"]` |
| `checkedInAt` | string (ISO 8601, UTC) \| null | `2027-07-14T08:05:00Z` |
| `checkedOutAt` | string (ISO 8601, UTC) \| null | `2027-08-14T18:10:00Z` |
| `isTrashed` | boolean | `false` |
| `trashedAt` | string (ISO 8601, UTC) \| null | `2027-08-20T09:00:00Z` |
| `createdAt` | string (ISO 8601, UTC) | `2027-06-20T10:00:00Z` |
| `createdBy` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000901` |
| `updatedAt` | string (ISO 8601, UTC) | `2027-07-12T13:30:00Z` |
| `updatedByName` | string \| null | `Giulia Ferri` |
| `warnings` | string[] | `["inventory_low"]` |
| `group` | ReservationGroup (oggetto) \| null | `{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000902", "name": "Famiglia Viola", "reservationCount": 2}` |
| `group.id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000902` |
| `group.name` | string | `Famiglia Viola` |
| `group.reservationCount` | number (intero) | `2` |
| `isRenewal` | boolean | `false` |
| `isSplitPart` | boolean | `false` |
| `kind` | string (enum ReservationKind: spot, service) | `spot` |
| `services[]` | ReservationService[] (array di oggetti) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000501", "serviceId": "5e1a7c30-2b4d-4c6e-8f9a-000000000502", "kind": "hourly", "name": "Pedalò", "variant": "Due posti", "quantity": 1, "date": "2027-07-14", "slotStart": "14:00:00", "slotEnd": "15:00:00", "timeSlotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000503", "amount": 15.0, "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202", "isPaidWithCard": false}]` |
| `services[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000501` |
| `services[].serviceId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000502` |
| `services[].kind` | string (enum ServiceKind: bar, normal, hourly, automatic_price) | `hourly` |
| `services[].name` | string | `Pedalò` |
| `services[].variant` | string \| null | `Due posti` |
| `services[].quantity` | number (intero) | `1` |
| `services[].date` | string (data, AAAA-MM-GG) \| null | `2027-07-14` |
| `services[].slotStart` | string (ora, HH:mm:ss) \| null | `14:00:00` |
| `services[].slotEnd` | string (ora, HH:mm:ss) \| null | `15:00:00` |
| `services[].timeSlotId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000503` |
| `services[].amount` | number (decimale) \| null | `15.0` |
| `services[].spotId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000202` |
| `services[].isPaidWithCard` | boolean: pagato con la tessera, già in `amounts.total` e `amounts.paid` ma non in `amounts.subtotal`; se manca vale `false` (chiesto al backend, sezione 29) | `false` |
| `tables[]` | ReservationTable[] (array di oggetti) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000601", "tableServiceId": "5e1a7c30-2b4d-4c6e-8f9a-000000000602", "name": "Pranzo in terrazza", "date": "2027-07-15", "slotStart": "13:00:00", "slotEnd": "14:30:00", "covers": 4, "tableSeats": [4], "depositDue": 20.0}]` |
| `tables[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000601` |
| `tables[].tableServiceId` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000602` |
| `tables[].name` | string | `Pranzo in terrazza` |
| `tables[].date` | string (data, AAAA-MM-GG) | `2027-07-15` |
| `tables[].slotStart` | string (ora, HH:mm:ss) | `13:00:00` |
| `tables[].slotEnd` | string (ora, HH:mm:ss) | `14:30:00` |
| `tables[].covers` | number (intero) | `4` |
| `tables[].tableSeats` | number[] (interi) | `[4]` |
| `tables[].depositDue` | number (decimale) \| null | `20.0` |
| `extras[]` | ReservationExtra[] (array di oggetti, anche vuoto: le spese extra, già comprese in `amounts.total`) | `[]` |
| `extras[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000651` |
| `extras[].description` | string | `Telo mare` |
| `extras[].amount` | number (decimale) | `10.0` |
| `extras[].vatRate` | number (percentuale: 22, 10, 4 o 0 se esente), IVA compresa nell'importo | `22` |
| `extras[].date` | string (data, AAAA-MM-GG) | `2027-07-15` |
| `extras[].note` | string \| null | `Consegnato in cassa` |
| `extras[].isPaid` | boolean: il suo pagamento è stato registrato insieme all'extra | `false` |
| `receipts[]` | ReservationReceipt[] (array di oggetti, anche vuoto) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000701", "issuedAt": "2027-07-14T11:12:00Z", "amount": 390.0, "isCancelled": false}]` |
| `receipts[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000701` |
| `receipts[].issuedAt` | string (ISO 8601, UTC) | `2027-07-14T11:12:00Z` |
| `receipts[].amount` | number (decimale) \| null | `390.0` |
| `receipts[].isCancelled` | boolean | `false` |
| `entrances[]` | ReservationEntrance[] (array di oggetti, anche vuoto) | `[{"enteredAt": "2027-07-16T08:00:00Z", "spotLabel": "A6", "sectorName": "Fila 1"}]` |
| `entrances[].enteredAt` | string (ISO 8601, UTC) | `2027-07-16T08:00:00Z` |
| `entrances[].spotLabel` | string \| null | `A6` |
| `entrances[].sectorName` | string \| null | `Fila 1` |
| `moves[]` | ReservationMove[] (array di oggetti, anche vuoto) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-000000000801", "from": "2027-07-30", "to": "2027-07-30", "fromSpotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202", "fromSpotLabel": "A6", "fromSectorName": "Fila 1", "toSpotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000207", "toSpotLabel": "B6", "toSectorName": "Fila 2", "movedAt": "2027-07-13T17:40:00Z"}]` |
| `moves[].id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000801` |
| `moves[].from` | string (data, AAAA-MM-GG) | `2027-07-30` |
| `moves[].to` | string (data, AAAA-MM-GG) | `2027-07-30` |
| `moves[].fromSpotId` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000202` |
| `moves[].fromSpotLabel` | string \| null | `A6` |
| `moves[].fromSectorName` | string \| null | `Fila 1` |
| `moves[].toSpotId` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000207` |
| `moves[].toSpotLabel` | string \| null | `B6` |
| `moves[].toSectorName` | string \| null | `Fila 2` |
| `moves[].movedAt` | string (ISO 8601, UTC) | `2027-07-13T17:40:00Z` |
| `version` | number (intero) | `7` |

### GET `/api/booking/reservations/{id}/pdf`

Dettaglio prenotazione: "Stampa" di "Cosa vuoi fare?" (`ReservationsService.reservationPdf`). Il riepilogo della
prenotazione in PDF, nella lingua della richiesta, che il frontend mostra in una scheda nuova. Permesso `bookings.read`.
API chiesta al backend (`Modifiche per il backend/prenotazioni/Dettaglio prenotazione - Frontend requests.md`, sezione
8, con il contenuto del foglio): finché non c'è, il frontend usa i mock.

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo e lo stabilimento viene dal token.

```text
/api/booking/reservations/5e1a7c30-2b4d-4c6e-8f9a-000000000001/pdf
```

#### Response

Stato: 200 OK.

Il corpo è il file (binario), non JSON.

| Header | Esempio |
|---|---|
| `Content-Type` | `application/pdf` |
| `Content-Disposition` | `attachment; filename="prenotazione-LDM-0042.pdf"` |

Errori (in `app-alert-popup`): 403 `auth.forbidden` senza `bookings.read`; 404 `booking.reservation_not_found`, dopo il
quale la pagina rilegge la prenotazione; 500 `server.unexpected`.

### POST `/api/booking/reservations`

Dettaglio prenotazione: Salva, Salva ed esci e "Salva e invia link di pagamento" di "Nuova prenotazione"
(`ReservationsService.createReservation`).
Permesso `bookings.write`. In `reservation` c'è lo stesso corpo di PUT `/api/booking/reservations/{id}`, con le stesse
regole. Per il backend sono obbligatori il cliente (`fullName` di un contatto nuovo, il `customerId` di uno che c'è già
o `isGeneric`), `from` e `to`, una postazione e il suo pacchetto o voucher; email e cellulare no. Il corpo del backend ha anche
`paidWith` (il metodo di "Pagato"), facoltativo: il frontend non lo manda, perché Pagato si accende a prenotazione
salvata. Dopo Salva la pagina passa all'indirizzo della prenotazione creata senza rileggerla.

#### Payload

```json
{
  "reservation": {
    "customer": {
      "customerId": null,
      "fullName": "Paolo Viola",
      "email": "cliente06@example.com",
      "phoneCountryCode": "+39",
      "phone": "3401112206",
      "isGeneric": false
    },
    "from": "2027-07-14",
    "to": "2027-07-15",
    "dayPart": "full_day",
    "seasonal": false,
    "spots": [
      {
        "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
        "from": "2027-07-14",
        "to": "2027-07-15",
        "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204",
        "agreementPartnerId": null,
        "agreementPriceListId": null,
        "voucherPriceListId": null,
        "manualPrice": null,
        "seats": null,
        "voucherAdditionals": [],
        "additionals": []
      }
    ],
    "discountCode": null,
    "manualDiscount": null,
    "surcharge": null,
    "priceOverride": null,
    "note": null,
    "customerTags": [],
    "guests": [],
    "services": null,
    "confirmBlacklisted": false,
    "confirmCapacity": false
  }
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `reservation` | SaveReservationRequest (oggetto): il corpo di PUT `/api/booking/reservations/{id}` | vedi sopra |

#### Response

Stato: 201 Created: lo stesso corpo di GET `/api/booking/reservations/{id}`, con `id`, `bookingNumber`,
`reservationCode`, i prezzi e la `version` della prenotazione creata. Errori: quelli della PUT, tranne quelli di
versione; nel 400 `validation.failed` i campi cominciano con `reservation.` (es. `reservation.customer.email`).

### PUT `/api/booking/reservations/{id}`

Dettaglio prenotazione: Salva e Salva ed esci (`ReservationsService.saveReservation`). Permesso `bookings.write`. Il
corpo è sempre tutta la prenotazione letta, con le modifiche dell'utente e il resto com'era; `tables` non
c'è (per il backend assente vuol dire invariato). Non ci sono nemmeno gli articoli aggiuntivi fuori listino, letti con
`priceListId` null: che il backend li tenga com'erano è chiesto in `Dettaglio prenotazione - Frontend requests.md`
(sezione 6), oggi li toglie quando la loro postazione cambia. Le postazioni importate che non cambiano tengono il prezzo
di prima; una che cambia e non ha un pacchetto (`priceListId` null) dà 422 `booking.package_required`. Un pacchetto che non vale per il settore della postazione dà 422 `pricing.package_not_for_sector`, uno solo online 422 `pricing.package_online_only`. Header `If-Match` con la `version` letta: se la prenotazione è
cambiata dopo la lettura il backend risponde 412 `booking.version_conflict`. Il backend non manda l'header `ETag`: la
nuova versione è nel corpo. La chiama anche Applica del popup "Applica sconto manuale": la prenotazione come era stata
letta con solo il nuovo `manualDiscount` (`null` con il valore 0), senza le modifiche non ancora salvate della pagina;
serve anche `bookings.pricing`. La chiama anche Applica del popup "Applica codice sconto": la prenotazione come era
stata letta con solo il nuovo `discountCode` (il `value` di `discount-code-combobox` o il codice scritto a mano, `null` con "Nessun codice").
La chiama anche Aggiungi del popup "Aggiungi incremento manuale": la prenotazione come era stata letta con solo il nuovo
`surcharge` (`label` com'era letta, `null` con il valore 0); serve anche `bookings.pricing`.

`spots` ha le postazioni che restano: quelle che mancano il backend le toglie dalla prenotazione. La pagina ne lascia
sempre almeno una.

Una postazione nuova o cambiata che in quei giorni è di un'altra prenotazione dà 409 `booking.spot_unavailable` con
`args.conflicts`: un oggetto `{ spotId, label, day }` per ogni giorno occupato (es. `{ "spotId":
"5e1a7c30-2b4d-4c6e-8f9a-000000000202", "label": "B1", "day": "2027-07-20" }`), al massimo 50. `args` manca se la
postazione viene occupata proprio durante il salvataggio.

`services` è null quando i servizi non cambiano (per il backend invariati), tranne in una prenotazione senza postazioni,
che il backend non accetta senza servizi. Altrimenti è la lista intera, perché il backend riscrive tutti i servizi con
quelli che riceve: uno rimasto com'era va con `lineId` e `manualPrice` (quello che costa già), uno nuovo o cambiato con
`manualPrice` null. I prezzi automatici non vanno: li rifà il backend. Se la prenotazione ha un servizio con `serviceId`
null, orario senza `timeSlotId` o con `kind` `automatic_price` (così arrivano anche quelli tolti dalle impostazioni), la
pagina non li fa cambiare e manda null. `from` e `to` comprendono anche i giorni dei servizi.

Se i servizi superano i limiti delle impostazioni e `confirmCapacity` è `false`, 409 `booking.service_capacity_exceeded`
con `args.violations`: un oggetto `{ serviceId, name, date, rule, limit, requested }` per ogni limite (es. `{
"serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01", "name": "Caffè", "date": "2027-07-15", "rule": "max_items",
"limit": 4, "requested": 6 }`). La pagina li elenca e, con "Salva lo stesso", ripete la chiamata con `confirmCapacity`
`true`. Un servizio che non c'è più dà 404 `booking.service_not_found`, una variante 404 `pricing.variant_not_found`.

Un cliente in lista nera, diverso da quello che la prenotazione ha già, dà 409 `booking.customer_blacklisted` finché
`confirmBlacklisted` è `false`. La pagina chiede "Vuoi salvare lo stesso?" e, con "Salva lo stesso", ripete la chiamata
con `confirmBlacklisted` `true`.

`guests` è sempre la lista intera: gli ospiti con `id` sono quelli letti, quelli con `id` null sono nuovi, quelli che
mancano si tolgono. Gli oggetti sono chiesti al backend (`Dettaglio prenotazione - Frontend requests.md`, sezione 16):
oggi accetta solo i nomi, quindi il salvataggio con almeno un ospite dà errore.

#### Payload

L'id della prenotazione va nell'indirizzo, la versione nell'header `If-Match` (es. `"7"`).

```text
/api/booking/reservations/5e1a7c30-2b4d-4c6e-8f9a-000000000001
```

```json
{
  "customer": {
    "customerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000101",
    "fullName": "Paolo Viola",
    "email": "cliente06@example.com",
    "phoneCountryCode": "+39",
    "phone": "3401112206",
    "isGeneric": false
  },
  "from": "2027-07-14",
  "to": "2027-08-14",
  "dayPart": "full_day",
  "seasonal": false,
  "spots": [
    {
      "spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202",
      "from": "2027-07-14",
      "to": "2027-07-29",
      "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204",
      "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41",
      "agreementPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000205",
      "voucherPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000206",
      "manualPrice": 380.0,
      "seats": 1,
      "voucherAdditionals": [],
      "additionals": [
        {
          "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301",
          "quantity": 2,
          "dates": [
            "2027-07-15"
          ]
        }
      ]
    }
  ],
  "discountCode": "ESTATE10",
  "manualDiscount": {
    "type": "percentage",
    "value": 5.0,
    "label": null
  },
  "surcharge": {
    "type": "amount",
    "value": 10.0,
    "label": "Pulizia cabina"
  },
  "priceOverride": 780.0,
  "note": "Preferisce la prima fila. Ombrellone vicino alla doccia.",
  "customerTags": [
    "pets",
    "arrow_up"
  ],
  "guests": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-7b0000000601",
      "fullName": "Marta Viola",
      "phoneCountryCode": "+39",
      "phone": "3405550101",
      "email": "marta.viola@example.com"
    }
  ],
  "services": [
    {
      "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
      "quantity": 2,
      "variant": "Crema",
      "date": "2027-07-15",
      "timeSlotId": null,
      "startTime": null,
      "manualPrice": null,
      "spotId": null,
      "lineId": null
    }
  ],
  "confirmBlacklisted": false,
  "confirmCapacity": false
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `customer` | CustomerInput (oggetto) \| null | `{"customerId": "5e1a7c30-2b4d-4c6e-8f9a-000000000101", "fullName": "Paolo Viola", "email": "cliente06@example.com", "phoneCountryCode": "+39", "phone": "3401112206", "isGeneric": false}` |
| `customer.customerId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000101` |
| `customer.fullName` | string \| null (al massimo 200 caratteri) | `Paolo Viola` |
| `customer.email` | string \| null (email, al massimo 255 caratteri) | `cliente06@example.com` |
| `customer.phoneCountryCode` | string \| null (+ facoltativo e da 1 a 6 cifre) | `+39` |
| `customer.phone` | string \| null (solo cifre e spazi, al massimo 32 caratteri) | `3401112206` |
| `customer.isGeneric` | boolean | `false` |
| `from` | string (data, AAAA-MM-GG) | `2027-07-14` |
| `to` | string (data, AAAA-MM-GG; al massimo 366 giorni da `from`, compresi) | `2027-08-14` |
| `dayPart` | string (enum DayPart: full_day, morning, afternoon) | `full_day` |
| `seasonal` | boolean | `false` |
| `spots[]` | ReservationSpotInput[] (array di oggetti, al massimo 50) | `[{"spotId": "5e1a7c30-2b4d-4c6e-8f9a-000000000202", "from": "2027-07-14", "to": "2027-07-29", "priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000204", "agreementPartnerId": "5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41", "agreementPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000205", "voucherPriceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000206", "manualPrice": 380.0, "seats": 1, "voucherAdditionals": [], "additionals": [{"priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301", "quantity": 2, "dates": ["2027-07-15"]}]}]` |
| `spots[].spotId` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000202` |
| `spots[].from` | string (data, AAAA-MM-GG) | `2027-07-14` |
| `spots[].to` | string (data, AAAA-MM-GG) | `2027-07-29` |
| `spots[].priceListId` | string (UUID) \| null (null con agreementPriceListId o con il voucher da solo) | `5e1a7c30-2b4d-4c6e-8f9a-000000000204` |
| `spots[].agreementPartnerId` | string (UUID) \| null | `5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41` |
| `spots[].agreementPriceListId` | string (UUID) \| null (il pacchetto dell'hotel, se ha un suo listino) | `5e1a7c30-2b4d-4c6e-8f9a-000000000205` |
| `spots[].voucherPriceListId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000206` |
| `spots[].manualPrice` | number (decimale) \| null | `380.0` |
| `spots[].seats` | number (intero, 1-500) \| null | `1` |
| `spots[].additionals[]` | AdditionalInput[] (array di oggetti, anche vuoto) | `[{"priceListId": "5e1a7c30-2b4d-4c6e-8f9a-000000000301", "quantity": 2, "dates": ["2027-07-15"]}]` |
| `spots[].additionals[].priceListId` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000000301` |
| `spots[].additionals[].quantity` | number (intero, 1-100) | `2` |
| `spots[].additionals[].dates` | string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno) | `["2027-07-15"]` |
| `spots[].voucherAdditionals[]` | AdditionalInput[] (array di oggetti, anche vuoto; gli articoli del voucher, con la forma di `additionals`: sezione 33 di `Dettaglio prenotazione - Frontend requests.md`) | `[]` |
| `discountCode` | string \| null | `ESTATE10` |
| `manualDiscount` | AdjustmentInput (oggetto) \| null | `{"type": "percentage", "value": 5.0, "label": null}` |
| `manualDiscount.type` | string (enum AdjustmentType: percentage, amount) | `percentage` |
| `manualDiscount.value` | number (decimale) | `5.0` |
| `manualDiscount.label` | string \| null (il frontend la manda null: il backend non la tiene) | `null` |
| `surcharge` | AdjustmentInput (oggetto) \| null | `{"type": "amount", "value": 10.0, "label": "Pulizia cabina"}` |
| `surcharge.type` | string (enum AdjustmentType: percentage, amount) | `amount` |
| `surcharge.value` | number (decimale) | `10.0` |
| `surcharge.label` | string \| null | `Pulizia cabina` |
| `priceOverride` | number (decimale, 0-1.000.000) \| null | `780.0` |
| `note` | string \| null (al massimo 4000 caratteri) | `Preferisce la prima fila. Ombrellone vicino alla doccia.` |
| `customerTags` | string[] (al massimo 20) | `["pets", "arrow_up"]` |
| `guests[]` | ReservationGuest[] (array di oggetti, al massimo 50) | `[{"id": "5e1a7c30-2b4d-4c6e-8f9a-7b0000000601", "fullName": "Marta Viola", "phoneCountryCode": "+39", "phone": "3405550101", "email": "marta.viola@example.com"}]` |
| `guests[].id` | string \| null (null per un ospite nuovo) | `5e1a7c30-2b4d-4c6e-8f9a-7b0000000601` |
| `guests[].fullName` | string (al massimo 160 caratteri) | `Marta Viola` |
| `guests[].phoneCountryCode` | string \| null (+ facoltativo e da 1 a 6 cifre) | `+39` |
| `guests[].phone` | string \| null (solo cifre e spazi, al massimo 32 caratteri) | `3405550101` |
| `guests[].email` | string \| null (email, al massimo 255 caratteri) | `marta.viola@example.com` |
| `services[]` | ReservationServiceInput[] \| null (array di oggetti, al massimo 200; null = invariati) | `[{"serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02", "quantity": 2, "variant": "Crema", "date": "2027-07-15", "timeSlotId": null, "startTime": null, "manualPrice": null, "spotId": null, "lineId": null}]` |
| `services[].serviceId` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02` |
| `services[].quantity` | number (intero, 1-500) | `2` |
| `services[].variant` | string \| null (il nome della variante, al massimo 100 caratteri) | `Crema` |
| `services[].date` | string (data, AAAA-MM-GG, da `from` a `to`) | `2027-07-15` |
| `services[].timeSlotId` | string (UUID) \| null (la durata di un servizio orario) | `null` |
| `services[].startTime` | string (ora, HH:mm:ss) \| null (sempre insieme a timeSlotId) | `null` |
| `services[].manualPrice` | number (decimale, 0-1.000.000) \| null (solo per un servizio rimasto com'era) | `null` |
| `services[].spotId` | string (UUID) \| null (una postazione di `spots`) | `null` |
| `services[].lineId` | string (UUID) \| null (`services[].id` letto; null per un servizio nuovo) | `null` |
| `confirmBlacklisted` | boolean | `false` |
| `confirmCapacity` | boolean | `false` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con i dati salvati e la nuova `version` (es.
`8`).

### POST `/api/booking/reservations/{id}/check-in`

Dettaglio prenotazione: voce "Check-In" di "Cosa vuoi fare?" (`ReservationsService.checkIn`). Permesso
`bookings.checkin`. Segna l'ingresso della prenotazione; se c'era già lo lascia com'è. La voce è spenta quando il
check-in è già fatto.

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05/check-in
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con `checkedInAt` e la nuova `version`. Errori:
404 `booking.reservation_not_found` (non c'è o è nel cestino), 409 `booking.reservation_cancelled` (cancellata): la
pagina mostra il messaggio e rilegge la prenotazione; 403 `auth.forbidden` senza `bookings.checkin`.

### POST `/api/booking/reservations/{id}/check-out`

Dettaglio prenotazione: voce "Check-Out" di "Cosa vuoi fare?" (`ReservationsService.checkOut`). Permesso
`bookings.checkin`. Segna l'uscita, anche prima dell'ultimo giorno: le postazioni si liberano da oggi, senza rimborso;
se il check-in mancava lo segna insieme. La voce resta attiva anche dopo il check-out: il backend aggiorna l'ora e i
giorni da oggi sono già liberi. Nell'app il check-out non si annulla: prima della chiamata la pagina chiede conferma
(`app-confirm-popup`, Conferma rossa).

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05/check-out
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con `checkedOutAt` e la nuova `version`. Errori:
404 `booking.reservation_not_found` (non c'è o è nel cestino), 409 `booking.reservation_cancelled` (cancellata): il
messaggio resta nel popup di conferma e la pagina rilegge la prenotazione; 403 `auth.forbidden` senza
`bookings.checkin`.

### POST `/api/booking/reservations/{id}/mark-paid`

Dettaglio prenotazione: interruttore Pagato acceso, dopo la conferma (`ReservationsService.markPaid`). Permesso
`payments.record`. Il backend registra come pagamento tutto quello che resta da pagare, con la data di oggi, e annulla
il link di pagamento ancora aperto. Subito dopo il frontend rilegge i movimenti (GET
`/api/payment/reservations/{id}/entries`).

#### Payload

L'id della prenotazione va nell'indirizzo; il corpo ha solo il metodo di pagamento: `cash`, `credit_card`,
`bank_transfer`, `other` o `null` (non indicato). L'importo non si manda: lo calcola il backend.

```json
{
  "mode": "credit_card"
}
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con `amounts.isMarkedPaid` a `true`,
`amounts.balanceDue` a `0`, `amounts.paid`, `amounts.prevalentPaymentMode` e `paymentStatus` aggiornati e la nuova
`version`. Errori (nel popup): 404 `booking.reservation_not_found`, 409 `booking.reservation_cancelled` e 409
`booking.already_marked_paid`, dopo i quali la pagina rilegge la prenotazione; 422 `booking.nothing_to_pay` (non resta
niente da pagare); 400 `validation.invalid` per un metodo diverso da quelli qui sopra; 403 `auth.forbidden` senza
`payments.record`.

### DELETE `/api/booking/reservations/{id}/mark-paid`

Dettaglio prenotazione: interruttore Pagato spento, dopo la conferma (`ReservationsService.unmarkPaid`). Permesso
`payments.record`. Annulla il pagamento registrato con Pagato; lo scontrino già emesso va annullato a parte, e il popup
lo ricorda. Subito dopo il frontend rilegge i movimenti.

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05/mark-paid
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con `amounts.isMarkedPaid` a `false`, gli
importi aggiornati e la nuova `version`. Errori (nel popup): 404 `booking.reservation_not_found`, 404
`payment.entry_not_found`, 409 `booking.reservation_cancelled`, 409 `booking.not_marked_paid`, 409
`payment.entry_not_voidable` e 409 `payment.entry_already_voided`, dopo i quali la pagina rilegge la prenotazione; 403
`auth.forbidden` senza `payments.record`.

### POST `/api/booking/reservations/{id}/payments`

Dettaglio prenotazione: Salva di "Aggiungi acconto" (`ReservationsService.recordPayment`). Permesso `payments.record`.
Registra un pagamento della prenotazione, qui sempre un acconto. Subito dopo il frontend rilegge i movimenti (GET
`/api/payment/reservations/{id}/entries`).

#### Payload

L'id della prenotazione va nell'indirizzo.

```json
{
  "amount": 10,
  "mode": "cash",
  "isDeposit": true,
  "confirmOverBalance": false,
  "date": "2027-07-15",
  "note": null
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `amount` | number, più di 0 e fino a 1.000.000, due decimali | `10` |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) o null | `cash` |
| `isDeposit` | boolean: `true` per un acconto, che conta in `amounts.deposit` | `true` |
| `confirmOverBalance` | boolean: `true` dopo la conferma di un importo più alto di `amounts.balanceDue` | `false` |
| `date` | string (data, AAAA-MM-GG): il giorno del pagamento | `2027-07-15` |
| `note` | string, al massimo 500 caratteri, o null | `null` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con gli importi e `paymentStatus` aggiornati e
la nuova `version`. Errori: 400 `validation.failed` con i campi in `errors[]` (sotto i campi: `validation.invalid`,
`validation.max_length`); 409 `booking.payment_exceeds_balance` (`args.balanceDue`: quanto resta da pagare) se l'importo
lo supera e `confirmOverBalance` è `false`, e il frontend chiede la conferma; nel popup 403 `auth.forbidden` senza
`payments.record`, 404 `booking.reservation_not_found` e 409 `booking.reservation_cancelled`, dopo i quali la pagina
rilegge la prenotazione.

### POST `/api/booking/reservations/{id}/extras`

Dettaglio prenotazione: Salva di "Aggiungi extra" (`ReservationsService.addExtra`). Permessi `bookings.write` e
`bookings.amounts`; con `paid` a `true` anche `payments.record`. L'importo si somma ad `amounts.total`. Con `paid` il
backend registra anche un pagamento dello stesso importo, con la data di oggi, e il frontend rilegge i movimenti (GET
`/api/payment/reservations/{id}/entries`).

#### Payload

L'id della prenotazione va nell'indirizzo.

```json
{
  "description": "Telo mare",
  "amount": 10,
  "vatRate": 22,
  "date": "2027-07-15",
  "note": null,
  "paid": true,
  "mode": "cash"
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `description` | string, obbligatoria, al massimo 200 caratteri | `Telo mare` |
| `amount` | number, più di 0 e fino a 1.000.000, due decimali | `10` |
| `vatRate` | number: 22, 10, 4 o 0 (esente) | `22` |
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |
| `note` | string, al massimo 500 caratteri, o null | `null` |
| `paid` | boolean: registra anche il pagamento | `true` |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) o null; `null` senza `paid` | `cash` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con il nuovo extra in `extras[]`, gli importi e
`paymentStatus` aggiornati e la nuova `version`. Errori: 400 `validation.failed` con i campi in `errors[]` (sotto i
campi: `validation.required`, `validation.max_length`, `validation.invalid`); nel popup 403 `booking.payment_forbidden`
(`paid` senza `payments.record`), 403 `auth.forbidden` senza gli altri permessi, 404 `booking.reservation_not_found` e
409 `booking.reservation_cancelled`, dopo i quali la pagina rilegge la prenotazione.

### PUT `/api/booking/reservations/{id}/extras/{extraId}`

Dettaglio prenotazione: Salva di "Modifica extra", la matita di un extra nei Movimenti
(`ReservationsService.updateExtra`). Permessi `bookings.write` e `bookings.amounts`. Il pagamento registrato con l'extra
resta com'è.

#### Payload

L'id della prenotazione e quello dell'extra (`extras[].id`) vanno nell'indirizzo; il corpo ha tutto l'extra, con gli
stessi limiti della POST.

```json
{
  "description": "Telo mare grande",
  "amount": 12.5,
  "vatRate": 22,
  "date": "2027-07-15",
  "note": null
}
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con l'extra e gli importi aggiornati e la nuova
`version`. Errori: 400 come la POST; nel popup 403 `auth.forbidden`, 404 `booking.reservation_not_found`, 404
`booking.extra_not_found` e 409 `booking.reservation_cancelled`, dopo i quali la pagina rilegge la prenotazione.

### DELETE `/api/booking/reservations/{id}/extras/{extraId}`

Dettaglio prenotazione: la X di un extra nei Movimenti, dopo la conferma (`ReservationsService.deleteExtra`). Permessi
`bookings.write` e `bookings.amounts`. L'importo si toglie da `amounts.total`; il pagamento registrato con l'extra
resta, e la conferma lo dice.

#### Payload

Nessun corpo: gli id vanno nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05/extras/5e1a7c30-2b4d-4c6e-8f9a-000000000651
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, senza l'extra, con gli importi aggiornati e la
nuova `version`. Errori (nel popup): 403 `auth.forbidden`, 404 `booking.reservation_not_found`, 404
`booking.extra_not_found` e 409 `booking.reservation_cancelled`, dopo i quali la pagina rilegge la prenotazione.

### POST `/api/booking/reservations/{id}/card-services`

Dettaglio prenotazione: Sì di "Paga con tessera", su un servizio di "Aggiungi"
(`ReservationsService.payServicesWithCard`). Permessi `bookings.write`, `bookings.amounts` e `wallet.use`. In un colpo
solo aggiunge i servizi alla prenotazione, scala il loro prezzo dalla tessera del cliente e registra l'incasso:
`amounts.total` e `amounts.paid` salgono uguale, `amounts.balanceDue` non cambia. È separata dal Salva della pagina, e
dopo il frontend rilegge i movimenti (GET `/api/payment/reservations/{id}/entries`). È chiesta al backend in `Dettaglio
prenotazione - Frontend requests.md` (sezione 29): oggi risponde solo il mock.

#### Payload

L'id della prenotazione va nell'indirizzo.

```json
{
  "services": [
    {
      "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
      "quantity": 2,
      "variant": null,
      "date": "2027-07-15",
      "timeSlotId": null,
      "startTime": null
    }
  ],
  "confirmCapacity": false
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `services[]` | CardServiceInput[] (array di oggetti, da 1 a 100) | vedi sopra |
| `services[].serviceId` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |
| `services[].quantity` | number (intero, da 1 a 500) | `2` |
| `services[].variant` | string, il nome della variante, o null | `null` |
| `services[].date` | string (data, AAAA-MM-GG), un giorno della prenotazione | `2027-07-15` |
| `services[].timeSlotId` | string (UUID) o null: la durata di un servizio orario | `null` |
| `services[].startTime` | string (ora, HH:mm:ss) o null: l'inizio di un servizio orario | `null` |
| `confirmCapacity` | boolean: supera i limiti dei servizi, dopo la conferma | `false` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con i nuovi servizi in `services[]`
(`isPaidWithCard` a `true`), gli importi aggiornati e la nuova `version`. Errori (nel popup): 409
`booking.service_capacity_exceeded` (`args.violations`: compaiono i limiti superati, e "Salva lo stesso" ripete la
chiamata con `confirmCapacity` a `true`); 422 `payment.prepaid_card_insufficient_credit` (`args.balance`: il popup
mostra il credito di adesso e spegne Sì); 404 `payment.prepaid_card_not_found` (il popup dice che il cliente non ha una
tessera); 400 `validation.failed`, 404 `booking.service_not_found` e `pricing.variant_not_found`, 422
`payment.invalid_amount`, 403 `auth.forbidden`; 404 `booking.reservation_not_found` e 409
`booking.reservation_cancelled`, dopo i quali la pagina rilegge la prenotazione.

### DELETE `/api/booking/reservations/{id}/card-services/{lineId}`

Dettaglio prenotazione: il cestino di un servizio pagato con tessera nel Riepilogo, dopo la conferma
(`ReservationsService.deleteCardService`). Permessi `bookings.write`, `bookings.amounts` e `wallet.use`. Il servizio
esce dalla prenotazione, il suo importo torna sulla tessera e nei movimenti c'è l'uscita: `amounts.total` e
`amounts.paid` scendono uguale. È chiesta nella sezione 29, come la POST.

#### Payload

Nessun corpo: gli id della prenotazione e del servizio (`services[].id`) vanno nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21/card-services/6d1f3a5c-7e9b-4c2d-8f4a-0b1c2d3e4f10
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, senza il servizio, con gli importi aggiornati e
la nuova `version`. Errori (nel popup): 403 `auth.forbidden` e 404 `payment.prepaid_card_not_found` (il servizio resta);
404 `booking.card_service_not_found`, 404 `booking.reservation_not_found` e 409 `booking.reservation_cancelled`, dopo i
quali la pagina rilegge la prenotazione.

### GET `/api/booking/reservations/{id}/attachments`

Dettaglio prenotazione: i file del popup "Gestisci allegati" (`ReservationsService.attachments`), letti quando si apre e
di nuovo quando se ne scarica uno, perché il link dura 15 minuti. Permesso `bookings.read`.

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21/attachments
```

#### Response

Stato: 200 OK, dal più vecchio; array vuoto senza file. Il frontend tiene solo `id`, `fileName` e `url`. Dal 1° gennaio
il backend cancella i file degli anni passati: `url` è `null` e `fileDeletedAt` dice quando.

```json
[
  {
    "id": "5e1a7c30-2b4d-4c6e-8f9a-000000001101",
    "fileName": "Ricevuta bonifico 2026.pdf",
    "contentType": "application/pdf",
    "sizeBytes": 184320,
    "createdAt": "2026-08-03T09:20:00Z",
    "uploadedBy": "5e1a7c30-2b4d-4c6e-8f9a-000000000901",
    "url": null,
    "fileDeletedAt": "2027-01-01T03:00:00Z"
  },
  {
    "id": "5e1a7c30-2b4d-4c6e-8f9a-000000001102",
    "fileName": "Modulo firmato.pdf",
    "contentType": "application/pdf",
    "sizeBytes": 96256,
    "createdAt": "2027-07-14T11:10:00Z",
    "uploadedBy": "5e1a7c30-2b4d-4c6e-8f9a-000000000901",
    "url": "https://files.example.com/allegati/modulo-firmato.pdf?X-Amz-Expires=900",
    "fileDeletedAt": null
  }
]
```

Errori: 403 `auth.forbidden` e 404 `booking.reservation_not_found`. Al posto della lista compaiono il messaggio e
Riprova; quando si scarica un file, il messaggio è in un altro popup.

### POST `/api/booking/reservations/{id}/attachments`

Dettaglio prenotazione: Carica del popup "Gestisci allegati" (`ReservationsService.uploadAttachment`), un file per
chiamata. Permesso `bookings.write`. Vale anche per una prenotazione cancellata o nel cestino e non cambia la sua
`version`.

#### Payload

`multipart/form-data` con il solo campo `file`: PDF, JPEG o PNG, non vuoto, al massimo 2 MB. L'id della prenotazione va
nell'indirizzo.

```json
{
  "file": "Modulo firmato.pdf (application/pdf, 0,1 MB)"
}
```

#### Response

Stato: 200 OK: il file allegato, come una voce della GET.

```json
{
  "id": "5e1a7c30-2b4d-4c6e-8f9a-000000001102",
  "fileName": "Modulo firmato.pdf",
  "contentType": "application/pdf",
  "sizeBytes": 96256,
  "createdAt": "2027-07-14T11:10:00Z",
  "uploadedBy": "5e1a7c30-2b4d-4c6e-8f9a-000000000901",
  "url": "https://files.example.com/allegati/modulo-firmato.pdf?X-Amz-Expires=900",
  "fileDeletedAt": null
}
```

Errori (nel popup): 422 `booking.attachment_type`, 422 `booking.attachment_too_large` (`args.maxBytes`, anche per un
file vuoto), 422 `booking.attachment_limit` (`args.max`, già 10 file: la lista si rilegge), 403 `auth.forbidden` e 404
`booking.reservation_not_found`, dopo il quale la pagina rilegge la prenotazione. Tipo e peso li controlla prima il
frontend, con gli stessi codici.

### DELETE `/api/booking/reservations/{id}/attachments/{attachmentId}`

Dettaglio prenotazione: la X di un file, dopo la conferma (`ReservationsService.deleteAttachment`). Permesso
`bookings.write`. Vale anche per un file di cui resta solo il nome.

#### Payload

Nessun corpo: gli id vanno nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21/attachments/5e1a7c30-2b4d-4c6e-8f9a-000000001102
```

#### Response

Stato: 204 No Content, senza corpo. Errori (nel popup): 403 `auth.forbidden`, 404 `booking.attachment_not_found` (la
lista si rilegge) e 404 `booking.reservation_not_found`, dopo il quale la pagina rilegge la prenotazione.

### POST `/api/booking/reservations/{id}/entrances`

Mappa: "Segnala ingresso" del pannello della prenotazione, per la postazione cliccata. Dettaglio prenotazione: voce
"Segnala ingresso" di "Cosa vuoi fare?", per la postazione scelta nella domanda o per tutte quelle possibili oggi, una
chiamata per postazione (`ReservationsService.reportEntrance`). Permesso `bookings.checkin`. Segna che il cliente è
entrato oggi sulla postazione; ripetuta nello stesso giorno il backend non scrive altro. Sulla Mappa il bottone è
attivo quando oggi è fra i giorni della riga e l'ingresso di oggi non è già segnato, e dopo la risposta resta spento;
nel dettaglio la voce è spenta senza postazioni valide oggi e diventa "Ingresso segnalato", spenta, quando tutte
quelle valide hanno già l'ingresso di oggi.

#### Payload

L'id della prenotazione va nell'indirizzo; il corpo ha solo l'id della riga (`lineId`, l'`idLine` della postazione
cliccata). Il giorno è sempre oggi e non si manda.

```json
{
  "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00"
}
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con `enteredToday` della riga a `true`; la
`version` non cambia. Errori (in `app-alert-popup`): 404 `booking.reservation_not_found`, 404 `booking.line_not_found`
e 409 `booking.reservation_cancelled`, dopo i quali la Mappa rilegge il giorno; 422 `booking.day_not_in_reservation`
(oggi non è fra i giorni della riga); 403 `auth.forbidden` senza `bookings.checkin`.

### POST `/api/booking/reservations/repeat-plan`

Dettaglio prenotazione e Nuova prenotazione: "Crea prenotazione" del popup "Crea una prenotazione ripetuta" di una
postazione (`ReservationsService.repeatPlan`). Permesso `bookings.write`. Dà i periodi della postazione nei giorni della
settimana scelti, senza salvare niente: diventano postazioni del form e si salvano con PUT
`/api/booking/reservations/{id}` (POST `/api/booking/reservations` per una prenotazione nuova).

#### Payload

```json
{
  "spotId": "5e1a7c30-2b4d-4c6e-8f9a-2b0000000100",
  "from": "2027-07-14",
  "to": "2027-07-27",
  "weekdays": [6, 7],
  "dayPart": "full_day",
  "excludeReservationId": "0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05"
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `spotId` | string (UUID), la postazione | `5e1a7c30-2b4d-4c6e-8f9a-2b0000000100` |
| `from` | string (AAAA-MM-GG), Dal della postazione nel form | `2027-07-14` |
| `to` | string (AAAA-MM-GG), Al della postazione nel form; al massimo 366 giorni | `2027-07-27` |
| `weekdays` | number[], da 1 (lunedì) a 7 (domenica), almeno uno | `[6, 7]` |
| `dayPart` | string (enum DayPart: full_day, morning, afternoon), della prenotazione | `full_day` |
| `excludeReservationId` | string (UUID) o null: la prenotazione aperta, i cui giorni non contano come occupati; `null` nella pagina nuova | `0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05` |

#### Response

```json
{
  "spotId": "5e1a7c30-2b4d-4c6e-8f9a-2b0000000100",
  "blocks": [
    { "from": "2027-07-17", "to": "2027-07-18", "busyDays": ["2027-07-17"] },
    { "from": "2027-07-24", "to": "2027-07-25", "busyDays": [] }
  ]
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `spotId` | string (UUID), la postazione della richiesta (il frontend non la legge) | `5e1a7c30-2b4d-4c6e-8f9a-2b0000000100` |
| `blocks[].from`, `blocks[].to` | string (AAAA-MM-GG), primo e ultimo giorno di fila | `2027-07-17`, `2027-07-18` |
| `blocks[].busyDays` | string[] (AAAA-MM-GG), i giorni del periodo già occupati da altri: il frontend li salta | `["2027-07-17"]` |

Stato: 200 OK, anche con `blocks` vuoto se nessun giorno scelto cade nel periodo. Errori (nel popup): 404
`booking.spot_not_found`; 422 `booking.spot_not_bookable` (`args.label`); 403 `booking.spot_not_allowed` (la postazione
non è fra quelle dell'utente); 400 `validation.failed` con le date al contrario, più di 366 giorni o senza giorni della
settimana; 403 `auth.forbidden` senza `bookings.write`.

### POST `/api/booking/reservations/{id}/move`

Dettaglio prenotazione: "Sposta prenotazione" di una postazione (`ReservationsService.moveReservation`), dal riquadro
"Da quando vuoi spostare la prenotazione?" sulla mappa. Permesso `bookings.move`. Sposta su un'altra postazione i giorni
di fila da `from` a `to` e salva subito, separata da Salva: i giorni prima e dopo restano sulla postazione di partenza,
in righe nuove con un nuovo `id`, e il prezzo si ricalcola con il listino. Per giorni non di fila il frontend la chiama
una volta per ogni periodo.

#### Payload

L'id della prenotazione va nell'indirizzo.

```json
{
  "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
  "toSpotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
  "from": "2027-07-15",
  "to": "2027-07-16"
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `lineId` | string (UUID), la riga della postazione (`lines[].id`) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00` |
| `toSpotId` | string (UUID), la nuova postazione | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03` |
| `from` | string (AAAA-MM-GG), primo giorno da spostare; il backend accetta anche null: dal primo della riga | `2027-07-15` |
| `to` | string (AAAA-MM-GG), ultimo giorno da spostare; il backend accetta anche null: fino all'ultimo della riga | `2027-07-16` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con le righe nuove in `lines`, lo spostamento in
`moves` e gli importi ricalcolati; la `version` della risposta è quella da mandare con Salva. Errori (nel popup dei
giorni non spostati): 404 `booking.reservation_not_found`, 404 `booking.line_not_found`, 404 `booking.spot_not_found`,
409 `booking.reservation_cancelled`, 409 `booking.spot_unavailable` (`args.conflicts`: `spotId`, `label`, `day`), 409
`booking.area_full` (`args.label`) e 422 `booking.move_outside_line` (giorni che non sono più della riga), dopo i quali
la pagina rilegge la prenotazione; 422 `booking.package_required` (`args.label`: una postazione importata non ha un
pacchetto); 422 `pricing.package_not_for_sector` e `pricing.package_online_only` (`args.priceListName`); 403
`booking.spot_not_allowed` (la postazione non è fra quelle dell'utente) e `booking.pricing_forbidden`; 400
`validation.failed` con `to` prima di `from`; 403 `auth.forbidden` senza `bookings.move`.

### DELETE `/api/booking/reservations/{id}/moves/{moveId}`

Dettaglio prenotazione: il cestino di una riga di "Spostamenti effettuati", dopo la conferma
(`ReservationsService.deleteMove`). Permesso `bookings.move`. Annulla lo spostamento e salva subito, separata da Salva:
i giorni tornano sulla postazione di partenza, in una riga sola con quelli che ha subito prima e subito dopo se hanno le
stesse condizioni, e il prezzo si ricalcola con il listino. È chiesta al backend nella sezione 30 di
`Dettaglio prenotazione - Frontend requests.md`: oggi risponde solo il mock.

#### Payload

Nessun corpo: gli id della prenotazione e dello spostamento (`moves[].id`) vanno nell'indirizzo.

```text
/api/booking/reservations/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21/moves/5e1a7c30-2b4d-4c6e-8f9a-000000000801
```

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, senza lo spostamento in `moves`, con le righe
riunite in `lines`, gli importi ricalcolati e la nuova `version`. Errori (nel popup): 409 `booking.spot_unavailable`
(`args.conflicts`: `spotId`, `label`, `day`), 409 `booking.area_full` (`args.label`), 404 `booking.spot_not_found`, 422
`booking.spot_not_bookable`, 403 `booking.spot_not_allowed` e 403 `auth.forbidden`; 409 `booking.move_not_reversible`
(la prenotazione è cambiata dopo lo spostamento), 404 `booking.move_not_found`, 404 `booking.reservation_not_found` e
409 `booking.reservation_cancelled`, dopo i quali la pagina rilegge la prenotazione quando si chiude il popup.

### POST `/api/booking/reservations/{id}/released-days`

Dettaglio prenotazione: "Conferma e ricalcola prezzo" e "Conferma e non ricalcolare il prezzo" del popup "Aggiungi
assenze programmate" di una postazione (`ReservationsService.releaseDays`). Permesso `bookings.write`. I giorni in cui
il cliente non viene tornano in vendita; salva subito, separata da Salva. Con "Imposta assenze programmate come Sharing"
attiva nelle impostazioni Sharing i giorni tornano nella lettura con `kind` `sharing`, altrimenti `absence`.

#### Payload

L'id della prenotazione va nell'indirizzo. Si liberano solo giorni interi: `dayPart`, che il backend accetta, non si
manda.

```json
{
  "kind": "absence",
  "lineId": "9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00",
  "dates": ["2027-07-15", "2027-07-16"],
  "recalculatePrice": true
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `kind` | string (enum ReleaseKind: sharing, absence), qui sempre `absence` | `absence` |
| `lineId` | string (UUID), la riga della postazione (`lines[].id`) | `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b00` |
| `dates` | string[] (AAAA-MM-GG), da 1 a 366 giorni | `["2027-07-15", "2027-07-16"]` |
| `recalculatePrice` | boolean: i giorni si tolgono dal prezzo, ricalcolato con il listino di oggi | `true` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, con i nuovi giorni in `lines[].releasedDays` e
gli importi ricalcolati se chiesto; la `version` della risposta è quella da mandare con Salva. Errori (nel popup): 404
`booking.reservation_not_found`, 404 `booking.line_not_found`, 409 `booking.reservation_cancelled` e 409
`booking.day_already_released` (`args.day`), dopo i quali la pagina rilegge la prenotazione; 422
`booking.day_not_in_reservation` (`args.day`); 422 `booking.day_not_releasable` (`args.day`: giorno passato o già
libero; senza `args` per un'area); 422 `booking.package_required` (`args.label`: solo con `recalculatePrice`, una
postazione importata non ha un pacchetto); 400 `validation.failed` senza giorni; 403 `auth.forbidden` senza
`bookings.write`.

### POST `/api/booking/reservations/{id}/released-days/withdraw`

Dettaglio prenotazione: cestino di un giorno già liberato nel popup "Aggiungi assenze programmate", dopo la conferma
(`ReservationsService.withdrawReleasedDays`). Permesso `bookings.write`. Il giorno torna al cliente; se era stato tolto
dal prezzo (`excludesFromPrice`) la prenotazione si ricalcola con il listino di oggi. Il cestino è spento per un giorno
già preso da un altro cliente (`state` `reassigned`).

#### Payload

L'id della prenotazione va nell'indirizzo; il frontend manda un giorno alla volta.

```json
{
  "offerIds": ["5e1a7c30-2b4d-4c6e-8f9a-000000000401"]
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `offerIds` | string[] (UUID), gli `offerId` di `lines[].releasedDays` | `["5e1a7c30-2b4d-4c6e-8f9a-000000000401"]` |

#### Response

Stato: 200 OK: lo stesso corpo di GET `/api/booking/reservations/{id}`, senza quel giorno; la `version` della risposta è
quella da mandare con Salva. Errori (nella domanda): 404 `booking.reservation_not_found`, 404 `booking.offer_not_found`,
409 `booking.reservation_cancelled` e 409 `booking.offer_already_taken` (`args.day`, `args.offerId`), dopo i quali la
pagina rilegge la prenotazione; 422 `booking.package_required` (`args.label`) quando il prezzo va ricalcolato e una
postazione importata non ha un pacchetto; 403 `auth.forbidden` senza `bookings.write`.

### POST `/api/booking/reservations/{id}/split`

Dettaglio prenotazione: "Dividi conto" di "Cosa vuoi fare?" (`ReservationsService.splitReservation`), dal popup
`app-reservation-split-popup`. Fa di una prenotazione con almeno due postazioni una prenotazione per ogni postazione:
la prima postazione resta su quella di partenza, con i servizi, le altre passano a prenotazioni nuove con lo stesso
cliente. Totale e già pagato si dividono fra le postazioni. Non si può annullare. Permesso `bookings.write`; con
`mode` `manual` anche `bookings.pricing`. Vale per la prenotazione salvata: le modifiche della pagina non ancora
salvate si perdono, e il popup lo dice.

#### Payload

L'id della prenotazione va nell'indirizzo. In proporzione al prezzo delle postazioni (`lines[].amount`):

```json
{
  "mode": "proportional",
  "shares": null
}
```

Con gli importi scritti a mano, una voce per ogni postazione della prenotazione, una volta sola:

```json
{
  "mode": "manual",
  "shares": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "total": 500.0,
      "paid": 410.0
    },
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
      "total": 320.0,
      "paid": 0.0
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mode` | string (enum SplitMode: proportional, manual) | `manual` |
| `shares[]` | SplitShare[] (array di oggetti; solo con `mode` `manual`) \| null | `null` |
| `shares[].spotId` | string (UUID; `lines[].spotId`) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02` |
| `shares[].total` | number (€, da 0, 2 decimali; la somma deve fare `amounts.total`) | `500.0` |
| `shares[].paid` | number (€, da 0, 2 decimali; la somma deve fare `amounts.paid`) \| null (per tutte, senza niente di pagato) | `410.0` |

#### Response

Stato: 200 OK.

```json
{
  "reservations": []
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `reservations[]` | Reservation[] (lo stesso corpo di GET `/api/booking/reservations/{id}`: prima quella di partenza, poi le nuove, almeno due) | `[]` |

Errori (nel popup): 400 `validation.failed` su `mode` o `shares`; 403 `auth.forbidden` senza `bookings.write` e
`booking.pricing_forbidden` per gli importi a mano senza `bookings.pricing` (il bottone è già spento); 404
`booking.reservation_not_found`, 409 `booking.reservation_cancelled`, 422 `booking.split_needs_two_spots` e
`booking.split_shares_invalid` (`args.total` e `args.paid`: le somme non tornano perché gli importi sono cambiati nel
frattempo), dopo i quali la pagina rilegge la prenotazione; 422 `booking.package_required` (`args.label`) con una
postazione importata senza pacchetto, perché la divisione rifà le righe con il listino.

### POST `/api/payment/reservations/{id}/payment-links`

Dettaglio prenotazione: "Invia pagamento" di "Cosa vuoi fare?" (`ReservationsService.createPaymentLink`), dal popup
`app-reservation-payment-link-popup`, e "Salva e invia link di pagamento" di "Nuova prenotazione". Crea il link con cui il cliente paga online e lo manda per email all'indirizzo
del cliente. Un link nuovo annulla quello ancora aperto della stessa prenotazione. Promemoria, scadenza e annullo della
prenotazione li gestisce il backend. Permesso `payments.links`; serve il conto Stripe collegato.

#### Payload

L'id della prenotazione va nell'indirizzo.

```json
{
  "amount": 200.5,
  "expiresAt": "2027-07-02T21:59:00.000Z",
  "cancelReservationOnExpiry": true,
  "sendEmail": true,
  "atBookingCreation": false
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `amount` | number (€, maggiore di 0 e al massimo `amounts.balanceDue`, 2 decimali; meno del residuo è un acconto) | `200.5` |
| `expiresAt` | string (data e ora UTC, ISO 8601; al massimo fra 60 giorni) | `2027-07-02T21:59:00.000Z` |
| `cancelReservationOnExpiry` | boolean (non pagato in tempo, la prenotazione si annulla) | `true` |
| `sendEmail` | boolean (sempre `true`) | `true` |
| `atBookingCreation` | boolean (`true` da "Nuova prenotazione": in Prenotazioni la trova il filtro Online → "Link di pagamento") | `false` |

Il backend accetta anche `email` e `language`, che questa pagina non manda: valgono l'email e la lingua del cliente.

#### Response

Stato: 200 OK. Il backend manda anche gli altri dati del link, che il frontend non legge.

```json
{
  "id": "6f2b8d41-3c5e-4a7f-9b1d-2e4f6a8c0b13",
  "lastSentAt": "2027-07-01T10:00:00Z"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `lastSentAt` | string (data e ora UTC, ISO 8601) \| null: l'email non è partita | `2027-07-01T10:00:00Z` |

Errori (nel popup): 400 `validation.failed` su `amount`; 403 `auth.forbidden` senza `payments.links` (la voce è già
spenta); 404 `payment.reservation_not_found`, 409 `payment.reservation_not_active` (annullata o nel cestino) e 422
`payment.payment_link_over_balance` (`args.balance`), dopo i quali la pagina rilegge la prenotazione; 422
`payment.invalid_amount`, `payment.payment_link_expiry_invalid` (`args.maxDays`), `payment.payment_link_without_email` e
`payment.online_unavailable` (conto Stripe non collegato o pagamenti online spenti).

### GET `/api/payment/reservations/{id}/entries`

Dettaglio prenotazione: i movimenti della prenotazione (pagamenti, acconti, spese, rimborsi, rettifiche) per il riquadro "Movimenti" (`ReservationsService.paymentEntries`), letti insieme alla prenotazione. Quelli annullati o sostituiti, e i loro storni, non ci sono. Permesso `bookings.amounts`: chi non l'ha non la chiama e il riquadro resta vuoto. `amount` è con segno (negativo per i rimborsi).

#### Payload

Nessun corpo: l'id della prenotazione va nell'indirizzo e lo stabilimento viene dal token (header `Authorization: Bearer <accessToken>`, come ogni chiamata).

```text
/api/payment/reservations/5e1a7c30-2b4d-4c6e-8f9a-000000000001/entries
```

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "5e1a7c30-2b4d-4c6e-8f9a-000000001001",
    "reservationId": "5e1a7c30-2b4d-4c6e-8f9a-000000000001",
    "type": "deposit",
    "mode": "cash",
    "source": "manual",
    "online": false,
    "amount": 390.0,
    "occurredAt": "2027-07-14T11:10:00Z",
    "note": "Acconto alla prenotazione",
    "recordedByUserId": "5e1a7c30-2b4d-4c6e-8f9a-000000000901"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5e1a7c30-2b4d-4c6e-8f9a-000000001001` |
| `reservationId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000001` |
| `type` | string (enum LedgerEntryType: deposit, payment, expense, refund, adjustment) | `deposit` |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) \| null | `cash` |
| `source` | string (enum LedgerSource: manual, online_gateway, payment_link, pos_ofsale, pos_teamsystem, wallet, agreement, reservation_split, opening_balance) | `manual` |
| `online` | boolean (pagato sul sito o con un link di pagamento) | `false` |
| `amount` | number (decimale, con segno) | `390.0` |
| `occurredAt` | string (ISO 8601, UTC) | `2027-07-14T11:10:00Z` |
| `note` | string \| null | `Acconto alla prenotazione` |
| `recordedByUserId` | string (UUID) \| null | `5e1a7c30-2b4d-4c6e-8f9a-000000000901` |

### PUT `/api/payment/entries/{id}`

Dettaglio prenotazione: Salva di "Modifica movimento", la matita di un pagamento nei Movimenti
(`ReservationsService.updatePaymentEntry`). Permesso `payments.void`. Il backend annulla il pagamento e lo riscrive con
un `id` nuovo, dello stesso tipo. La risposta non ha la prenotazione: subito dopo il frontend la rilegge insieme ai
movimenti.

#### Payload

L'id del pagamento (`id` del movimento) va nell'indirizzo; il corpo ha tutti i campi che si modificano.

```json
{
  "amount": 50,
  "mode": "cash",
  "confirmOverBalance": false,
  "date": "2027-07-15",
  "note": "Acconto alla prenotazione"
}
```

| Property | Tipo | Esempio |
| --- | --- | --- |
| `amount` | number, più di 0 e fino a 1.000.000, due decimali | `50` |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) o null; `null` per un pagamento online, che tiene il suo | `cash` |
| `confirmOverBalance` | boolean: `true` dopo la conferma di un importo più alto di quanto resterebbe da pagare senza questo pagamento | `false` |
| `date` | string (data, AAAA-MM-GG): il giorno del pagamento | `2027-07-15` |
| `note` | string, al massimo 500 caratteri, o null | `Acconto alla prenotazione` |

#### Response

Stato: 200 OK: il pagamento con i nuovi valori, come una voce di GET `/api/payment/reservations/{id}/entries`. Errori:
400 `validation.failed` con i campi in `errors[]` (sotto i campi: `validation.out_of_range`, `validation.invalid`,
`validation.max_length`); nel popup 403 `auth.forbidden` senza `payments.void`, 404 `payment.entry_not_found`, 409
`payment.entry_not_voidable`, 409 `payment.refund_not_voidable` e 409 `payment.entry_already_voided`. Dopo un 404 o un
409 la pagina rilegge la prenotazione.

409 `booking.payment_exceeds_balance` (`args.balanceDue`: quanto resterebbe da pagare senza questo pagamento) se
`amount` lo supera, è più alto di prima e `confirmOverBalance` è `false`: il frontend chiede la conferma, senza
rileggere la prenotazione. Il campo e questo errore sono chiesti nella sezione 27 di `Dettaglio prenotazione - Frontend
requests.md`: oggi il backend ignora il campo.

### DELETE `/api/payment/entries/{id}`

Dettaglio prenotazione: la X di un pagamento nei Movimenti, dopo la conferma (`ReservationsService.deletePaymentEntry`).
Permesso `payments.void`. L'importo torna da pagare; un pagamento online non viene rimborsato e uno scontrino già emesso
va annullato a parte. Subito dopo il frontend rilegge la prenotazione e i movimenti.

#### Payload

Nessun corpo: l'id del pagamento va nell'indirizzo.

```text
/api/payment/entries/5e1a7c30-2b4d-4c6e-8f9a-000000001001
```

#### Response

Stato: 204 No Content. Errori (nel popup): 403 `auth.forbidden` senza `payments.void`, 404 `payment.entry_not_found`,
409 `payment.entry_not_voidable`, 409 `payment.refund_not_voidable` e 409 `payment.entry_already_voided`. Dopo un 404 o
un 409 la pagina rilegge la prenotazione.

## /catalog

### GET `/api/catalog/season`

Stagioni e periodi: date di stagione.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK (204 senza corpo se la stagione non è impostata).

```json
{
  "startsOn": "2026-05-01",
  "endsOn": "2026-09-30",
  "nextStartsOn": "2027-05-01",
  "nextEndsOn": "2027-09-30",
  "version": "a085cb5d"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `startsOn` | string (data, AAAA-MM-GG) | `2026-05-01` |
| `endsOn` | string (data, AAAA-MM-GG) | `2026-09-30` |
| `nextStartsOn` | string (data, AAAA-MM-GG) \| null | `2027-05-01` |
| `nextEndsOn` | string (data, AAAA-MM-GG) \| null | `2027-09-30` |
| `version` | string | `a085cb5d` |

### PUT `/api/catalog/season`

Stagioni e periodi: salva date di stagione.

#### Payload

```json
{
  "startsOn": "2026-05-01",
  "endsOn": "2026-09-25",
  "nextStartsOn": "2027-05-01",
  "nextEndsOn": "2027-09-30"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `startsOn` | string (data, AAAA-MM-GG) | `2026-05-01` |
| `endsOn` | string (data, AAAA-MM-GG) | `2026-09-25` |
| `nextStartsOn` | string (data, AAAA-MM-GG) | `2027-05-01` |
| `nextEndsOn` | string (data, AAAA-MM-GG) | `2027-09-30` |

#### Response

Stato: 200 OK (le date salvate).

```json
{
  "startsOn": "2026-05-01",
  "endsOn": "2026-09-25",
  "nextStartsOn": "2027-05-01",
  "nextEndsOn": "2027-09-30",
  "version": "688c1fbf"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `startsOn` | string (data, AAAA-MM-GG) | `2026-05-01` |
| `endsOn` | string (data, AAAA-MM-GG) | `2026-09-25` |
| `nextStartsOn` | string (data, AAAA-MM-GG) \| null | `2027-05-01` |
| `nextEndsOn` | string (data, AAAA-MM-GG) \| null | `2027-09-30` |
| `version` | string | `688c1fbf` |

### GET `/api/catalog/tariff-periods`

Stagioni e periodi: periodi della stagione corrente.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "key": 0,
    "name": "Bassa stagione",
    "ranges": [
      {
        "startsOn": "2026-05-01",
        "endsOn": "2026-06-15"
      },
      {
        "startsOn": "2026-09-01",
        "endsOn": "2026-09-30"
      }
    ],
    "continuesPeriodKey": null,
    "version": "2fe8da16"
  },
  {
    "key": 1,
    "name": "Media stagione",
    "ranges": [
      {
        "startsOn": "2026-06-16",
        "endsOn": "2026-07-15"
      },
      {
        "startsOn": "2026-08-21",
        "endsOn": "2026-08-31"
      }
    ],
    "continuesPeriodKey": null,
    "version": "ceafe904"
  },
  {
    "key": 2,
    "name": "Alta stagione",
    "ranges": [
      {
        "startsOn": "2026-07-16",
        "endsOn": "2026-08-10"
      }
    ],
    "continuesPeriodKey": null,
    "version": "6e7e623f"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `key` | number (intero) | `0` |
| `name` | string | `Bassa stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2026-05-01", "endsOn": "2026-06-15"}, {"startsOn": "2026-09-01", "endsOn": "2026-09-30"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2026-05-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2026-06-15` |
| `continuesPeriodKey` | number (intero) \| null | `null` |
| `version` | string | `2fe8da16` |

### GET `/api/catalog/next-season/tariff-periods`

Stagioni e periodi: periodi della prossima stagione.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "key": 0,
    "name": "Bassa stagione",
    "ranges": [
      {
        "startsOn": "2027-05-01",
        "endsOn": "2027-06-15"
      },
      {
        "startsOn": "2027-09-01",
        "endsOn": "2027-09-30"
      }
    ],
    "continuesPeriodKey": 0,
    "version": "b6d31f03"
  },
  {
    "key": 2,
    "name": "Alta stagione",
    "ranges": [
      {
        "startsOn": "2027-07-01",
        "endsOn": "2027-08-31"
      }
    ],
    "continuesPeriodKey": 2,
    "version": "e8e5bd86"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `key` | number (intero) | `0` |
| `name` | string | `Bassa stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2027-05-01", "endsOn": "2027-06-15"}, {"startsOn": "2027-09-01", "endsOn": "2027-09-30"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2027-05-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2027-06-15` |
| `continuesPeriodKey` | number (intero) \| null | `0` |
| `version` | string | `b6d31f03` |

### POST `/api/catalog/tariff-periods`

Stagioni e periodi: nuovo periodo della stagione corrente.

#### Payload

```json
{
  "name": "Ferragosto",
  "ranges": [
    {
      "startsOn": "2026-08-11",
      "endsOn": "2026-08-20"
    }
  ],
  "continuesPeriodKey": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `name` | string | `Ferragosto` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2026-08-11", "endsOn": "2026-08-20"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2026-08-11` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2026-08-20` |
| `continuesPeriodKey` | number (intero) \| null | `null` |

#### Response

Stato: 201 Created (il periodo creato).

```json
{
  "key": 3,
  "name": "Ferragosto",
  "ranges": [
    {
      "startsOn": "2026-08-11",
      "endsOn": "2026-08-20"
    }
  ],
  "continuesPeriodKey": null,
  "version": "173b451d"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `key` | number (intero) | `3` |
| `name` | string | `Ferragosto` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2026-08-11", "endsOn": "2026-08-20"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2026-08-11` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2026-08-20` |
| `continuesPeriodKey` | number (intero) \| null | `null` |
| `version` | string | `173b451d` |

### POST `/api/catalog/next-season/tariff-periods`

Stagioni e periodi: nuovo periodo della prossima stagione. `continuesPeriodKey` (facoltativo) è la `key` del periodo
della stagione corrente di cui il nuovo è la continuazione: il periodo prende quella `key`, per il rinnovo. 404
`pricing.period_not_found` se la stagione corrente non ha quel periodo, 409 `pricing.period_key_taken` (`args.key`) se
un periodo della prossima stagione lo continua già.

#### Payload

```json
{
  "name": "Media stagione",
  "ranges": [
    {
      "startsOn": "2027-06-16",
      "endsOn": "2027-06-30"
    }
  ],
  "continuesPeriodKey": 1
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `name` | string | `Media stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2027-06-16", "endsOn": "2027-06-30"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2027-06-16` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2027-06-30` |
| `continuesPeriodKey` | number (intero) \| null | `1` |

#### Response

Stato: 201 Created (il periodo creato).

```json
{
  "key": 1,
  "name": "Media stagione",
  "ranges": [
    {
      "startsOn": "2027-06-16",
      "endsOn": "2027-06-30"
    }
  ],
  "continuesPeriodKey": 1,
  "version": "32c918db"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `key` | number (intero) | `1` |
| `name` | string | `Media stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2027-06-16", "endsOn": "2027-06-30"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2027-06-16` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2027-06-30` |
| `continuesPeriodKey` | number (intero) \| null | `1` |
| `version` | string | `32c918db` |

### DELETE `/api/catalog/tariff-periods/{key}`

Stagioni e periodi: elimina periodo della stagione corrente.

#### Payload

Nessun corpo: la key del periodo va nell'indirizzo e lo stabilimento viene dal token.

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### DELETE `/api/catalog/next-season/tariff-periods/{key}`

Stagioni e periodi: elimina periodo della prossima stagione.

#### Payload

Nessun corpo: la key del periodo va nell'indirizzo e lo stabilimento viene dal token.

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### PUT `/api/catalog/tariff-periods/{key}`

Stagioni e periodi: modifica periodo della stagione corrente.

#### Payload

```json
{
  "name": "Bassa stagione",
  "ranges": [
    {
      "startsOn": "2026-05-01",
      "endsOn": "2026-06-10"
    },
    {
      "startsOn": "2026-09-01",
      "endsOn": "2026-09-30"
    }
  ],
  "continuesPeriodKey": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `name` | string | `Bassa stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2026-05-01", "endsOn": "2026-06-10"}, {"startsOn": "2026-09-01", "endsOn": "2026-09-30"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2026-05-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2026-06-10` |
| `continuesPeriodKey` | number (intero) \| null | `null` |

#### Response

Stato: 200 OK (il periodo salvato).

```json
{
  "key": 0,
  "name": "Bassa stagione",
  "ranges": [
    {
      "startsOn": "2026-05-01",
      "endsOn": "2026-06-10"
    },
    {
      "startsOn": "2026-09-01",
      "endsOn": "2026-09-30"
    }
  ],
  "continuesPeriodKey": null,
  "version": "894f2dc4"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `key` | number (intero) | `0` |
| `name` | string | `Bassa stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2026-05-01", "endsOn": "2026-06-10"}, {"startsOn": "2026-09-01", "endsOn": "2026-09-30"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2026-05-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2026-06-10` |
| `continuesPeriodKey` | number (intero) \| null | `null` |
| `version` | string | `894f2dc4` |

### PUT `/api/catalog/next-season/tariff-periods/{key}`

Stagioni e periodi: modifica periodo della prossima stagione. `continuesPeriodKey` si rimanda com'è stato letto: il
backend lo ignora (il collegamento si sceglie solo alla creazione).

#### Payload

```json
{
  "name": "Altissima stagione",
  "ranges": [
    {
      "startsOn": "2027-07-01",
      "endsOn": "2027-08-31"
    }
  ],
  "continuesPeriodKey": 2
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `name` | string | `Altissima stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2027-07-01", "endsOn": "2027-08-31"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2027-07-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2027-08-31` |
| `continuesPeriodKey` | number (intero) \| null | `2` |

#### Response

Stato: 200 OK (il periodo salvato).

```json
{
  "key": 2,
  "name": "Altissima stagione",
  "ranges": [
    {
      "startsOn": "2027-07-01",
      "endsOn": "2027-08-31"
    }
  ],
  "continuesPeriodKey": 2,
  "version": "b869e94f"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `key` | number (intero) | `2` |
| `name` | string | `Altissima stagione` |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) | `[{"startsOn": "2027-07-01", "endsOn": "2027-08-31"}]` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2027-07-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2027-08-31` |
| `continuesPeriodKey` | number (intero) \| null | `2` |
| `version` | string | `b869e94f` |

### POST `/api/catalog/tariff-periods/bulk-delete-ranges`

Stagioni e periodi: elimina intervalli della stagione corrente.

#### Payload

```json
{
  "ranges": [
    {
      "key": 0,
      "startsOn": "2026-09-01",
      "endsOn": "2026-09-30"
    },
    {
      "key": 1,
      "startsOn": "2026-08-21",
      "endsOn": "2026-08-31"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ranges[]` | SeasonPeriodIntervalItem[] (array di oggetti, da 1 a 300) | `[{"key": 0, "startsOn": "2026-09-01", "endsOn": "2026-09-30"}, {"key": 1, "startsOn": "2026-08-21", "endsOn": "2026-08-31"}]` |
| `ranges[].key` | number (intero) | `0` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2026-09-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2026-09-30` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/next-season/tariff-periods/bulk-delete-ranges`

Stagioni e periodi: elimina intervalli della prossima stagione.

#### Payload

```json
{
  "ranges": [
    {
      "key": 0,
      "startsOn": "2027-09-01",
      "endsOn": "2027-09-30"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `ranges[]` | SeasonPeriodIntervalItem[] (array di oggetti, da 1 a 300) | `[{"key": 0, "startsOn": "2027-09-01", "endsOn": "2027-09-30"}]` |
| `ranges[].key` | number (intero) | `0` |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) | `2027-09-01` |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) | `2027-09-30` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/inventory-items/inventory-items-list`

Impostazioni magazzino: elenco articoli.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "lett",
  "filters": [],
  "sortField": "name",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `lett` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `name` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idArticle": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
      "name": "Lettino",
      "totalQuantity": 120,
      "lowStockThreshold": 5
    },
    {
      "idArticle": "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b",
      "name": "Lettino XL",
      "totalQuantity": 16,
      "lowStockThreshold": null
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | WarehouseSettingItem[] (array di oggetti) | `[{"idArticle": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c", "name": "Lettino", "totalQuantity": 120, "lowStockThreshold": 5}, {"idArticle": "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b", "name": "Lettino XL", "totalQuantity": 16, "lowStockThreshold": null}]` |
| `rows[].idArticle` | string (UUID) | `8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c` |
| `rows[].name` | string | `Lettino` |
| `rows[].totalQuantity` | number (intero) | `120` |
| `rows[].lowStockThreshold` | number (intero) \| null | `5` |

### POST `/api/catalog/inventory-items/article-combobox`

Impostazioni magazzino: articoli per la tendina.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "4a9e2c1f-7b3d-4e8a-9c6b-2d1f5e7a8b9c",
    "value": "Cabina"
  },
  {
    "id": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
    "value": "Lettino"
  },
  {
    "id": "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b",
    "value": "Lettino XL"
  },
  {
    "id": "6d1b8e4f-3c2a-4f9e-b7a5-9e8d7c6b5a4f",
    "value": "Ombrellone"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `4a9e2c1f-7b3d-4e8a-9c6b-2d1f5e7a8b9c` |
| `value` | string | `Cabina` |

### POST `/api/catalog/inventory-items/add-warehouse-item`

Impostazioni magazzino: aggiunta di pezzi a un articolo.

#### Payload

```json
{
  "idArticle": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
  "totalQuantity": 10,
  "lowStockThreshold": null,
  "lowStockAlertEnabled": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idArticle` | string (UUID) | `8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c` |
| `totalQuantity` | number (intero > 0) | `10` |
| `lowStockThreshold` | number (intero ≥ 0) \| null | `null` |
| `lowStockAlertEnabled` | boolean \| null | `null` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/inventory-items/{id}`

Impostazioni magazzino: articolo da modificare.

#### Payload

Nessun corpo: l'id dell'articolo va nell'indirizzo e lo stabilimento viene dal token (header `Authorization: Bearer <accessToken>`, come ogni chiamata).

#### Response

Stato: 200 OK.

```json
{
  "id": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
  "articleCode": "sunbed",
  "name": "Lettino",
  "totalQuantity": 120,
  "lowStockThreshold": 5,
  "lowStockAlertEnabled": true,
  "mapPlaceable": true,
  "version": "4f1c9a27"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c` |
| `articleCode` | string \| null | `sunbed` |
| `name` | string | `Lettino` |
| `totalQuantity` | number (intero) | `120` |
| `lowStockThreshold` | number (intero) \| null | `5` |
| `lowStockAlertEnabled` | boolean | `true` |
| `mapPlaceable` | boolean | `true` |
| `version` | string | `4f1c9a27` |

### PUT `/api/catalog/inventory-items/edit-warehouse-item/{id}`

Impostazioni magazzino: modifica di un articolo.

#### Payload

Query facoltativa `force=true`: solo dopo che l'utente ha confermato di salvare una quantità più bassa dei pezzi già
prenotati (409 `inventory.item_booked`).

```json
{
  "articleCode": "sunbed",
  "name": "Lettino",
  "totalQuantity": 110,
  "lowStockThreshold": 8,
  "lowStockAlertEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `articleCode` | string \| null | `sunbed` |
| `name` | string | `Lettino` |
| `totalQuantity` | number (intero ≥ 0) | `110` |
| `lowStockThreshold` | number (intero ≥ 0) \| null | `8` |
| `lowStockAlertEnabled` | boolean | `true` |

#### Response

Stato: 200 OK (l'articolo salvato).

```json
{
  "id": "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
  "articleCode": "sunbed",
  "name": "Lettino",
  "totalQuantity": 110,
  "lowStockThreshold": 8,
  "lowStockAlertEnabled": true,
  "mapPlaceable": true,
  "version": "9b03e6d1"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c` |
| `articleCode` | string \| null | `sunbed` |
| `name` | string | `Lettino` |
| `totalQuantity` | number (intero) | `110` |
| `lowStockThreshold` | number (intero) \| null | `8` |
| `lowStockAlertEnabled` | boolean | `true` |
| `mapPlaceable` | boolean | `true` |
| `version` | string | `9b03e6d1` |

### POST `/api/catalog/inventory-items/delete-warehouse-item`

Impostazioni magazzino: eliminazione di articoli.

#### Payload

```json
{
  "idItems": [
    "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
    "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b"
  ],
  "force": false
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idItems` | string[] (UUID, da 1 a 300) | `["8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c", "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b"]` |
| `force` | boolean (`true` solo dopo la conferma di un 409 `inventory.item_booked`) | `false` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/inventory-items/duplicate-warehouse-item`

Impostazioni magazzino: duplicazione di articoli.

#### Payload

```json
{
  "idItems": [
    "8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c",
    "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idItems` | string[] (UUID, da 1 a 300) | `["8c2e4a1b-6f3d-4b7e-a9c5-1d2e3f4a5b6c", "2f7d9b3e-1a4c-4e6f-8b2d-5c6a7e8f9a0b"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/lookups/countries`

Catalogo: nazioni.

#### Payload

Nessun corpo e nessun parametro: è una GET. La lingua dei nomi è quella dell'header Accept-Language.

#### Response

Stato: 200 OK.

```json
[
  {
    "code": "IT",
    "name": "Italia"
  },
  {
    "code": "FR",
    "name": "Francia"
  },
  {
    "code": "DE",
    "name": "Germania"
  },
  {
    "code": "CN",
    "name": "Cina"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `code` | string (ISO 3166-1 alpha-2) | `IT` |
| `name` | string | `Italia` |

### GET `/api/catalog/lookups/vat-options`

Catalogo: aliquote IVA.

#### Payload

Nessun corpo e nessun parametro: è una GET.

#### Response

Stato: 200 OK.

```json
{
  "countryCode": "IT",
  "rates": [
    22,
    10,
    4
  ],
  "exemptNatures": [
    "n1",
    "n2",
    "n3",
    "n4",
    "n5",
    "n6"
  ],
  "defaultExemptNature": "n4"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `countryCode` | string (ISO 3166-1 alpha-2) | `IT` |
| `rates` | number[] | `[22, 10, 4]` |
| `exemptNatures` | string[] | `["n1", "n2", "n3", "n4", "n5", "n6"]` |
| `defaultExemptNature` | string | `n4` |

### GET `/api/catalog/property-info/bathhouse-configuration-general`

Informazioni stabilimento: informazioni generali.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "bathhouseName": "Lido Demo",
  "address": "Lungomare dei Pini 12",
  "postalCode": "00100",
  "city": "Roma",
  "province": "Roma",
  "region": "Lazio",
  "country": "IT",
  "phone": "06 1234567",
  "whatsapp": "333 1234567",
  "email": "info@lidodemo.example",
  "website": "https://www.lidodemo.example",
  "facebook": "https://www.facebook.com/lidodemo.example",
  "instagram": "https://www.instagram.com/lidodemo.example",
  "description": "<p>Il <strong>Lido Demo</strong> offre ombrelloni e lettini in prima fila.</p><ul><li><p>Bar sulla spiaggia</p></li><li><p>Parcheggio</p></li></ul>",
  "openingTime": "08:30",
  "closingTime": "19:00",
  "isFreeCancellation": true,
  "cancellationNoticeHours": 48,
  "petPolicy": "allowed",
  "regulation": "<p>Vietato <strong>fumare</strong> in spiaggia.</p>",
  "version": "64c2b8d4"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `bathhouseName` | string \| null | `Lido Demo` |
| `address` | string \| null | `Lungomare dei Pini 12` |
| `postalCode` | string \| null | `00100` |
| `city` | string \| null | `Roma` |
| `province` | string \| null | `Roma` |
| `region` | string \| null | `Lazio` |
| `country` | string (ISO 3166-1 alpha-2) \| null | `IT` |
| `phone` | string \| null | `06 1234567` |
| `whatsapp` | string \| null | `333 1234567` |
| `email` | string \| null | `info@lidodemo.example` |
| `website` | string \| null | `https://www.lidodemo.example` |
| `facebook` | string \| null | `https://www.facebook.com/lidodemo.example` |
| `instagram` | string \| null | `https://www.instagram.com/lidodemo.example` |
| `description` | string (HTML) \| null | `<p>Il <strong>Lido Demo</strong> offre ombrelloni e lettini in prima fila.</p><ul><li><p>Bar sulla spiaggia</p></li><li><p>Parcheggio</p></li></ul>` |
| `openingTime` | string (HH:mm) \| null | `08:30` |
| `closingTime` | string (HH:mm) \| null | `19:00` |
| `isFreeCancellation` | boolean | `true` |
| `cancellationNoticeHours` | number (intero) \| null | `48` |
| `petPolicy` | string (enum PetPolicy) | `allowed` |
| `regulation` | string (HTML) \| null | `<p>Vietato <strong>fumare</strong> in spiaggia.</p>` |
| `version` | string | `64c2b8d4` |

### POST `/api/catalog/property-info/save-bathhouse-configuration-general`

Informazioni stabilimento: salvataggio delle informazioni generali.

#### Payload

```json
{
  "bathhouseName": "Lido Demo",
  "address": "Lungomare dei Pini 12",
  "postalCode": "00100",
  "city": "Roma",
  "province": "Roma",
  "region": "Lazio",
  "country": "IT",
  "phone": "06 1234567",
  "whatsapp": "333 1234567",
  "email": "info@lidodemo.example",
  "website": "https://www.lidodemo.example",
  "facebook": "https://www.facebook.com/lidodemo.example",
  "instagram": "https://www.instagram.com/lidodemo.example",
  "description": "<p>Il <strong>Lido Demo</strong> offre ombrelloni e lettini in prima fila.</p><ul><li><p>Bar sulla spiaggia</p></li><li><p>Parcheggio</p></li></ul>",
  "openingTime": "08:30",
  "closingTime": "19:00",
  "isFreeCancellation": true,
  "cancellationNoticeHours": 48,
  "petPolicy": "allowed",
  "regulation": "<p>Vietato <strong>fumare</strong> in spiaggia.</p>"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `bathhouseName` | string \| null | `Lido Demo` |
| `address` | string \| null | `Lungomare dei Pini 12` |
| `postalCode` | string \| null | `00100` |
| `city` | string \| null | `Roma` |
| `province` | string \| null | `Roma` |
| `region` | string \| null | `Lazio` |
| `country` | string (ISO 3166-1 alpha-2) \| null | `IT` |
| `phone` | string \| null | `06 1234567` |
| `whatsapp` | string \| null | `333 1234567` |
| `email` | string \| null | `info@lidodemo.example` |
| `website` | string \| null | `https://www.lidodemo.example` |
| `facebook` | string \| null | `https://www.facebook.com/lidodemo.example` |
| `instagram` | string \| null | `https://www.instagram.com/lidodemo.example` |
| `description` | string (HTML) \| null | `<p>Il <strong>Lido Demo</strong> offre ombrelloni e lettini in prima fila.</p><ul><li><p>Bar sulla spiaggia</p></li><li><p>Parcheggio</p></li></ul>` |
| `openingTime` | string (HH:mm) \| null | `08:30` |
| `closingTime` | string (HH:mm) \| null | `19:00` |
| `isFreeCancellation` | boolean | `true` |
| `cancellationNoticeHours` | number (intero) \| null | `48` |
| `petPolicy` | string (enum PetPolicy) | `allowed` |
| `regulation` | string (HTML) \| null | `<p>Vietato <strong>fumare</strong> in spiaggia.</p>` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/property-info/bathhouse-configuration-services`

Informazioni stabilimento: servizi.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "services": [
    {
      "idService": 14,
      "name": "Accesso disabili",
      "categoryCode": "accessibility_comfort",
      "iconUrl": "https://media.example.com/icons/accesso-disabili.svg",
      "isSelected": true
    },
    {
      "idService": 31,
      "name": "Doccia",
      "categoryCode": "accessibility_comfort",
      "iconUrl": "https://media.example.com/icons/doccia.svg",
      "isSelected": true
    },
    {
      "idService": 38,
      "name": "Wifi",
      "categoryCode": "accessibility_comfort",
      "iconUrl": null,
      "isSelected": false
    }
  ],
  "version": "d17e7ba6"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `services[]` | BathhouseServiceItem[] (array di oggetti) | `[{"idService": 14, "name": "Accesso disabili", "categoryCode": "accessibility_comfort", "iconUrl": "https://media.example.com/icons/accesso-disabili.svg", "isSelected": true}, {"idService": 31, "name": "Doccia", "categoryCode": "accessibility_comfort", "iconUrl": "https://media.example.com/icons/doccia.svg", "isSelected": true}, {"idService": 38, "name": "Wifi", "categoryCode": "accessibility_comfort", "iconUrl": null, "isSelected": false}]` |
| `services[].idService` | number (intero) | `14` |
| `services[].name` | string | `Accesso disabili` |
| `services[].categoryCode` | string (enum BathhouseServiceGroup) | `accessibility_comfort` |
| `services[].iconUrl` | string \| null | `https://media.example.com/icons/accesso-disabili.svg` |
| `services[].isSelected` | boolean | `true` |
| `version` | string | `d17e7ba6` |

### POST `/api/catalog/property-info/save-bathhouse-configuration-services`

Informazioni stabilimento: salvataggio dei servizi.

#### Payload

```json
{
  "services": [
    {
      "idService": 14,
      "name": "Accesso disabili",
      "categoryCode": "accessibility_comfort",
      "iconUrl": "https://media.example.com/icons/accesso-disabili.svg",
      "isSelected": true
    },
    {
      "idService": 31,
      "name": "Doccia",
      "categoryCode": "accessibility_comfort",
      "iconUrl": "https://media.example.com/icons/doccia.svg",
      "isSelected": false
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `services[]` | BathhouseServiceItem[] (array di oggetti) | `[{"idService": 14, "name": "Accesso disabili", "categoryCode": "accessibility_comfort", "iconUrl": "https://media.example.com/icons/accesso-disabili.svg", "isSelected": true}, {"idService": 31, "name": "Doccia", "categoryCode": "accessibility_comfort", "iconUrl": "https://media.example.com/icons/doccia.svg", "isSelected": false}]` |
| `services[].idService` | number (intero) | `14` |
| `services[].name` | string | `Accesso disabili` |
| `services[].categoryCode` | string (enum BathhouseServiceGroup) | `accessibility_comfort` |
| `services[].iconUrl` | string \| null | `https://media.example.com/icons/accesso-disabili.svg` |
| `services[].isSelected` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/property-info/bathhouse-configuration-media`

Informazioni stabilimento: media.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": "https://media.example.com/lido-demo/spiaggia.webp",
  "photos": [
    {
      "idPhoto": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01",
      "url": "https://media.example.com/lido-demo/bar.webp"
    },
    {
      "idPhoto": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp"
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdfUrl": "https://media.example.com/lido-demo/listino-prezzi.pdf",
  "priceListPdfFileName": "listino-prezzi.pdf",
  "menuPdfUrl": "https://media.example.com/lido-demo/menu.pdf",
  "menuPdfFileName": "menu.pdf",
  "version": "0dae65a2"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `https://media.example.com/lido-demo/spiaggia.webp` |
| `photos[]` | BathhousePhoto[] (array di oggetti) | `[{"idPhoto": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01", "url": "https://media.example.com/lido-demo/bar.webp"}, {"idPhoto": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp"}]` |
| `photos[].idPhoto` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01` |
| `photos[].url` | string | `https://media.example.com/lido-demo/bar.webp` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number (decimale, 6 cifre) \| null | `44.063812` |
| `longitude` | number (decimale, 6 cifre) \| null | `12.580143` |
| `priceListPdfUrl` | string \| null | `https://media.example.com/lido-demo/listino-prezzi.pdf` |
| `priceListPdfFileName` | string \| null | `listino-prezzi.pdf` |
| `menuPdfUrl` | string \| null | `https://media.example.com/lido-demo/menu.pdf` |
| `menuPdfFileName` | string \| null | `menu.pdf` |
| `version` | string | `0dae65a2` |

### POST `/api/catalog/property-info/save-bathhouse-configuration-media`

Informazioni stabilimento: salvataggio del link del tour virtuale e della posizione.

#### Payload

```json
{
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number (decimale, 6 cifre) \| null | `44.063812` |
| `longitude` | number (decimale, 6 cifre) \| null | `12.580143` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/bar-service-list`

Servizi: servizi bar.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "acqua",
  "filters": [],
  "sortField": "price",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `acqua` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `price` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c08",
      "serviceName": "Acqua naturale 1L",
      "category": "drinks",
      "price": 1.2
    },
    {
      "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c09",
      "serviceName": "Acqua frizzante 1L",
      "category": "drinks",
      "price": 1.2
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | BarServiceItem[] (array di oggetti) | `[{"idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c08", "serviceName": "Acqua naturale 1L", "category": "drinks", "price": 1.2}, {"idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c09", "serviceName": "Acqua frizzante 1L", "category": "drinks", "price": 1.2}]` |
| `rows[].idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c08` |
| `rows[].serviceName` | string \| null | `Acqua naturale 1L` |
| `rows[].category` | string (enum BarServiceCategory) \| null | `drinks` |
| `rows[].price` | number (decimale, €) \| null | `1.2` |

### POST `/api/catalog/services/reservation-bar-service-list`

Dettaglio prenotazione: le schede di Servizi bar in "Aggiungi" (`CatalogService.reservationBarServiceList`), lette alla prima apertura e di nuovo se cambia il giorno in cui il servizio si aggiungerebbe (oggi, o il primo giorno della prenotazione). Permesso `catalog.read`. È chiesta al backend in `Dettaglio prenotazione - Frontend requests.md` (sezione 22): oggi risponde solo il mock. Se la chiamata fallisce, al posto delle schede compaiono il messaggio e Riprova.

#### Payload

```json
{
  "date": "2027-07-15"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |

#### Response

Stato: 200 OK. Un array con tutti i servizi bar dello stabilimento, senza paginazione.

```json
[
  {
    "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
    "serviceName": "Croissant",
    "description": "Sfogliato, preparato ogni mattina.",
    "category": "desserts",
    "price": 1.4,
    "icon": "Croissant",
    "imageUrl": null,
    "variants": [
      {
        "variantName": "Crema",
        "price": 0.2
      },
      {
        "variantName": "Integrale",
        "price": 0
      }
    ]
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `[]` | ReservationBarServiceItem[] (array di oggetti, anche vuoto) | `[…]` |
| `[].idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02` |
| `[].serviceName` | string | `Croissant` |
| `[].description` | string \| null | `Sfogliato, preparato ogni mattina.` |
| `[].category` | string (enum BarServiceCategory) \| null | `desserts` |
| `[].price` | number (decimale, €; di quel giorno, senza varianti) | `1.4` |
| `[].icon` | string \| null | `Croissant` |
| `[].imageUrl` | string (URL) \| null | `null` |
| `[].variants[]` | ServiceVariant[] (array di oggetti, anche vuoto) | `[{"variantName": "Crema", "price": 0.2}, {"variantName": "Integrale", "price": 0}]` |
| `[].variants[].variantName` | string | `Crema` |
| `[].variants[].price` | number (decimale, €; in più rispetto a `price`) | `0.2` |

### POST `/api/catalog/services/create-bar-service`

Servizi: creazione servizio bar.

#### Payload

```json
{
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Caffè ginseng",
      "description": "Caffè al ginseng in tazza piccola"
    },
    {
      "language": "en",
      "serviceName": "Ginseng coffee",
      "description": "Ginseng coffee in a small cup"
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "category": "bar",
  "icon": "Coffee",
  "isHighlighted": true,
  "price": 1.5,
  "vatRate": 10,
  "variants": [
    {
      "variantName": "Grande",
      "price": 0.5
    }
  ],
  "isPeriodPricingEnabled": true,
  "periodPrices": [
    {
      "idPeriod": 0,
      "price": 1.5
    },
    {
      "idPeriod": 1,
      "price": 1.8
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true,
  "bookingOptions": [
    {
      "dateFrom": "2026-07-01T00:00:00.000Z",
      "dateTo": "2026-07-31T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": "09:00",
      "managementEndTime": "12:00",
      "onlineStartTime": "09:00",
      "onlineEndTime": "12:00",
      "maxBookingPerHourQuantity": 2,
      "maxBookingPerDayQuantity": 5,
      "maxPerSlot": null,
      "intervalMinutes": 30,
      "minItemPerBookingQuantity": 1,
      "maxItemPerBookingQuantity": 2
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Caffè ginseng", "description": "Caffè al ginseng in tazza piccola"}, {"language": "en", "serviceName": "Ginseng coffee", "description": "Ginseng coffee in a small cup"}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Caffè ginseng` |
| `translations[].description` | string \| null | `Caffè al ginseng in tazza piccola` |
| `category` | string (enum BarServiceCategory) \| null | `bar` |
| `icon` | string (enum BarServiceIcon) \| null | `Coffee` |
| `isHighlighted` | boolean | `true` |
| `price` | number (decimale, €) | `1.5` |
| `vatRate` | number (decimale, %) \| null | `10` |
| `variants[]` | ServiceVariant[] (array di oggetti) | `[{"variantName": "Grande", "price": 0.5}]` |
| `variants[].variantName` | string | `Grande` |
| `variants[].price` | number (decimale, €) | `0.5` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) | `[{"idPeriod": 0, "price": 1.5}, {"idPeriod": 1, "price": 1.8}]` |
| `periodPrices[].idPeriod` | number (intero) | `0` |
| `periodPrices[].price` | number (decimale, €) \| null | `1.5` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-07-01T00:00:00.000Z", "dateTo": "2026-07-31T00:00:00.000Z", "weekdays": [], "managementStartTime": "09:00", "managementEndTime": "12:00", "onlineStartTime": "09:00", "onlineEndTime": "12:00", "maxBookingPerHourQuantity": 2, "maxBookingPerDayQuantity": 5, "maxPerSlot": null, "intervalMinutes": 30, "minItemPerBookingQuantity": 1, "maxItemPerBookingQuantity": 2}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null | `2026-07-01T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null | `2026-07-31T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `12:00` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `12:00` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `2` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `5` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `30` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `1` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `2` |

#### Response

Stato: 201 Created.

Il corpo è solo l'id del servizio bar creato, come stringa JSON (tra virgolette, Content-Type application/json).

```json
"8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c13"
```

### POST `/api/catalog/services/{id}/image`

Servizi: caricamento dell'immagine di un servizio.

#### Payload

```json
{
  "file": "caffe.webp (image/webp, 0,4 MB)"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `file` | file (multipart/form-data) | `caffe.webp (image/webp, 0,4 MB)` |

#### Response

Stato: 200 OK (il servizio, che il frontend non legge).

Nessun corpo.

### DELETE `/api/catalog/services/{id}/image`

Servizi: eliminazione dell'immagine di un servizio.

#### Payload

Nessun corpo: l'id del servizio è nella rotta.

#### Response

Stato: 200 OK (il servizio, che il frontend non legge).

Nessun corpo.

### GET `/api/catalog/services/get-bar-service-general-info?idBarService={idBarService}`

Servizi: servizio bar, tab Info Generali.

#### Payload

Nessun corpo: è una GET, l'id del servizio bar va nella query string.

```text
/api/catalog/services/get-bar-service-general-info?idBarService=8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |

#### Response

Stato: 200 OK.

```json
{
  "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Caffè",
      "description": "Espresso in tazzina."
    },
    {
      "language": "en",
      "serviceName": "Coffee",
      "description": "Espresso in a small cup."
    }
  ],
  "category": "bar",
  "icon": "Coffee",
  "imageUrl": null,
  "isHighlighted": true,
  "version": "feac3ca6"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti) | `[{"language": "it", "serviceName": "Caffè", "description": "Espresso in tazzina."}, {"language": "en", "serviceName": "Coffee", "description": "Espresso in a small cup."}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Caffè` |
| `translations[].description` | string \| null | `Espresso in tazzina.` |
| `category` | string (enum BarServiceCategory) \| null | `bar` |
| `icon` | string \| null | `Coffee` |
| `imageUrl` | string (URL) \| null | `null` |
| `isHighlighted` | boolean | `true` |
| `version` | string | `feac3ca6` |

### GET `/api/catalog/services/get-bar-service-prices?idBarService={idBarService}`

Servizi: servizio bar, tab Prezzi.

#### Payload

Nessun corpo: è una GET, l'id del servizio bar va nella query string.

```text
/api/catalog/services/get-bar-service-prices?idBarService=8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |

#### Response

Stato: 200 OK.

```json
{
  "price": 1,
  "vatRate": 10,
  "variants": [
    {
      "variantName": "Doppio",
      "price": 0.8
    }
  ],
  "isPeriodPricingEnabled": true,
  "periodPrices": [
    {
      "idPeriod": 0,
      "price": 1.2
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true,
  "version": "37b6a44c"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `price` | number (decimale, €) | `1` |
| `vatRate` | number (decimale, %) \| null | `10` |
| `variants[]` | ServiceVariant[] (array di oggetti) | `[{"variantName": "Doppio", "price": 0.8}]` |
| `variants[].variantName` | string | `Doppio` |
| `variants[].price` | number (decimale, €) | `0.8` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) | `[{"idPeriod": 0, "price": 1.2}]` |
| `periodPrices[].idPeriod` | number (intero) | `0` |
| `periodPrices[].price` | number (decimale, €) \| null | `1.2` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `version` | string | `37b6a44c` |

### GET `/api/catalog/services/get-bar-service-booking-options?idBarService={idBarService}`

Servizi: servizio bar, tab Prenotazioni.

#### Payload

Nessun corpo: è una GET, l'id del servizio bar va nella query string.

```text
/api/catalog/services/get-bar-service-booking-options?idBarService=8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |

#### Response

Stato: 200 OK.

```json
{
  "bookingOptions": [
    {
      "dateFrom": "2026-07-01T00:00:00.000Z",
      "dateTo": "2026-07-31T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": "08:00",
      "managementEndTime": "12:00",
      "onlineStartTime": "08:30",
      "onlineEndTime": "11:30",
      "maxBookingPerHourQuantity": 20,
      "maxBookingPerDayQuantity": 80,
      "maxPerSlot": null,
      "intervalMinutes": 30,
      "minItemPerBookingQuantity": 1,
      "maxItemPerBookingQuantity": 4
    }
  ],
  "version": "96f5de5b"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-07-01T00:00:00.000Z", "dateTo": "2026-07-31T00:00:00.000Z", "weekdays": [], "managementStartTime": "08:00", "managementEndTime": "12:00", "onlineStartTime": "08:30", "onlineEndTime": "11:30", "maxBookingPerHourQuantity": 20, "maxBookingPerDayQuantity": 80, "maxPerSlot": null, "intervalMinutes": 30, "minItemPerBookingQuantity": 1, "maxItemPerBookingQuantity": 4}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null | `2026-07-01T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null | `2026-07-31T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `08:00` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `12:00` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `08:30` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `11:30` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `20` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `80` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `30` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `1` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `4` |
| `version` | string | `96f5de5b` |

### POST `/api/catalog/services/update-bar-service-general`

Servizi: servizio bar, salvataggio Info Generali.

#### Payload

```json
{
  "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Caffè espresso",
      "description": "Espresso in tazzina."
    },
    {
      "language": "en",
      "serviceName": "Coffee",
      "description": "Espresso in a small cup."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "category": "bar",
  "icon": "Coffee",
  "isHighlighted": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Caffè espresso", "description": "Espresso in tazzina."}, {"language": "en", "serviceName": "Coffee", "description": "Espresso in a small cup."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Caffè espresso` |
| `translations[].description` | string \| null | `Espresso in tazzina.` |
| `category` | string (enum BarServiceCategory) \| null | `bar` |
| `icon` | string \| null | `Coffee` |
| `isHighlighted` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/update-bar-service-prices`

Servizi: servizio bar, salvataggio Prezzi.

#### Payload

```json
{
  "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
  "price": 1.3,
  "vatRate": 10,
  "variants": [
    {
      "variantName": "Doppio",
      "price": 0.8
    }
  ],
  "isPeriodPricingEnabled": true,
  "periodPrices": [
    {
      "idPeriod": 0,
      "price": 1.2
    },
    {
      "idPeriod": 1,
      "price": 1.5
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |
| `price` | number (decimale, €) | `1.3` |
| `vatRate` | number (decimale, %) \| null | `10` |
| `variants[]` | ServiceVariant[] (array di oggetti) | `[{"variantName": "Doppio", "price": 0.8}]` |
| `variants[].variantName` | string | `Doppio` |
| `variants[].price` | number (decimale, €) | `0.8` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) | `[{"idPeriod": 0, "price": 1.2}, {"idPeriod": 1, "price": 1.5}]` |
| `periodPrices[].idPeriod` | number (intero) | `0` |
| `periodPrices[].price` | number (decimale, €) \| null | `1.2` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/update-bar-service-booking`

Servizi: servizio bar, salvataggio Prenotazioni.

#### Payload

```json
{
  "idBarService": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
  "bookingOptions": [
    {
      "dateFrom": "2026-07-01T00:00:00.000Z",
      "dateTo": "2026-07-31T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": "08:00",
      "managementEndTime": "12:00",
      "onlineStartTime": "08:30",
      "onlineEndTime": "11:30",
      "maxBookingPerHourQuantity": 20,
      "maxBookingPerDayQuantity": 80,
      "maxPerSlot": null,
      "intervalMinutes": 30,
      "minItemPerBookingQuantity": 1,
      "maxItemPerBookingQuantity": 4
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarService` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-07-01T00:00:00.000Z", "dateTo": "2026-07-31T00:00:00.000Z", "weekdays": [], "managementStartTime": "08:00", "managementEndTime": "12:00", "onlineStartTime": "08:30", "onlineEndTime": "11:30", "maxBookingPerHourQuantity": 20, "maxBookingPerDayQuantity": 80, "maxPerSlot": null, "intervalMinutes": 30, "minItemPerBookingQuantity": 1, "maxItemPerBookingQuantity": 4}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null | `2026-07-01T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null | `2026-07-31T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `08:00` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `12:00` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `08:30` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `11:30` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `20` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `80` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `30` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `1` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `4` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/delete-bar-service-item`

Servizi: eliminazione servizi bar.

#### Payload

```json
{
  "idBarServices": [
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c08",
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c09"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarServices` | string[] (UUID, da 1 a 300) | `["8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c08", "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c09"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/duplicate-bar-service-item`

Servizi: duplicazione servizi bar.

#### Payload

```json
{
  "idBarServices": [
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idBarServices` | string[] (UUID, da 1 a 300) | `["8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/standard-service-list`

Servizi: servizi.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "doccia",
  "filters": [],
  "sortField": "serviceName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `doccia` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `serviceName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 1,
  "rows": [
    {
      "idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
      "serviceName": "Doccia calda",
      "price": 3
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `1` |
| `rows[]` | StandardServiceItem[] (array di oggetti) | `[{"idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01", "serviceName": "Doccia calda", "price": 3}]` |
| `rows[].idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `rows[].serviceName` | string \| null | `Doccia calda` |
| `rows[].price` | number (decimale, €) \| null | `3` |

### POST `/api/catalog/services/reservation-standard-service-list`

Dettaglio prenotazione: le schede di Servizi in "Aggiungi" (`CatalogService.reservationStandardServiceList`), lette alla prima apertura e di nuovo se cambia il giorno in cui il servizio si aggiungerebbe (oggi, o il primo giorno della prenotazione). Permesso `catalog.read`. È chiesta al backend in `Dettaglio prenotazione - Frontend requests.md` (sezione 24): oggi risponde solo il mock. Se la chiamata fallisce, al posto delle schede compaiono il messaggio e Riprova.

#### Payload

```json
{
  "date": "2027-07-15"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |

#### Response

Stato: 200 OK. Un array con tutti i servizi dello stabilimento che non sono né bar né orari, senza paginazione.

```json
[
  {
    "idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
    "serviceName": "Doccia calda",
    "description": "Acqua calda nelle docce dello stabilimento.",
    "price": 3,
    "icon": "Shower",
    "imageUrl": null
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `[]` | ReservationStandardServiceItem[] (array di oggetti, anche vuoto) | `[…]` |
| `[].idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `[].serviceName` | string | `Doccia calda` |
| `[].description` | string \| null | `Acqua calda nelle docce dello stabilimento.` |
| `[].price` | number (decimale, €; di quel giorno) | `3` |
| `[].icon` | string \| null | `Shower` |
| `[].imageUrl` | string (URL) \| null | `null` |

### POST `/api/catalog/services/create-standard-service`

Servizi: creazione servizio.

#### Payload

```json
{
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Doccia calda",
      "description": "Acqua calda nelle docce dello stabilimento."
    },
    {
      "language": "en",
      "serviceName": "Hot shower",
      "description": "Hot water in the showers of the beach club."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "icon": "Shower",
  "isHighlighted": true,
  "price": 3,
  "vatRate": 22,
  "isPeriodPricingEnabled": true,
  "periodPrices": [
    {
      "idPeriod": 0,
      "price": 2.5
    },
    {
      "idPeriod": 1,
      "price": 3.5
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true,
  "bookingOptions": [
    {
      "dateFrom": "2026-06-15T00:00:00.000Z",
      "dateTo": "2026-09-15T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": "09:00",
      "managementEndTime": "19:00",
      "onlineStartTime": "09:00",
      "onlineEndTime": "18:00",
      "maxBookingPerHourQuantity": 6,
      "maxBookingPerDayQuantity": 50,
      "maxPerSlot": null,
      "intervalMinutes": 15,
      "minItemPerBookingQuantity": 1,
      "maxItemPerBookingQuantity": 2
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Doccia calda", "description": "Acqua calda nelle docce dello stabilimento."}, {"language": "en", "serviceName": "Hot shower", "description": "Hot water in the showers of the beach club."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Doccia calda` |
| `translations[].description` | string \| null | `Acqua calda nelle docce dello stabilimento.` |
| `icon` | string (enum StandardServiceIcon) \| null | `Shower` |
| `isHighlighted` | boolean | `true` |
| `price` | number (decimale, €) | `3` |
| `vatRate` | number (decimale, %) \| null | `22` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) | `[{"idPeriod": 0, "price": 2.5}, {"idPeriod": 1, "price": 3.5}]` |
| `periodPrices[].idPeriod` | number (intero) | `0` |
| `periodPrices[].price` | number (decimale, €) \| null | `2.5` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-06-15T00:00:00.000Z", "dateTo": "2026-09-15T00:00:00.000Z", "weekdays": [], "managementStartTime": "09:00", "managementEndTime": "19:00", "onlineStartTime": "09:00", "onlineEndTime": "18:00", "maxBookingPerHourQuantity": 6, "maxBookingPerDayQuantity": 50, "maxPerSlot": null, "intervalMinutes": 15, "minItemPerBookingQuantity": 1, "maxItemPerBookingQuantity": 2}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null | `2026-06-15T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null | `2026-09-15T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `19:00` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `18:00` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `6` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `50` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `15` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `1` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `2` |

#### Response

Stato: 201 Created.

Il corpo è solo l'id del servizio creato, come stringa JSON (tra virgolette, Content-Type application/json).

```json
"9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d04"
```

### GET `/api/catalog/services/get-standard-service-general-info?idStandardService={idStandardService}`

Servizi: servizio, tab Info Generali.

#### Payload

Nessun corpo: è una GET, l'id del servizio va nella query string.

```text
/api/catalog/services/get-standard-service-general-info?idStandardService=9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |

#### Response

Stato: 200 OK.

```json
{
  "idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Doccia calda",
      "description": "Acqua calda nelle docce dello stabilimento."
    },
    {
      "language": "en",
      "serviceName": "Hot shower",
      "description": "Hot water in the showers of the beach club."
    }
  ],
  "icon": "Shower",
  "imageUrl": null,
  "isHighlighted": true,
  "version": "339ffdae"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti) | `[{"language": "it", "serviceName": "Doccia calda", "description": "Acqua calda nelle docce dello stabilimento."}, {"language": "en", "serviceName": "Hot shower", "description": "Hot water in the showers of the beach club."}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Doccia calda` |
| `translations[].description` | string \| null | `Acqua calda nelle docce dello stabilimento.` |
| `icon` | string \| null | `Shower` |
| `imageUrl` | string (URL) \| null | `null` |
| `isHighlighted` | boolean | `true` |
| `version` | string | `339ffdae` |

### GET `/api/catalog/services/get-standard-service-prices?idStandardService={idStandardService}`

Servizi: servizio, tab Prezzi.

#### Payload

Nessun corpo: è una GET, l'id del servizio va nella query string.

```text
/api/catalog/services/get-standard-service-prices?idStandardService=9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |

#### Response

Stato: 200 OK.

```json
{
  "price": 3,
  "vatRate": 22,
  "isPeriodPricingEnabled": true,
  "periodPrices": [
    {
      "idPeriod": 0,
      "price": 2.5
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true,
  "version": "52f0d596"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `price` | number (decimale, €) | `3` |
| `vatRate` | number (decimale, %) \| null | `22` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) | `[{"idPeriod": 0, "price": 2.5}]` |
| `periodPrices[].idPeriod` | number (intero) | `0` |
| `periodPrices[].price` | number (decimale, €) \| null | `2.5` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `version` | string | `52f0d596` |

### GET `/api/catalog/services/get-standard-service-booking-options?idStandardService={idStandardService}`

Servizi: servizio, tab Prenotazioni.

#### Payload

Nessun corpo: è una GET, l'id del servizio va nella query string.

```text
/api/catalog/services/get-standard-service-booking-options?idStandardService=9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |

#### Response

Stato: 200 OK.

```json
{
  "bookingOptions": [
    {
      "dateFrom": "2026-06-15T00:00:00.000Z",
      "dateTo": "2026-09-15T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": "09:00",
      "managementEndTime": "19:00",
      "onlineStartTime": "09:00",
      "onlineEndTime": "18:00",
      "maxBookingPerHourQuantity": 6,
      "maxBookingPerDayQuantity": 50,
      "maxPerSlot": null,
      "intervalMinutes": 15,
      "minItemPerBookingQuantity": 1,
      "maxItemPerBookingQuantity": 2
    }
  ],
  "version": "f71a86f3"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-06-15T00:00:00.000Z", "dateTo": "2026-09-15T00:00:00.000Z", "weekdays": [], "managementStartTime": "09:00", "managementEndTime": "19:00", "onlineStartTime": "09:00", "onlineEndTime": "18:00", "maxBookingPerHourQuantity": 6, "maxBookingPerDayQuantity": 50, "maxPerSlot": null, "intervalMinutes": 15, "minItemPerBookingQuantity": 1, "maxItemPerBookingQuantity": 2}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null | `2026-06-15T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null | `2026-09-15T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `19:00` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `18:00` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `6` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `50` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `15` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `1` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `2` |
| `version` | string | `f71a86f3` |

### POST `/api/catalog/services/update-standard-service-general`

Servizi: servizio, salvataggio Info Generali.

#### Payload

```json
{
  "idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Doccia calda",
      "description": "Acqua calda nelle docce dello stabilimento."
    },
    {
      "language": "en",
      "serviceName": "Hot shower",
      "description": "Hot water in the showers of the beach club."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "icon": "Shower",
  "isHighlighted": false
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Doccia calda", "description": "Acqua calda nelle docce dello stabilimento."}, {"language": "en", "serviceName": "Hot shower", "description": "Hot water in the showers of the beach club."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Doccia calda` |
| `translations[].description` | string \| null | `Acqua calda nelle docce dello stabilimento.` |
| `icon` | string \| null | `Shower` |
| `isHighlighted` | boolean | `false` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/update-standard-service-prices`

Servizi: servizio, salvataggio Prezzi.

#### Payload

```json
{
  "idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
  "price": 4,
  "vatRate": 22,
  "isPeriodPricingEnabled": true,
  "periodPrices": [
    {
      "idPeriod": 0,
      "price": 2.5
    },
    {
      "idPeriod": 1,
      "price": 3.5
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `price` | number (decimale, €) | `4` |
| `vatRate` | number (decimale, %) \| null | `22` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) | `[{"idPeriod": 0, "price": 2.5}, {"idPeriod": 1, "price": 3.5}]` |
| `periodPrices[].idPeriod` | number (intero) | `0` |
| `periodPrices[].price` | number (decimale, €) \| null | `2.5` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/update-standard-service-booking`

Servizi: servizio, salvataggio Prenotazioni.

#### Payload

```json
{
  "idStandardService": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
  "bookingOptions": [
    {
      "dateFrom": "2026-06-15T00:00:00.000Z",
      "dateTo": "2026-09-15T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": "09:00",
      "managementEndTime": "19:00",
      "onlineStartTime": "09:00",
      "onlineEndTime": "18:00",
      "maxBookingPerHourQuantity": 6,
      "maxBookingPerDayQuantity": 50,
      "maxPerSlot": null,
      "intervalMinutes": 15,
      "minItemPerBookingQuantity": 1,
      "maxItemPerBookingQuantity": 2
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardService` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-06-15T00:00:00.000Z", "dateTo": "2026-09-15T00:00:00.000Z", "weekdays": [], "managementStartTime": "09:00", "managementEndTime": "19:00", "onlineStartTime": "09:00", "onlineEndTime": "18:00", "maxBookingPerHourQuantity": 6, "maxBookingPerDayQuantity": 50, "maxPerSlot": null, "intervalMinutes": 15, "minItemPerBookingQuantity": 1, "maxItemPerBookingQuantity": 2}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null | `2026-06-15T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null | `2026-09-15T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `19:00` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `18:00` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `6` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `50` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `15` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `1` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `2` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/delete-standard-service-item`

Servizi: eliminazione servizi.

#### Payload

```json
{
  "idStandardServices": [
    "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
    "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardServices` | string[] (UUID, da 1 a 300) | `["9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01", "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/duplicate-standard-service-item`

Servizi: duplicazione servizi.

#### Payload

```json
{
  "idStandardServices": [
    "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idStandardServices` | string[] (UUID, da 1 a 300) | `["9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/hourly-service-list`

Servizi: servizi orari.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "pisc",
  "filters": [],
  "sortField": "serviceName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `pisc` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `serviceName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 1,
  "rows": [
    {
      "idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a03",
      "serviceName": "Piscina"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `1` |
| `rows[]` | HourlyServiceItem[] (array di oggetti) | `[{"idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a03", "serviceName": "Piscina"}]` |
| `rows[].idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a03` |
| `rows[].serviceName` | string \| null | `Piscina` |

### POST `/api/catalog/services/delete-hourly-service-item`

Servizi: eliminazione servizi orari.

#### Payload

```json
{
  "idHourlyServices": [
    "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01",
    "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyServices` | string[] (UUID, da 1 a 300) | `["4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01", "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/duplicate-hourly-service-item`

Servizi: duplicazione servizi orari.

#### Payload

```json
{
  "idHourlyServices": [
    "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyServices` | string[] (UUID, da 1 a 300) | `["4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/reservation-hourly-service-list`

Dettaglio prenotazione: le schede di Servizi orari in "Aggiungi" (`CatalogService.reservationHourlyServiceList`), lette alla prima apertura e di nuovo se cambia il giorno in cui il servizio si aggiungerebbe (oggi, o il primo giorno della prenotazione); il popup di un servizio la legge ancora quando si sceglie un altro giorno. Permesso `catalog.read`. È chiesta al backend in `Dettaglio prenotazione - Frontend requests.md` (sezione 25): oggi risponde solo il mock. Se la chiamata fallisce, al posto delle schede, o delle durate nel popup, compaiono il messaggio e Riprova.

#### Payload

```json
{
  "date": "2027-07-15"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `date` | string (data, AAAA-MM-GG) | `2027-07-15` |

#### Response

Stato: 200 OK. Un array con tutti i servizi orari dello stabilimento, senza paginazione.

```json
[
  {
    "idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a02",
    "serviceName": "Pedalò",
    "description": "Per quattro persone, con lo scivolo.",
    "icon": "Sailing",
    "imageUrl": null,
    "availabilities": [
      {
        "startTime": "09:00:00",
        "endTime": "12:00:00",
        "timeSlots": [
          {
            "idTimeSlot": "7d9f1b3c-5e6a-4c8d-9f0b-1a2c3e4f5b01",
            "durationMinutes": 60,
            "price": 15,
            "startTimes": ["09:00:00", "10:00:00", "11:00:00"]
          }
        ]
      }
    ]
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `[]` | ReservationHourlyServiceItem[] (array di oggetti, anche vuoto) | `[…]` |
| `[].idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a02` |
| `[].serviceName` | string | `Pedalò` |
| `[].description` | string \| null | `Per quattro persone, con lo scivolo.` |
| `[].icon` | string \| null | `Sailing` |
| `[].imageUrl` | string (URL) \| null | `null` |
| `[].availabilities[]` | ReservationHourlyAvailability[] (array di oggetti; vuoto se quel giorno il servizio non si può prenotare) | `[…]` |
| `[].availabilities[].startTime` | string (ora, HH:mm:ss) \| null | `09:00:00` |
| `[].availabilities[].endTime` | string (ora, HH:mm:ss) \| null | `12:00:00` |
| `[].availabilities[].timeSlots[]` | ReservationHourlyTimeSlot[] (array di oggetti, almeno uno) | `[…]` |
| `[].availabilities[].timeSlots[].idTimeSlot` | string (UUID) | `7d9f1b3c-5e6a-4c8d-9f0b-1a2c3e4f5b01` |
| `[].availabilities[].timeSlots[].durationMinutes` | number (intero) | `60` |
| `[].availabilities[].timeSlots[].price` | number (decimale, €; di quel giorno) | `15` |
| `[].availabilities[].timeSlots[].startTimes` | string[] (ora, HH:mm:ss) \| null (null: a qualunque ora fra startTime ed endTime) | `["09:00:00", "10:00:00", "11:00:00"]` |

### POST `/api/catalog/services/create-hourly-service`

Servizi Orari: creazione servizio orario.

#### Payload

```json
{
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Sup",
      "description": "Tavola da stand up paddle con pagaia, a noleggio a ore."
    },
    {
      "language": "en",
      "serviceName": "Sup",
      "description": "Stand up paddle board with paddle, rented by the hour."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "icon": "Surfing",
  "isHighlighted": false,
  "price": 15,
  "vatRate": 22,
  "isPeriodPricingEnabled": true,
  "availabilityOptions": [],
  "periodAvailabilities": [
    {
      "idPeriod": 0,
      "availabilityOptions": [
        {
          "startTime": "09:00",
          "endTime": "19:00",
          "daysOfWeek": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ],
          "timeSlotPrices": [
            {
              "timeSlot": "ten_minutes",
              "isEnabled": true,
              "price": 3,
              "idTimeSlot": null
            },
            {
              "timeSlot": "fifteen_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "thirty_minutes",
              "isEnabled": true,
              "price": 8,
              "idTimeSlot": null
            },
            {
              "timeSlot": "forty_five_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour",
              "isEnabled": true,
              "price": 15,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour_thirty_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "two_hours",
              "isEnabled": true,
              "price": 25,
              "idTimeSlot": null
            },
            {
              "timeSlot": "three_hours",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            }
          ],
          "isCustomTimeSlotEnabled": true,
          "customTimeSlotMinuteQuantity": 20,
          "customTimeSlotPrice": 6,
          "vatRate": 22,
          "maxBookingPerTimeSlotQuantity": 4,
          "hasFixedTimeSlots": false,
          "idCustomTimeSlot": null
        }
      ]
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true,
  "bookingOptions": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-15T00:00:00.000Z",
      "weekdays": [],
      "managementStartTime": null,
      "managementEndTime": null,
      "onlineStartTime": null,
      "onlineEndTime": null,
      "maxBookingPerHourQuantity": null,
      "maxBookingPerDayQuantity": null,
      "maxPerSlot": null,
      "intervalMinutes": null,
      "minItemPerBookingQuantity": null,
      "maxItemPerBookingQuantity": null,
      "availabilityOptions": [
        {
          "startTime": "09:00",
          "endTime": "19:00",
          "daysOfWeek": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ],
          "timeSlotPrices": [
            {
              "timeSlot": "ten_minutes",
              "isEnabled": true,
              "price": 3,
              "idTimeSlot": null
            },
            {
              "timeSlot": "fifteen_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "thirty_minutes",
              "isEnabled": true,
              "price": 8,
              "idTimeSlot": null
            },
            {
              "timeSlot": "forty_five_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour",
              "isEnabled": true,
              "price": 15,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour_thirty_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "two_hours",
              "isEnabled": true,
              "price": 25,
              "idTimeSlot": null
            },
            {
              "timeSlot": "three_hours",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            }
          ],
          "isCustomTimeSlotEnabled": true,
          "customTimeSlotMinuteQuantity": 20,
          "customTimeSlotPrice": 6,
          "vatRate": 22,
          "maxBookingPerTimeSlotQuantity": 4,
          "hasFixedTimeSlots": false,
          "idCustomTimeSlot": null
        }
      ]
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Sup", "description": "Tavola da stand up paddle con pagaia, a noleggio a ore."}, {"language": "en", "serviceName": "Sup", "description": "Stand up paddle board with paddle, rented by the hour."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Sup` |
| `translations[].description` | string \| null | `Tavola da stand up paddle con pagaia, a noleggio a ore.` |
| `icon` | string (enum StandardServiceIcon) \| null | `Surfing` |
| `isHighlighted` | boolean | `false` |
| `price` | number (decimale, €) | `15` |
| `vatRate` | number (decimale, %) \| null | `22` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) | `[]` |
| `periodAvailabilities[]` | ServicePeriodAvailability[] (array di oggetti) | `[{"idPeriod": 0, "availabilityOptions": [{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": null}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": null}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": null}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": null}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": null}]}]` |
| `periodAvailabilities[].idPeriod` | number (intero) | `0` |
| `periodAvailabilities[].availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) | `[{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": null}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": null}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": null}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": null}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": null}]` |
| `periodAvailabilities[].availabilityOptions[].startTime` | string (HH:mm) \| null | `09:00` |
| `periodAvailabilities[].availabilityOptions[].endTime` | string (HH:mm) \| null | `19:00` |
| `periodAvailabilities[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) | `[{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": null}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": null}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": null}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": null}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}]` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) | `ten_minutes` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean | `true` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null | `3` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null | `null` |
| `periodAvailabilities[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean | `true` |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null | `20` |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null | `6` |
| `periodAvailabilities[].availabilityOptions[].vatRate` | number (decimale, %) \| null | `22` |
| `periodAvailabilities[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null | `4` |
| `periodAvailabilities[].availabilityOptions[].hasFixedTimeSlots` | boolean | `false` |
| `periodAvailabilities[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null | `null` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `bookingOptions[]` | HourlyServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-15T00:00:00.000Z", "weekdays": [], "managementStartTime": null, "managementEndTime": null, "onlineStartTime": null, "onlineEndTime": null, "maxBookingPerHourQuantity": null, "maxBookingPerDayQuantity": null, "maxPerSlot": null, "intervalMinutes": null, "minItemPerBookingQuantity": null, "maxItemPerBookingQuantity": null, "availabilityOptions": [{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": null}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": null}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": null}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": null}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": null}]}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-06-01T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, UTC) \| null | `2026-09-15T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `[]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `null` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].availabilityOptions[]` | ServiceAvailabilityOption[] (anche vuoto, al massimo 20) | `[{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": null}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": null}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": null}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": null}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": null}]` |
| `bookingOptions[].availabilityOptions[].startTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].availabilityOptions[].endTime` | string (HH:mm) \| null | `19:00` |
| `bookingOptions[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) | `[{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": null}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": null}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": null}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": null}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}]` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) | `ten_minutes` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean | `true` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null | `3` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null | `null` |
| `bookingOptions[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean | `true` |
| `bookingOptions[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null | `20` |
| `bookingOptions[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null | `6` |
| `bookingOptions[].availabilityOptions[].vatRate` | number (decimale, %) \| null | `22` |
| `bookingOptions[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null | `4` |
| `bookingOptions[].availabilityOptions[].hasFixedTimeSlots` | boolean | `false` |
| `bookingOptions[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null | `null` |

#### Response

Stato: 201 Created.

Il corpo è solo l'id del servizio orario creato, come stringa JSON (tra virgolette, Content-Type application/json).

```json
"4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a04"
```

### GET `/api/catalog/services/get-hourly-service-general-info?idHourlyService={idHourlyService}`

Servizi Orari: servizio orario, tab Info Generali.

#### Payload

Nessun corpo: è una GET, l'id del servizio orario va nella query string.

```text
/api/catalog/services/get-hourly-service-general-info?idHourlyService=4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |

#### Response

Stato: 200 OK.

```json
{
  "idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Sup",
      "description": "Tavola da stand up paddle con pagaia, a noleggio a ore."
    },
    {
      "language": "en",
      "serviceName": "Sup",
      "description": "Stand up paddle board with paddle, rented by the hour."
    }
  ],
  "icon": "Surfing",
  "imageUrl": null,
  "isHighlighted": false,
  "version": "c293ede7"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti) | `[{"language": "it", "serviceName": "Sup", "description": "Tavola da stand up paddle con pagaia, a noleggio a ore."}, {"language": "en", "serviceName": "Sup", "description": "Stand up paddle board with paddle, rented by the hour."}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Sup` |
| `translations[].description` | string \| null | `Tavola da stand up paddle con pagaia, a noleggio a ore.` |
| `icon` | string \| null | `Surfing` |
| `imageUrl` | string (URL) \| null | `null` |
| `isHighlighted` | boolean | `false` |
| `version` | string | `c293ede7` |

### GET `/api/catalog/services/get-hourly-service-prices?idHourlyService={idHourlyService}`

Servizi Orari: servizio orario, tab Prezzi.

#### Payload

Nessun corpo: è una GET, l'id del servizio orario va nella query string.

```text
/api/catalog/services/get-hourly-service-prices?idHourlyService=4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |

#### Response

Stato: 200 OK.

```json
{
  "price": 15,
  "vatRate": 22,
  "isPeriodPricingEnabled": true,
  "availabilityOptions": [],
  "periodAvailabilities": [
    {
      "idPeriod": 0,
      "availabilityOptions": [
        {
          "startTime": "09:00",
          "endTime": "19:00",
          "daysOfWeek": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ],
          "timeSlotPrices": [
            {
              "timeSlot": "ten_minutes",
              "isEnabled": true,
              "price": 3,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"
            },
            {
              "timeSlot": "fifteen_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "thirty_minutes",
              "isEnabled": true,
              "price": 8,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"
            },
            {
              "timeSlot": "forty_five_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour",
              "isEnabled": true,
              "price": 15,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"
            },
            {
              "timeSlot": "one_hour_thirty_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "two_hours",
              "isEnabled": true,
              "price": 25,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"
            },
            {
              "timeSlot": "three_hours",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            }
          ],
          "isCustomTimeSlotEnabled": true,
          "customTimeSlotMinuteQuantity": 20,
          "customTimeSlotPrice": 6,
          "vatRate": 22,
          "maxBookingPerTimeSlotQuantity": 4,
          "hasFixedTimeSlots": false,
          "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15"
        }
      ]
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true,
  "version": "afabd0e9"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `price` | number (decimale, €) | `15` |
| `vatRate` | number (decimale, %) \| null | `22` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) | `[]` |
| `periodAvailabilities[]` | ServicePeriodAvailability[] (array di oggetti) | `[{"idPeriod": 0, "availabilityOptions": [{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15"}]}]` |
| `periodAvailabilities[].idPeriod` | number (intero) | `0` |
| `periodAvailabilities[].availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) | `[{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15"}]` |
| `periodAvailabilities[].availabilityOptions[].startTime` | string (HH:mm) \| null | `09:00` |
| `periodAvailabilities[].availabilityOptions[].endTime` | string (HH:mm) \| null | `19:00` |
| `periodAvailabilities[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) | `[{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}]` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) | `ten_minutes` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean | `true` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null | `3` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11` |
| `periodAvailabilities[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean | `true` |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null | `20` |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null | `6` |
| `periodAvailabilities[].availabilityOptions[].vatRate` | number (decimale, %) \| null | `22` |
| `periodAvailabilities[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null | `4` |
| `periodAvailabilities[].availabilityOptions[].hasFixedTimeSlots` | boolean | `false` |
| `periodAvailabilities[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `version` | string | `afabd0e9` |

### GET `/api/catalog/services/get-hourly-service-booking-options?idHourlyService={idHourlyService}`

Servizi Orari: servizio orario, tab Prenotazioni.

#### Payload

Nessun corpo: è una GET, l'id del servizio orario va nella query string.

```text
/api/catalog/services/get-hourly-service-booking-options?idHourlyService=4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |

#### Response

Stato: 200 OK.

```json
{
  "bookingOptions": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-15T00:00:00.000Z",
      "weekdays": [
        "saturday",
        "sunday"
      ],
      "managementStartTime": null,
      "managementEndTime": null,
      "onlineStartTime": null,
      "onlineEndTime": null,
      "maxBookingPerHourQuantity": null,
      "maxBookingPerDayQuantity": null,
      "maxPerSlot": null,
      "intervalMinutes": null,
      "minItemPerBookingQuantity": null,
      "maxItemPerBookingQuantity": null,
      "availabilityOptions": [
        {
          "startTime": "09:00",
          "endTime": "19:00",
          "daysOfWeek": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ],
          "timeSlotPrices": [
            {
              "timeSlot": "ten_minutes",
              "isEnabled": true,
              "price": 3,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"
            },
            {
              "timeSlot": "fifteen_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "thirty_minutes",
              "isEnabled": true,
              "price": 8,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"
            },
            {
              "timeSlot": "forty_five_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour",
              "isEnabled": true,
              "price": 15,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"
            },
            {
              "timeSlot": "one_hour_thirty_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "two_hours",
              "isEnabled": true,
              "price": 25,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"
            },
            {
              "timeSlot": "three_hours",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            }
          ],
          "isCustomTimeSlotEnabled": true,
          "customTimeSlotMinuteQuantity": 20,
          "customTimeSlotPrice": 6,
          "vatRate": 22,
          "maxBookingPerTimeSlotQuantity": 4,
          "hasFixedTimeSlots": false,
          "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25"
        }
      ]
    }
  ],
  "version": "dec5d66e"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `bookingOptions[]` | HourlyServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-15T00:00:00.000Z", "weekdays": ["saturday", "sunday"], "managementStartTime": null, "managementEndTime": null, "onlineStartTime": null, "onlineEndTime": null, "maxBookingPerHourQuantity": null, "maxBookingPerDayQuantity": null, "maxPerSlot": null, "intervalMinutes": null, "minItemPerBookingQuantity": null, "maxItemPerBookingQuantity": null, "availabilityOptions": [{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25"}]}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-06-01T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, UTC) \| null | `2026-09-15T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `["saturday", "sunday"]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `null` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].availabilityOptions[]` | ServiceAvailabilityOption[] (anche vuoto, al massimo 20) | `[{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25"}]` |
| `bookingOptions[].availabilityOptions[].startTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].availabilityOptions[].endTime` | string (HH:mm) \| null | `19:00` |
| `bookingOptions[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) | `[{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}]` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) | `ten_minutes` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean | `true` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null | `3` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21` |
| `bookingOptions[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean | `true` |
| `bookingOptions[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null | `20` |
| `bookingOptions[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null | `6` |
| `bookingOptions[].availabilityOptions[].vatRate` | number (decimale, %) \| null | `22` |
| `bookingOptions[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null | `4` |
| `bookingOptions[].availabilityOptions[].hasFixedTimeSlots` | boolean | `false` |
| `bookingOptions[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25` |
| `version` | string | `dec5d66e` |

### POST `/api/catalog/services/update-hourly-service-general`

Servizi Orari: servizio orario, salvataggio Info Generali.

#### Payload

```json
{
  "idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Sup",
      "description": "Tavola da stand up paddle con pagaia, a noleggio a ore."
    },
    {
      "language": "en",
      "serviceName": "Sup",
      "description": "Stand up paddle board with paddle, rented by the hour."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "icon": "Surfing",
  "isHighlighted": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Sup", "description": "Tavola da stand up paddle con pagaia, a noleggio a ore."}, {"language": "en", "serviceName": "Sup", "description": "Stand up paddle board with paddle, rented by the hour."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Sup` |
| `translations[].description` | string \| null | `Tavola da stand up paddle con pagaia, a noleggio a ore.` |
| `icon` | string \| null | `Surfing` |
| `isHighlighted` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/update-hourly-service-prices`

Servizi Orari: servizio orario, salvataggio Prezzi.

#### Payload

```json
{
  "idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01",
  "price": 15,
  "vatRate": 22,
  "isPeriodPricingEnabled": true,
  "availabilityOptions": [],
  "periodAvailabilities": [
    {
      "idPeriod": 0,
      "availabilityOptions": [
        {
          "startTime": "09:00",
          "endTime": "19:00",
          "daysOfWeek": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ],
          "timeSlotPrices": [
            {
              "timeSlot": "ten_minutes",
              "isEnabled": true,
              "price": 3,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"
            },
            {
              "timeSlot": "fifteen_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "thirty_minutes",
              "isEnabled": true,
              "price": 8,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"
            },
            {
              "timeSlot": "forty_five_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour",
              "isEnabled": true,
              "price": 15,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"
            },
            {
              "timeSlot": "one_hour_thirty_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "two_hours",
              "isEnabled": true,
              "price": 25,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"
            },
            {
              "timeSlot": "three_hours",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            }
          ],
          "isCustomTimeSlotEnabled": true,
          "customTimeSlotMinuteQuantity": 20,
          "customTimeSlotPrice": 6,
          "vatRate": 22,
          "maxBookingPerTimeSlotQuantity": 4,
          "hasFixedTimeSlots": false,
          "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15"
        }
      ]
    }
  ],
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isOnlinePurchaseEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |
| `price` | number (decimale, €) | `15` |
| `vatRate` | number (decimale, %) \| null | `22` |
| `isPeriodPricingEnabled` | boolean | `true` |
| `availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) | `[]` |
| `periodAvailabilities[]` | ServicePeriodAvailability[] (array di oggetti) | `[{"idPeriod": 0, "availabilityOptions": [{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15"}]}]` |
| `periodAvailabilities[].idPeriod` | number (intero) | `0` |
| `periodAvailabilities[].availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) | `[{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15"}]` |
| `periodAvailabilities[].availabilityOptions[].startTime` | string (HH:mm) \| null | `09:00` |
| `periodAvailabilities[].availabilityOptions[].endTime` | string (HH:mm) \| null | `19:00` |
| `periodAvailabilities[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) | `[{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b12"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b13"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b14"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}]` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) | `ten_minutes` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean | `true` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null | `3` |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b11` |
| `periodAvailabilities[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean | `true` |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null | `20` |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null | `6` |
| `periodAvailabilities[].availabilityOptions[].vatRate` | number (decimale, %) \| null | `22` |
| `periodAvailabilities[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null | `4` |
| `periodAvailabilities[].availabilityOptions[].hasFixedTimeSlots` | boolean | `false` |
| `periodAvailabilities[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b15` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isOnlinePurchaseEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/services/update-hourly-service-booking`

Servizi Orari: servizio orario, salvataggio Prenotazioni.

#### Payload

```json
{
  "idHourlyService": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01",
  "bookingOptions": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-15T00:00:00.000Z",
      "weekdays": [
        "saturday",
        "sunday"
      ],
      "managementStartTime": null,
      "managementEndTime": null,
      "onlineStartTime": null,
      "onlineEndTime": null,
      "maxBookingPerHourQuantity": null,
      "maxBookingPerDayQuantity": null,
      "maxPerSlot": null,
      "intervalMinutes": null,
      "minItemPerBookingQuantity": null,
      "maxItemPerBookingQuantity": null,
      "availabilityOptions": [
        {
          "startTime": "09:00",
          "endTime": "19:00",
          "daysOfWeek": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ],
          "timeSlotPrices": [
            {
              "timeSlot": "ten_minutes",
              "isEnabled": true,
              "price": 3,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"
            },
            {
              "timeSlot": "fifteen_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "thirty_minutes",
              "isEnabled": true,
              "price": 8,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"
            },
            {
              "timeSlot": "forty_five_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "one_hour",
              "isEnabled": true,
              "price": 15,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"
            },
            {
              "timeSlot": "one_hour_thirty_minutes",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            },
            {
              "timeSlot": "two_hours",
              "isEnabled": true,
              "price": 25,
              "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"
            },
            {
              "timeSlot": "three_hours",
              "isEnabled": false,
              "price": null,
              "idTimeSlot": null
            }
          ],
          "isCustomTimeSlotEnabled": true,
          "customTimeSlotMinuteQuantity": 20,
          "customTimeSlotPrice": 6,
          "vatRate": 22,
          "maxBookingPerTimeSlotQuantity": 4,
          "hasFixedTimeSlots": false,
          "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25"
        }
      ]
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idHourlyService` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |
| `bookingOptions[]` | HourlyServiceBookingOption[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-15T00:00:00.000Z", "weekdays": ["saturday", "sunday"], "managementStartTime": null, "managementEndTime": null, "onlineStartTime": null, "onlineEndTime": null, "maxBookingPerHourQuantity": null, "maxBookingPerDayQuantity": null, "maxPerSlot": null, "intervalMinutes": null, "minItemPerBookingQuantity": null, "maxItemPerBookingQuantity": null, "availabilityOptions": [{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25"}]}]` |
| `bookingOptions[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-06-01T00:00:00.000Z` |
| `bookingOptions[].dateTo` | string (ISO 8601, UTC) \| null | `2026-09-15T00:00:00.000Z` |
| `bookingOptions[].weekdays` | string[] (enum Weekday) | `["saturday", "sunday"]` |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null | `null` |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxPerSlot` | number (intero) \| null | `null` |
| `bookingOptions[].intervalMinutes` | number (intero) \| null | `null` |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingOptions[].availabilityOptions[]` | ServiceAvailabilityOption[] (anche vuoto, al massimo 20) | `[{"startTime": "09:00", "endTime": "19:00", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlotPrices": [{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}], "isCustomTimeSlotEnabled": true, "customTimeSlotMinuteQuantity": 20, "customTimeSlotPrice": 6, "vatRate": 22, "maxBookingPerTimeSlotQuantity": 4, "hasFixedTimeSlots": false, "idCustomTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25"}]` |
| `bookingOptions[].availabilityOptions[].startTime` | string (HH:mm) \| null | `09:00` |
| `bookingOptions[].availabilityOptions[].endTime` | string (HH:mm) \| null | `19:00` |
| `bookingOptions[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) | `[{"timeSlot": "ten_minutes", "isEnabled": true, "price": 3, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21"}, {"timeSlot": "fifteen_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "thirty_minutes", "isEnabled": true, "price": 8, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b22"}, {"timeSlot": "forty_five_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "one_hour", "isEnabled": true, "price": 15, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b23"}, {"timeSlot": "one_hour_thirty_minutes", "isEnabled": false, "price": null, "idTimeSlot": null}, {"timeSlot": "two_hours", "isEnabled": true, "price": 25, "idTimeSlot": "9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b24"}, {"timeSlot": "three_hours", "isEnabled": false, "price": null, "idTimeSlot": null}]` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) | `ten_minutes` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean | `true` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null | `3` |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b21` |
| `bookingOptions[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean | `true` |
| `bookingOptions[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null | `20` |
| `bookingOptions[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null | `6` |
| `bookingOptions[].availabilityOptions[].vatRate` | number (decimale, %) \| null | `22` |
| `bookingOptions[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null | `4` |
| `bookingOptions[].availabilityOptions[].hasFixedTimeSlots` | boolean | `false` |
| `bookingOptions[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null | `9d3f5b7a-2c4e-4f6a-8b1d-3f5a7c9e1b25` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/automatic-prices/automatic-price-list`

Servizi: prezzi automatici.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "cop",
  "filters": [],
  "sortField": "price",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `cop` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `price` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 1,
  "rows": [
    {
      "idAutomaticPrice": "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01",
      "serviceName": "Coperto",
      "price": 2
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `1` |
| `rows[]` | AutomaticPriceItem[] (array di oggetti) | `[{"idAutomaticPrice": "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01", "serviceName": "Coperto", "price": 2}]` |
| `rows[].idAutomaticPrice` | string (UUID) | `7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01` |
| `rows[].serviceName` | string \| null | `Coperto` |
| `rows[].price` | number (decimale, €) \| null | `2` |

### GET `/api/catalog/automatic-prices/get-automatic-price-services`

Prezzi Automatici: servizi a cui si applicano.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "barServices": [
    {
      "id": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
      "value": "Caffè"
    },
    {
      "id": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
      "value": "Croissant"
    }
  ],
  "standardServices": [
    {
      "id": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01",
      "value": "Doccia calda"
    }
  ],
  "hourlyServices": [
    {
      "id": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01",
      "value": "Sup"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `barServices[]` | ComboboxItem[] (array di oggetti) | `[{"id": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01", "value": "Caffè"}, {"id": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02", "value": "Croissant"}]` |
| `barServices[].id` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01` |
| `barServices[].value` | string | `Caffè` |
| `standardServices[]` | ComboboxItem[] (array di oggetti) | `[{"id": "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01", "value": "Doccia calda"}]` |
| `standardServices[].id` | string (UUID) | `9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01` |
| `standardServices[].value` | string | `Doccia calda` |
| `hourlyServices[]` | ComboboxItem[] (array di oggetti) | `[{"id": "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01", "value": "Sup"}]` |
| `hourlyServices[].id` | string (UUID) | `4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01` |
| `hourlyServices[].value` | string | `Sup` |

### POST `/api/catalog/automatic-prices/create-automatic-price`

Prezzi Automatici: creazione prezzo automatico.

#### Payload

```json
{
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Menu pranzo",
      "description": "Prezzo fisso per il pranzo al bar."
    },
    {
      "language": "en",
      "serviceName": "Lunch menu",
      "description": "Fixed price for lunch at the bar."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "icon": "Cutlery",
  "price": 12,
  "vatRate": 10,
  "isOnlinePurchaseEnabled": true,
  "validityPeriods": [
    {
      "dateFrom": "2026-08-01T00:00:00.000Z",
      "dateTo": "2026-08-31T00:00:00.000Z",
      "daysOfWeek": [
        1,
        2,
        3
      ],
      "timeSlots": [
        {
          "startTime": "09:00",
          "endTime": "12:00"
        },
        {
          "startTime": "15:00",
          "endTime": "17:00"
        }
      ]
    }
  ],
  "idBarServices": [
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02"
  ],
  "idStandardServices": [
    "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"
  ],
  "idHourlyServices": [
    "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"
  ],
  "isPricePerServiceEnabled": false,
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Menu pranzo", "description": "Prezzo fisso per il pranzo al bar."}, {"language": "en", "serviceName": "Lunch menu", "description": "Fixed price for lunch at the bar."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Menu pranzo` |
| `translations[].description` | string \| null | `Prezzo fisso per il pranzo al bar.` |
| `icon` | string (enum BarServiceIcon o StandardServiceIcon) \| null | `Cutlery` |
| `price` | number (decimale, €) | `12` |
| `vatRate` | number (decimale, %) \| null | `10` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `validityPeriods[]` | AutomaticPriceValidityPeriod[] (array di oggetti) | `[{"dateFrom": "2026-08-01T00:00:00.000Z", "dateTo": "2026-08-31T00:00:00.000Z", "daysOfWeek": [1, 2, 3], "timeSlots": [{"startTime": "09:00", "endTime": "12:00"}, {"startTime": "15:00", "endTime": "17:00"}]}]` |
| `validityPeriods[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-08-01T00:00:00.000Z` |
| `validityPeriods[].dateTo` | string (ISO 8601, UTC) \| null | `2026-08-31T00:00:00.000Z` |
| `validityPeriods[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3]` |
| `validityPeriods[].timeSlots[]` | AutomaticPriceTimeSlot[] (array di oggetti) | `[{"startTime": "09:00", "endTime": "12:00"}, {"startTime": "15:00", "endTime": "17:00"}]` |
| `validityPeriods[].timeSlots[].startTime` | string (HH:mm) | `09:00` |
| `validityPeriods[].timeSlots[].endTime` | string (HH:mm) | `12:00` |
| `idBarServices` | string[] (UUID) | `["8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01", "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02"]` |
| `idStandardServices` | string[] (UUID) | `["9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"]` |
| `idHourlyServices` | string[] (UUID) | `["4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"]` |
| `isPricePerServiceEnabled` | boolean | `false` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |

#### Response

Stato: 201 Created.

Il corpo è solo l'id del prezzo automatico creato, come stringa JSON (tra virgolette, Content-Type application/json).

```json
"7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d03"
```

### GET `/api/catalog/automatic-prices/get-automatic-price-general-info?idAutomaticPrice={idAutomaticPrice}`

Prezzi Automatici: prezzo automatico, tab Info Generali.

#### Payload

Nessun corpo: è una GET, l'id del prezzo automatico va nella query string.

```text
/api/catalog/automatic-prices/get-automatic-price-general-info?idAutomaticPrice=7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrice` | string (UUID) | `7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01` |

#### Response

Stato: 200 OK.

```json
{
  "idAutomaticPrice": "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Coperto",
      "description": "Coperto a persona per i servizi del bar."
    },
    {
      "language": "en",
      "serviceName": "Cover charge",
      "description": "Cover charge per person for the bar services."
    }
  ],
  "icon": "Cutlery",
  "imageUrl": null,
  "version": "390a8384"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrice` | string (UUID) | `7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti) | `[{"language": "it", "serviceName": "Coperto", "description": "Coperto a persona per i servizi del bar."}, {"language": "en", "serviceName": "Cover charge", "description": "Cover charge per person for the bar services."}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Coperto` |
| `translations[].description` | string \| null | `Coperto a persona per i servizi del bar.` |
| `icon` | string \| null | `Cutlery` |
| `imageUrl` | string (URL) \| null | `null` |
| `version` | string | `390a8384` |

### GET `/api/catalog/automatic-prices/get-automatic-price-prices-validity?idAutomaticPrice={idAutomaticPrice}`

Prezzi Automatici: prezzo automatico, tab Prezzi e Validità.

#### Payload

Nessun corpo: è una GET, l'id del prezzo automatico va nella query string.

```text
/api/catalog/automatic-prices/get-automatic-price-prices-validity?idAutomaticPrice=7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrice` | string (UUID) | `7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01` |

#### Response

Stato: 200 OK.

```json
{
  "price": 2,
  "vatRate": 10,
  "isOnlinePurchaseEnabled": true,
  "validityPeriods": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-30T00:00:00.000Z",
      "daysOfWeek": [
        1,
        2,
        3,
        4,
        5,
        6,
        7
      ],
      "timeSlots": [
        {
          "startTime": "12:00",
          "endTime": "15:00"
        },
        {
          "startTime": "19:00",
          "endTime": "23:00"
        }
      ]
    }
  ],
  "idBarServices": [
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02"
  ],
  "idStandardServices": [
    "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"
  ],
  "idHourlyServices": [
    "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"
  ],
  "isPricePerServiceEnabled": true,
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "version": "5221df56"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `price` | number (decimale, €) | `2` |
| `vatRate` | number (decimale, %) \| null | `10` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `validityPeriods[]` | AutomaticPriceValidityPeriod[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-30T00:00:00.000Z", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlots": [{"startTime": "12:00", "endTime": "15:00"}, {"startTime": "19:00", "endTime": "23:00"}]}]` |
| `validityPeriods[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-06-01T00:00:00.000Z` |
| `validityPeriods[].dateTo` | string (ISO 8601, UTC) \| null | `2026-09-30T00:00:00.000Z` |
| `validityPeriods[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `validityPeriods[].timeSlots[]` | AutomaticPriceTimeSlot[] (array di oggetti) | `[{"startTime": "12:00", "endTime": "15:00"}, {"startTime": "19:00", "endTime": "23:00"}]` |
| `validityPeriods[].timeSlots[].startTime` | string (HH:mm) | `12:00` |
| `validityPeriods[].timeSlots[].endTime` | string (HH:mm) | `15:00` |
| `idBarServices` | string[] (UUID) | `["8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01", "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02"]` |
| `idStandardServices` | string[] (UUID) | `["9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"]` |
| `idHourlyServices` | string[] (UUID) | `["4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"]` |
| `isPricePerServiceEnabled` | boolean | `true` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `version` | string | `5221df56` |

### POST `/api/catalog/automatic-prices/update-automatic-price-general`

Prezzi Automatici: prezzo automatico, salvataggio Info Generali.

#### Payload

```json
{
  "idAutomaticPrice": "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Coperto",
      "description": "Coperto a persona per i servizi del bar."
    },
    {
      "language": "en",
      "serviceName": "Cover charge",
      "description": "Cover charge per person for the bar services."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "icon": "Cutlery"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrice` | string (UUID) | `7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Coperto", "description": "Coperto a persona per i servizi del bar."}, {"language": "en", "serviceName": "Cover charge", "description": "Cover charge per person for the bar services."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Coperto` |
| `translations[].description` | string \| null | `Coperto a persona per i servizi del bar.` |
| `icon` | string \| null | `Cutlery` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/automatic-prices/update-automatic-price-prices-validity`

Prezzi Automatici: prezzo automatico, salvataggio Prezzi e Validità.

#### Payload

```json
{
  "idAutomaticPrice": "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01",
  "price": 2.5,
  "vatRate": 10,
  "isOnlinePurchaseEnabled": true,
  "validityPeriods": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-30T00:00:00.000Z",
      "daysOfWeek": [
        1,
        2,
        3,
        4,
        5,
        6,
        7
      ],
      "timeSlots": [
        {
          "startTime": "12:00",
          "endTime": "15:00"
        },
        {
          "startTime": "19:00",
          "endTime": "23:00"
        }
      ]
    }
  ],
  "idBarServices": [
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01",
    "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02"
  ],
  "idStandardServices": [
    "9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"
  ],
  "idHourlyServices": [
    "4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"
  ],
  "isPricePerServiceEnabled": true,
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrice` | string (UUID) | `7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01` |
| `price` | number (decimale, €) | `2.5` |
| `vatRate` | number (decimale, %) \| null | `10` |
| `isOnlinePurchaseEnabled` | boolean | `true` |
| `validityPeriods[]` | AutomaticPriceValidityPeriod[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-30T00:00:00.000Z", "daysOfWeek": [1, 2, 3, 4, 5, 6, 7], "timeSlots": [{"startTime": "12:00", "endTime": "15:00"}, {"startTime": "19:00", "endTime": "23:00"}]}]` |
| `validityPeriods[].dateFrom` | string (ISO 8601, UTC) \| null | `2026-06-01T00:00:00.000Z` |
| `validityPeriods[].dateTo` | string (ISO 8601, UTC) \| null | `2026-09-30T00:00:00.000Z` |
| `validityPeriods[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) | `[1, 2, 3, 4, 5, 6, 7]` |
| `validityPeriods[].timeSlots[]` | AutomaticPriceTimeSlot[] (array di oggetti) | `[{"startTime": "12:00", "endTime": "15:00"}, {"startTime": "19:00", "endTime": "23:00"}]` |
| `validityPeriods[].timeSlots[].startTime` | string (HH:mm) | `12:00` |
| `validityPeriods[].timeSlots[].endTime` | string (HH:mm) | `15:00` |
| `idBarServices` | string[] (UUID) | `["8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01", "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02"]` |
| `idStandardServices` | string[] (UUID) | `["9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01"]` |
| `idHourlyServices` | string[] (UUID) | `["4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a01"]` |
| `isPricePerServiceEnabled` | boolean | `true` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/automatic-prices/{id}/image`

Prezzi Automatici: immagine di un prezzo automatico.

#### Payload

```json
{
  "file": "coperto.webp (image/webp, 0,4 MB)"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `file` | file (multipart/form-data) | `coperto.webp (image/webp, 0,4 MB)` |

#### Response

Stato: 200 OK (il prezzo automatico, che il frontend non legge).

Nessun corpo.

### DELETE `/api/catalog/automatic-prices/{id}/image`

Prezzi Automatici: eliminazione dell'immagine di un prezzo automatico.

#### Payload

Nessun corpo: l'id del prezzo automatico è nella rotta.

#### Response

Stato: 200 OK (il prezzo automatico, che il frontend non legge).

Nessun corpo.

### POST `/api/catalog/automatic-prices/delete-automatic-price-item`

Servizi: eliminazione prezzi automatici.

#### Payload

```json
{
  "idAutomaticPrices": [
    "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01",
    "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrices` | string[] (UUID, da 1 a 300) | `["7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01", "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/automatic-prices/duplicate-automatic-price-item`

Servizi: duplicazione prezzi automatici.

#### Payload

```json
{
  "idAutomaticPrices": [
    "7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAutomaticPrices` | string[] (UUID, da 1 a 300) | `["7e9a1c3d-5b7f-4d9a-8c2e-6a8c0e2b4d01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/table-services/table-service-list`

Servizi: prenotazione servizio tavoli.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "cen",
  "filters": [],
  "sortField": "serviceName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `cen` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `serviceName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 1,
  "rows": [
    {
      "idTableService": "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a702",
      "serviceName": "Cena"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `1` |
| `rows[]` | TableServiceItem[] (array di oggetti) | `[{"idTableService": "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a702", "serviceName": "Cena"}]` |
| `rows[].idTableService` | string (UUID) | `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a702` |
| `rows[].serviceName` | string \| null | `Cena` |

### POST `/api/catalog/table-services/delete-table-service-item`

Servizi: eliminazione servizi tavoli.

#### Payload

```json
{
  "idTableServices": [
    "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701",
    "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a702"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableServices` | string[] (UUID, da 1 a 300) | `["2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701", "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a702"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/table-services/duplicate-table-service-item`

Servizi: duplicazione servizi tavoli.

#### Payload

```json
{
  "idTableServices": [
    "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableServices` | string[] (UUID, da 1 a 300) | `["2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/table-services/create-table-service`

Prenotazione tavoli: creazione servizio tavoli.

#### Payload

```json
{
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Aperitivo",
      "description": "Tavoli per l'aperitivo al tramonto."
    },
    {
      "language": "en",
      "serviceName": "Aperitif",
      "description": "Tables for the sunset aperitif."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "isHighlighted": true,
  "availabilities": [
    {
      "dateFrom": "2026-07-01T00:00:00.000Z",
      "dateTo": "2026-07-31T00:00:00.000Z",
      "days": [
        {
          "dayOfWeek": 1,
          "isEnabled": false,
          "startTime": null,
          "endTime": null,
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 2,
          "isEnabled": false,
          "startTime": null,
          "endTime": null,
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 3,
          "isEnabled": false,
          "startTime": null,
          "endTime": null,
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 4,
          "isEnabled": false,
          "startTime": null,
          "endTime": null,
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 5,
          "isEnabled": true,
          "startTime": "18:00",
          "endTime": "21:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 6,
          "isEnabled": true,
          "startTime": "18:00",
          "endTime": "21:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 7,
          "isEnabled": true,
          "startTime": "18:00",
          "endTime": "21:00",
          "otherTimeSlots": []
        }
      ]
    }
  ],
  "availabilityMode": "tables",
  "tableGroups": [
    {
      "tableQuantity": 10,
      "seatPerTableQuantity": 2
    },
    {
      "tableQuantity": 6,
      "seatPerTableQuantity": 4
    }
  ],
  "totalSeatQuantity": null,
  "averageMealMinutes": 90,
  "maxBookingPerTimeSlotQuantity": 8,
  "minSeatPerBookingQuantity": null,
  "maxSeatPerBookingQuantity": null,
  "bookingPayment": "deposit",
  "depositMode": "per_person",
  "depositPercentage": null,
  "depositAmount": 15,
  "isOnlineBookingEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Aperitivo", "description": "Tavoli per l'aperitivo al tramonto."}, {"language": "en", "serviceName": "Aperitif", "description": "Tables for the sunset aperitif."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Aperitivo` |
| `translations[].description` | string \| null | `Tavoli per l'aperitivo al tramonto.` |
| `isHighlighted` | boolean | `true` |
| `availabilities[]` | TableServiceAvailability[] (array di oggetti) | `[{"dateFrom": "2026-07-01T00:00:00.000Z", "dateTo": "2026-07-31T00:00:00.000Z", "days": [{"dayOfWeek": 1, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 2, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 3, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 4, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 5, "isEnabled": true, "startTime": "18:00", "endTime": "21:00", "otherTimeSlots": []}, {"dayOfWeek": 6, "isEnabled": true, "startTime": "18:00", "endTime": "21:00", "otherTimeSlots": []}, {"dayOfWeek": 7, "isEnabled": true, "startTime": "18:00", "endTime": "21:00", "otherTimeSlots": []}]}]` |
| `availabilities[].dateFrom` | string (ISO 8601, UTC) | `2026-07-01T00:00:00.000Z` |
| `availabilities[].dateTo` | string (ISO 8601, UTC) | `2026-07-31T00:00:00.000Z` |
| `availabilities[].days[]` | TableServiceAvailabilityDay[] (array di 7 oggetti) | `[{"dayOfWeek": 1, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 2, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 3, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 4, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 5, "isEnabled": true, "startTime": "18:00", "endTime": "21:00", "otherTimeSlots": []}, {"dayOfWeek": 6, "isEnabled": true, "startTime": "18:00", "endTime": "21:00", "otherTimeSlots": []}, {"dayOfWeek": 7, "isEnabled": true, "startTime": "18:00", "endTime": "21:00", "otherTimeSlots": []}]` |
| `availabilities[].days[].dayOfWeek` | number (intero ISO 8601: 1 = lunedì … 7 = domenica) | `1` |
| `availabilities[].days[].isEnabled` | boolean | `false` |
| `availabilities[].days[].startTime` | string (HH:mm) \| null | `null` |
| `availabilities[].days[].endTime` | string (HH:mm) \| null | `null` |
| `availabilities[].days[].otherTimeSlots[]` | TableServiceTimeSlot[] (array di oggetti) | `[]` |
| `availabilityMode` | string (enum TableServiceAvailabilityMode: tables, seats) | `tables` |
| `tableGroups[]` | TableServiceTableGroup[] (array di oggetti) | `[{"tableQuantity": 10, "seatPerTableQuantity": 2}, {"tableQuantity": 6, "seatPerTableQuantity": 4}]` |
| `tableGroups[].tableQuantity` | number (intero) | `10` |
| `tableGroups[].seatPerTableQuantity` | number (intero) | `2` |
| `totalSeatQuantity` | number (intero) \| null | `null` |
| `averageMealMinutes` | number (intero, minuti) \| null | `90` |
| `maxBookingPerTimeSlotQuantity` | number (intero) \| null | `8` |
| `minSeatPerBookingQuantity` | number (intero) \| null | `null` |
| `maxSeatPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingPayment` | string (enum TableServiceBookingPayment: none, deposit) | `deposit` |
| `depositMode` | string (enum TableServiceDepositMode: total, per_person) | `per_person` |
| `depositPercentage` | number (decimale, %) \| null | `null` |
| `depositAmount` | number (decimale, €) \| null | `15` |
| `isOnlineBookingEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/table-services/get-table-service-general-info?idTableService={idTableService}`

Prenotazione tavoli: servizio tavoli, tab Info Generali.

#### Payload

Nessun corpo: è una GET, l'id del servizio tavoli va nella query string.

```text
/api/catalog/table-services/get-table-service-general-info?idTableService=2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableService` | string (UUID) | `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701` |

#### Response

Stato: 200 OK.

```json
{
  "idTableService": "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Pranzo",
      "description": "Tavoli del ristorante per il pranzo."
    },
    {
      "language": "en",
      "serviceName": "Lunch",
      "description": "Restaurant tables for lunch."
    }
  ],
  "isHighlighted": true,
  "version": "05be1153"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableService` | string (UUID) | `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti) | `[{"language": "it", "serviceName": "Pranzo", "description": "Tavoli del ristorante per il pranzo."}, {"language": "en", "serviceName": "Lunch", "description": "Restaurant tables for lunch."}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Pranzo` |
| `translations[].description` | string \| null | `Tavoli del ristorante per il pranzo.` |
| `isHighlighted` | boolean | `true` |
| `version` | string | `05be1153` |

### GET `/api/catalog/table-services/get-table-service-availability-bookings?idTableService={idTableService}`

Prenotazione tavoli: servizio tavoli, tab Disponibilità e Prenotazioni.

#### Payload

Nessun corpo: è una GET, l'id del servizio tavoli va nella query string.

```text
/api/catalog/table-services/get-table-service-availability-bookings?idTableService=2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableService` | string (UUID) | `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701` |

#### Response

Stato: 200 OK.

```json
{
  "availabilities": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-30T00:00:00.000Z",
      "days": [
        {
          "dayOfWeek": 1,
          "isEnabled": false,
          "startTime": null,
          "endTime": null,
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 2,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 3,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 4,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 5,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 6,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 7,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        }
      ]
    }
  ],
  "availabilityMode": "tables",
  "tableGroups": [
    {
      "tableQuantity": 10,
      "seatPerTableQuantity": 2
    },
    {
      "tableQuantity": 8,
      "seatPerTableQuantity": 4
    },
    {
      "tableQuantity": 6,
      "seatPerTableQuantity": 5
    }
  ],
  "totalSeatQuantity": null,
  "averageMealMinutes": 90,
  "maxBookingPerTimeSlotQuantity": 8,
  "minSeatPerBookingQuantity": null,
  "maxSeatPerBookingQuantity": null,
  "bookingPayment": "deposit",
  "depositMode": "total",
  "depositPercentage": null,
  "depositAmount": 15,
  "isOnlineBookingEnabled": true,
  "version": "75208201"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `availabilities[]` | TableServiceAvailability[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-30T00:00:00.000Z", "days": [{"dayOfWeek": 1, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 2, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 3, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 4, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 5, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 6, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 7, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}]}]` |
| `availabilities[].dateFrom` | string (ISO 8601, UTC) | `2026-06-01T00:00:00.000Z` |
| `availabilities[].dateTo` | string (ISO 8601, UTC) | `2026-09-30T00:00:00.000Z` |
| `availabilities[].days[]` | TableServiceAvailabilityDay[] (array di 7 oggetti) | `[{"dayOfWeek": 1, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 2, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 3, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 4, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 5, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 6, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 7, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}]` |
| `availabilities[].days[].dayOfWeek` | number (intero ISO 8601: 1 = lunedì … 7 = domenica) | `1` |
| `availabilities[].days[].isEnabled` | boolean | `false` |
| `availabilities[].days[].startTime` | string (HH:mm) \| null | `null` |
| `availabilities[].days[].endTime` | string (HH:mm) \| null | `null` |
| `availabilities[].days[].otherTimeSlots[]` | TableServiceTimeSlot[] (array di oggetti) | `[]` |
| `availabilityMode` | string (enum TableServiceAvailabilityMode: tables, seats) | `tables` |
| `tableGroups[]` | TableServiceTableGroup[] (array di oggetti) | `[{"tableQuantity": 10, "seatPerTableQuantity": 2}, {"tableQuantity": 8, "seatPerTableQuantity": 4}, {"tableQuantity": 6, "seatPerTableQuantity": 5}]` |
| `tableGroups[].tableQuantity` | number (intero) | `10` |
| `tableGroups[].seatPerTableQuantity` | number (intero) | `2` |
| `totalSeatQuantity` | number (intero) \| null | `null` |
| `averageMealMinutes` | number (intero, minuti) \| null | `90` |
| `maxBookingPerTimeSlotQuantity` | number (intero) \| null | `8` |
| `minSeatPerBookingQuantity` | number (intero) \| null | `null` |
| `maxSeatPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingPayment` | string (enum TableServiceBookingPayment: none, deposit) | `deposit` |
| `depositMode` | string (enum TableServiceDepositMode: total, per_person) | `total` |
| `depositPercentage` | number (decimale, %) \| null | `null` |
| `depositAmount` | number (decimale, €) \| null | `15` |
| `isOnlineBookingEnabled` | boolean | `true` |
| `version` | string | `75208201` |

### POST `/api/catalog/table-services/update-table-service-general`

Prenotazione tavoli: servizio tavoli, salvataggio Info Generali.

#### Payload

```json
{
  "idTableService": "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "serviceName": "Pranzo",
      "description": "Tavoli del ristorante per il pranzo."
    },
    {
      "language": "en",
      "serviceName": "Lunch",
      "description": "Restaurant tables for lunch."
    },
    {
      "language": "fr",
      "serviceName": null,
      "description": null
    },
    {
      "language": "de",
      "serviceName": null,
      "description": null
    },
    {
      "language": "es",
      "serviceName": null,
      "description": null
    },
    {
      "language": "ar",
      "serviceName": null,
      "description": null
    },
    {
      "language": "zh",
      "serviceName": null,
      "description": null
    }
  ],
  "isHighlighted": false
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableService` | string (UUID) | `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701` |
| `defaultLanguage` | string | `it` |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "serviceName": "Pranzo", "description": "Tavoli del ristorante per il pranzo."}, {"language": "en", "serviceName": "Lunch", "description": "Restaurant tables for lunch."}, {"language": "fr", "serviceName": null, "description": null}, {"language": "de", "serviceName": null, "description": null}, {"language": "es", "serviceName": null, "description": null}, {"language": "ar", "serviceName": null, "description": null}, {"language": "zh", "serviceName": null, "description": null}]` |
| `translations[].language` | string | `it` |
| `translations[].serviceName` | string \| null | `Pranzo` |
| `translations[].description` | string \| null | `Tavoli del ristorante per il pranzo.` |
| `isHighlighted` | boolean | `false` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/table-services/update-table-service-availability-bookings`

Prenotazione tavoli: servizio tavoli, salvataggio Disponibilità e Prenotazioni.

#### Payload

```json
{
  "idTableService": "2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701",
  "availabilities": [
    {
      "dateFrom": "2026-06-01T00:00:00.000Z",
      "dateTo": "2026-09-30T00:00:00.000Z",
      "days": [
        {
          "dayOfWeek": 1,
          "isEnabled": false,
          "startTime": null,
          "endTime": null,
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 2,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 3,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 4,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 5,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 6,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        },
        {
          "dayOfWeek": 7,
          "isEnabled": true,
          "startTime": "12:00",
          "endTime": "15:00",
          "otherTimeSlots": []
        }
      ]
    }
  ],
  "availabilityMode": "tables",
  "tableGroups": [
    {
      "tableQuantity": 10,
      "seatPerTableQuantity": 2
    },
    {
      "tableQuantity": 8,
      "seatPerTableQuantity": 4
    },
    {
      "tableQuantity": 6,
      "seatPerTableQuantity": 5
    }
  ],
  "totalSeatQuantity": null,
  "averageMealMinutes": 90,
  "maxBookingPerTimeSlotQuantity": 8,
  "minSeatPerBookingQuantity": null,
  "maxSeatPerBookingQuantity": null,
  "bookingPayment": "deposit",
  "depositMode": "total",
  "depositPercentage": null,
  "depositAmount": 15,
  "isOnlineBookingEnabled": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTableService` | string (UUID) | `2a4c6e8f-0b1d-4e3f-a5b7-c9d1e3f5a701` |
| `availabilities[]` | TableServiceAvailability[] (array di oggetti) | `[{"dateFrom": "2026-06-01T00:00:00.000Z", "dateTo": "2026-09-30T00:00:00.000Z", "days": [{"dayOfWeek": 1, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 2, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 3, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 4, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 5, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 6, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 7, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}]}]` |
| `availabilities[].dateFrom` | string (ISO 8601, UTC) | `2026-06-01T00:00:00.000Z` |
| `availabilities[].dateTo` | string (ISO 8601, UTC) | `2026-09-30T00:00:00.000Z` |
| `availabilities[].days[]` | TableServiceAvailabilityDay[] (array di 7 oggetti) | `[{"dayOfWeek": 1, "isEnabled": false, "startTime": null, "endTime": null, "otherTimeSlots": []}, {"dayOfWeek": 2, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 3, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 4, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 5, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 6, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}, {"dayOfWeek": 7, "isEnabled": true, "startTime": "12:00", "endTime": "15:00", "otherTimeSlots": []}]` |
| `availabilities[].days[].dayOfWeek` | number (intero ISO 8601: 1 = lunedì … 7 = domenica) | `1` |
| `availabilities[].days[].isEnabled` | boolean | `false` |
| `availabilities[].days[].startTime` | string (HH:mm) \| null | `null` |
| `availabilities[].days[].endTime` | string (HH:mm) \| null | `null` |
| `availabilities[].days[].otherTimeSlots[]` | TableServiceTimeSlot[] (array di oggetti) | `[]` |
| `availabilityMode` | string (enum TableServiceAvailabilityMode: tables, seats) | `tables` |
| `tableGroups[]` | TableServiceTableGroup[] (array di oggetti) | `[{"tableQuantity": 10, "seatPerTableQuantity": 2}, {"tableQuantity": 8, "seatPerTableQuantity": 4}, {"tableQuantity": 6, "seatPerTableQuantity": 5}]` |
| `tableGroups[].tableQuantity` | number (intero) | `10` |
| `tableGroups[].seatPerTableQuantity` | number (intero) | `2` |
| `totalSeatQuantity` | number (intero) \| null | `null` |
| `averageMealMinutes` | number (intero, minuti) \| null | `90` |
| `maxBookingPerTimeSlotQuantity` | number (intero) \| null | `8` |
| `minSeatPerBookingQuantity` | number (intero) \| null | `null` |
| `maxSeatPerBookingQuantity` | number (intero) \| null | `null` |
| `bookingPayment` | string (enum TableServiceBookingPayment: none, deposit) | `deposit` |
| `depositMode` | string (enum TableServiceDepositMode: total, per_person) | `total` |
| `depositPercentage` | number (decimale, %) \| null | `null` |
| `depositAmount` | number (decimale, €) \| null | `15` |
| `isOnlineBookingEnabled` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/online-settings`

Prenotazioni online: opzioni. La pagina ne legge anche solo lo `slug`, l'indirizzo dello stabilimento sul sito pubblico, per il codice iframe (`OnlineSettingsService.propertySlug`).

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "isSuspendedByPlatform": false,
  "slug": "lido-demo",
  "isEnabled": true,
  "isMapPick": true,
  "isLocationRestricted": true,
  "allowedSpotIds": [
    "7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e01"
  ],
  "isPeriodRestricted": true,
  "allowedPeriods": [
    {
      "startsOn": "2027-05-15",
      "endsOn": "2027-09-20"
    }
  ],
  "surchargeType": "disable",
  "surchargeValue": 0,
  "isBlocked": false,
  "onlineBookingBlock": "three_hours_before",
  "requiresManualConfirmation": false,
  "allowsSameDayBooking": true,
  "allowsHalfDay": true,
  "morningFrom": "08:00:00",
  "morningTo": "13:00:00",
  "afternoonFrom": "13:30:00",
  "afternoonTo": "19:00:00",
  "afternoonConversionTime": "12:30:00",
  "allowsSeasonal": false,
  "allowsSharing": false,
  "maxSpotsPerBooking": 4,
  "bookingHorizonDays": 180,
  "scope": "all",
  "maxBookingsPerDay": null,
  "paymentMethods": [
    "pay_now",
    "pay_at_property"
  ],
  "stayLimits": [
    {
      "id": "3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601",
      "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "startsOn": "2027-08-01",
      "endsOn": "2027-08-31",
      "minDays": 3,
      "maxDays": 14
    }
  ],
  "legend": [
    {
      "id": "8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "label": "Ombrellone libero",
      "iconId": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01",
      "iconUrl": "/assets/images/MapConfiguration_Umbrella1.svg"
    }
  ],
  "goodToKnow": null,
  "usefulInfo": "<p>Il parcheggio è gratuito per i clienti.</p>",
  "version": "7c1f03ab"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `isSuspendedByPlatform` | boolean | `false` |
| `slug` | string \| null (sola lettura) | `lido-demo` |
| `isMapPick` | boolean | `true` |
| `isLocationRestricted` | boolean | `true` |
| `allowedSpotIds` | string[] (UUID) | `["7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e01"]` |
| `isPeriodRestricted` | boolean | `true` |
| `allowedPeriods[]` | OnlineBookingPeriod[] (array di oggetti, al massimo 50) | `[{"startsOn": "2027-05-15", "endsOn": "2027-09-20"}]` |
| `allowedPeriods[].startsOn` | string (giorno AAAA-MM-GG) | `2027-05-15` |
| `allowedPeriods[].endsOn` | string (giorno AAAA-MM-GG) | `2027-09-20` |
| `surchargeType` | string (enum SupplementType) | `disable` |
| `surchargeValue` | number (decimale) | `0` |
| `isBlocked` | boolean | `false` |
| `onlineBookingBlock` | string (enum OnlineBookingBlock) | `three_hours_before` |
| `requiresManualConfirmation` | boolean | `false` |
| `allowsSameDayBooking` | boolean | `true` |
| `allowsHalfDay` | boolean | `true` |
| `morningFrom` | string (HH:mm:ss in lettura, HH:mm in salvataggio) \| null | `08:00:00` |
| `morningTo` | string (come morningFrom) \| null | `13:00:00` |
| `afternoonFrom` | string (come morningFrom) \| null | `13:30:00` |
| `afternoonTo` | string (come morningFrom) \| null | `19:00:00` |
| `afternoonConversionTime` | string (come morningFrom) \| null | `12:30:00` |
| `allowsSeasonal` | boolean | `false` |
| `allowsSharing` | boolean | `false` |
| `maxSpotsPerBooking` | number (intero da 1) \| null | `4` |
| `bookingHorizonDays` | number (intero 0-730) \| null | `180` |
| `scope` | string (enum OnlineBookingAudience) | `all` |
| `maxBookingsPerDay` | number (intero da 1) \| null | `null` |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) | `["pay_now", "pay_at_property"]` |
| `stayLimits[]` | BookingLimitRule[] (array di oggetti) | `[{"id": "3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601", "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "startsOn": "2027-08-01", "endsOn": "2027-08-31", "minDays": 3, "maxDays": 14}]` |
| `stayLimits[].id` | string (UUID) \| null | `3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601` |
| `stayLimits[].sectorId` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `stayLimits[].startsOn` | string (giorno AAAA-MM-GG) | `2027-08-01` |
| `stayLimits[].endsOn` | string (giorno AAAA-MM-GG) | `2027-08-31` |
| `stayLimits[].minDays` | number (intero 1-366) \| null | `3` |
| `stayLimits[].maxDays` | number (intero 1-366) \| null | `14` |
| `legend[]` | LegendItem[] (array di oggetti, al massimo 30) | `[{"id": "8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01", "label": "Ombrellone libero", "iconId": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01", "iconUrl": "/assets/images/MapConfiguration_Umbrella1.svg"}]` |
| `legend[].id` | string (UUID) \| null | `8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `legend[].label` | string (al massimo 100 caratteri) | `Ombrellone libero` |
| `legend[].iconId` | string (UUID) \| null | `2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01` |
| `legend[].iconUrl` | string (URL) \| null | `/assets/images/MapConfiguration_Umbrella1.svg` |
| `goodToKnow` | string (HTML, al massimo 10.000 caratteri) \| null | `null` |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null | `<p>Il parcheggio è gratuito per i clienti.</p>` |
| `version` | string | `7c1f03ab` |

### PUT `/api/catalog/online-settings`

Prenotazioni online: salvataggio delle opzioni.

#### Payload

```json
{
  "isEnabled": true,
  "isMapPick": true,
  "isLocationRestricted": true,
  "allowedSpotIds": [
    "7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e01"
  ],
  "isPeriodRestricted": true,
  "allowedPeriods": [
    {
      "startsOn": "2027-05-15",
      "endsOn": "2027-09-20"
    }
  ],
  "surchargeType": "disable",
  "surchargeValue": 0,
  "isBlocked": false,
  "onlineBookingBlock": "three_hours_before",
  "requiresManualConfirmation": false,
  "allowsSameDayBooking": true,
  "allowsHalfDay": true,
  "morningFrom": "08:00",
  "morningTo": "13:00",
  "afternoonFrom": "13:30",
  "afternoonTo": "19:00",
  "afternoonConversionTime": "12:30",
  "allowsSeasonal": false,
  "allowsSharing": false,
  "maxSpotsPerBooking": 4,
  "bookingHorizonDays": 180,
  "scope": "all",
  "maxBookingsPerDay": null,
  "paymentMethods": [
    "pay_now",
    "pay_at_property"
  ],
  "stayLimits": [
    {
      "id": "3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601",
      "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "startsOn": "2027-08-01",
      "endsOn": "2027-08-31",
      "minDays": 3,
      "maxDays": 14
    }
  ],
  "legend": [
    {
      "id": "8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "label": "Ombrellone libero",
      "iconId": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01",
      "iconUrl": "/assets/images/MapConfiguration_Umbrella1.svg"
    }
  ],
  "goodToKnow": null,
  "usefulInfo": "<p>Il parcheggio è gratuito per i clienti.</p>"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `isMapPick` | boolean | `true` |
| `isLocationRestricted` | boolean | `true` |
| `allowedSpotIds` | string[] (UUID) | `["7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e01"]` |
| `isPeriodRestricted` | boolean | `true` |
| `allowedPeriods[]` | OnlineBookingPeriod[] (array di oggetti, al massimo 50) | `[{"startsOn": "2027-05-15", "endsOn": "2027-09-20"}]` |
| `allowedPeriods[].startsOn` | string (giorno AAAA-MM-GG) | `2027-05-15` |
| `allowedPeriods[].endsOn` | string (giorno AAAA-MM-GG) | `2027-09-20` |
| `surchargeType` | string (enum SupplementType) | `disable` |
| `surchargeValue` | number (decimale) | `0` |
| `isBlocked` | boolean | `false` |
| `onlineBookingBlock` | string (enum OnlineBookingBlock) | `three_hours_before` |
| `requiresManualConfirmation` | boolean | `false` |
| `allowsSameDayBooking` | boolean | `true` |
| `allowsHalfDay` | boolean | `true` |
| `morningFrom` | string (HH:mm:ss in lettura, HH:mm in salvataggio) \| null | `08:00` |
| `morningTo` | string (come morningFrom) \| null | `13:00` |
| `afternoonFrom` | string (come morningFrom) \| null | `13:30` |
| `afternoonTo` | string (come morningFrom) \| null | `19:00` |
| `afternoonConversionTime` | string (come morningFrom) \| null | `12:30` |
| `allowsSeasonal` | boolean | `false` |
| `allowsSharing` | boolean | `false` |
| `maxSpotsPerBooking` | number (intero da 1) \| null | `4` |
| `bookingHorizonDays` | number (intero 0-730) \| null | `180` |
| `scope` | string (enum OnlineBookingAudience) | `all` |
| `maxBookingsPerDay` | number (intero da 1) \| null | `null` |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) | `["pay_now", "pay_at_property"]` |
| `stayLimits[]` | BookingLimitRule[] (array di oggetti) | `[{"id": "3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601", "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "startsOn": "2027-08-01", "endsOn": "2027-08-31", "minDays": 3, "maxDays": 14}]` |
| `stayLimits[].id` | string (UUID) \| null | `3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601` |
| `stayLimits[].sectorId` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `stayLimits[].startsOn` | string (giorno AAAA-MM-GG) | `2027-08-01` |
| `stayLimits[].endsOn` | string (giorno AAAA-MM-GG) | `2027-08-31` |
| `stayLimits[].minDays` | number (intero 1-366) \| null | `3` |
| `stayLimits[].maxDays` | number (intero 1-366) \| null | `14` |
| `legend[]` | LegendItem[] (array di oggetti, al massimo 30) | `[{"id": "8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01", "label": "Ombrellone libero", "iconId": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01", "iconUrl": "/assets/images/MapConfiguration_Umbrella1.svg"}]` |
| `legend[].id` | string (UUID) \| null | `8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `legend[].label` | string (al massimo 100 caratteri) | `Ombrellone libero` |
| `legend[].iconId` | string (UUID) \| null | `2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01` |
| `legend[].iconUrl` | string (URL) \| null | `/assets/images/MapConfiguration_Umbrella1.svg` |
| `goodToKnow` | string (HTML, al massimo 10.000 caratteri) \| null | `null` |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null | `<p>Il parcheggio è gratuito per i clienti.</p>` |

#### Response

Stato: 200 OK (le opzioni salvate).

```json
{
  "isSuspendedByPlatform": false,
  "slug": "lido-demo",
  "isEnabled": true,
  "isMapPick": true,
  "isLocationRestricted": true,
  "allowedSpotIds": [
    "7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e01"
  ],
  "isPeriodRestricted": true,
  "allowedPeriods": [
    {
      "startsOn": "2027-05-15",
      "endsOn": "2027-09-20"
    }
  ],
  "surchargeType": "disable",
  "surchargeValue": 0,
  "isBlocked": false,
  "onlineBookingBlock": "three_hours_before",
  "requiresManualConfirmation": false,
  "allowsSameDayBooking": true,
  "allowsHalfDay": true,
  "morningFrom": "08:00:00",
  "morningTo": "13:00:00",
  "afternoonFrom": "13:30:00",
  "afternoonTo": "19:00:00",
  "afternoonConversionTime": "12:30:00",
  "allowsSeasonal": false,
  "allowsSharing": false,
  "maxSpotsPerBooking": 4,
  "bookingHorizonDays": 180,
  "scope": "all",
  "maxBookingsPerDay": null,
  "paymentMethods": [
    "pay_now",
    "pay_at_property"
  ],
  "stayLimits": [
    {
      "id": "3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601",
      "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "startsOn": "2027-08-01",
      "endsOn": "2027-08-31",
      "minDays": 3,
      "maxDays": 14
    }
  ],
  "legend": [
    {
      "id": "8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01",
      "label": "Ombrellone libero",
      "iconId": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01",
      "iconUrl": "/assets/images/MapConfiguration_Umbrella1.svg"
    }
  ],
  "goodToKnow": null,
  "usefulInfo": "<p>Il parcheggio è gratuito per i clienti.</p>",
  "version": "91d2e0c4"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `isSuspendedByPlatform` | boolean | `false` |
| `slug` | string \| null (sola lettura) | `lido-demo` |
| `isMapPick` | boolean | `true` |
| `isLocationRestricted` | boolean | `true` |
| `allowedSpotIds` | string[] (UUID) | `["7d1e2f30-4a5b-4c6d-8e9f-0a1b2c3d4e01"]` |
| `isPeriodRestricted` | boolean | `true` |
| `allowedPeriods[]` | OnlineBookingPeriod[] (array di oggetti, al massimo 50) | `[{"startsOn": "2027-05-15", "endsOn": "2027-09-20"}]` |
| `allowedPeriods[].startsOn` | string (giorno AAAA-MM-GG) | `2027-05-15` |
| `allowedPeriods[].endsOn` | string (giorno AAAA-MM-GG) | `2027-09-20` |
| `surchargeType` | string (enum SupplementType) | `disable` |
| `surchargeValue` | number (decimale) | `0` |
| `isBlocked` | boolean | `false` |
| `onlineBookingBlock` | string (enum OnlineBookingBlock) | `three_hours_before` |
| `requiresManualConfirmation` | boolean | `false` |
| `allowsSameDayBooking` | boolean | `true` |
| `allowsHalfDay` | boolean | `true` |
| `morningFrom` | string (HH:mm:ss in lettura, HH:mm in salvataggio) \| null | `08:00:00` |
| `morningTo` | string (come morningFrom) \| null | `13:00:00` |
| `afternoonFrom` | string (come morningFrom) \| null | `13:30:00` |
| `afternoonTo` | string (come morningFrom) \| null | `19:00:00` |
| `afternoonConversionTime` | string (come morningFrom) \| null | `12:30:00` |
| `allowsSeasonal` | boolean | `false` |
| `allowsSharing` | boolean | `false` |
| `maxSpotsPerBooking` | number (intero da 1) \| null | `4` |
| `bookingHorizonDays` | number (intero 0-730) \| null | `180` |
| `scope` | string (enum OnlineBookingAudience) | `all` |
| `maxBookingsPerDay` | number (intero da 1) \| null | `null` |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) | `["pay_now", "pay_at_property"]` |
| `stayLimits[]` | BookingLimitRule[] (array di oggetti) | `[{"id": "3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601", "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "startsOn": "2027-08-01", "endsOn": "2027-08-31", "minDays": 3, "maxDays": 14}]` |
| `stayLimits[].id` | string (UUID) \| null | `3f6a1b20-7c8d-4e9f-a0b1-c2d3e4f5a601` |
| `stayLimits[].sectorId` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `stayLimits[].startsOn` | string (giorno AAAA-MM-GG) | `2027-08-01` |
| `stayLimits[].endsOn` | string (giorno AAAA-MM-GG) | `2027-08-31` |
| `stayLimits[].minDays` | number (intero 1-366) \| null | `3` |
| `stayLimits[].maxDays` | number (intero 1-366) \| null | `14` |
| `legend[]` | LegendItem[] (array di oggetti, al massimo 30) | `[{"id": "8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01", "label": "Ombrellone libero", "iconId": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01", "iconUrl": "/assets/images/MapConfiguration_Umbrella1.svg"}]` |
| `legend[].id` | string (UUID) \| null | `8b2c4d60-1e2f-4a3b-9c4d-5e6f7a8b9c01` |
| `legend[].label` | string (al massimo 100 caratteri) | `Ombrellone libero` |
| `legend[].iconId` | string (UUID) \| null | `2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01` |
| `legend[].iconUrl` | string (URL) \| null | `/assets/images/MapConfiguration_Umbrella1.svg` |
| `goodToKnow` | string (HTML, al massimo 10.000 caratteri) \| null | `null` |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null | `<p>Il parcheggio è gratuito per i clienti.</p>` |
| `version` | string | `91d2e0c4` |

### GET `/api/catalog/map/icon-catalog`

Catalogo delle icone della mappa.

#### Payload

Nessun corpo né parametri.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01",
    "category": "umbrella",
    "state": "free",
    "name": "Umbrella1",
    "url": "/assets/images/MapConfiguration_Umbrella1.svg",
    "isDefault": true
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d01` |
| `category` | string (enum MapIconCategory) | `umbrella` |
| `state` | string | `free` |
| `name` | string | `Umbrella1` |
| `url` | string (URL) \| null | `/assets/images/MapConfiguration_Umbrella1.svg` |
| `isDefault` | boolean | `true` |

### GET `/api/catalog/online-settings/services`

Prenotazioni online: opzioni dei servizi.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "isEnabled": true,
  "surchargeType": "percentage",
  "surchargeValue": 10,
  "requiresManualConfirmation": false,
  "sectionTitle": "<p>Prenota i tuoi servizi.</p>",
  "usefulInfo": "<p>Il <strong>parcheggio</strong> è gratuito per i clienti.</p>",
  "paymentMethods": [
    "pay_now",
    "pay_at_property",
    "pay_at_property_prepaid"
  ],
  "version": "0fb5c88e"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `surchargeType` | string (enum SupplementType) | `percentage` |
| `surchargeValue` | number (decimale) | `10` |
| `requiresManualConfirmation` | boolean | `false` |
| `sectionTitle` | string (HTML, al massimo 2.000 caratteri) \| null | `<p>Prenota i tuoi servizi.</p>` |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null | `<p>Il <strong>parcheggio</strong> è gratuito per i clienti.</p>` |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) | `["pay_now", "pay_at_property", "pay_at_property_prepaid"]` |
| `version` | string | `0fb5c88e` |

### PUT `/api/catalog/online-settings/services`

Prenotazioni online: salvataggio delle opzioni dei servizi.

#### Payload

```json
{
  "isEnabled": true,
  "surchargeType": "percentage",
  "surchargeValue": 10,
  "requiresManualConfirmation": false,
  "sectionTitle": "<p>Prenota i tuoi servizi.</p>",
  "usefulInfo": "<p>Il <strong>parcheggio</strong> è gratuito per i clienti.</p>",
  "paymentMethods": [
    "pay_now",
    "pay_at_property",
    "pay_at_property_prepaid"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `surchargeType` | string (enum SupplementType) | `percentage` |
| `surchargeValue` | number (decimale) | `10` |
| `requiresManualConfirmation` | boolean | `false` |
| `sectionTitle` | string (HTML, al massimo 2.000 caratteri) \| null | `<p>Prenota i tuoi servizi.</p>` |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null | `<p>Il <strong>parcheggio</strong> è gratuito per i clienti.</p>` |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) | `["pay_now", "pay_at_property", "pay_at_property_prepaid"]` |

#### Response

Stato: 200 OK (le opzioni salvate).

```json
{
  "isEnabled": true,
  "surchargeType": "percentage",
  "surchargeValue": 10,
  "requiresManualConfirmation": false,
  "sectionTitle": "<p>Prenota i tuoi servizi.</p>",
  "usefulInfo": "<p>Il <strong>parcheggio</strong> è gratuito per i clienti.</p>",
  "paymentMethods": [
    "pay_now",
    "pay_at_property",
    "pay_at_property_prepaid"
  ],
  "version": "6b0c41e7"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `isEnabled` | boolean | `true` |
| `surchargeType` | string (enum SupplementType) | `percentage` |
| `surchargeValue` | number (decimale) | `10` |
| `requiresManualConfirmation` | boolean | `false` |
| `sectionTitle` | string (HTML, al massimo 2.000 caratteri) \| null | `<p>Prenota i tuoi servizi.</p>` |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null | `<p>Il <strong>parcheggio</strong> è gratuito per i clienti.</p>` |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) | `["pay_now", "pay_at_property", "pay_at_property_prepaid"]` |
| `version` | string | `6b0c41e7` |

### GET `/api/catalog/map/settings`

Configura mappa: impostazioni.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "rows": 6,
  "columns": 16,
  "tiltDegrees": 8,
  "backgroundColor": "#F0D8CC",
  "background": {
    "iconId": null,
    "name": "BackgroundBeach",
    "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png",
    "isCustom": false
  },
  "icons": {
    "umbrella": {
      "free": {
        "iconId": null,
        "name": "Umbrella1",
        "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg",
        "isDefault": false
      },
      "occupied": {
        "iconId": null,
        "name": "MixedSpot1",
        "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg",
        "isDefault": false
      }
    },
    "customArticles": [
      {
        "variant": 1,
        "icons": {
          "free": {
            "iconId": null,
            "name": "MixedSpot2",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg",
            "isDefault": false
          },
          "occupied": {
            "iconId": null,
            "name": "MixedSpot3",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg",
            "isDefault": false
          }
        }
      },
      {
        "variant": 2,
        "icons": {
          "free": {
            "iconId": null,
            "name": "MixedSpot8",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg",
            "isDefault": false
          },
          "occupied": {
            "iconId": null,
            "name": null,
            "url": null,
            "isDefault": true
          }
        }
      }
    ]
  },
  "resetDeletesBookings": false,
  "backgroundVersion": "953d1375",
  "configurationVersion": "74bc5be3"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `rows` | number (intero) | `6` |
| `columns` | number (intero) | `16` |
| `tiltDegrees` | number (intero) | `8` |
| `backgroundColor` | string (#RRGGBB) \| null | `#F0D8CC` |
| `background` | MapBackground \| null | `{"iconId": null, "name": "BackgroundBeach", "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png", "isCustom": false}` |
| `background.iconId` | string (UUID) \| null | `null` |
| `background.name` | string \| null | `BackgroundBeach` |
| `background.url` | string (URL) \| null | `https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png` |
| `background.isCustom` | boolean | `false` |
| `icons` | MapIcons | `{"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}` |
| `icons.umbrella` | MapIconPair | `{"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}` |
| `icons.umbrella.free` | MapIcon | `{"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}` |
| `icons.umbrella.free.iconId` | string (UUID) \| null | `null` |
| `icons.umbrella.free.name` | string \| null | `Umbrella1` |
| `icons.umbrella.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/Umbrella1.svg` |
| `icons.umbrella.free.isDefault` | boolean | `false` |
| `icons.umbrella.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}` |
| `icons.umbrella.occupied.iconId` | string (UUID) \| null | `null` |
| `icons.umbrella.occupied.name` | string \| null | `MixedSpot1` |
| `icons.umbrella.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot1.svg` |
| `icons.umbrella.occupied.isDefault` | boolean | `false` |
| `icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) | `[{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]` |
| `icons.customArticles[].variant` | number (intero) | `1` |
| `icons.customArticles[].icons` | MapIconPair | `{"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}` |
| `icons.customArticles[].icons.free` | MapIcon | `{"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}` |
| `icons.customArticles[].icons.free.iconId` | string (UUID) \| null | `null` |
| `icons.customArticles[].icons.free.name` | string \| null | `MixedSpot2` |
| `icons.customArticles[].icons.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot2.svg` |
| `icons.customArticles[].icons.free.isDefault` | boolean | `false` |
| `icons.customArticles[].icons.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}` |
| `icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null | `null` |
| `icons.customArticles[].icons.occupied.name` | string \| null | `MixedSpot3` |
| `icons.customArticles[].icons.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot3.svg` |
| `icons.customArticles[].icons.occupied.isDefault` | boolean | `false` |
| `resetDeletesBookings` | boolean | `false` |
| `backgroundVersion` | string | `953d1375` |
| `configurationVersion` | string | `74bc5be3` |

### PUT `/api/catalog/map/update-background`

Configura mappa: salvataggio dello sfondo.

#### Payload

```json
{
  "backgroundName": "BackgroundBoardwalk"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `backgroundName` | string | `BackgroundBoardwalk` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### PUT `/api/catalog/map/update-configuration`

Configura mappa: salvataggio del reticolo.

#### Payload

```json
{
  "rowQuantity": 6,
  "maxRowItemQuantity": 16,
  "tiltDegrees": 8,
  "umbrellaIcons": {
    "freeIcon": "Umbrella1",
    "occupiedIcon": "MixedSpot1"
  },
  "customArticleIcons": [
    {
      "variant": 1,
      "freeIcon": "MixedSpot2",
      "occupiedIcon": "MixedSpot3"
    },
    {
      "variant": 2,
      "freeIcon": "MixedSpot8",
      "occupiedIcon": null
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `rowQuantity` | number (intero) | `6` |
| `maxRowItemQuantity` | number (intero) | `16` |
| `tiltDegrees` | number (intero) | `8` |
| `umbrellaIcons` | MapElementIcons | `{"freeIcon": "Umbrella1", "occupiedIcon": "MixedSpot1"}` |
| `umbrellaIcons.freeIcon` | string \| null | `Umbrella1` |
| `umbrellaIcons.occupiedIcon` | string \| null | `MixedSpot1` |
| `customArticleIcons[]` | MapArticleIcons[] (array di oggetti) | `[{"variant": 1, "freeIcon": "MixedSpot2", "occupiedIcon": "MixedSpot3"}, {"variant": 2, "freeIcon": "MixedSpot8", "occupiedIcon": null}]` |
| `customArticleIcons[].variant` | number (intero) | `1` |
| `customArticleIcons[].freeIcon` | string \| null | `MixedSpot2` |
| `customArticleIcons[].occupiedIcon` | string \| null | `MixedSpot3` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/map/background`

Configura mappa: caricamento dello sfondo personalizzato.

#### Payload

```json
{
  "file": "sfondo-lido-azzurro.png (image/png, 1,8 MB)"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `file` | file (multipart/form-data) | `sfondo-lido-azzurro.png (image/png, 1,8 MB)` |

#### Response

Stato: 200 OK.

```json
{
  "rows": 6,
  "columns": 16,
  "tiltDegrees": 8,
  "backgroundColor": "#F0D8CC",
  "background": {
    "iconId": null,
    "name": null,
    "url": "https://cdn.summerbooking.it/backgrounds/sfondo-lido-azzurro.png",
    "isCustom": true
  },
  "icons": {
    "umbrella": {
      "free": {
        "iconId": null,
        "name": "Umbrella1",
        "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg",
        "isDefault": false
      },
      "occupied": {
        "iconId": null,
        "name": "MixedSpot1",
        "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg",
        "isDefault": false
      }
    },
    "customArticles": [
      {
        "variant": 1,
        "icons": {
          "free": {
            "iconId": null,
            "name": "MixedSpot2",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg",
            "isDefault": false
          },
          "occupied": {
            "iconId": null,
            "name": "MixedSpot3",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg",
            "isDefault": false
          }
        }
      },
      {
        "variant": 2,
        "icons": {
          "free": {
            "iconId": null,
            "name": "MixedSpot8",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg",
            "isDefault": false
          },
          "occupied": {
            "iconId": null,
            "name": null,
            "url": null,
            "isDefault": true
          }
        }
      }
    ]
  },
  "resetDeletesBookings": false,
  "backgroundVersion": "b0a7f6ba",
  "configurationVersion": "74bc5be3"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `rows` | number (intero) | `6` |
| `columns` | number (intero) | `16` |
| `tiltDegrees` | number (intero) | `8` |
| `backgroundColor` | string (#RRGGBB) \| null | `#F0D8CC` |
| `background` | MapBackground \| null | `{"iconId": null, "name": null, "url": "https://cdn.summerbooking.it/backgrounds/sfondo-lido-azzurro.png", "isCustom": true}` |
| `background.iconId` | string (UUID) \| null | `null` |
| `background.name` | string \| null | `null` |
| `background.url` | string (URL) \| null | `https://cdn.summerbooking.it/backgrounds/sfondo-lido-azzurro.png` |
| `background.isCustom` | boolean | `true` |
| `icons` | MapIcons | `{"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}` |
| `icons.umbrella` | MapIconPair | `{"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}` |
| `icons.umbrella.free` | MapIcon | `{"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}` |
| `icons.umbrella.free.iconId` | string (UUID) \| null | `null` |
| `icons.umbrella.free.name` | string \| null | `Umbrella1` |
| `icons.umbrella.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/Umbrella1.svg` |
| `icons.umbrella.free.isDefault` | boolean | `false` |
| `icons.umbrella.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}` |
| `icons.umbrella.occupied.iconId` | string (UUID) \| null | `null` |
| `icons.umbrella.occupied.name` | string \| null | `MixedSpot1` |
| `icons.umbrella.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot1.svg` |
| `icons.umbrella.occupied.isDefault` | boolean | `false` |
| `icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) | `[{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]` |
| `icons.customArticles[].variant` | number (intero) | `1` |
| `icons.customArticles[].icons` | MapIconPair | `{"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}` |
| `icons.customArticles[].icons.free` | MapIcon | `{"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}` |
| `icons.customArticles[].icons.free.iconId` | string (UUID) \| null | `null` |
| `icons.customArticles[].icons.free.name` | string \| null | `MixedSpot2` |
| `icons.customArticles[].icons.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot2.svg` |
| `icons.customArticles[].icons.free.isDefault` | boolean | `false` |
| `icons.customArticles[].icons.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}` |
| `icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null | `null` |
| `icons.customArticles[].icons.occupied.name` | string \| null | `MixedSpot3` |
| `icons.customArticles[].icons.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot3.svg` |
| `icons.customArticles[].icons.occupied.isDefault` | boolean | `false` |
| `resetDeletesBookings` | boolean | `false` |
| `backgroundVersion` | string | `b0a7f6ba` |
| `configurationVersion` | string | `74bc5be3` |

### DELETE `/api/catalog/map/background`

Configura mappa: eliminazione dello sfondo personalizzato.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "rows": 6,
  "columns": 16,
  "tiltDegrees": 8,
  "backgroundColor": "#F0D8CC",
  "background": null,
  "icons": {
    "umbrella": {
      "free": {
        "iconId": null,
        "name": "Umbrella1",
        "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg",
        "isDefault": false
      },
      "occupied": {
        "iconId": null,
        "name": "MixedSpot1",
        "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg",
        "isDefault": false
      }
    },
    "customArticles": [
      {
        "variant": 1,
        "icons": {
          "free": {
            "iconId": null,
            "name": "MixedSpot2",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg",
            "isDefault": false
          },
          "occupied": {
            "iconId": null,
            "name": "MixedSpot3",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg",
            "isDefault": false
          }
        }
      },
      {
        "variant": 2,
        "icons": {
          "free": {
            "iconId": null,
            "name": "MixedSpot8",
            "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg",
            "isDefault": false
          },
          "occupied": {
            "iconId": null,
            "name": null,
            "url": null,
            "isDefault": true
          }
        }
      }
    ]
  },
  "resetDeletesBookings": false,
  "backgroundVersion": "3828b8cd",
  "configurationVersion": "74bc5be3"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `rows` | number (intero) | `6` |
| `columns` | number (intero) | `16` |
| `tiltDegrees` | number (intero) | `8` |
| `backgroundColor` | string (#RRGGBB) \| null | `#F0D8CC` |
| `background` | MapBackground \| null | `null` |
| `icons` | MapIcons | `{"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}` |
| `icons.umbrella` | MapIconPair | `{"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}` |
| `icons.umbrella.free` | MapIcon | `{"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}` |
| `icons.umbrella.free.iconId` | string (UUID) \| null | `null` |
| `icons.umbrella.free.name` | string \| null | `Umbrella1` |
| `icons.umbrella.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/Umbrella1.svg` |
| `icons.umbrella.free.isDefault` | boolean | `false` |
| `icons.umbrella.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}` |
| `icons.umbrella.occupied.iconId` | string (UUID) \| null | `null` |
| `icons.umbrella.occupied.name` | string \| null | `MixedSpot1` |
| `icons.umbrella.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot1.svg` |
| `icons.umbrella.occupied.isDefault` | boolean | `false` |
| `icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) | `[{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]` |
| `icons.customArticles[].variant` | number (intero) | `1` |
| `icons.customArticles[].icons` | MapIconPair | `{"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}` |
| `icons.customArticles[].icons.free` | MapIcon | `{"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}` |
| `icons.customArticles[].icons.free.iconId` | string (UUID) \| null | `null` |
| `icons.customArticles[].icons.free.name` | string \| null | `MixedSpot2` |
| `icons.customArticles[].icons.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot2.svg` |
| `icons.customArticles[].icons.free.isDefault` | boolean | `false` |
| `icons.customArticles[].icons.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}` |
| `icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null | `null` |
| `icons.customArticles[].icons.occupied.name` | string \| null | `MixedSpot3` |
| `icons.customArticles[].icons.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot3.svg` |
| `icons.customArticles[].icons.occupied.isDefault` | boolean | `false` |
| `resetDeletesBookings` | boolean | `false` |
| `backgroundVersion` | string | `3828b8cd` |
| `configurationVersion` | string | `74bc5be3` |

### POST `/api/catalog/map/reset`

Configura mappa: reimpostazione della mappa.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "settings": {
    "rows": 0,
    "columns": 0,
    "tiltDegrees": 8,
    "backgroundColor": "#F0D8CC",
    "background": {
      "iconId": null,
      "name": "BackgroundBeach",
      "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png",
      "isCustom": false
    },
    "icons": {
      "umbrella": {
        "free": {
          "iconId": null,
          "name": "Umbrella1",
          "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg",
          "isDefault": false
        },
        "occupied": {
          "iconId": null,
          "name": "MixedSpot1",
          "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg",
          "isDefault": false
        }
      },
      "customArticles": [
        {
          "variant": 1,
          "icons": {
            "free": {
              "iconId": null,
              "name": "MixedSpot2",
              "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg",
              "isDefault": false
            },
            "occupied": {
              "iconId": null,
              "name": "MixedSpot3",
              "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg",
              "isDefault": false
            }
          }
        },
        {
          "variant": 2,
          "icons": {
            "free": {
              "iconId": null,
              "name": "MixedSpot8",
              "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg",
              "isDefault": false
            },
            "occupied": {
              "iconId": null,
              "name": null,
              "url": null,
              "isDefault": true
            }
          }
        }
      ]
    },
    "resetDeletesBookings": false,
    "backgroundVersion": "953d1375",
    "configurationVersion": "76b811ec"
  },
  "spots": [],
  "sectors": [
    {
      "id": "3f6b2a1c-8d4e-4c7a-9b5f-2e1d0c9a8b71",
      "name": "Fila A",
      "sortOrder": 1
    }
  ],
  "beachElements": []
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `settings` | MapSettings | `{"rows": 0, "columns": 0, "tiltDegrees": 8, "backgroundColor": "#F0D8CC", "background": {"iconId": null, "name": "BackgroundBeach", "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png", "isCustom": false}, "icons": {"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}, "resetDeletesBookings": false, "backgroundVersion": "953d1375", "configurationVersion": "76b811ec"}` |
| `settings.rows` | number (intero) | `0` |
| `settings.columns` | number (intero) | `0` |
| `settings.tiltDegrees` | number (intero) | `8` |
| `settings.backgroundColor` | string (#RRGGBB) \| null | `#F0D8CC` |
| `settings.background` | MapBackground \| null | `{"iconId": null, "name": "BackgroundBeach", "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png", "isCustom": false}` |
| `settings.background.iconId` | string (UUID) \| null | `null` |
| `settings.background.name` | string \| null | `BackgroundBeach` |
| `settings.background.url` | string (URL) \| null | `https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png` |
| `settings.background.isCustom` | boolean | `false` |
| `settings.icons` | MapIcons | `{"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}` |
| `settings.icons.umbrella` | MapIconPair | `{"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}` |
| `settings.icons.umbrella.free` | MapIcon | `{"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}` |
| `settings.icons.umbrella.free.iconId` | string (UUID) \| null | `null` |
| `settings.icons.umbrella.free.name` | string \| null | `Umbrella1` |
| `settings.icons.umbrella.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/Umbrella1.svg` |
| `settings.icons.umbrella.free.isDefault` | boolean | `false` |
| `settings.icons.umbrella.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}` |
| `settings.icons.umbrella.occupied.iconId` | string (UUID) \| null | `null` |
| `settings.icons.umbrella.occupied.name` | string \| null | `MixedSpot1` |
| `settings.icons.umbrella.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot1.svg` |
| `settings.icons.umbrella.occupied.isDefault` | boolean | `false` |
| `settings.icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) | `[{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]` |
| `settings.icons.customArticles[].variant` | number (intero) | `1` |
| `settings.icons.customArticles[].icons` | MapIconPair | `{"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}` |
| `settings.icons.customArticles[].icons.free` | MapIcon | `{"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}` |
| `settings.icons.customArticles[].icons.free.iconId` | string (UUID) \| null | `null` |
| `settings.icons.customArticles[].icons.free.name` | string \| null | `MixedSpot2` |
| `settings.icons.customArticles[].icons.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot2.svg` |
| `settings.icons.customArticles[].icons.free.isDefault` | boolean | `false` |
| `settings.icons.customArticles[].icons.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}` |
| `settings.icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null | `null` |
| `settings.icons.customArticles[].icons.occupied.name` | string \| null | `MixedSpot3` |
| `settings.icons.customArticles[].icons.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot3.svg` |
| `settings.icons.customArticles[].icons.occupied.isDefault` | boolean | `false` |
| `settings.resetDeletesBookings` | boolean | `false` |
| `settings.backgroundVersion` | string | `953d1375` |
| `settings.configurationVersion` | string | `76b811ec` |
| `spots[]` | MapSpot[] (array di oggetti) | `[]` |
| `sectors` | array di oggetti | `[{"id": "3f6b2a1c-8d4e-4c7a-9b5f-2e1d0c9a8b71", "name": "Fila A", "sortOrder": 1}]` |
| `beachElements[]` | MapBeachElement[] (array di oggetti) | `[]` |

### GET `/api/catalog/map`

Configurazione: mappa.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "settings": {
    "rows": 6,
    "columns": 16,
    "tiltDegrees": 8,
    "backgroundColor": "#F0D8CC",
    "background": {
      "iconId": null,
      "name": "BackgroundBeach",
      "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png",
      "isCustom": false
    },
    "icons": {
      "umbrella": {
        "free": {
          "iconId": null,
          "name": "Umbrella1",
          "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg",
          "isDefault": false
        },
        "occupied": {
          "iconId": null,
          "name": "MixedSpot1",
          "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg",
          "isDefault": false
        }
      },
      "customArticles": [
        {
          "variant": 1,
          "icons": {
            "free": {
              "iconId": null,
              "name": "MixedSpot2",
              "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg",
              "isDefault": false
            },
            "occupied": {
              "iconId": null,
              "name": "MixedSpot3",
              "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg",
              "isDefault": false
            }
          }
        },
        {
          "variant": 2,
          "icons": {
            "free": {
              "iconId": null,
              "name": "MixedSpot8",
              "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg",
              "isDefault": false
            },
            "occupied": {
              "iconId": null,
              "name": null,
              "url": null,
              "isDefault": true
            }
          }
        }
      ]
    },
    "resetDeletesBookings": false,
    "backgroundVersion": "953d1375",
    "configurationVersion": "74bc5be3"
  },
  "spots": [
    {
      "id": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
      "row": 2,
      "column": 3,
      "rowSpan": 1,
      "columnSpan": 1,
      "spotType": "umbrella",
      "label": "A1",
      "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "isArea": false,
      "areaSeatCount": null,
      "isAgreementOnly": false,
      "rotationDegrees": 0,
      "offsetX": 0,
      "offsetY": 0,
      "beachElementId": null,
      "version": "5f0c2a9e"
    }
  ],
  "sectors": [
    {
      "id": "3f6b2a1c-8d4e-4c7a-9b5f-2e1d0c9a8b71",
      "name": "Fila A",
      "sortOrder": 1
    }
  ],
  "beachElements": []
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `settings` | MapSettings | `{"rows": 6, "columns": 16, "tiltDegrees": 8, "backgroundColor": "#F0D8CC", "background": {"iconId": null, "name": "BackgroundBeach", "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png", "isCustom": false}, "icons": {"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}, "resetDeletesBookings": false, "backgroundVersion": "953d1375", "configurationVersion": "74bc5be3"}` |
| `settings.rows` | number (intero) | `6` |
| `settings.columns` | number (intero) | `16` |
| `settings.tiltDegrees` | number (intero) | `8` |
| `settings.backgroundColor` | string (#RRGGBB) \| null | `#F0D8CC` |
| `settings.background` | MapBackground \| null | `{"iconId": null, "name": "BackgroundBeach", "url": "https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png", "isCustom": false}` |
| `settings.background.iconId` | string (UUID) \| null | `null` |
| `settings.background.name` | string \| null | `BackgroundBeach` |
| `settings.background.url` | string (URL) \| null | `https://cdn.summerbooking.it/backgrounds/BackgroundBeach.png` |
| `settings.background.isCustom` | boolean | `false` |
| `settings.icons` | MapIcons | `{"umbrella": {"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}, "customArticles": [{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]}` |
| `settings.icons.umbrella` | MapIconPair | `{"free": {"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}}` |
| `settings.icons.umbrella.free` | MapIcon | `{"iconId": null, "name": "Umbrella1", "url": "https://cdn.summerbooking.it/icons/Umbrella1.svg", "isDefault": false}` |
| `settings.icons.umbrella.free.iconId` | string (UUID) \| null | `null` |
| `settings.icons.umbrella.free.name` | string \| null | `Umbrella1` |
| `settings.icons.umbrella.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/Umbrella1.svg` |
| `settings.icons.umbrella.free.isDefault` | boolean | `false` |
| `settings.icons.umbrella.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot1", "url": "https://cdn.summerbooking.it/icons/MixedSpot1.svg", "isDefault": false}` |
| `settings.icons.umbrella.occupied.iconId` | string (UUID) \| null | `null` |
| `settings.icons.umbrella.occupied.name` | string \| null | `MixedSpot1` |
| `settings.icons.umbrella.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot1.svg` |
| `settings.icons.umbrella.occupied.isDefault` | boolean | `false` |
| `settings.icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) | `[{"variant": 1, "icons": {"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}}, {"variant": 2, "icons": {"free": {"iconId": null, "name": "MixedSpot8", "url": "https://cdn.summerbooking.it/icons/MixedSpot8.svg", "isDefault": false}, "occupied": {"iconId": null, "name": null, "url": null, "isDefault": true}}}]` |
| `settings.icons.customArticles[].variant` | number (intero) | `1` |
| `settings.icons.customArticles[].icons` | MapIconPair | `{"free": {"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}, "occupied": {"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}}` |
| `settings.icons.customArticles[].icons.free` | MapIcon | `{"iconId": null, "name": "MixedSpot2", "url": "https://cdn.summerbooking.it/icons/MixedSpot2.svg", "isDefault": false}` |
| `settings.icons.customArticles[].icons.free.iconId` | string (UUID) \| null | `null` |
| `settings.icons.customArticles[].icons.free.name` | string \| null | `MixedSpot2` |
| `settings.icons.customArticles[].icons.free.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot2.svg` |
| `settings.icons.customArticles[].icons.free.isDefault` | boolean | `false` |
| `settings.icons.customArticles[].icons.occupied` | MapIcon | `{"iconId": null, "name": "MixedSpot3", "url": "https://cdn.summerbooking.it/icons/MixedSpot3.svg", "isDefault": false}` |
| `settings.icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null | `null` |
| `settings.icons.customArticles[].icons.occupied.name` | string \| null | `MixedSpot3` |
| `settings.icons.customArticles[].icons.occupied.url` | string (URL) \| null | `https://cdn.summerbooking.it/icons/MixedSpot3.svg` |
| `settings.icons.customArticles[].icons.occupied.isDefault` | boolean | `false` |
| `settings.resetDeletesBookings` | boolean | `false` |
| `settings.backgroundVersion` | string | `953d1375` |
| `settings.configurationVersion` | string | `74bc5be3` |
| `spots[]` | MapSpot[] (array di oggetti) | `[{"id": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03", "row": 2, "column": 3, "rowSpan": 1, "columnSpan": 1, "spotType": "umbrella", "label": "A1", "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "isArea": false, "areaSeatCount": null, "isAgreementOnly": false, "rotationDegrees": 0, "offsetX": 0, "offsetY": 0, "beachElementId": null, "version": "5f0c2a9e"}]` |
| `spots[].id` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03` |
| `spots[].row` | number | `2` |
| `spots[].column` | number | `3` |
| `spots[].rowSpan` | number | `1` |
| `spots[].columnSpan` | number | `1` |
| `spots[].spotType` | string | `umbrella` |
| `spots[].label` | string \| null | `A1` |
| `spots[].sectorId` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `spots[].isArea` | boolean | `false` |
| `spots[].areaSeatCount` | number \| null | `null` |
| `spots[].isAgreementOnly` | boolean | `false` |
| `spots[].rotationDegrees` | number | `0` |
| `spots[].offsetX` | number | `0` |
| `spots[].offsetY` | number | `0` |
| `spots[].beachElementId` | string (UUID) \| null | `null` |
| `spots[].version` | string | `5f0c2a9e` |
| `sectors` | array di oggetti | `[{"id": "3f6b2a1c-8d4e-4c7a-9b5f-2e1d0c9a8b71", "name": "Fila A", "sortOrder": 1}]` |
| `beachElements[]` | MapBeachElement[] (array di oggetti) | `[]` |

### GET `/api/catalog/inventory-articles`

Configurazione: articoli della mappa.

#### Payload

Nessun corpo né parametri.

#### Response

Stato: 200 OK.

```json
[
  {
    "code": "umbrella",
    "mapPlaceable": true,
    "isArea": false
  },
  {
    "code": "sunbed_maxi",
    "mapPlaceable": false,
    "isArea": false
  },
  {
    "code": "ticket",
    "mapPlaceable": true,
    "isArea": true
  },
  {
    "code": "sunbed_area",
    "mapPlaceable": true,
    "isArea": true
  },
  {
    "code": "custom_article1",
    "mapPlaceable": true,
    "isArea": false
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `code` | string | `umbrella` |
| `mapPlaceable` | boolean | `true` |
| `isArea` | boolean | `false` |

### POST `/api/catalog/map/spots`

Configurazione: articolo nella casella.

#### Payload

```json
{
  "cells": [
    {
      "row": 2,
      "column": 3
    }
  ],
  "spotType": "umbrella",
  "firstLabel": "A1",
  "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "beachElementId": null,
  "numbering": {
    "vertical": false,
    "leftToRight": true,
    "seaToInland": true
  }
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `cells[]` | MapCell[] (array di oggetti) | `[{"row": 2, "column": 3}]` |
| `cells[].row` | number | `2` |
| `cells[].column` | number | `3` |
| `spotType` | string | `umbrella` |
| `firstLabel` | string \| null | `A1` |
| `sectorId` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `areaSeatCount` | number \| null | `null` |
| `isAgreementOnly` | boolean | `false` |
| `numbering` | MapNumbering (oggetto) | `{"vertical": false, "leftToRight": true, "seaToInland": true}` |
| `numbering.vertical` | boolean | `false` |
| `numbering.leftToRight` | boolean | `true` |
| `numbering.seaToInland` | boolean | `true` |
| `beachElementId` | string (UUID) \| null | `null` |

#### Response

Stato: 201 Created (le postazioni create).

```json
[
  {
    "id": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
    "row": 2,
    "column": 3,
    "rowSpan": 1,
    "columnSpan": 1,
    "spotType": "umbrella",
    "label": "A1",
    "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
    "isArea": false,
    "areaSeatCount": null,
    "isAgreementOnly": false,
    "rotationDegrees": 0,
    "offsetX": 0,
    "offsetY": 0,
    "beachElementId": null,
    "version": "5f0c2a9e"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03` |
| `row` | number | `2` |
| `column` | number | `3` |
| `rowSpan` | number | `1` |
| `columnSpan` | number | `1` |
| `spotType` | string | `umbrella` |
| `label` | string \| null | `A1` |
| `sectorId` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `isArea` | boolean | `false` |
| `areaSeatCount` | number \| null | `null` |
| `isAgreementOnly` | boolean | `false` |
| `rotationDegrees` | number | `0` |
| `offsetX` | number | `0` |
| `offsetY` | number | `0` |
| `beachElementId` | string (UUID) \| null | `null` |
| `version` | string | `5f0c2a9e` |

### PUT `/api/catalog/map/spots/{id}`

Configurazione: modifica di una postazione.

#### Payload

Query facoltativa `force=true`: solo dopo che l'utente ha confermato di abbassare il massimo di un'area sotto i posti
già prenotati (409 `map.area_overbooked`).

```json
{
  "spotType": "tent",
  "label": "A1",
  "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "beachElementId": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `spotType` | string | `tent` |
| `label` | string \| null | `A1` |
| `sectorId` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `areaSeatCount` | number \| null | `null` |
| `isAgreementOnly` | boolean | `false` |
| `beachElementId` | string (UUID) \| null | `null` |

#### Response

Stato: 200 OK (la postazione salvata).

```json
{
  "id": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03",
  "row": 2,
  "column": 3,
  "rowSpan": 1,
  "columnSpan": 1,
  "spotType": "tent",
  "label": "A1",
  "sectorId": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
  "isArea": false,
  "areaSeatCount": null,
  "isAgreementOnly": false,
  "rotationDegrees": 0,
  "offsetX": 0,
  "offsetY": 0,
  "beachElementId": null,
  "version": "5f0c2a9e"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e03` |
| `row` | number | `2` |
| `column` | number | `3` |
| `rowSpan` | number | `1` |
| `columnSpan` | number | `1` |
| `spotType` | string | `tent` |
| `label` | string \| null | `A1` |
| `sectorId` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `isArea` | boolean | `false` |
| `areaSeatCount` | number \| null | `null` |
| `isAgreementOnly` | boolean | `false` |
| `rotationDegrees` | number | `0` |
| `offsetX` | number | `0` |
| `offsetY` | number | `0` |
| `beachElementId` | string (UUID) \| null | `null` |
| `version` | string | `5f0c2a9e` |

### DELETE `/api/catalog/map/spots/{id}`

Configurazione: liberare una casella.

#### Payload

Nessun corpo: l'id della postazione va nel percorso.

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/map/beach-elements`

Configurazione: elementi spiaggia.

#### Payload

Nessun corpo né parametri.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b01",
    "code": "walkway_1",
    "name": "Passerella 1",
    "iconUrl": null
  },
  {
    "id": "3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b02",
    "code": "shower",
    "name": "Doccia",
    "iconUrl": null
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `3b8e5c1a-7d2f-4e9b-a6c0-1f2e3d4c5b01` |
| `code` | string \| null | `walkway_1` |
| `name` | string | `Passerella 1` |
| `iconUrl` | string \| null | `null` |

### POST `/api/catalog/sectors/sectors-list`

Settori e file: elenco.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "fila",
  "filters": [],
  "sortField": "sectorName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `fila` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `sectorName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 3,
  "rows": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "sectorName": "Fila 1",
      "version": "1ababee5"
    },
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02",
      "sectorName": "Fila 2",
      "version": "ba89f270"
    },
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a03",
      "sectorName": "Fila 3",
      "version": "785a83d1"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `3` |
| `rows[]` | SectorItem[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "sectorName": "Fila 1", "version": "1ababee5"}, {"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02", "sectorName": "Fila 2", "version": "ba89f270"}, {"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a03", "sectorName": "Fila 3", "version": "785a83d1"}]` |
| `rows[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `rows[].sectorName` | string \| null | `Fila 1` |
| `rows[].version` | string | `1ababee5` |

### POST `/api/catalog/sectors`

Settori e file: aggiunta.

#### Payload

```json
{
  "name": "Fila 9"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `name` | string | `Fila 9` |

#### Response

Stato: 201 Created (il settore creato).

```json
{
  "id": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a13",
  "name": "Fila 9",
  "sortOrder": 12
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a13` |
| `name` | string | `Fila 9` |
| `sortOrder` | number (intero) | `12` |

### PUT `/api/catalog/sectors/{id}`

Settori e file: modifica.

#### Payload

```json
{
  "name": "Fila 2 lato mare"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `name` | string | `Fila 2 lato mare` |

#### Response

Stato: 200 OK (il settore salvato).

```json
{
  "id": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02",
  "name": "Fila 2 lato mare",
  "sortOrder": 1
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02` |
| `name` | string | `Fila 2 lato mare` |
| `sortOrder` | number (intero) | `1` |

### POST `/api/catalog/sectors/bulk-delete`

Settori e file: eliminazione di settori.

#### Payload

```json
{
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02",
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a03"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idSectors` | string[] (UUID, da 1 a 300) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02", "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a03"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/sectors/bulk-duplicate`

Settori e file: duplicazione.

#### Payload

```json
{
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idSectors` | string[] (UUID, da 1 a 300) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/sectors/sector-combobox`

Settori e file: settori per la tendina.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
    "value": "Fila 1"
  },
  {
    "id": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a02",
    "value": "Fila 2"
  },
  {
    "id": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a09",
    "value": "Settore Est"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `value` | string | `Fila 1` |

### POST `/api/catalog/price-lists/packages-list`

Listino: elenco dei pacchetti.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "ombrellone",
  "filters": [],
  "sortField": "packageName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `ombrellone` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `packageName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
      "packageName": "Ombrellone e 2 lettini"
    },
    {
      "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a02",
      "packageName": "Ombrellone, sdraio e lettino"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | PackageItem[] (array di oggetti) | `[{"idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01", "packageName": "Ombrellone e 2 lettini"}, {"idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a02", "packageName": "Ombrellone, sdraio e lettino"}]` |
| `rows[].idPackage` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `rows[].packageName` | string \| null | `Ombrellone e 2 lettini` |

### POST `/api/catalog/price-lists/delete-package-item`

Listino: eliminazione dei pacchetti.

#### Payload

```json
{
  "idPackages": [
    "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
    "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPackages` | string[] (UUID, da 1 a 300) | `["8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01", "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/price-lists/duplicate-package-item`

Listino: duplicazione dei pacchetti.

#### Payload

```json
{
  "idPackages": [
    "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPackages` | string[] (UUID, da 1 a 300) | `["8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/sectors/sector-area-combobox`

Listino: aree della mappa per la tendina.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a03",
    "value": "Area cabine"
  },
  {
    "id": "9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01",
    "value": "Area lettini"
  },
  {
    "id": "9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a02",
    "value": "Area ombrelloni"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a03` |
| `value` | string | `Area cabine` |

### POST `/api/catalog/price-lists/create-package`

Listino: creazione pacchetto.

#### Payload

```json
{
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "packageName": "Ombrellone e 2 lettini"
    },
    {
      "language": "en",
      "packageName": "Umbrella and 2 sunbeds"
    },
    {
      "language": "fr",
      "packageName": null
    },
    {
      "language": "de",
      "packageName": null
    },
    {
      "language": "es",
      "packageName": null
    },
    {
      "language": "ar",
      "packageName": null
    },
    {
      "language": "zh",
      "packageName": null
    }
  ],
  "maxAdditionalItemQuantity": 2,
  "maxPeopleQuantity": 4,
  "items": [
    {
      "idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9",
      "quantity": 1
    },
    {
      "idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb",
      "quantity": 2
    }
  ],
  "includedServices": "Cassetta di sicurezza e doccia calda",
  "idSectorAreas": [
    "9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01"
  ],
  "isSectorRestricted": true,
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isDefault": false,
  "isDefaultOnline": false,
  "isOnlineEnabled": true,
  "isOnlineOnly": false,
  "reducedSeasonalPrices": [
    {
      "startsOn": "2026-06-01T00:00:00.000Z",
      "endsOn": "2026-06-30T00:00:00.000Z",
      "reducedSeasonalPriceName": "Giugno",
      "sectorPrices": [
        {
          "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
          "seasonalHalfDayPrice": 450,
          "seasonalPrice": 800
        }
      ]
    },
    {
      "startsOn": "2026-09-01T00:00:00.000Z",
      "endsOn": "2026-09-15T00:00:00.000Z",
      "reducedSeasonalPriceName": "Inizio settembre",
      "sectorPrices": [
        {
          "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
          "seasonalHalfDayPrice": 500,
          "seasonalPrice": 900
        }
      ]
    }
  ],
  "sectorPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "seasonalHalfDayPrice": 600,
      "seasonalPrice": 1100
    }
  ],
  "periodPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "idPeriod": 0,
      "halfDayPrice": 15,
      "dailyPrice": 25,
      "weekendPrice": 30,
      "halfDayWeekendPrice": 18,
      "halfDaySevenDaysPrice": 90,
      "sevenDaysPrice": 150,
      "halfDayFourteenDaysPrice": 170,
      "fourteenDaysPrice": 280,
      "halfDayMonthlyPrice": 320,
      "monthlyPrice": 520
    }
  ],
  "vatRate": 22,
  "calculationMethod": "daily_with_weekend",
  "isCumulative": false,
  "monthlySetting": "effective_month_duration",
  "weekendSetting": "saturday_sunday",
  "isPublicHolidaysIncluded": true,
  "publicHolidayDates": [
    "2026-06-02T00:00:00.000Z",
    "2026-08-15T00:00:00.000Z"
  ],
  "isIntermediatePricesIncluded": true,
  "intermediatePrices": [
    {
      "idPeriod": 0,
      "isFirstRow": true,
      "dayQuantity": 2,
      "price": 35
    }
  ],
  "idFirstSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `defaultLanguage` | string | `it` |
| `translations[]` | PackageTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "packageName": "Ombrellone e 2 lettini"}, {"language": "en", "packageName": "Umbrella and 2 sunbeds"}, {"language": "fr", "packageName": null}, {"language": "de", "packageName": null}, {"language": "es", "packageName": null}, {"language": "ar", "packageName": null}, {"language": "zh", "packageName": null}]` |
| `translations[].language` | string | `it` |
| `translations[].packageName` | string \| null | `Ombrellone e 2 lettini` |
| `maxAdditionalItemQuantity` | number (intero) \| null | `2` |
| `maxPeopleQuantity` | number (intero) \| null | `4` |
| `items[]` | PackageItemQuantity[] (array di oggetti) | `[{"idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9", "quantity": 1}, {"idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb", "quantity": 2}]` |
| `items[].idInventoryItem` | string (UUID) | `276a67d2-d0eb-47f5-8223-4804b9a9dcf9` |
| `items[].quantity` | number (intero) | `1` |
| `includedServices` | string \| null | `Cassetta di sicurezza e doccia calda` |
| `idSectorAreas` | string[] (UUID) | `["9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01"]` |
| `isSectorRestricted` | boolean | `true` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isDefault` | boolean | `false` |
| `isDefaultOnline` | boolean | `false` |
| `isOnlineEnabled` | boolean | `true` |
| `isOnlineOnly` | boolean | `false` |
| `reducedSeasonalPrices[]` | PackageReducedSeasonalPrice[] (array di oggetti) | `[{"startsOn": "2026-06-01T00:00:00.000Z", "endsOn": "2026-06-30T00:00:00.000Z", "reducedSeasonalPriceName": "Giugno", "sectorPrices": [{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 450, "seasonalPrice": 800}]}, {"startsOn": "2026-09-01T00:00:00.000Z", "endsOn": "2026-09-15T00:00:00.000Z", "reducedSeasonalPriceName": "Inizio settembre", "sectorPrices": [{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 500, "seasonalPrice": 900}]}]` |
| `reducedSeasonalPrices[].startsOn` | string (ISO 8601, mezzanotte UTC) | `2026-06-01T00:00:00.000Z` |
| `reducedSeasonalPrices[].endsOn` | string (ISO 8601, mezzanotte UTC) | `2026-06-30T00:00:00.000Z` |
| `reducedSeasonalPrices[].reducedSeasonalPriceName` | string | `Giugno` |
| `reducedSeasonalPrices[].sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 450, "seasonalPrice": 800}]` |
| `reducedSeasonalPrices[].sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `reducedSeasonalPrices[].sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `450` |
| `reducedSeasonalPrices[].sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `800` |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 600, "seasonalPrice": 1100}]` |
| `sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `600` |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `1100` |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "idPeriod": 0, "halfDayPrice": 15, "dailyPrice": 25, "weekendPrice": 30, "halfDayWeekendPrice": 18, "halfDaySevenDaysPrice": 90, "sevenDaysPrice": 150, "halfDayFourteenDaysPrice": 170, "fourteenDaysPrice": 280, "halfDayMonthlyPrice": 320, "monthlyPrice": 520}]` |
| `periodPrices[].idSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `periodPrices[].idPeriod` | number (intero) \| null | `0` |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null | `15` |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null | `25` |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null | `30` |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null | `18` |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null | `90` |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null | `150` |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null | `170` |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null | `280` |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null | `320` |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null | `520` |
| `vatRate` | number \| null | `22` |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null | `daily_with_weekend` |
| `isCumulative` | boolean | `false` |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null | `effective_month_duration` |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null | `saturday_sunday` |
| `isPublicHolidaysIncluded` | boolean | `true` |
| `publicHolidayDates` | string[] (date UTC ISO 8601) | `["2026-06-02T00:00:00.000Z", "2026-08-15T00:00:00.000Z"]` |
| `isIntermediatePricesIncluded` | boolean | `true` |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) | `[{"idPeriod": 0, "isFirstRow": true, "dayQuantity": 2, "price": 35}]` |
| `intermediatePrices[].idPeriod` | number (intero) | `0` |
| `intermediatePrices[].isFirstRow` | boolean | `true` |
| `intermediatePrices[].dayQuantity` | number (intero) | `2` |
| `intermediatePrices[].price` | number | `35` |
| `idFirstSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/price-lists/get-package-articles`

Listino: articoli dei pacchetti.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "article": "umbrella",
    "items": [
      {
        "idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9",
        "itemName": "Ombrellone",
        "totalQuantity": 60
      }
    ]
  },
  {
    "article": "sunbed",
    "items": [
      {
        "idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb",
        "itemName": "Lettino",
        "totalQuantity": 120
      }
    ]
  },
  {
    "article": "sunbed_maxi",
    "items": []
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `article` | string (enum InventoryArticle) | `umbrella` |
| `items[]` | PackageArticleItem[] (array di oggetti) | `[{"idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9", "itemName": "Ombrellone", "totalQuantity": 60}]` |
| `items[].idInventoryItem` | string (UUID) | `276a67d2-d0eb-47f5-8223-4804b9a9dcf9` |
| `items[].itemName` | string | `Ombrellone` |
| `items[].totalQuantity` | number (intero) | `60` |

### GET `/api/catalog/price-lists/get-package?idPackage={idPackage}`

Listino: pacchetto da modificare. Dettaglio prenotazione: se un pacchetto prenotato in più periodi separati è cumulativo (`isCumulative`), per il prezzo stimato.

#### Payload

Nessun corpo: è una GET, l'id del pacchetto va nella query string.

```text
/api/catalog/price-lists/get-package?idPackage=8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPackage` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |

#### Response

Stato: 200 OK.

```json
{
  "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "packageName": "Ombrellone e 2 lettini"
    },
    {
      "language": "en",
      "packageName": "Umbrella and 2 sunbeds"
    }
  ],
  "maxAdditionalItemQuantity": 2,
  "maxPeopleQuantity": 4,
  "items": [
    {
      "idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9",
      "quantity": 1
    },
    {
      "idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb",
      "quantity": 2
    }
  ],
  "includedServices": "Cassetta di sicurezza",
  "idSectorAreas": [
    "9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01"
  ],
  "isSectorRestricted": true,
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isDefault": true,
  "isDefaultOnline": false,
  "isOnlineEnabled": true,
  "isOnlineOnly": false,
  "reducedSeasonalPrices": [
    {
      "startsOn": "2026-06-01T00:00:00.000Z",
      "endsOn": "2026-06-30T00:00:00.000Z",
      "reducedSeasonalPriceName": "Giugno",
      "sectorPrices": [
        {
          "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
          "seasonalHalfDayPrice": 450,
          "seasonalPrice": 800
        }
      ]
    },
    {
      "startsOn": "2026-09-01T00:00:00.000Z",
      "endsOn": "2026-09-15T00:00:00.000Z",
      "reducedSeasonalPriceName": "Inizio settembre",
      "sectorPrices": [
        {
          "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
          "seasonalHalfDayPrice": 500,
          "seasonalPrice": 900
        }
      ]
    }
  ],
  "sectorPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "seasonalHalfDayPrice": 600,
      "seasonalPrice": 1100
    }
  ],
  "periodPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "idPeriod": 0,
      "halfDayPrice": 15,
      "dailyPrice": 25,
      "weekendPrice": 30,
      "halfDayWeekendPrice": 18,
      "halfDaySevenDaysPrice": 90,
      "sevenDaysPrice": 150,
      "halfDayFourteenDaysPrice": 170,
      "fourteenDaysPrice": 280,
      "halfDayMonthlyPrice": 320,
      "monthlyPrice": 520
    }
  ],
  "vatRate": 22,
  "calculationMethod": "daily",
  "isCumulative": false,
  "monthlySetting": "effective_month_duration",
  "weekendSetting": "saturday_sunday",
  "isPublicHolidaysIncluded": true,
  "publicHolidayDates": [
    "2026-08-15T00:00:00.000Z"
  ],
  "isIntermediatePricesIncluded": true,
  "intermediatePrices": [
    {
      "idPeriod": 0,
      "isFirstRow": true,
      "dayQuantity": 2,
      "price": 35
    }
  ],
  "version": "57e34fdc"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPackage` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | PackageTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "packageName": "Ombrellone e 2 lettini"}, {"language": "en", "packageName": "Umbrella and 2 sunbeds"}]` |
| `translations[].language` | string | `it` |
| `translations[].packageName` | string \| null | `Ombrellone e 2 lettini` |
| `maxAdditionalItemQuantity` | number (intero) \| null | `2` |
| `maxPeopleQuantity` | number (intero) \| null | `4` |
| `items[]` | PackageItemQuantity[] (array di oggetti) | `[{"idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9", "quantity": 1}, {"idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb", "quantity": 2}]` |
| `items[].idInventoryItem` | string (UUID) | `276a67d2-d0eb-47f5-8223-4804b9a9dcf9` |
| `items[].quantity` | number (intero) | `1` |
| `includedServices` | string \| null | `Cassetta di sicurezza` |
| `idSectorAreas` | string[] (UUID) | `["9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01"]` |
| `isSectorRestricted` | boolean | `true` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isDefault` | boolean | `true` |
| `isDefaultOnline` | boolean | `false` |
| `isOnlineEnabled` | boolean | `true` |
| `isOnlineOnly` | boolean | `false` |
| `reducedSeasonalPrices[]` | PackageReducedSeasonalPrice[] (array di oggetti) | `[{"startsOn": "2026-06-01T00:00:00.000Z", "endsOn": "2026-06-30T00:00:00.000Z", "reducedSeasonalPriceName": "Giugno", "sectorPrices": [{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 450, "seasonalPrice": 800}]}, {"startsOn": "2026-09-01T00:00:00.000Z", "endsOn": "2026-09-15T00:00:00.000Z", "reducedSeasonalPriceName": "Inizio settembre", "sectorPrices": [{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 500, "seasonalPrice": 900}]}]` |
| `reducedSeasonalPrices[].startsOn` | string (ISO 8601, mezzanotte UTC) | `2026-06-01T00:00:00.000Z` |
| `reducedSeasonalPrices[].endsOn` | string (ISO 8601, mezzanotte UTC) | `2026-06-30T00:00:00.000Z` |
| `reducedSeasonalPrices[].reducedSeasonalPriceName` | string | `Giugno` |
| `reducedSeasonalPrices[].sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 450, "seasonalPrice": 800}]` |
| `reducedSeasonalPrices[].sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `reducedSeasonalPrices[].sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `450` |
| `reducedSeasonalPrices[].sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `800` |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 600, "seasonalPrice": 1100}]` |
| `sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `600` |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `1100` |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "idPeriod": 0, "halfDayPrice": 15, "dailyPrice": 25, "weekendPrice": 30, "halfDayWeekendPrice": 18, "halfDaySevenDaysPrice": 90, "sevenDaysPrice": 150, "halfDayFourteenDaysPrice": 170, "fourteenDaysPrice": 280, "halfDayMonthlyPrice": 320, "monthlyPrice": 520}]` |
| `periodPrices[].idSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `periodPrices[].idPeriod` | number (intero) \| null | `0` |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null | `15` |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null | `25` |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null | `30` |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null | `18` |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null | `90` |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null | `150` |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null | `170` |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null | `280` |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null | `320` |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null | `520` |
| `vatRate` | number \| null | `22` |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null | `daily` |
| `isCumulative` | boolean | `false` |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null | `effective_month_duration` |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null | `saturday_sunday` |
| `isPublicHolidaysIncluded` | boolean | `true` |
| `publicHolidayDates` | string[] (date UTC ISO 8601) | `["2026-08-15T00:00:00.000Z"]` |
| `isIntermediatePricesIncluded` | boolean | `true` |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) | `[{"idPeriod": 0, "isFirstRow": true, "dayQuantity": 2, "price": 35}]` |
| `intermediatePrices[].idPeriod` | number (intero) | `0` |
| `intermediatePrices[].isFirstRow` | boolean | `true` |
| `intermediatePrices[].dayQuantity` | number (intero) | `2` |
| `intermediatePrices[].price` | number | `35` |
| `version` | string | `57e34fdc` |

### POST `/api/catalog/price-lists/update-package`

Listino: modifica pacchetto.

#### Payload

```json
{
  "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
  "defaultLanguage": "it",
  "translations": [
    {
      "language": "it",
      "packageName": "Ombrellone e 2 lettini premium"
    },
    {
      "language": "en",
      "packageName": "Umbrella and 2 sunbeds"
    },
    {
      "language": "fr",
      "packageName": null
    },
    {
      "language": "de",
      "packageName": null
    },
    {
      "language": "es",
      "packageName": null
    },
    {
      "language": "ar",
      "packageName": null
    },
    {
      "language": "zh",
      "packageName": null
    }
  ],
  "maxAdditionalItemQuantity": 2,
  "maxPeopleQuantity": 4,
  "items": [
    {
      "idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9",
      "quantity": 1
    },
    {
      "idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb",
      "quantity": 2
    }
  ],
  "includedServices": "Cassetta di sicurezza",
  "idSectorAreas": [
    "9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01"
  ],
  "isSectorRestricted": true,
  "idSectors": [
    "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
  ],
  "isDefault": true,
  "isDefaultOnline": false,
  "isOnlineEnabled": true,
  "isOnlineOnly": false,
  "reducedSeasonalPrices": [
    {
      "startsOn": "2026-06-01T00:00:00.000Z",
      "endsOn": "2026-06-30T00:00:00.000Z",
      "reducedSeasonalPriceName": "Giugno",
      "sectorPrices": [
        {
          "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
          "seasonalHalfDayPrice": 450,
          "seasonalPrice": 800
        }
      ]
    }
  ],
  "sectorPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "seasonalHalfDayPrice": 600,
      "seasonalPrice": 1200
    }
  ],
  "periodPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "idPeriod": 0,
      "halfDayPrice": 15,
      "dailyPrice": 25,
      "weekendPrice": 30,
      "halfDayWeekendPrice": 18,
      "halfDaySevenDaysPrice": 90,
      "sevenDaysPrice": 150,
      "halfDayFourteenDaysPrice": 170,
      "fourteenDaysPrice": 280,
      "halfDayMonthlyPrice": 320,
      "monthlyPrice": 520
    }
  ],
  "vatRate": 22,
  "calculationMethod": "daily",
  "isCumulative": false,
  "monthlySetting": "effective_month_duration",
  "weekendSetting": "saturday_sunday",
  "isPublicHolidaysIncluded": true,
  "publicHolidayDates": [
    "2026-08-15T00:00:00.000Z"
  ],
  "isIntermediatePricesIncluded": true,
  "intermediatePrices": [
    {
      "idPeriod": 0,
      "isFirstRow": true,
      "dayQuantity": 2,
      "price": 35
    }
  ],
  "idFirstSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idPackage` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `defaultLanguage` | string | `it` |
| `translations[]` | PackageTranslation[] (array di oggetti, una per lingua) | `[{"language": "it", "packageName": "Ombrellone e 2 lettini premium"}, {"language": "en", "packageName": "Umbrella and 2 sunbeds"}, {"language": "fr", "packageName": null}, {"language": "de", "packageName": null}, {"language": "es", "packageName": null}, {"language": "ar", "packageName": null}, {"language": "zh", "packageName": null}]` |
| `translations[].language` | string | `it` |
| `translations[].packageName` | string \| null | `Ombrellone e 2 lettini premium` |
| `maxAdditionalItemQuantity` | number (intero) \| null | `2` |
| `maxPeopleQuantity` | number (intero) \| null | `4` |
| `items[]` | PackageItemQuantity[] (array di oggetti) | `[{"idInventoryItem": "276a67d2-d0eb-47f5-8223-4804b9a9dcf9", "quantity": 1}, {"idInventoryItem": "c87770a7-74b6-4dc4-a5ad-e193e136bacb", "quantity": 2}]` |
| `items[].idInventoryItem` | string (UUID) | `276a67d2-d0eb-47f5-8223-4804b9a9dcf9` |
| `items[].quantity` | number (intero) | `1` |
| `includedServices` | string \| null | `Cassetta di sicurezza` |
| `idSectorAreas` | string[] (UUID) | `["9e4b2c71-5d3a-4f8e-b6a1-2c3d4e5f6a01"]` |
| `isSectorRestricted` | boolean | `true` |
| `idSectors` | string[] (UUID) | `["5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"]` |
| `isDefault` | boolean | `true` |
| `isDefaultOnline` | boolean | `false` |
| `isOnlineEnabled` | boolean | `true` |
| `isOnlineOnly` | boolean | `false` |
| `reducedSeasonalPrices[]` | PackageReducedSeasonalPrice[] (array di oggetti) | `[{"startsOn": "2026-06-01T00:00:00.000Z", "endsOn": "2026-06-30T00:00:00.000Z", "reducedSeasonalPriceName": "Giugno", "sectorPrices": [{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 450, "seasonalPrice": 800}]}]` |
| `reducedSeasonalPrices[].startsOn` | string (ISO 8601, mezzanotte UTC) | `2026-06-01T00:00:00.000Z` |
| `reducedSeasonalPrices[].endsOn` | string (ISO 8601, mezzanotte UTC) | `2026-06-30T00:00:00.000Z` |
| `reducedSeasonalPrices[].reducedSeasonalPriceName` | string | `Giugno` |
| `reducedSeasonalPrices[].sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 450, "seasonalPrice": 800}]` |
| `reducedSeasonalPrices[].sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `reducedSeasonalPrices[].sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `450` |
| `reducedSeasonalPrices[].sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `800` |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 600, "seasonalPrice": 1200}]` |
| `sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `600` |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `1200` |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "idPeriod": 0, "halfDayPrice": 15, "dailyPrice": 25, "weekendPrice": 30, "halfDayWeekendPrice": 18, "halfDaySevenDaysPrice": 90, "sevenDaysPrice": 150, "halfDayFourteenDaysPrice": 170, "fourteenDaysPrice": 280, "halfDayMonthlyPrice": 320, "monthlyPrice": 520}]` |
| `periodPrices[].idSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `periodPrices[].idPeriod` | number (intero) \| null | `0` |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null | `15` |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null | `25` |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null | `30` |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null | `18` |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null | `90` |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null | `150` |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null | `170` |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null | `280` |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null | `320` |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null | `520` |
| `vatRate` | number \| null | `22` |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null | `daily` |
| `isCumulative` | boolean | `false` |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null | `effective_month_duration` |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null | `saturday_sunday` |
| `isPublicHolidaysIncluded` | boolean | `true` |
| `publicHolidayDates` | string[] (date UTC ISO 8601) | `["2026-08-15T00:00:00.000Z"]` |
| `isIntermediatePricesIncluded` | boolean | `true` |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) | `[{"idPeriod": 0, "isFirstRow": true, "dayQuantity": 2, "price": 35}]` |
| `intermediatePrices[].idPeriod` | number (intero) | `0` |
| `intermediatePrices[].isFirstRow` | boolean | `true` |
| `intermediatePrices[].dayQuantity` | number (intero) | `2` |
| `intermediatePrices[].price` | number | `35` |
| `idFirstSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/price-lists/additional-services-articles-list`

Listino: elenco degli articoli/servizi aggiuntivi.

#### Payload

```json
{
  "page": 1,
  "pageSize": 10,
  "search": "lettino",
  "filters": [],
  "sortField": "additionalItemName",
  "sortDirection": "ascending"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `page` | number (intero, da 1) | `1` |
| `pageSize` | number (intero) | `10` |
| `search` | string | `lettino` |
| `filters[]` | PageFilter[] (array di oggetti) | `[]` |
| `sortField` | string | `additionalItemName` |
| `sortDirection` | string (enum SortDirection) | `ascending` |

#### Response

Stato: 200 OK.

```json
{
  "total": 2,
  "rows": [
    {
      "idAdditionalItem": "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01",
      "additionalItemName": "Lettino"
    },
    {
      "idAdditionalItem": "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a11",
      "additionalItemName": "Lettino extra famiglia"
    }
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `total` | number (intero) | `2` |
| `rows[]` | AdditionalItem[] (array di oggetti) | `[{"idAdditionalItem": "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01", "additionalItemName": "Lettino"}, {"idAdditionalItem": "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a11", "additionalItemName": "Lettino extra famiglia"}]` |
| `rows[].idAdditionalItem` | string (UUID) | `4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01` |
| `rows[].additionalItemName` | string \| null | `Lettino` |

### POST `/api/catalog/price-lists/delete-additional-services-article-item`

Listino: eliminazione degli articoli/servizi aggiuntivi.

#### Payload

```json
{
  "idAdditionalItems": [
    "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01",
    "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a02"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAdditionalItems` | string[] (UUID, da 1 a 300) | `["4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01", "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a02"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/price-lists/duplicate-additional-services-article-item`

Listino: duplicazione degli articoli/servizi aggiuntivi.

#### Payload

```json
{
  "idAdditionalItems": [
    "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAdditionalItems` | string[] (UUID, da 1 a 300) | `["4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01"]` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/price-lists/package-combobox`

Listino e Dettaglio prenotazione: pacchetti per la tendina. Nel Dettaglio prenotazione è la tendina Pacchetto di ogni postazione (`PriceListService.packageCombobox`), letta all'apertura della pagina: l'`id` scelto va in `spots[].priceListId` di `PUT /api/booking/reservations/{id}`. Se la chiamata fallisce, sotto la tendina compare l'errore e aprendola si rilegge.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
    "value": "Ombrellone e 2 lettini"
  },
  {
    "id": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a02",
    "value": "Ombrellone, sdraio e lettino"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `value` | string | `Ombrellone e 2 lettini` |

### POST `/api/catalog/price-lists/additional-item-combobox`

Dettaglio prenotazione e Nuova prenotazione: gli articoli aggiuntivi da scegliere su una postazione (`PriceListService.additionalItemCombobox`), letti all'apertura della pagina. Ogni riquadro mostra quelli che valgono con il suo pacchetto; quelli con una quantità vanno in `spots[].additionals` di `PUT /api/booking/reservations/{id}`. Permesso `catalog.read`. È chiesta al backend (sezione 31 di `Dettaglio prenotazione - Frontend requests.md`): finché non c'è, con il backend vero si vedono solo gli articoli già nella prenotazione, con l'errore e Riprova.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a02",
    "value": "Lettino",
    "packages": []
  },
  {
    "id": "4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01",
    "value": "Sdraio",
    "packages": [
      {
        "idPackage": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
        "maxQuantity": 2
      }
    ]
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `4b7e9a31-2c5d-4f8e-a1b2-3c4d5e6f7a01` |
| `value` | string | `Sdraio` |
| `packages` | AdditionalPackageLink[] (i pacchetti con cui vale; vuoto = tutti) | `[…]` |
| `packages[].idPackage` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `packages[].maxQuantity` | number (intero) \| null (senza limite) | `2` |

### POST `/api/catalog/quotes`

Dettaglio prenotazione e Nuova prenotazione: il prezzo stimato nel Riepilogo, prima di Salva (`PriceListService.quote`). Parte a ogni modifica che conta per il prezzo, dopo 400 ms, una chiamata per ogni gruppo di postazioni con gli stessi giorni, più una su tutti i giorni per ogni postazione di chi cambia postazione con lo stesso pacchetto; non salva niente. I servizi vanno, tutti, solo nella prima chiamata e solo quando cambiano. Permesso `catalog.read`. Un errore (`pricing.package_not_for_sector`, `pricing.package_online_only`, `pricing.additional_not_linked`, `pricing.price_list_not_found`, …) compare nel Riepilogo; con `pricing.discount_not_valid`, senza permesso o quando il prezzo di Salva non è certo c'è "Il prezzo si vede dopo Salva".

#### Payload

```json
{
  "from": "2027-07-01",
  "to": "2027-07-04",
  "dayPart": "full_day",
  "seasonal": false,
  "spots": [
    {
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
      "agreementPriceListId": null,
      "voucherPriceListId": null,
      "absences": [],
      "manualPrice": null,
      "voucherAdditionals": [],
      "additionals": [
        {
          "priceListId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6b01",
          "quantity": 2,
          "dates": []
        }
      ]
    }
  ],
  "services": [
    {
      "serviceId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
      "quantity": 2,
      "variant": "Crema",
      "date": "2027-07-02",
      "timeSlotId": null
    }
  ],
  "discountCode": "ESTATE10"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `from`, `to` | string (data, AAAA-MM-GG; al massimo 366 giorni) | `2027-07-01` |
| `dayPart` | string (enum DayPart) | `full_day` |
| `seasonal` | boolean | `false` |
| `spots` | QuoteSpotRequest[] (array di oggetti, al massimo 50) | `[…]` |
| `spots[].spotId` | string (UUID) | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02` |
| `spots[].priceListId` | string (UUID) \| null (il pacchetto) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `spots[].agreementPriceListId` | string (UUID) \| null (al posto di `priceListId`) | `null` |
| `spots[].voucherPriceListId` | string (UUID) \| null (il pacchetto del voucher, anche da solo) | `null` |
| `spots[].absences` | string[] (date AAAA-MM-GG, giorni da non pagare) | `[]` |
| `spots[].manualPrice` | number (decimale, €) \| null (senza pacchetto è il prezzo di tutta la postazione) | `null` |
| `spots[].additionals` | ReservationAdditionalInput[] (array di oggetti) | `[…]` |
| `spots[].additionals[].priceListId` | string (UUID) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6b01` |
| `spots[].additionals[].quantity` | number (intero, da 1 a 100) | `2` |
| `spots[].additionals[].dates` | string[] (date AAAA-MM-GG; vuoto = tutti i giorni) | `[]` |
| `spots[].voucherAdditionals[]` | ReservationAdditionalInput[] (array di oggetti, anche vuoto; gli articoli del voucher, con la forma di `additionals`: sezione 33 di `Dettaglio prenotazione - Frontend requests.md`) | `[]` |
| `services` | QuoteServiceRequest[] (array di oggetti, anche vuoto) | `[…]` |
| `services[].serviceId` | string (UUID) | `8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02` |
| `services[].quantity` | number (intero, da 1 a 500) | `2` |
| `services[].variant` | string \| null | `Crema` |
| `services[].date` | string (data, AAAA-MM-GG) | `2027-07-02` |
| `services[].timeSlotId` | string (UUID) \| null | `null` |
| `discountCode` | string \| null (solo nella prima chiamata) | `ESTATE10` |

#### Response

Stato: 200 OK. La risposta ha anche altri campi, che il frontend non legge.

```json
{
  "lines": [
    {
      "kind": "package",
      "refId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "description": "Ombrellone e 2 lettini",
      "quantity": 1,
      "amount": 120.0
    },
    {
      "kind": "additional",
      "refId": "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6b01",
      "spotId": "7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02",
      "description": "Sdraio",
      "quantity": 2,
      "amount": 40.0
    },
    {
      "kind": "service",
      "refId": "8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02",
      "spotId": null,
      "description": "Croissant (Crema)",
      "quantity": 2,
      "amount": 3.2
    }
  ],
  "subtotal": 163.2,
  "discount": {
    "amount": 16.32
  }
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `lines` | QuoteLine[] (array di oggetti) | `[…]` |
| `lines[].kind` | string (enum QuoteLineKind: package, additional, voucher, voucher_additional, service, automatic_price; i servizi nell'ordine della richiesta, poi i prezzi automatici) | `package` |
| `lines[].refId` | string (UUID) \| null (la voce di listino, il servizio o il prezzo automatico) | `8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01` |
| `lines[].spotId` | string (UUID) \| null | `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e02` |
| `lines[].description` | string \| null | `Ombrellone e 2 lettini` |
| `lines[].quantity` | number (intero) | `1` |
| `lines[].amount` | number (decimale, €; negativo per il voucher, che è quello che paga l'hotel: la sua parte del pacchetto e tutti i `voucher_additional`) | `120.0` |
| `subtotal` | number (decimale, €) | `163.2` |
| `discount` | object \| null (senza sconto) | `{…}` |
| `discount.amount` | number (decimale, €) | `16.32` |

### POST `/api/catalog/price-lists/create-additional-services-article-item`

Listino: creazione articolo/servizio aggiuntivo.

#### Payload

```json
{
  "idArticle": "afb531ab-f98b-4ba6-bc0b-fc7d86fa0d62",
  "idPackages": [
    "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01"
  ],
  "isOnlineEnabled": true,
  "isOnlineOnly": false,
  "isMapAssignable": true,
  "sectorPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "seasonalHalfDayPrice": 60,
      "seasonalPrice": 120
    }
  ],
  "periodPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "idPeriod": 0,
      "halfDayPrice": 4,
      "dailyPrice": 7,
      "weekendPrice": 9,
      "halfDayWeekendPrice": 5,
      "halfDaySevenDaysPrice": 25,
      "sevenDaysPrice": 42,
      "halfDayFourteenDaysPrice": 46,
      "fourteenDaysPrice": 80,
      "halfDayMonthlyPrice": 90,
      "monthlyPrice": 150
    }
  ],
  "vatRate": 22,
  "calculationMethod": "daily",
  "isCumulative": false,
  "monthlySetting": "effective_month_duration",
  "weekendSetting": "saturday_sunday",
  "isPublicHolidaysIncluded": true,
  "publicHolidayDates": [
    "2026-08-15T00:00:00.000Z"
  ],
  "isIntermediatePricesIncluded": true,
  "intermediatePrices": [
    {
      "idPeriod": 0,
      "isFirstRow": true,
      "dayQuantity": 2,
      "price": 35
    }
  ],
  "idFirstSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idArticle` | string (UUID) | `afb531ab-f98b-4ba6-bc0b-fc7d86fa0d62` |
| `idPackages` | string[] (UUID) | `["8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01"]` |
| `isOnlineEnabled` | boolean | `true` |
| `isOnlineOnly` | boolean | `false` |
| `isMapAssignable` | boolean | `true` |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 60, "seasonalPrice": 120}]` |
| `sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `60` |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `120` |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "idPeriod": 0, "halfDayPrice": 4, "dailyPrice": 7, "weekendPrice": 9, "halfDayWeekendPrice": 5, "halfDaySevenDaysPrice": 25, "sevenDaysPrice": 42, "halfDayFourteenDaysPrice": 46, "fourteenDaysPrice": 80, "halfDayMonthlyPrice": 90, "monthlyPrice": 150}]` |
| `periodPrices[].idSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `periodPrices[].idPeriod` | number (intero) \| null | `0` |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null | `4` |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null | `7` |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null | `9` |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null | `5` |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null | `25` |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null | `42` |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null | `46` |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null | `80` |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null | `90` |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null | `150` |
| `vatRate` | number \| null | `22` |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null | `daily` |
| `isCumulative` | boolean | `false` |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null | `effective_month_duration` |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null | `saturday_sunday` |
| `isPublicHolidaysIncluded` | boolean | `true` |
| `publicHolidayDates` | string[] (date UTC ISO 8601) | `["2026-08-15T00:00:00.000Z"]` |
| `isIntermediatePricesIncluded` | boolean | `true` |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) | `[{"idPeriod": 0, "isFirstRow": true, "dayQuantity": 2, "price": 35}]` |
| `intermediatePrices[].idPeriod` | number (intero) | `0` |
| `intermediatePrices[].isFirstRow` | boolean | `true` |
| `intermediatePrices[].dayQuantity` | number (intero) | `2` |
| `intermediatePrices[].price` | number | `35` |
| `idFirstSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/catalog/price-lists/get-additional-services-article-item?idAdditionalItem={idAdditionalItem}`

Listino: articolo/servizio aggiuntivo da modificare.

#### Payload

Nessun corpo: è una GET, l'id dell'articolo aggiuntivo va nella query string e lo stabilimento viene dal token.

```text
/api/catalog/price-lists/get-additional-services-article-item?idAdditionalItem=2b7e4c90-1d3a-4f5b-8c6d-7e8f9a0b1c02
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAdditionalItem` | string (UUID) | `2b7e4c90-1d3a-4f5b-8c6d-7e8f9a0b1c02` |

#### Response

Stato: 200 OK.

```json
{
  "idAdditionalItem": "2b7e4c90-1d3a-4f5b-8c6d-7e8f9a0b1c02",
  "idArticle": "afb531ab-f98b-4ba6-bc0b-fc7d86fa0d62",
  "idPackages": [
    "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01"
  ],
  "isOnlineEnabled": true,
  "isOnlineOnly": false,
  "isMapAssignable": true,
  "sectorPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "seasonalHalfDayPrice": 60,
      "seasonalPrice": 120
    }
  ],
  "periodPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "idPeriod": 0,
      "halfDayPrice": 4,
      "dailyPrice": 7,
      "weekendPrice": 9,
      "halfDayWeekendPrice": 5,
      "halfDaySevenDaysPrice": 25,
      "sevenDaysPrice": 42,
      "halfDayFourteenDaysPrice": 46,
      "fourteenDaysPrice": 80,
      "halfDayMonthlyPrice": 90,
      "monthlyPrice": 150
    }
  ],
  "vatRate": 22,
  "calculationMethod": "daily",
  "isCumulative": false,
  "monthlySetting": "effective_month_duration",
  "weekendSetting": "saturday_sunday",
  "isPublicHolidaysIncluded": true,
  "publicHolidayDates": [
    "2026-08-15T00:00:00.000Z"
  ],
  "isIntermediatePricesIncluded": true,
  "intermediatePrices": [
    {
      "idPeriod": 0,
      "isFirstRow": true,
      "dayQuantity": 2,
      "price": 35
    }
  ],
  "version": "9864e3d5"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAdditionalItem` | string (UUID) | `2b7e4c90-1d3a-4f5b-8c6d-7e8f9a0b1c02` |
| `idArticle` | string (UUID) \| null | `afb531ab-f98b-4ba6-bc0b-fc7d86fa0d62` |
| `idPackages` | string[] (UUID) | `["8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01"]` |
| `isOnlineEnabled` | boolean | `true` |
| `isOnlineOnly` | boolean | `false` |
| `isMapAssignable` | boolean | `true` |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 60, "seasonalPrice": 120}]` |
| `sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `60` |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `120` |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "idPeriod": 0, "halfDayPrice": 4, "dailyPrice": 7, "weekendPrice": 9, "halfDayWeekendPrice": 5, "halfDaySevenDaysPrice": 25, "sevenDaysPrice": 42, "halfDayFourteenDaysPrice": 46, "fourteenDaysPrice": 80, "halfDayMonthlyPrice": 90, "monthlyPrice": 150}]` |
| `periodPrices[].idSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `periodPrices[].idPeriod` | number (intero) \| null | `0` |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null | `4` |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null | `7` |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null | `9` |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null | `5` |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null | `25` |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null | `42` |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null | `46` |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null | `80` |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null | `90` |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null | `150` |
| `vatRate` | number \| null | `22` |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null | `daily` |
| `isCumulative` | boolean | `false` |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null | `effective_month_duration` |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null | `saturday_sunday` |
| `isPublicHolidaysIncluded` | boolean | `true` |
| `publicHolidayDates` | string[] (date UTC ISO 8601) | `["2026-08-15T00:00:00.000Z"]` |
| `isIntermediatePricesIncluded` | boolean | `true` |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) | `[{"idPeriod": 0, "isFirstRow": true, "dayQuantity": 2, "price": 35}]` |
| `intermediatePrices[].idPeriod` | number (intero) | `0` |
| `intermediatePrices[].isFirstRow` | boolean | `true` |
| `intermediatePrices[].dayQuantity` | number (intero) | `2` |
| `intermediatePrices[].price` | number | `35` |
| `version` | string | `9864e3d5` |

### POST `/api/catalog/price-lists/update-additional-services-article-item`

Listino: modifica articolo/servizio aggiuntivo.

#### Payload

```json
{
  "idAdditionalItem": "2b7e4c90-1d3a-4f5b-8c6d-7e8f9a0b1c02",
  "idArticle": "afb531ab-f98b-4ba6-bc0b-fc7d86fa0d62",
  "idPackages": [
    "8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01",
    "4e2a9c71-3b5d-4f6e-8a1b-2c3d4e5f6a02"
  ],
  "isOnlineEnabled": true,
  "isOnlineOnly": true,
  "isMapAssignable": true,
  "sectorPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "seasonalHalfDayPrice": 60,
      "seasonalPrice": 130
    }
  ],
  "periodPrices": [
    {
      "idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01",
      "idPeriod": 0,
      "halfDayPrice": 4,
      "dailyPrice": 7,
      "weekendPrice": 9,
      "halfDayWeekendPrice": 5,
      "halfDaySevenDaysPrice": 25,
      "sevenDaysPrice": 42,
      "halfDayFourteenDaysPrice": 46,
      "fourteenDaysPrice": 80,
      "halfDayMonthlyPrice": 90,
      "monthlyPrice": 150
    }
  ],
  "vatRate": 22,
  "calculationMethod": "daily",
  "isCumulative": false,
  "monthlySetting": "effective_month_duration",
  "weekendSetting": "saturday_sunday",
  "isPublicHolidaysIncluded": true,
  "publicHolidayDates": [
    "2026-08-15T00:00:00.000Z"
  ],
  "isIntermediatePricesIncluded": true,
  "intermediatePrices": [
    {
      "idPeriod": 0,
      "isFirstRow": true,
      "dayQuantity": 2,
      "price": 35
    }
  ],
  "idFirstSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idAdditionalItem` | string (UUID) | `2b7e4c90-1d3a-4f5b-8c6d-7e8f9a0b1c02` |
| `idArticle` | string (UUID) | `afb531ab-f98b-4ba6-bc0b-fc7d86fa0d62` |
| `idPackages` | string[] (UUID) | `["8d3f1b20-6a4c-4b7e-9f10-2e3d4c5b6a01", "4e2a9c71-3b5d-4f6e-8a1b-2c3d4e5f6a02"]` |
| `isOnlineEnabled` | boolean | `true` |
| `isOnlineOnly` | boolean | `true` |
| `isMapAssignable` | boolean | `true` |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "seasonalHalfDayPrice": 60, "seasonalPrice": 130}]` |
| `sectorPrices[].idSector` | string (UUID) | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null | `60` |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null | `130` |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) | `[{"idSector": "5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01", "idPeriod": 0, "halfDayPrice": 4, "dailyPrice": 7, "weekendPrice": 9, "halfDayWeekendPrice": 5, "halfDaySevenDaysPrice": 25, "sevenDaysPrice": 42, "halfDayFourteenDaysPrice": 46, "fourteenDaysPrice": 80, "halfDayMonthlyPrice": 90, "monthlyPrice": 150}]` |
| `periodPrices[].idSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |
| `periodPrices[].idPeriod` | number (intero) \| null | `0` |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null | `4` |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null | `7` |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null | `9` |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null | `5` |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null | `25` |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null | `42` |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null | `46` |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null | `80` |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null | `90` |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null | `150` |
| `vatRate` | number \| null | `22` |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null | `daily` |
| `isCumulative` | boolean | `false` |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null | `effective_month_duration` |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null | `saturday_sunday` |
| `isPublicHolidaysIncluded` | boolean | `true` |
| `publicHolidayDates` | string[] (date UTC ISO 8601) | `["2026-08-15T00:00:00.000Z"]` |
| `isIntermediatePricesIncluded` | boolean | `true` |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) | `[{"idPeriod": 0, "isFirstRow": true, "dayQuantity": 2, "price": 35}]` |
| `intermediatePrices[].idPeriod` | number (intero) | `0` |
| `intermediatePrices[].isFirstRow` | boolean | `true` |
| `intermediatePrices[].dayQuantity` | number (intero) | `2` |
| `intermediatePrices[].price` | number | `35` |
| `idFirstSector` | string (UUID) \| null | `5c2a7e10-3b4d-4e6f-8a9b-0c1d2e3f4a01` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/catalog/property-info/main-photo`

Informazioni stabilimento: caricamento dell'immagine principale.

#### Payload

```json
{
  "file": "spiaggia.webp (image/webp, 1,2 MB)"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `file` | file (multipart/form-data) | `spiaggia.webp (image/webp, 1,2 MB)` |

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": "https://media.example.com/lido-demo/spiaggia.webp",
  "photos": [
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01",
      "url": "https://media.example.com/lido-demo/bar.webp",
      "sortOrder": 1
    },
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp",
      "sortOrder": 2
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdf": {
    "fileName": "listino-prezzi.pdf",
    "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"
  },
  "menuPdf": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `https://media.example.com/lido-demo/spiaggia.webp` |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) | `[{"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01", "url": "https://media.example.com/lido-demo/bar.webp", "sortOrder": 1}, {"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp", "sortOrder": 2}]` |
| `photos[].id` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01` |
| `photos[].url` | string \| null | `https://media.example.com/lido-demo/bar.webp` |
| `photos[].sortOrder` | number (intero) | `1` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number \| null | `44.063812` |
| `longitude` | number \| null | `12.580143` |
| `priceListPdf` | PropertyInfoDocument \| null | `{"fileName": "listino-prezzi.pdf", "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"}` |
| `priceListPdf.fileName` | string | `listino-prezzi.pdf` |
| `priceListPdf.url` | string \| null | `https://media.example.com/lido-demo/listino-prezzi.pdf` |
| `menuPdf` | PropertyInfoDocument \| null | `null` |

### DELETE `/api/catalog/property-info/main-photo`

Informazioni stabilimento: eliminazione dell'immagine principale.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": null,
  "photos": [
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01",
      "url": "https://media.example.com/lido-demo/bar.webp",
      "sortOrder": 1
    },
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp",
      "sortOrder": 2
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdf": {
    "fileName": "listino-prezzi.pdf",
    "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"
  },
  "menuPdf": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `null` |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) | `[{"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01", "url": "https://media.example.com/lido-demo/bar.webp", "sortOrder": 1}, {"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp", "sortOrder": 2}]` |
| `photos[].id` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01` |
| `photos[].url` | string \| null | `https://media.example.com/lido-demo/bar.webp` |
| `photos[].sortOrder` | number (intero) | `1` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number \| null | `44.063812` |
| `longitude` | number \| null | `12.580143` |
| `priceListPdf` | PropertyInfoDocument \| null | `{"fileName": "listino-prezzi.pdf", "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"}` |
| `priceListPdf.fileName` | string | `listino-prezzi.pdf` |
| `priceListPdf.url` | string \| null | `https://media.example.com/lido-demo/listino-prezzi.pdf` |
| `menuPdf` | PropertyInfoDocument \| null | `null` |

### POST `/api/catalog/property-info/photos`

Informazioni stabilimento: aggiunta di una foto alla galleria.

#### Payload

```json
{
  "file": "bar.webp (image/webp, 0,9 MB)"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `file` | file (multipart/form-data) | `bar.webp (image/webp, 0,9 MB)` |

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": "https://media.example.com/lido-demo/spiaggia.webp",
  "photos": [
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01",
      "url": "https://media.example.com/lido-demo/bar.webp",
      "sortOrder": 1
    },
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp",
      "sortOrder": 2
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdf": {
    "fileName": "listino-prezzi.pdf",
    "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"
  },
  "menuPdf": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `https://media.example.com/lido-demo/spiaggia.webp` |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) | `[{"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01", "url": "https://media.example.com/lido-demo/bar.webp", "sortOrder": 1}, {"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp", "sortOrder": 2}]` |
| `photos[].id` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01` |
| `photos[].url` | string \| null | `https://media.example.com/lido-demo/bar.webp` |
| `photos[].sortOrder` | number (intero) | `1` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number \| null | `44.063812` |
| `longitude` | number \| null | `12.580143` |
| `priceListPdf` | PropertyInfoDocument \| null | `{"fileName": "listino-prezzi.pdf", "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"}` |
| `priceListPdf.fileName` | string | `listino-prezzi.pdf` |
| `priceListPdf.url` | string \| null | `https://media.example.com/lido-demo/listino-prezzi.pdf` |
| `menuPdf` | PropertyInfoDocument \| null | `null` |

### DELETE `/api/catalog/property-info/photos/{id}`

Informazioni stabilimento: eliminazione di una foto della galleria.

#### Payload

Nessun corpo: l'id della foto va nell'indirizzo e lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": "https://media.example.com/lido-demo/spiaggia.webp",
  "photos": [
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp",
      "sortOrder": 2
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdf": {
    "fileName": "listino-prezzi.pdf",
    "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"
  },
  "menuPdf": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `https://media.example.com/lido-demo/spiaggia.webp` |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) | `[{"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp", "sortOrder": 2}]` |
| `photos[].id` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02` |
| `photos[].url` | string \| null | `https://media.example.com/lido-demo/ombrelloni.webp` |
| `photos[].sortOrder` | number (intero) | `2` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number \| null | `44.063812` |
| `longitude` | number \| null | `12.580143` |
| `priceListPdf` | PropertyInfoDocument \| null | `{"fileName": "listino-prezzi.pdf", "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"}` |
| `priceListPdf.fileName` | string | `listino-prezzi.pdf` |
| `priceListPdf.url` | string \| null | `https://media.example.com/lido-demo/listino-prezzi.pdf` |
| `menuPdf` | PropertyInfoDocument \| null | `null` |

### POST `/api/catalog/property-info/documents/{document}`

Informazioni stabilimento: caricamento del PDF del listino o del menù.

#### Payload

```json
{
  "file": "listino-prezzi.pdf (application/pdf, 0,4 MB)"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `file` | file (multipart/form-data) | `listino-prezzi.pdf (application/pdf, 0,4 MB)` |

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": "https://media.example.com/lido-demo/spiaggia.webp",
  "photos": [
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01",
      "url": "https://media.example.com/lido-demo/bar.webp",
      "sortOrder": 1
    },
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp",
      "sortOrder": 2
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdf": {
    "fileName": "listino-prezzi.pdf",
    "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"
  },
  "menuPdf": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `https://media.example.com/lido-demo/spiaggia.webp` |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) | `[{"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01", "url": "https://media.example.com/lido-demo/bar.webp", "sortOrder": 1}, {"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp", "sortOrder": 2}]` |
| `photos[].id` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01` |
| `photos[].url` | string \| null | `https://media.example.com/lido-demo/bar.webp` |
| `photos[].sortOrder` | number (intero) | `1` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number \| null | `44.063812` |
| `longitude` | number \| null | `12.580143` |
| `priceListPdf` | PropertyInfoDocument \| null | `{"fileName": "listino-prezzi.pdf", "url": "https://media.example.com/lido-demo/listino-prezzi.pdf"}` |
| `priceListPdf.fileName` | string | `listino-prezzi.pdf` |
| `priceListPdf.url` | string \| null | `https://media.example.com/lido-demo/listino-prezzi.pdf` |
| `menuPdf` | PropertyInfoDocument \| null | `null` |

### DELETE `/api/catalog/property-info/documents/{document}`

Informazioni stabilimento: eliminazione del PDF del listino o del menù.

#### Payload

Nessun corpo: il documento va nell'indirizzo e lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "mainPhotoUrl": "https://media.example.com/lido-demo/spiaggia.webp",
  "photos": [
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01",
      "url": "https://media.example.com/lido-demo/bar.webp",
      "sortOrder": 1
    },
    {
      "id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02",
      "url": "https://media.example.com/lido-demo/ombrelloni.webp",
      "sortOrder": 2
    }
  ],
  "virtualTourUrl": "https://tour.example.com/lido-demo",
  "latitude": 44.063812,
  "longitude": 12.580143,
  "priceListPdf": null,
  "menuPdf": null
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `mainPhotoUrl` | string \| null | `https://media.example.com/lido-demo/spiaggia.webp` |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) | `[{"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01", "url": "https://media.example.com/lido-demo/bar.webp", "sortOrder": 1}, {"id": "0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e02", "url": "https://media.example.com/lido-demo/ombrelloni.webp", "sortOrder": 2}]` |
| `photos[].id` | string (UUID) | `0193f2a4-6b1c-7d2e-8f30-4a5b6c7d8e01` |
| `photos[].url` | string \| null | `https://media.example.com/lido-demo/bar.webp` |
| `photos[].sortOrder` | number (intero) | `1` |
| `virtualTourUrl` | string \| null | `https://tour.example.com/lido-demo` |
| `latitude` | number \| null | `44.063812` |
| `longitude` | number \| null | `12.580143` |
| `priceListPdf` | PropertyInfoDocument \| null | `null` |
| `menuPdf` | PropertyInfoDocument \| null | `null` |

## /payment

### GET `/api/payment/get-stripe-information`

Prenotazioni online: conto Stripe collegato.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

Il corpo è solo l'id del conto Stripe collegato, come stringa JSON (tra virgolette, Content-Type application/json): `acct_…`; `null` se lo stabilimento non ha ancora collegato Stripe.

```json
"acct_1QmDemo4Fz8Lw2Xc"
```

### GET `/api/payment/prepaid-cards/by-customer/{customerId}`

Dettaglio prenotazione: la tessera prepagata del cliente (`PaymentService.prepaidCardOf`), letta quando si apre il popup
"Tessera". Permesso `wallet.use`.

#### Payload

Nessun corpo: l'id del cliente della prenotazione va nell'indirizzo.

```text
/api/payment/prepaid-cards/by-customer/5e1a7c30-2b4d-4c6e-8f9a-6f0000002000
```

#### Response

Stato: 200 OK, con gli ultimi 200 movimenti dal più recente; 204 No Content, senza corpo, se il cliente non ha una
tessera. `amount` è negativo per un addebito e `items` è vuoto per ricariche, storni e molti movimenti del vecchio
gestionale. `source` è uno fra `top_up`, `service_consumption`, `resale_credit_earned`, `reservation_settlement`,
`reversal`, `adjustment` ed `expiry`. Il frontend non legge `customerId`, `customerName`, `openedAt`, `lastMovementAt`,
`balanceAfter`, `reversible`, `unitPrice` e gli id dei movimenti.

```json
{
  "id": "5e1a7c30-2b4d-4c6e-8f9a-000000002001",
  "cardNumber": "0A1B2C3D4E5F6071",
  "customerId": "5e1a7c30-2b4d-4c6e-8f9a-6f0000002000",
  "customerName": "Nora Pervinca",
  "email": "cliente21@example.com",
  "balance": 7.5,
  "openedAt": "2027-05-30T08:00:00Z",
  "lastMovementAt": "2027-06-01T08:40:00Z",
  "movements": [
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000002102",
      "source": "service_consumption",
      "amount": -2.5,
      "balanceAfter": 7.5,
      "occurredAt": "2027-06-01T08:40:00Z",
      "items": [
        {
          "description": "caffè",
          "quantity": 2,
          "unitPrice": 1.25,
          "lineTotal": 2.5
        }
      ],
      "reversible": true
    },
    {
      "id": "5e1a7c30-2b4d-4c6e-8f9a-000000002101",
      "source": "top_up",
      "amount": 10,
      "balanceAfter": 10,
      "occurredAt": "2027-05-30T08:05:00Z",
      "items": [],
      "reversible": false
    }
  ]
}
```

Errori: 403 `auth.forbidden`. Nel popup compaiono il messaggio e Riprova.

### POST `/api/payment/prepaid-cards`

Dettaglio prenotazione: "Crea tessera" del popup "Tessera" (`PaymentService.createPrepaidCard`), per un cliente che non
ne ha. Permesso `wallet.manage`.

#### Payload

```json
{
  "customerId": "5e1a7c30-2b4d-4c6e-8f9a-6f0000002000"
}
```

#### Response

Stato: 201 Created: la tessera nuova, come nella GET, con `balance` 0 e `movements` vuoto. Errori (nel popup): 404
`payment.prepaid_card_customer_not_found`, 422 `payment.prepaid_card_customer_without_contacts` (il cliente non ha né
email né telefono), 409 `payment.prepaid_card_exists` (il frontend rilegge la tessera) e 403 `auth.forbidden`.

### POST `/api/payment/prepaid-cards/{id}/top-ups`

Dettaglio prenotazione: "Aggiungi credito" del popup "Tessera" (`PaymentService.topUpPrepaidCard`). Permesso
`wallet.use`. Il backend registra anche un incasso con la data di oggi.

#### Payload

L'id della tessera va nell'indirizzo. `amount` è più di 0 e fino a 1.000.000, con due decimali; `mode` è `cash`,
`credit_card`, `bank_transfer`, `other` o `null`. Il backend accetta anche `date` e `note`, che il frontend non manda.

```json
{
  "amount": 20,
  "mode": "cash"
}
```

#### Response

Stato: 200 OK: la tessera come nella GET, con il nuovo `balance` e la ricarica come primo movimento. Errori: 400
`validation.failed` (sotto i campi), 404 `payment.prepaid_card_not_found` (il frontend rilegge la tessera) e 403
`auth.forbidden`.

### POST `/api/payment/prepaid-cards/{id}/send`

Dettaglio prenotazione: "Invia email" del popup "Tessera" (`PaymentService.sendPrepaidCard`). Permesso `wallet.manage`.
Il backend manda numero e credito all'email del cliente.

#### Payload

Nessun corpo: l'id della tessera va nell'indirizzo.

```text
/api/payment/prepaid-cards/5e1a7c30-2b4d-4c6e-8f9a-000000002001/send
```

#### Response

Stato: 204 No Content, senza corpo. Errori (in `app-alert-popup`): 422 `payment.prepaid_card_without_email` (il frontend
tiene spento il bottone), 404 `payment.prepaid_card_not_found` (il frontend rilegge la tessera) e 403 `auth.forbidden`.

### DELETE `/api/payment/prepaid-cards/{id}`

Dettaglio prenotazione: il Sì di "Vuoi eliminare la tessera?" (`PaymentService.deletePrepaidCard`). Permesso
`wallet.manage`. Il credito rimasto si perde.

#### Payload

Nessun corpo: l'id va nell'indirizzo e `confirm` nella query, `true` quando il popup ha detto quanto credito si perde.

```text
/api/payment/prepaid-cards/5e1a7c30-2b4d-4c6e-8f9a-000000002001?confirm=true
```

#### Response

Stato: 204 No Content, senza corpo. Errori: 409 `payment.prepaid_card_has_credit` (c'è credito e `confirm` è `false`,
con il credito in `args.balance`: il popup lo mostra e chiede ancora), 404 `payment.prepaid_card_not_found` (il frontend
rilegge la tessera) e 403 `auth.forbidden`.

## /notification

### GET `/api/notification/email-configuration`

Configurazione email: lettura.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
{
  "fromEmail": "prenotazioni@lido-demo.example",
  "fromName": "Lido Demo",
  "smtpHost": "smtp.lido-demo.example",
  "smtpPort": 587,
  "smtpUsername": "prenotazioni@lido-demo.example",
  "hasSmtpPassword": true,
  "security": "starttls",
  "verifyCertificate": true,
  "testRecipients": [
    "prova@lido-demo.example"
  ],
  "isActive": true,
  "lastVerificationAt": "2026-11-20T10:15:00Z",
  "lastVerificationError": null,
  "version": "9e40274f"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `fromEmail` | string \| null | `prenotazioni@lido-demo.example` |
| `fromName` | string \| null | `Lido Demo` |
| `smtpHost` | string \| null | `smtp.lido-demo.example` |
| `smtpPort` | number (intero) | `587` |
| `smtpUsername` | string \| null | `prenotazioni@lido-demo.example` |
| `hasSmtpPassword` | boolean | `true` |
| `security` | string (enum SmtpSecurity) | `starttls` |
| `verifyCertificate` | boolean | `true` |
| `testRecipients` | string[] (anche vuoto) | `["prova@lido-demo.example"]` |
| `isActive` | boolean | `true` |
| `lastVerificationAt` | string (data e ora UTC) \| null | `2026-11-20T10:15:00Z` |
| `lastVerificationError` | string \| null | `null` |
| `version` | string | `9e40274f` |

### POST `/api/notification/send-test-email`

Configurazione email: invio di prova.

#### Payload

```json
{
  "fromEmail": "prenotazioni@lido-demo.example",
  "fromName": "Lido Demo",
  "smtpHost": "smtp.lido-demo.example",
  "smtpPort": 587,
  "smtpUsername": "prenotazioni@lido-demo.example",
  "smtpPassword": null,
  "security": "starttls",
  "verifyCertificate": true,
  "testRecipients": [
    "prova@lido-demo.example"
  ],
  "isActive": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `fromEmail` | string (email, al massimo 320 caratteri) | `prenotazioni@lido-demo.example` |
| `fromName` | string (al massimo 160 caratteri) \| null | `Lido Demo` |
| `smtpHost` | string (al massimo 255 caratteri) | `smtp.lido-demo.example` |
| `smtpPort` | number (intero 1–65535) | `587` |
| `smtpUsername` | string (al massimo 320 caratteri) | `prenotazioni@lido-demo.example` |
| `smtpPassword` | string \| null | `null` |
| `security` | string (enum SmtpSecurity) | `starttls` |
| `verifyCertificate` | boolean | `true` |
| `testRecipients` | string[] (email di al massimo 320 caratteri, da 1 a 10) | `["prova@lido-demo.example"]` |
| `isActive` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/notification/save-email-configuration`

Configurazione email: salvataggio.

#### Payload

```json
{
  "fromEmail": "prenotazioni@lido-demo.example",
  "fromName": "Lido Demo",
  "smtpHost": "smtp.lido-demo.example",
  "smtpPort": 465,
  "smtpUsername": "prenotazioni@lido-demo.example",
  "smtpPassword": "password-smtp-digitata",
  "security": "ssl",
  "verifyCertificate": true,
  "testRecipients": [
    "prova@lido-demo.example"
  ],
  "isActive": true
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `fromEmail` | string (email, al massimo 320 caratteri) | `prenotazioni@lido-demo.example` |
| `fromName` | string (al massimo 160 caratteri) \| null | `Lido Demo` |
| `smtpHost` | string (al massimo 255 caratteri) | `smtp.lido-demo.example` |
| `smtpPort` | number (intero 1–65535) | `465` |
| `smtpUsername` | string (al massimo 320 caratteri) | `prenotazioni@lido-demo.example` |
| `smtpPassword` | string \| null | `password-smtp-digitata` |
| `security` | string (enum SmtpSecurity) | `ssl` |
| `verifyCertificate` | boolean | `true` |
| `testRecipients` | string[] (email di al massimo 320 caratteri, al massimo 10, anche vuoto) | `["prova@lido-demo.example"]` |
| `isActive` | boolean | `true` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### POST `/api/notification/templates/summary-template-combobox`

Dettaglio prenotazione: i modelli per la tendina del popup "Invia riepilogo prenotazione"
(`NotificationService.summaryTemplateCombobox`), letta a ogni apertura del popup; se la chiamata fallisce, sotto la
tendina compare l'errore e aprendola si rilegge. La prima voce è quella scelta all'apertura: il modello predefinito
dello stabilimento se c'è, altrimenti "Default", quello di Summer Booking; poi gli altri per titolo. API chiesta al backend
(`Modifiche per il backend/prenotazioni/Dettaglio prenotazione - Frontend requests.md`, sezione 10): finché non c'è,
sotto la tendina compare l'errore. Permesso `bookings.read`; solo i modelli attivi del riepilogo prenotazione.

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "id": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c01",
    "value": "Default"
  },
  {
    "id": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03",
    "value": "Preventivo"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `id` | string (UUID) | `6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c01` |
| `value` | string (il titolo del modello) | `Default` |

### GET `/api/notification/templates/summary-templates`

Dettaglio prenotazione: lista dei modelli di "Imposta modelli" (`NotificationService.summaryTemplates`). Serve a
"Imposta modelli" del popup "Invia riepilogo prenotazione" (app-reservation-summary-templates): si legge quando la
schermata si apre e dopo ogni salvataggio o eliminazione. La matita riempie il form con la riga, senza altre chiamate.
Se la lettura fallisce compare l'errore con Riprova. Solo i modelli dello stabilimento, per titolo e senza paginazione:
"Default", quello di Summer Booking, non c'è. API chiesta al backend (Dettaglio prenotazione - Frontend requests.md,
sezione 11).

#### Payload

Nessun corpo né parametri: lo stabilimento viene dal token.

#### Response

Stato: 200 OK.

```json
[
  {
    "idTemplate": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03",
    "title": "Preventivo",
    "subject": "Il tuo preventivo",
    "body": "Ciao @fullname,\necco il preventivo.\n\n@date\n\nTotale: @total",
    "isDefault": true,
    "version": "q1n0c5Vb2Zr8x7Kt"
  }
]
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTemplate` | string (UUID) | `6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03` |
| `title` | string | `Preventivo` |
| `subject` | string \| null | `Il tuo preventivo` |
| `body` | string | `Ciao @fullname,\necco il preventivo.\n\n@date\n\nTotale: @total` |
| `isDefault` | boolean | `true` |
| `version` | string | `q1n0c5Vb2Zr8x7Kt` |

### POST `/api/notification/templates/summary-templates`

Dettaglio prenotazione: nuovo modello (`NotificationService.addSummaryTemplate`). La chiama Salva di "Imposta modelli"
per un modello nuovo. Salva è spento finché manca un campo; durante la chiamata ha lo spinner e il form è in sola
lettura. Se riesce il form si svuota, la lista si rilegge e compare "Modello salvato con successo"; un errore va sotto
il suo campo o sopra i bottoni. Il frontend non legge il corpo della risposta. API chiesta al backend (Dettaglio
prenotazione - Frontend requests.md, sezione 12).

#### Payload

```json
{
  "title": "Riepilogo 2",
  "subject": "La tua prenotazione è confermata",
  "body": "Ciao @fullname,\n\nLa tua prenotazione è confermata.\n\n@date"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `title` | string | `Riepilogo 2` |
| `subject` | string | `La tua prenotazione è confermata` |
| `body` | string | `Ciao @fullname,\n\nLa tua prenotazione è confermata.\n\n@date` |

#### Response

Stato: 201 Created.

Nessun corpo.

### PUT `/api/notification/templates/summary-templates/{id}`

Dettaglio prenotazione: modifica di un modello (`NotificationService.updateSummaryTemplate`). La chiama Salva di
"Imposta modelli" dopo la matita di una riga: manda sempre titolo, oggetto e testo. Il predefinito non cambia. Controllo
di versione: il frontend manda nell'header If-Match la version della riga; dopo il salvataggio rilegge la lista. API
chiesta al backend (Dettaglio prenotazione - Frontend requests.md, sezione 13).

#### Payload

```json
{
  "title": "Riepilogo 2",
  "subject": "La tua prenotazione è confermata",
  "body": "Ciao @fullname,\n\nLa tua prenotazione è confermata.\n\n@date"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `title` | string | `Riepilogo 2` |
| `subject` | string | `La tua prenotazione è confermata` |
| `body` | string | `Ciao @fullname,\n\nLa tua prenotazione è confermata.\n\n@date` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### DELETE `/api/notification/templates/summary-templates/{id}`

Dettaglio prenotazione: elimina modello (`NotificationService.deleteSummaryTemplate`). Il cestino di una riga di
"Imposta modelli" apre la conferma "Vuoi eliminare il modello …?" (app-delete-items-popup); con Elimina parte la
chiamata, con lo spinner a pagina intera, poi la lista si rilegge. Se il modello era aperto nel form, il form si svuota.
Un errore va nel popup "Operazione non riuscita". Si elimina anche il modello predefinito: lo stabilimento resta senza.
API chiesta al backend (Dettaglio prenotazione - Frontend requests.md, sezione 14).

#### Payload

Nessun corpo: l'id del modello va nell'indirizzo e lo stabilimento viene dal token.

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### PUT `/api/notification/templates/default-summary-template`

Dettaglio prenotazione: modello predefinito (`NotificationService.setDefaultSummaryTemplate`). La casella "Imposta
predefinito" di una riga di "Imposta modelli": si salva al clic, con lo spinner a pagina intera. Se fallisce la spunta
torna com'era e l'errore va nel popup "Operazione non riuscita". Uno solo per stabilimento. Togliendo la spunta non ce
n'è nessuno e la tendina del popup parte da "Default". API chiesta al backend (Dettaglio prenotazione - Frontend
requests.md, sezione 15).

#### Payload

```json
{
  "idTemplate": "6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03"
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `idTemplate` | string (UUID) \| null | `6a4f1c30-2d5b-4e7a-9c1d-3e5f7a9b1c03` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.

### GET `/api/notification/support/info`

Assistenza: contatti e orari.

#### Payload

Nessun corpo né parametri.

#### Response

Stato: 200 OK.

```json
{
  "phoneNumber": "050 7916620",
  "mailAddress": "info@summerbooking.it",
  "supportHour": [
    "1 maggio - 30 settembre, dal lunedì alla domenica: dalle 8:30 alle 20:00",
    "1 ottobre - 30 aprile, dal lunedì al venerdì: dalle 9:00 alle 18:00"
  ]
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `phoneNumber` | string | `050 7916620` |
| `mailAddress` | string | `info@summerbooking.it` |
| `supportHour` | string[] | `["1 maggio - 30 settembre, dal lunedì alla domenica: dalle 8:30 alle 20:00", "1 ottobre - 30 aprile, dal lunedì al venerdì: dalle 9:00 alle 18:00"]` |

### POST `/api/notification/support/contact`

Assistenza: messaggio al supporto.

#### Payload

```json
{
  "firstName": "Mario",
  "lastName": "Rossi",
  "email": "mario.rossi@example.com",
  "mobilePhone": "333 123 4567",
  "message": "Buongiorno, vorrei sapere come esportare il listino."
}
```

| Property | Tipo | Esempio |
|---|---|---|
| `firstName` | string (al massimo 100 caratteri) | `Mario` |
| `lastName` | string (al massimo 100 caratteri) | `Rossi` |
| `email` | string (email, al massimo 255 caratteri) | `mario.rossi@example.com` |
| `mobilePhone` | string \| null (solo cifre e spazi, al massimo 32 caratteri) | `333 123 4567` |
| `message` | string (al massimo 2000 caratteri) | `Buongiorno, vorrei sapere come esportare il listino.` |

#### Response

Stato: 204 No Content (nessun corpo).

Nessun corpo.
