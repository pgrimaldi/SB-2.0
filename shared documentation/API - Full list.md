# Accesso

## POST `/api/identity/auth/login`

**Payload JSON**

```json
{
  "email": "string",
  "password": "string",
  "remember": "boolean",
  "app": "string"
}
```

**Response JSON**

```json
{
  "accessToken": "string",
  "expiresIn": "number (intero)",
  "user": {
    "id": "string (UUID)",
    "email": "string",
    "role": "string",
    "propertyId": "string (UUID)"
  }
}
```

200 con la verifica in due passaggi attiva (senza sessione né cookie):

```json
{
  "twoFactorRequired": "boolean",
  "mfaToken": "string",
  "expiresIn": "number (intero, secondi di validità di mfaToken)"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `email` | string |
| `password` | string |
| `remember` | boolean |
| `app` | string |

**Response tabella**

| Campo | Tipo |
|---|---|
| `accessToken` | string |
| `expiresIn` | number (intero) |
| `user` | AuthUser (oggetto) |
| `user.id` | string (UUID) |
| `user.email` | string |
| `user.role` | string |
| `user.propertyId` | string (UUID) |

200 con la verifica in due passaggi attiva (senza sessione né cookie):

| Campo | Tipo |
|---|---|
| `twoFactorRequired` | boolean |
| `mfaToken` | string |
| `expiresIn` | number (intero, secondi di validità di `mfaToken`) |

## POST `/api/identity/auth/refresh`

**Payload JSON**

Nessun corpo: il browser manda il cookie `sb_rt`.

**Response JSON**

```json
{
  "accessToken": "string",
  "expiresIn": "number (intero)",
  "user": {
    "id": "string (UUID)",
    "email": "string",
    "role": "string",
    "propertyId": "string (UUID)"
  }
}
```

**Payload tabella**

Nessun corpo: il browser manda il cookie `sb_rt`.

**Response tabella**

| Campo | Tipo |
|---|---|
| `accessToken` | string |
| `expiresIn` | number (intero) |
| `user` | AuthUser (oggetto) |
| `user.id` | string (UUID) |
| `user.email` | string |
| `user.role` | string |
| `user.propertyId` | string (UUID) |

## POST `/api/identity/auth/logout`

**Payload JSON**

Nessun corpo: il browser manda il cookie `sb_rt`.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun corpo: il browser manda il cookie `sb_rt`.

**Response tabella**

Nessun corpo (204).

## GET `/api/identity/me`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "email": "string",
  "firstName": "string | null",
  "lastName": "string | null",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "emailIsContact": "boolean",
  "phoneIsContact": "boolean",
  "language": "string",
  "permissions": "string[]",
  "notificationSounds": "string[] (enum NotificationSoundScope)",
  "dateBarShown": "boolean",
  "futureOccupationDateHidden": "boolean",
  "accountTwoFactorEnabled": "boolean",
  "newsSectionEnabled": "boolean",
  "subscription": {
    "licensePlanCode": "string",
    "licensePlanLabel": "string",
    "monthsToExpiry": "number"
  },
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `email` | string |
| `firstName` | string \| null |
| `lastName` | string \| null |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `emailIsContact` | boolean |
| `phoneIsContact` | boolean |
| `language` | string |
| `permissions` | string[] |
| `notificationSounds` | string[] (enum NotificationSoundScope) |
| `dateBarShown` | boolean |
| `futureOccupationDateHidden` | boolean |
| `accountTwoFactorEnabled` | boolean |
| `newsSectionEnabled` | boolean |
| `subscription` | SubscriptionSummary (oggetto) \| null |
| `subscription.licensePlanCode` | string |
| `subscription.licensePlanLabel` | string |
| `subscription.monthsToExpiry` | number |
| `version` | string |

## PUT `/api/identity/me`

Header `If-Match` con la `version` letta. Il frontend manda sempre tutti i campi; `currentPassword` solo quando cambia
l'email o il cellulare o si accende o si spegne la 2FA dell'account, altrimenti `null`. Con `phone` `null`,
`phoneIsContact` è sempre `false`: con la casella accesa il frontend chiede il numero. Una nuova email si salva in due
passi: con `emailCode` `null` il backend non salva niente, manda un codice al nuovo indirizzo e risponde 202; poi lo
stesso corpo con il codice in `emailCode` salva tutto.

**Payload JSON**

```json
{
  "email": "string",
  "firstName": "string | null",
  "lastName": "string | null",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "emailIsContact": "boolean",
  "phoneIsContact": "boolean",
  "notificationSounds": "string[] (enum NotificationSoundScope)",
  "dateBarShown": "boolean",
  "futureOccupationDateHidden": "boolean",
  "accountTwoFactorEnabled": "boolean",
  "newsSectionEnabled": "boolean",
  "currentPassword": "string | null",
  "emailCode": "string | null"
}
```

**Response JSON**

200: lo stesso corpo di GET `/api/identity/me`, con i dati salvati e la nuova `version` (anche nell'header `ETag`); dopo
una nuova email (con il codice) o la 2FA accesa o spenta, in più `session`.

202 (nuova email, `emailCode` `null`):

```json
{
  "emailCodeRequired": "boolean",
  "expiresIn": "number"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `email` | string |
| `firstName` | string \| null |
| `lastName` | string \| null |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `emailIsContact` | boolean |
| `phoneIsContact` | boolean |
| `notificationSounds` | string[] (enum NotificationSoundScope) |
| `dateBarShown` | boolean |
| `futureOccupationDateHidden` | boolean |
| `accountTwoFactorEnabled` | boolean |
| `newsSectionEnabled` | boolean |
| `currentPassword` | string \| null |
| `emailCode` | string \| null |

**Response tabella**

200: come GET `/api/identity/me`, più `session` (`AuthSession` \| null, solo dopo una nuova email o la 2FA cambiata). 202:

| Campo | Tipo |
|---|---|
| `emailCodeRequired` | boolean |
| `expiresIn` | number |

## POST `/api/identity/me/password`

"Reimposta password" del popup Account. Le due password così come sono scritte, senza togliere spazi. Il backend chiude
tutte le sessioni dell'account e ne apre una nuova per questo browser, con un nuovo cookie del refresh token.

**Payload JSON**

```json
{
  "currentPassword": "string",
  "newPassword": "string"
}
```

**Response JSON**

200: lo stesso corpo di POST `/api/identity/auth/login`, con il nuovo cookie del refresh token.

```json
{
  "accessToken": "string",
  "expiresIn": "number (intero)",
  "user": {
    "id": "string (UUID)",
    "email": "string",
    "role": "string",
    "propertyId": "string (UUID)"
  }
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `currentPassword` | string |
| `newPassword` | string |

**Response tabella**

200: come POST `/api/identity/auth/login`.

# Mappa

## GET `/api/catalog/map`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "settings": {
    "rows": "number (intero)",
    "columns": "number (intero)",
    "tiltDegrees": "number (intero)",
    "backgroundColor": "string (#RRGGBB) | null",
    "background": {
      "iconId": "string (UUID) | null",
      "name": "string | null",
      "url": "string (URL) | null",
      "isCustom": "boolean"
    },
    "icons": {
      "umbrella": {
        "free": {
          "iconId": "string (UUID) | null",
          "name": "string | null",
          "url": "string (URL) | null",
          "isDefault": "boolean"
        },
        "occupied": {
          "iconId": "string (UUID) | null",
          "name": "string | null",
          "url": "string (URL) | null",
          "isDefault": "boolean"
        }
      },
      "customArticles": [
        {
          "variant": "number (intero)",
          "icons": {
            "free": {
              "iconId": "string (UUID) | null",
              "name": "string | null",
              "url": "string (URL) | null",
              "isDefault": "boolean"
            },
            "occupied": {
              "iconId": "string (UUID) | null",
              "name": "string | null",
              "url": "string (URL) | null",
              "isDefault": "boolean"
            }
          }
        }
      ]
    },
    "resetDeletesBookings": "boolean",
    "backgroundVersion": "string",
    "configurationVersion": "string"
  },
  "spots": [
    {
      "id": "string (UUID)",
      "row": "number",
      "column": "number",
      "rowSpan": "number",
      "columnSpan": "number",
      "spotType": "string",
      "label": "string | null",
      "sectorId": "string (UUID) | null",
      "isArea": "boolean",
      "areaSeatCount": "number | null",
      "isAgreementOnly": "boolean",
      "rotationDegrees": "number",
      "offsetX": "number",
      "offsetY": "number",
      "beachElementId": "string (UUID) | null",
      "version": "string"
    }
  ],
  "sectors": "array di oggetti",
  "beachElements": [
    {
      "id": "string (UUID)",
      "code": "string | null",
      "name": "string",
      "iconUrl": "string | null"
    }
  ]
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `settings` | MapSettings |
| `settings.rows` | number (intero) |
| `settings.columns` | number (intero) |
| `settings.tiltDegrees` | number (intero) |
| `settings.backgroundColor` | string (#RRGGBB) \| null |
| `settings.background` | MapBackground \| null |
| `settings.background.iconId` | string (UUID) \| null |
| `settings.background.name` | string \| null |
| `settings.background.url` | string (URL) \| null |
| `settings.background.isCustom` | boolean |
| `settings.icons` | MapIcons |
| `settings.icons.umbrella` | MapIconPair |
| `settings.icons.umbrella.free` | MapIcon |
| `settings.icons.umbrella.free.iconId` | string (UUID) \| null |
| `settings.icons.umbrella.free.name` | string \| null |
| `settings.icons.umbrella.free.url` | string (URL) \| null |
| `settings.icons.umbrella.free.isDefault` | boolean |
| `settings.icons.umbrella.occupied` | MapIcon |
| `settings.icons.umbrella.occupied.iconId` | string (UUID) \| null |
| `settings.icons.umbrella.occupied.name` | string \| null |
| `settings.icons.umbrella.occupied.url` | string (URL) \| null |
| `settings.icons.umbrella.occupied.isDefault` | boolean |
| `settings.icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) |
| `settings.icons.customArticles[].variant` | number (intero) |
| `settings.icons.customArticles[].icons` | MapIconPair |
| `settings.icons.customArticles[].icons.free` | MapIcon |
| `settings.icons.customArticles[].icons.free.iconId` | string (UUID) \| null |
| `settings.icons.customArticles[].icons.free.name` | string \| null |
| `settings.icons.customArticles[].icons.free.url` | string (URL) \| null |
| `settings.icons.customArticles[].icons.free.isDefault` | boolean |
| `settings.icons.customArticles[].icons.occupied` | MapIcon |
| `settings.icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null |
| `settings.icons.customArticles[].icons.occupied.name` | string \| null |
| `settings.icons.customArticles[].icons.occupied.url` | string (URL) \| null |
| `settings.icons.customArticles[].icons.occupied.isDefault` | boolean |
| `settings.resetDeletesBookings` | boolean |
| `settings.backgroundVersion` | string |
| `settings.configurationVersion` | string |
| `spots[]` | MapSpot[] (array di oggetti) |
| `spots[].id` | string (UUID) |
| `spots[].row` | number |
| `spots[].column` | number |
| `spots[].rowSpan` | number |
| `spots[].columnSpan` | number |
| `spots[].spotType` | string |
| `spots[].label` | string \| null |
| `spots[].sectorId` | string (UUID) \| null |
| `spots[].isArea` | boolean |
| `spots[].areaSeatCount` | number \| null |
| `spots[].isAgreementOnly` | boolean |
| `spots[].rotationDegrees` | number |
| `spots[].offsetX` | number |
| `spots[].offsetY` | number |
| `spots[].beachElementId` | string (UUID) \| null |
| `spots[].version` | string |
| `sectors` | array di oggetti |
| `beachElements[]` | MapBeachElement[] (array di oggetti) |
| `beachElements[].id` | string (UUID) |
| `beachElements[].code` | string \| null |
| `beachElements[].name` | string |
| `beachElements[].iconUrl` | string \| null |

## GET `/api/booking/map?date={date}`

**Payload JSON** (query string)

```json
{
  "date": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

```json
{
  "date": "string (data, AAAA-MM-GG)",
  "occupants": [
    {
      "spotId": "string (UUID)",
      "dayPart": "string (enum DayPart)",
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "kind": "string (enum MapOccupantKind)",
      "reservationId": "string (UUID) | null",
      "lineId": "string (UUID) | null",
      "holdId": "string (UUID) | null",
      "bookingNumber": "string | null",
      "customerName": "string | null",
      "paymentStatus": "string (enum PaymentStatus) | null",
      "balanceDue": "number | null",
      "isSeasonal": "boolean",
      "channel": "string (enum BookingChannel) | null",
      "isFirstDay": "boolean",
      "isLastDay": "boolean",
      "isCheckedIn": "boolean",
      "isCheckedOut": "boolean",
      "enteredToday": "boolean",
      "seats": "number",
      "hasNote": "boolean"
    }
  ],
  "released": [
    {
      "spotId": "string (UUID)",
      "offerId": "string (UUID)",
      "dayPart": "string (enum DayPart)",
      "kind": "string (enum ReleaseKind)",
      "state": "string (enum ResaleOfferState)",
      "reservationId": "string (UUID)",
      "bookingNumber": "string"
    }
  ]
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `date` | string (data, AAAA-MM-GG) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `date` | string (data, AAAA-MM-GG) |
| `occupants[]` | MapOccupant[] (array di oggetti) |
| `occupants[].spotId` | string (UUID) |
| `occupants[].dayPart` | string (enum DayPart) |
| `occupants[].from` | string (data, AAAA-MM-GG) |
| `occupants[].to` | string (data, AAAA-MM-GG) |
| `occupants[].kind` | string (enum MapOccupantKind) |
| `occupants[].reservationId` | string (UUID) \| null |
| `occupants[].lineId` | string (UUID) \| null |
| `occupants[].holdId` | string (UUID) \| null |
| `occupants[].bookingNumber` | string \| null |
| `occupants[].customerName` | string \| null |
| `occupants[].paymentStatus` | string (enum PaymentStatus) \| null |
| `occupants[].balanceDue` | number \| null |
| `occupants[].isSeasonal` | boolean |
| `occupants[].channel` | string (enum BookingChannel) \| null |
| `occupants[].isFirstDay` | boolean |
| `occupants[].isLastDay` | boolean |
| `occupants[].isCheckedIn` | boolean |
| `occupants[].isCheckedOut` | boolean |
| `occupants[].enteredToday` | boolean |
| `occupants[].seats` | number |
| `occupants[].hasNote` | boolean |
| `released[]` | MapReleased[] (array di oggetti) |
| `released[].spotId` | string (UUID) |
| `released[].offerId` | string (UUID) |
| `released[].dayPart` | string (enum DayPart) |
| `released[].kind` | string (enum ReleaseKind) |
| `released[].state` | string (enum ResaleOfferState) |
| `released[].reservationId` | string (UUID) |
| `released[].bookingNumber` | string |

## GET `/api/booking/map/reservations?date={date}`

**Payload JSON** (query string)

```json
{
  "date": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "customer": {
      "id": "string (UUID)",
      "fullName": "string | null"
    },
    "paymentStatus": "string (enum PaymentStatus)",
    "amounts": {
      "total": "number (decimale)",
      "deposit": "number (decimale)",
      "balanceDue": "number (decimale)"
    },
    "note": "string | null",
    "noteUpdatedAt": "string (data e ora UTC, ISO 8601) | null",
    "noteUpdatedByName": "string | null",
    "customerTags": "string[] (anche vuoto)",
    "lines": [
      {
        "id": "string (UUID)",
        "spotId": "string (UUID) | null",
        "spotLabel": "string | null",
        "sectorName": "string | null",
        "from": "string (data, AAAA-MM-GG)",
        "to": "string (data, AAAA-MM-GG)",
        "packageName": "string | null",
        "amount": "number (decimale) | null",
        "agreementPartnerId": "string (UUID) | null",
        "agreementPartnerName": "string | null",
        "additionals": [
          {
            "name": "string",
            "quantity": "number (intero)",
            "amount": "number (decimale) | null"
          }
        ]
      }
    ],
    "services": [
      {
        "id": "string (UUID)",
        "kind": "string (enum ReservationServiceKind)",
        "name": "string",
        "quantity": "number (intero)",
        "date": "string (data, AAAA-MM-GG) | null",
        "slotStart": "string (HH:mm:ss) | null",
        "slotEnd": "string (HH:mm:ss) | null",
        "amount": "number (decimale) | null"
      }
    ],
    "group": {
      "id": "string (UUID)",
      "name": "string",
      "reservationCount": "number (intero)"
    }
  }
]
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `date` | string (data, AAAA-MM-GG) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].customer` | ReservationCustomer (oggetto) \| null |
| `[].customer.id` | string (UUID) |
| `[].customer.fullName` | string \| null |
| `[].paymentStatus` | string (enum PaymentStatus) |
| `[].amounts` | ReservationAmounts (oggetto) \| null |
| `[].amounts.total` | number (decimale) |
| `[].amounts.deposit` | number (decimale) |
| `[].amounts.balanceDue` | number (decimale) |
| `[].note` | string \| null |
| `[].noteUpdatedAt` | string (data e ora UTC, ISO 8601) \| null |
| `[].noteUpdatedByName` | string \| null |
| `[].customerTags` | string[] (anche vuoto) |
| `[].lines[]` | ReservationLine[] (array di oggetti) |
| `[].lines[].id` | string (UUID) |
| `[].lines[].spotId` | string (UUID) \| null |
| `[].lines[].spotLabel` | string \| null |
| `[].lines[].sectorName` | string \| null |
| `[].lines[].from` | string (data, AAAA-MM-GG) |
| `[].lines[].to` | string (data, AAAA-MM-GG) |
| `[].lines[].packageName` | string \| null |
| `[].lines[].amount` | number (decimale) \| null |
| `[].lines[].agreementPartnerId` | string (UUID) \| null |
| `[].lines[].agreementPartnerName` | string \| null |
| `[].lines[].additionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) |
| `[].lines[].additionals[].name` | string |
| `[].lines[].additionals[].quantity` | number (intero) |
| `[].lines[].additionals[].amount` | number (decimale) \| null |
| `[].services[]` | ReservationService[] (array di oggetti, anche vuoto) |
| `[].services[].id` | string (UUID) |
| `[].services[].kind` | string (enum ReservationServiceKind) |
| `[].services[].name` | string |
| `[].services[].quantity` | number (intero) |
| `[].services[].date` | string (data, AAAA-MM-GG) \| null |
| `[].services[].slotStart` | string (HH:mm:ss) \| null |
| `[].services[].slotEnd` | string (HH:mm:ss) \| null |
| `[].services[].amount` | number (decimale) \| null |
| `[].group` | ReservationGroup (oggetto) \| null |
| `[].group.id` | string (UUID) |
| `[].group.name` | string |
| `[].group.reservationCount` | number (intero) |

# Prenotazioni

## Prenotazioni

### GET `/api/booking/availability?from={from}&to={to}&dayPart={dayPart}`

**Payload JSON** (query string)

```json
{
  "from": "string (data, AAAA-MM-GG)",
  "to": "string (data, AAAA-MM-GG)",
  "dayPart": "string (enum DayPart)",
  "excludeReservationId": "string (UUID), facoltativo"
}
```

**Response JSON**

```json
[
  {
    "spotId": "string (UUID)",
    "status": "string (enum SpotAvailabilityStatus)",
    "busyDays": "string[] (date, AAAA-MM-GG)"
  }
]
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `from` | string (data, AAAA-MM-GG) |
| `to` | string (data, AAAA-MM-GG) |
| `dayPart` | string (enum DayPart) |
| `excludeReservationId` | string (UUID), facoltativo |

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].spotId` | string (UUID) |
| `[].status` | string (enum SpotAvailabilityStatus) |
| `[].busyDays` | string[] (date, AAAA-MM-GG) |

### POST `/api/booking/reservations/booking-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idBooking": "string (UUID)",
      "customerName": "string | null",
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "paymentStatus": "string (enum PaymentStatus: paid, partial, unpaid)",
      "reservationStatus": "string (enum ReservationStatus: pending, confirmed, cancelled)",
      "spotLabels": "string[] (anche vuoto)",
      "total": "number | null",
      "balanceDue": "number | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | ReservationItem[] (array di oggetti) |
| `rows[].idBooking` | string (UUID) |
| `rows[].customerName` | string \| null |
| `rows[].dateFrom` | string (ISO 8601, UTC) \| null |
| `rows[].dateTo` | string (ISO 8601, UTC) \| null |
| `rows[].paymentStatus` | string (enum PaymentStatus: paid, partial, unpaid) |
| `rows[].reservationStatus` | string (enum ReservationStatus: pending, confirmed, cancelled) |
| `rows[].spotLabels` | string[] (anche vuoto) |
| `rows[].total` | number \| null |
| `rows[].balanceDue` | number \| null |

### POST `/api/booking/reservations/export-booking-list`

**Payload JSON**

```json
{
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)",
  "format": "string (enum BookingListExportFormat: xlsx, pdf)"
}
```

**Response JSON**

File (binario), non JSON.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |
| `format` | string (enum BookingListExportFormat: xlsx, pdf) |

**Response tabella**

File (binario), non JSON.

### POST `/api/booking/reservations/bulk-delete`

**Payload JSON**

```json
{
  "ids": "string[] (UUID, da 1 a 300)",
  "refund": "boolean (rimborso degli incassi; sempre uguale a voidReceipts; solo senza voucher)",
  "voidReceipts": "boolean (annullo degli scontrini; sempre uguale a refund; solo senza voucher)",
  "isVoucher": "boolean (un voucher al posto del rimborso; solo con refund e voidReceipts false)",
  "voucherPercentageValue": "number o null (maggiore di 0, al massimo 100, 2 decimali; solo con isVoucher true e idVoucher null)",
  "voucherEmails": [
    {
      "reservationId": "string (UUID, uno di ids)",
      "email": "string (email, al massimo 255 caratteri)"
    }
  ],
  "idVoucher": "string (UUID) o null (uno sconto di discount-combobox; solo con isVoucher true e voucherPercentageValue null)",
  "voucherReservationIds": "string[] (UUID, alcuni di ids: chi riceve lo sconto; solo con idVoucher e più prenotazioni) o null"
}
```

**Response JSON**

```json
{
  "succeeded": "string[] (UUID)",
  "failed": [
    {
      "id": "string (UUID)",
      "code": "string"
    }
  ],
  "refunded": "number (non letto)",
  "refundPendingOnline": "number",
  "receiptsVoided": "number (intero, non letto)",
  "receiptsVoidPending": "number (intero, non letto)",
  "vouchers": [
    {
      "reservationId": "string (UUID)",
      "bookingNumber": "string (non letto)",
      "code": "string",
      "amount": "number (€ o percentuale, come dice discountType)",
      "validUntil": "string (data, yyyy-MM-dd) | null",
      "email": "string",
      "emailSent": "boolean (false: email non partita, il codice va detto al cliente)",
      "voucherId": "string (UUID, non letto)",
      "discountType": "string (enum DiscountType: percentage, fixed)"
    }
  ],
  "refundPendingManual": "number",
  "pendingRefunds": [
    {
      "reservationId": "string (UUID)",
      "amount": "number (€)"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ids` | string[] (UUID, da 1 a 300) |
| `refund` | boolean (rimborso degli incassi; sempre uguale a voidReceipts; solo senza voucher) |
| `voidReceipts` | boolean (annullo degli scontrini; sempre uguale a refund; solo senza voucher) |
| `isVoucher` | boolean (un voucher al posto del rimborso; solo con refund e voidReceipts false) |
| `voucherPercentageValue` | number o null (maggiore di 0, al massimo 100, 2 decimali; solo con isVoucher true e idVoucher null) |
| `voucherEmails[]` | VoucherEmail[] (array di oggetti, una voce per prenotazione) o null (nessun indirizzo da dare; solo con isVoucher true) |
| `voucherEmails[].reservationId` | string (UUID, uno di ids) |
| `voucherEmails[].email` | string (email, al massimo 255 caratteri) |
| `idVoucher` | string (UUID) o null (uno sconto di discount-combobox; solo con isVoucher true e voucherPercentageValue null) |
| `voucherReservationIds` | string[] (UUID, alcuni di ids: chi riceve lo sconto; solo con idVoucher e più prenotazioni) o null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `succeeded` | string[] (UUID) |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) |
| `failed[].id` | string (UUID) |
| `failed[].code` | string |
| `refunded` | number (non letto) |
| `refundPendingOnline` | number |
| `receiptsVoided` | number (intero, non letto) |
| `receiptsVoidPending` | number (intero, non letto) |
| `vouchers[]` | CancellationVoucher[] (array di oggetti, anche vuoto) |
| `vouchers[].reservationId` | string (UUID) |
| `vouchers[].bookingNumber` | string (non letto) |
| `vouchers[].code` | string |
| `vouchers[].amount` | number (€ o percentuale, come dice discountType) |
| `vouchers[].validUntil` | string (data, yyyy-MM-dd) \| null |
| `vouchers[].email` | string |
| `vouchers[].emailSent` | boolean (false: email non partita, il codice va detto al cliente) |
| `vouchers[].voucherId` | string (UUID, non letto) |
| `vouchers[].discountType` | string (enum DiscountType: percentage, fixed) |
| `refundPendingManual` | number |
| `pendingRefunds[]` | PendingRefund[] (array di oggetti, anche vuoto; nuovo, chiesto al backend) |
| `pendingRefunds[].reservationId` | string (UUID) |
| `pendingRefunds[].amount` | number (€) |

### POST `/api/booking/reservations/renew`

**Payload JSON**

```json
{
  "ids": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

```json
{
  "succeeded": [
    {
      "sourceId": "string (UUID, la prenotazione rinnovata; non letto)",
      "reservationId": "string (UUID, la prenotazione nuova; non letto)",
      "bookingNumber": "string (non letto)",
      "total": "number o null (null senza bookings.amounts; non letto)"
    }
  ],
  "failed": [
    {
      "id": "string (UUID)",
      "code": "string",
      "args": "object o null (non letto)"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ids` | string[] (UUID, da 1 a 300) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `succeeded[]` | RenewedDto[] (array di oggetti, anche vuoto; se ne legge solo il numero) |
| `succeeded[].sourceId` | string (UUID, la prenotazione rinnovata; non letto) |
| `succeeded[].reservationId` | string (UUID, la prenotazione nuova; non letto) |
| `succeeded[].bookingNumber` | string (non letto) |
| `succeeded[].total` | number o null (null senza bookings.amounts; non letto) |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) |
| `failed[].id` | string (UUID) |
| `failed[].code` | string |
| `failed[].args` | object o null (non letto) |

### POST `/api/booking/groups/group-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/catalog/discounts/discount-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string",
    "maxUses": "number (intero) | null (non letto)",
    "usedCount": "number (intero, non letto)",
    "remainingUses": "number (intero) | null"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |
| `[].maxUses` | number (intero) \| null (non letto) |
| `[].usedCount` | number (intero, non letto) |
| `[].remainingUses` | number (intero) \| null |

## Dettaglio prenotazione

### POST `/api/catalog/discounts/discount-code-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/notification/templates/summary-template-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### GET `/api/notification/templates/summary-templates`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "idTemplate": "string (UUID)",
    "title": "string",
    "subject": "string | null",
    "body": "string",
    "isDefault": "boolean",
    "version": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].idTemplate` | string (UUID) |
| `[].title` | string |
| `[].subject` | string \| null |
| `[].body` | string |
| `[].isDefault` | boolean |
| `[].version` | string |

### POST `/api/notification/templates/summary-templates`

**Payload JSON**

```json
{
  "title": "string",
  "subject": "string",
  "body": "string"
}
```

**Response JSON**

Nessun corpo.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `title` | string |
| `subject` | string |
| `body` | string |

**Response tabella**

Nessun corpo.

### PUT `/api/notification/templates/summary-templates/{id}`

**Payload JSON**

```json
{
  "title": "string",
  "subject": "string",
  "body": "string"
}
```

**Response JSON**

Nessun corpo.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `title` | string |
| `subject` | string |
| `body` | string |

**Response tabella**

Nessun corpo.

### DELETE `/api/notification/templates/summary-templates/{id}`

**Payload JSON**

Nessun payload.

**Response JSON**

Nessun corpo.

**Payload tabella**

Nessun payload.

**Response tabella**

Nessun corpo.

### PUT `/api/notification/templates/default-summary-template`

**Payload JSON**

```json
{
  "idTemplate": "string (UUID) | null"
}
```

**Response JSON**

Nessun corpo.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idTemplate` | string (UUID) \| null |

**Response tabella**

Nessun corpo.

### GET `/api/booking/reservations?spotId={spotId}&page={page}&pageSize={pageSize}&sortBy=from&sortDir=desc`

**Payload JSON** (query string)

```json
{
  "spotId": "string (UUID)",
  "page": "number (intero)",
  "pageSize": "number (intero)",
  "sortBy": "string (from)",
  "sortDir": "string (desc)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "items": [
    {
      "id": "string (UUID)",
      "status": "string (enum ReservationStatus: pending, confirmed, cancelled)",
      "customerName": "string | null",
      "from": "string (data, AAAA-MM-GG) | null",
      "to": "string (data, AAAA-MM-GG) | null",
      "spotLabels": "string[]",
      "total": "number (decimale) | null",
      "balanceDue": "number (decimale) | null"
    }
  ]
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `spotId` | string (UUID) |
| `page` | number (intero) |
| `pageSize` | number (intero) |
| `sortBy` | string (from) |
| `sortDir` | string (desc) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `items[].id` | string (UUID) |
| `items[].status` | string (enum ReservationStatus: pending, confirmed, cancelled) |
| `items[].customerName` | string \| null |
| `items[].from` | string (data, AAAA-MM-GG) \| null |
| `items[].to` | string (data, AAAA-MM-GG) \| null |
| `items[].spotLabels` | string[] |
| `items[].total` | number (decimale) \| null |
| `items[].balanceDue` | number (decimale) \| null |

### GET `/api/booking/reservations/{id}`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "id": "string (UUID)",
  "bookingNumber": "string",
  "reservationCode": "string",
  "status": "string (enum ReservationStatus: pending, confirmed, cancelled)",
  "cancellationReason": "string (enum CancellationReason) | null",
  "channel": "string (enum BookingChannel: customer, manager)",
  "isSeasonal": "boolean",
  "from": "string (data, AAAA-MM-GG) | null",
  "to": "string (data, AAAA-MM-GG) | null",
  "customer": {
    "id": "string (UUID)",
    "fullName": "string | null",
    "email": "string | null",
    "phoneCountryCode": "string | null",
    "phone": "string | null",
    "isBlacklisted": "boolean",
    "marketingConsent": "string (enum MarketingConsentStatus: unknown, granted, withdrawn) | null"
  },
  "paymentStatus": "string (enum PaymentStatus: paid, partial, unpaid)",
  "amounts": {
    "subtotal": "number (decimale)",
    "codeDiscount": "number (decimale)",
    "discountCode": "string | null",
    "manualDiscount": {
      "type": "string (enum AdjustmentType: percentage, amount)",
      "value": "number (decimale)",
      "label": "string | null"
    },
    "manualDiscountAmount": "number (decimale)",
    "surcharge": {
      "type": "string (enum AdjustmentType: percentage, amount)",
      "value": "number (decimale)",
      "label": "string | null"
    },
    "surchargeAmount": "number (decimale)",
    "priceOverride": "number (decimale) | null",
    "total": "number (decimale)",
    "deposit": "number (decimale)",
    "paid": "number (decimale)",
    "balanceDue": "number (decimale)",
    "creditAmount": "number (decimale)",
    "prevalentPaymentMode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) | null",
    "isMarkedPaid": "boolean"
  },
  "note": "string | null",
  "noteUpdatedAt": "string (ISO 8601, UTC) | null",
  "noteUpdatedBy": "string (UUID) | null",
  "customerTags": "string[]",
  "guests": [
    {
      "id": "string",
      "fullName": "string",
      "phoneCountryCode": "string | null",
      "phone": "string | null",
      "email": "string | null"
    }
  ],
  "lines": [
    {
      "id": "string (UUID)",
      "lineNumber": "string",
      "spotId": "string (UUID) | null",
      "spotLabel": "string | null",
      "spotType": "string | null",
      "sectorId": "string (UUID) | null",
      "sectorName": "string | null",
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "dayPart": "string (enum DayPart: full_day, morning, afternoon)",
      "seats": "number (intero)",
      "isArea": "boolean",
      "priceListId": "string (UUID) | null",
      "packageName": "string | null",
      "manualPrice": "number (decimale) | null",
      "amount": "number (decimale) | null",
      "agreementPartnerId": "string (UUID) | null",
      "agreementPriceListId": "string (UUID) | null",
      "voucherPriceListId": "string (UUID) | null",
      "voucherName": "string | null",
      "voucherAmount": "number (decimale) | null",
      "voucherAdditionals": "ReservationAdditional[] (come additionals)",
      "additionals": [
        {
          "priceListId": "string (UUID) | null",
          "name": "string",
          "quantity": "number (intero)",
          "dates": "string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno)",
          "amount": "number (decimale) | null"
        }
      ],
      "enteredToday": "boolean",
      "releasedDays": [
        {
          "offerId": "string (UUID)",
          "date": "string (data, AAAA-MM-GG)",
          "dayPart": "string (enum DayPart: full_day, morning, afternoon)",
          "kind": "string (enum ReleaseKind: sharing, absence)",
          "state": "string (enum ResaleOfferState: available, reassigned, withdrawn)",
          "excludesFromPrice": "boolean",
          "takenByReservationId": "string (UUID) | null"
        }
      ]
    }
  ],
  "checkedInAt": "string (ISO 8601, UTC) | null",
  "checkedOutAt": "string (ISO 8601, UTC) | null",
  "isTrashed": "boolean",
  "trashedAt": "string (ISO 8601, UTC) | null",
  "createdAt": "string (ISO 8601, UTC)",
  "createdBy": "string (UUID) | null",
  "updatedAt": "string (ISO 8601, UTC)",
  "updatedByName": "string | null",
  "warnings": "string[]",
  "group": {
    "id": "string (UUID)",
    "name": "string",
    "reservationCount": "number (intero)"
  },
  "isRenewal": "boolean",
  "isSplitPart": "boolean",
  "kind": "string (enum ReservationKind: spot, service)",
  "services": [
    {
      "id": "string (UUID)",
      "serviceId": "string (UUID) | null",
      "kind": "string (enum ServiceKind: bar, normal, hourly, automatic_price)",
      "name": "string",
      "variant": "string | null",
      "quantity": "number (intero)",
      "date": "string (data, AAAA-MM-GG) | null",
      "slotStart": "string (ora, HH:mm:ss) | null",
      "slotEnd": "string (ora, HH:mm:ss) | null",
      "timeSlotId": "string (UUID) | null",
      "amount": "number (decimale) | null",
      "spotId": "string (UUID) | null",
      "isPaidWithCard": "boolean"
    }
  ],
  "tables": [
    {
      "id": "string (UUID)",
      "tableServiceId": "string (UUID)",
      "name": "string",
      "date": "string (data, AAAA-MM-GG)",
      "slotStart": "string (ora, HH:mm:ss)",
      "slotEnd": "string (ora, HH:mm:ss)",
      "covers": "number (intero)",
      "tableSeats": "number[] (interi)",
      "depositDue": "number (decimale) | null"
    }
  ],
  "extras": [
    {
      "id": "string (UUID)",
      "description": "string",
      "amount": "number (decimale)",
      "vatRate": "number (percentuale)",
      "date": "string (data, AAAA-MM-GG)",
      "note": "string | null",
      "isPaid": "boolean"
    }
  ],
  "receipts": [
    {
      "id": "string (UUID)",
      "issuedAt": "string (ISO 8601, UTC)",
      "amount": "number (decimale) | null",
      "isCancelled": "boolean"
    }
  ],
  "entrances": [
    {
      "enteredAt": "string (ISO 8601, UTC)",
      "spotLabel": "string | null",
      "sectorName": "string | null"
    }
  ],
  "moves": [
    {
      "id": "string (UUID)",
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "fromSpotId": "string (UUID)",
      "fromSpotLabel": "string | null",
      "fromSectorName": "string | null",
      "toSpotId": "string (UUID)",
      "toSpotLabel": "string | null",
      "toSectorName": "string | null",
      "movedAt": "string (ISO 8601, UTC)"
    }
  ],
  "version": "number (intero)"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `bookingNumber` | string |
| `reservationCode` | string |
| `status` | string (enum ReservationStatus: pending, confirmed, cancelled) |
| `cancellationReason` | string (enum CancellationReason) \| null |
| `channel` | string (enum BookingChannel: customer, manager) |
| `isSeasonal` | boolean |
| `from` | string (data, AAAA-MM-GG) \| null |
| `to` | string (data, AAAA-MM-GG) \| null |
| `customer` | ReservationCustomer (oggetto) \| null |
| `customer.id` | string (UUID) |
| `customer.fullName` | string \| null |
| `customer.email` | string \| null |
| `customer.phoneCountryCode` | string \| null |
| `customer.phone` | string \| null |
| `customer.isBlacklisted` | boolean |
| `customer.marketingConsent` | string (enum MarketingConsentStatus: unknown, granted, withdrawn) \| null |
| `paymentStatus` | string (enum PaymentStatus: paid, partial, unpaid) |
| `amounts` | ReservationAmounts (oggetto) \| null |
| `amounts.subtotal` | number (decimale) |
| `amounts.codeDiscount` | number (decimale) |
| `amounts.discountCode` | string \| null |
| `amounts.manualDiscount` | AdjustmentInput (oggetto) \| null |
| `amounts.manualDiscount.type` | string (enum AdjustmentType: percentage, amount) |
| `amounts.manualDiscount.value` | number (decimale) |
| `amounts.manualDiscount.label` | string \| null |
| `amounts.manualDiscountAmount` | number (decimale) |
| `amounts.surcharge` | AdjustmentInput (oggetto) \| null |
| `amounts.surcharge.type` | string (enum AdjustmentType: percentage, amount) |
| `amounts.surcharge.value` | number (decimale) |
| `amounts.surcharge.label` | string \| null |
| `amounts.surchargeAmount` | number (decimale) |
| `amounts.priceOverride` | number (decimale) \| null |
| `amounts.total` | number (decimale) |
| `amounts.deposit` | number (decimale) |
| `amounts.paid` | number (decimale) |
| `amounts.balanceDue` | number (decimale) |
| `amounts.creditAmount` | number (decimale) |
| `amounts.prevalentPaymentMode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) \| null |
| `amounts.isMarkedPaid` | boolean |
| `note` | string \| null |
| `noteUpdatedAt` | string (ISO 8601, UTC) \| null |
| `noteUpdatedBy` | string (UUID) \| null |
| `customerTags` | string[] |
| `guests[]` | ReservationGuest[] (array di oggetti, chiesto al backend: oggi solo i nomi, string[]) |
| `guests[].id` | string |
| `guests[].fullName` | string |
| `guests[].phoneCountryCode` | string \| null |
| `guests[].phone` | string \| null |
| `guests[].email` | string \| null |
| `lines[]` | ReservationLine[] (array di oggetti) |
| `lines[].id` | string (UUID) |
| `lines[].lineNumber` | string |
| `lines[].spotId` | string (UUID) \| null |
| `lines[].spotLabel` | string \| null |
| `lines[].spotType` | string \| null |
| `lines[].sectorId` | string (UUID) \| null |
| `lines[].sectorName` | string \| null |
| `lines[].from` | string (data, AAAA-MM-GG) |
| `lines[].to` | string (data, AAAA-MM-GG) |
| `lines[].dayPart` | string (enum DayPart: full_day, morning, afternoon) |
| `lines[].seats` | number (intero) |
| `lines[].isArea` | boolean |
| `lines[].priceListId` | string (UUID) \| null |
| `lines[].packageName` | string \| null |
| `lines[].manualPrice` | number (decimale) \| null |
| `lines[].amount` | number (decimale) \| null |
| `lines[].agreementPartnerId` | string (UUID) \| null |
| `lines[].agreementPriceListId` | string (UUID) \| null |
| `lines[].voucherPriceListId` | string (UUID) \| null |
| `lines[].voucherName` | string \| null |
| `lines[].voucherAmount` | number (decimale) \| null |
| `lines[].voucherAdditionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) |
| `lines[].additionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) |
| `lines[].additionals[].priceListId` | string (UUID) \| null |
| `lines[].additionals[].name` | string |
| `lines[].additionals[].quantity` | number (intero) |
| `lines[].additionals[].dates` | string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno) |
| `lines[].additionals[].amount` | number (decimale) \| null |
| `lines[].enteredToday` | boolean |
| `lines[].releasedDays[]` | ReleasedDay[] (array di oggetti, anche vuoto) |
| `lines[].releasedDays[].offerId` | string (UUID) |
| `lines[].releasedDays[].date` | string (data, AAAA-MM-GG) |
| `lines[].releasedDays[].dayPart` | string (enum DayPart: full_day, morning, afternoon) |
| `lines[].releasedDays[].kind` | string (enum ReleaseKind: sharing, absence) |
| `lines[].releasedDays[].state` | string (enum ResaleOfferState: available, reassigned, withdrawn) |
| `lines[].releasedDays[].excludesFromPrice` | boolean |
| `lines[].releasedDays[].takenByReservationId` | string (UUID) \| null |
| `checkedInAt` | string (ISO 8601, UTC) \| null |
| `checkedOutAt` | string (ISO 8601, UTC) \| null |
| `isTrashed` | boolean |
| `trashedAt` | string (ISO 8601, UTC) \| null |
| `createdAt` | string (ISO 8601, UTC) |
| `createdBy` | string (UUID) \| null |
| `updatedAt` | string (ISO 8601, UTC) |
| `updatedByName` | string \| null |
| `warnings` | string[] |
| `group` | ReservationGroup (oggetto) \| null |
| `group.id` | string (UUID) |
| `group.name` | string |
| `group.reservationCount` | number (intero) |
| `isRenewal` | boolean |
| `isSplitPart` | boolean |
| `kind` | string (enum ReservationKind: spot, service) |
| `services[]` | ReservationService[] (array di oggetti) |
| `services[].id` | string (UUID) |
| `services[].serviceId` | string (UUID) \| null |
| `services[].kind` | string (enum ServiceKind: bar, normal, hourly, automatic_price) |
| `services[].name` | string |
| `services[].variant` | string \| null |
| `services[].quantity` | number (intero) |
| `services[].date` | string (data, AAAA-MM-GG) \| null |
| `services[].slotStart` | string (ora, HH:mm:ss) \| null |
| `services[].slotEnd` | string (ora, HH:mm:ss) \| null |
| `services[].timeSlotId` | string (UUID) \| null |
| `services[].amount` | number (decimale) \| null |
| `services[].spotId` | string (UUID) \| null |
| `services[].isPaidWithCard` | boolean |
| `tables[]` | ReservationTable[] (array di oggetti) |
| `tables[].id` | string (UUID) |
| `tables[].tableServiceId` | string (UUID) |
| `tables[].name` | string |
| `tables[].date` | string (data, AAAA-MM-GG) |
| `tables[].slotStart` | string (ora, HH:mm:ss) |
| `tables[].slotEnd` | string (ora, HH:mm:ss) |
| `tables[].covers` | number (intero) |
| `tables[].tableSeats` | number[] (interi) |
| `tables[].depositDue` | number (decimale) \| null |
| `extras[]` | ReservationExtra[] (array di oggetti, anche vuoto) |
| `extras[].id` | string (UUID) |
| `extras[].description` | string |
| `extras[].amount` | number (decimale) |
| `extras[].vatRate` | number (percentuale) |
| `extras[].date` | string (data, AAAA-MM-GG) |
| `extras[].note` | string \| null |
| `extras[].isPaid` | boolean |
| `receipts[]` | ReservationReceipt[] (array di oggetti, anche vuoto) |
| `receipts[].id` | string (UUID) |
| `receipts[].issuedAt` | string (ISO 8601, UTC) |
| `receipts[].amount` | number (decimale) \| null |
| `receipts[].isCancelled` | boolean |
| `entrances[]` | ReservationEntrance[] (array di oggetti, anche vuoto) |
| `entrances[].enteredAt` | string (ISO 8601, UTC) |
| `entrances[].spotLabel` | string \| null |
| `entrances[].sectorName` | string \| null |
| `moves[]` | ReservationMove[] (array di oggetti, anche vuoto) |
| `moves[].id` | string (UUID) |
| `moves[].from` | string (data, AAAA-MM-GG) |
| `moves[].to` | string (data, AAAA-MM-GG) |
| `moves[].fromSpotId` | string (UUID) |
| `moves[].fromSpotLabel` | string \| null |
| `moves[].fromSectorName` | string \| null |
| `moves[].toSpotId` | string (UUID) |
| `moves[].toSpotLabel` | string \| null |
| `moves[].toSectorName` | string \| null |
| `moves[].movedAt` | string (ISO 8601, UTC) |
| `version` | number (intero) |

### GET `/api/booking/reservations/{id}/pdf`

**Payload JSON**

Nessun payload.

**Response JSON**

File (binario), non JSON.

**Payload tabella**

Nessun payload.

**Response tabella**

File (binario), non JSON.

### POST `/api/booking/reservations`

**Payload JSON**

```json
{
  "reservation": "SaveReservationRequest (il corpo di PUT /api/booking/reservations/{id})"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload** (properties)

| Property | Tipo |
| --- | --- |
| `reservation` | SaveReservationRequest (oggetto, il corpo di PUT `/api/booking/reservations/{id}`) |

**Response** (properties)

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### PUT `/api/booking/reservations/{id}`

**Payload JSON**

```json
{
  "customer": {
    "customerId": "string (UUID) | null",
    "fullName": "string | null (al massimo 200 caratteri)",
    "email": "string | null (email, al massimo 255 caratteri)",
    "phoneCountryCode": "string | null (+ facoltativo e da 1 a 6 cifre)",
    "phone": "string | null (solo cifre e spazi, al massimo 32 caratteri)",
    "isGeneric": "boolean"
  },
  "from": "string (data, AAAA-MM-GG)",
  "to": "string (data, AAAA-MM-GG)",
  "dayPart": "string (enum DayPart: full_day, morning, afternoon)",
  "seasonal": "boolean",
  "spots": [
    {
      "spotId": "string (UUID)",
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "priceListId": "string (UUID) | null (null con agreementPriceListId o con il voucher da solo)",
      "agreementPartnerId": "string (UUID) | null",
      "agreementPriceListId": "string (UUID) | null (null con priceListId)",
      "voucherPriceListId": "string (UUID) | null",
      "manualPrice": "number (decimale) | null",
      "seats": "number (intero, 1-500) | null",
      "voucherAdditionals": "AdditionalInput[] (come additionals)",
      "additionals": [
        {
          "priceListId": "string (UUID)",
          "quantity": "number (intero, 1-100)",
          "dates": "string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno)"
        }
      ]
    }
  ],
  "discountCode": "string | null",
  "manualDiscount": {
    "type": "string (enum AdjustmentType: percentage, amount)",
    "value": "number (decimale)",
    "label": "string | null"
  },
  "surcharge": {
    "type": "string (enum AdjustmentType: percentage, amount)",
    "value": "number (decimale)",
    "label": "string | null"
  },
  "priceOverride": "number (decimale, 0-1.000.000) | null",
  "note": "string | null (al massimo 4000 caratteri)",
  "customerTags": "string[] (al massimo 20)",
  "guests": [
    {
      "id": "string | null (null per un ospite nuovo)",
      "fullName": "string (al massimo 160 caratteri)",
      "phoneCountryCode": "string | null (+ facoltativo e da 1 a 6 cifre)",
      "phone": "string | null (solo cifre e spazi, al massimo 32 caratteri)",
      "email": "string | null (email, al massimo 255 caratteri)"
    }
  ],
  "services": [
    {
      "serviceId": "string (UUID)",
      "quantity": "number (intero, 1-500)",
      "variant": "string | null (al massimo 100 caratteri)",
      "date": "string (data, AAAA-MM-GG)",
      "timeSlotId": "string (UUID) | null",
      "startTime": "string (ora, HH:mm:ss) | null",
      "manualPrice": "number (decimale) | null",
      "spotId": "string (UUID) | null",
      "lineId": "string (UUID) | null"
    }
  ],
  "confirmBlacklisted": "boolean",
  "confirmCapacity": "boolean"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "bookingNumber": "string",
  "reservationCode": "string",
  "status": "string (enum ReservationStatus: pending, confirmed, cancelled)",
  "cancellationReason": "string (enum CancellationReason) | null",
  "channel": "string (enum BookingChannel: customer, manager)",
  "isSeasonal": "boolean",
  "from": "string (data, AAAA-MM-GG) | null",
  "to": "string (data, AAAA-MM-GG) | null",
  "customer": {
    "id": "string (UUID)",
    "fullName": "string | null",
    "email": "string | null",
    "phoneCountryCode": "string | null",
    "phone": "string | null",
    "isBlacklisted": "boolean",
    "marketingConsent": "string (enum MarketingConsentStatus: unknown, granted, withdrawn) | null"
  },
  "paymentStatus": "string (enum PaymentStatus: paid, partial, unpaid)",
  "amounts": {
    "subtotal": "number (decimale)",
    "codeDiscount": "number (decimale)",
    "discountCode": "string | null",
    "manualDiscount": {
      "type": "string (enum AdjustmentType: percentage, amount)",
      "value": "number (decimale)",
      "label": "string | null"
    },
    "manualDiscountAmount": "number (decimale)",
    "surcharge": {
      "type": "string (enum AdjustmentType: percentage, amount)",
      "value": "number (decimale)",
      "label": "string | null"
    },
    "surchargeAmount": "number (decimale)",
    "priceOverride": "number (decimale) | null",
    "total": "number (decimale)",
    "deposit": "number (decimale)",
    "paid": "number (decimale)",
    "balanceDue": "number (decimale)",
    "creditAmount": "number (decimale)",
    "prevalentPaymentMode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) | null",
    "isMarkedPaid": "boolean"
  },
  "note": "string | null",
  "noteUpdatedAt": "string (ISO 8601, UTC) | null",
  "noteUpdatedBy": "string (UUID) | null",
  "customerTags": "string[]",
  "guests": [
    {
      "id": "string",
      "fullName": "string",
      "phoneCountryCode": "string | null",
      "phone": "string | null",
      "email": "string | null"
    }
  ],
  "lines": [
    {
      "id": "string (UUID)",
      "lineNumber": "string",
      "spotId": "string (UUID) | null",
      "spotLabel": "string | null",
      "spotType": "string | null",
      "sectorId": "string (UUID) | null",
      "sectorName": "string | null",
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "dayPart": "string (enum DayPart: full_day, morning, afternoon)",
      "seats": "number (intero)",
      "isArea": "boolean",
      "priceListId": "string (UUID) | null",
      "packageName": "string | null",
      "manualPrice": "number (decimale) | null",
      "amount": "number (decimale) | null",
      "agreementPartnerId": "string (UUID) | null",
      "agreementPriceListId": "string (UUID) | null",
      "voucherPriceListId": "string (UUID) | null",
      "voucherName": "string | null",
      "voucherAmount": "number (decimale) | null",
      "voucherAdditionals": "ReservationAdditional[] (come additionals)",
      "additionals": [
        {
          "priceListId": "string (UUID) | null",
          "name": "string",
          "quantity": "number (intero)",
          "dates": "string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno)",
          "amount": "number (decimale) | null"
        }
      ],
      "enteredToday": "boolean",
      "releasedDays": [
        {
          "offerId": "string (UUID)",
          "date": "string (data, AAAA-MM-GG)",
          "dayPart": "string (enum DayPart: full_day, morning, afternoon)",
          "kind": "string (enum ReleaseKind: sharing, absence)",
          "state": "string (enum ResaleOfferState: available, reassigned, withdrawn)",
          "excludesFromPrice": "boolean",
          "takenByReservationId": "string (UUID) | null"
        }
      ]
    }
  ],
  "checkedInAt": "string (ISO 8601, UTC) | null",
  "checkedOutAt": "string (ISO 8601, UTC) | null",
  "isTrashed": "boolean",
  "trashedAt": "string (ISO 8601, UTC) | null",
  "createdAt": "string (ISO 8601, UTC)",
  "createdBy": "string (UUID) | null",
  "updatedAt": "string (ISO 8601, UTC)",
  "updatedByName": "string | null",
  "warnings": "string[]",
  "group": {
    "id": "string (UUID)",
    "name": "string",
    "reservationCount": "number (intero)"
  },
  "isRenewal": "boolean",
  "isSplitPart": "boolean",
  "kind": "string (enum ReservationKind: spot, service)",
  "services": [
    {
      "id": "string (UUID)",
      "serviceId": "string (UUID) | null",
      "kind": "string (enum ServiceKind: bar, normal, hourly, automatic_price)",
      "name": "string",
      "variant": "string | null",
      "quantity": "number (intero)",
      "date": "string (data, AAAA-MM-GG) | null",
      "slotStart": "string (ora, HH:mm:ss) | null",
      "slotEnd": "string (ora, HH:mm:ss) | null",
      "timeSlotId": "string (UUID) | null",
      "amount": "number (decimale) | null",
      "spotId": "string (UUID) | null",
      "isPaidWithCard": "boolean"
    }
  ],
  "tables": [
    {
      "id": "string (UUID)",
      "tableServiceId": "string (UUID)",
      "name": "string",
      "date": "string (data, AAAA-MM-GG)",
      "slotStart": "string (ora, HH:mm:ss)",
      "slotEnd": "string (ora, HH:mm:ss)",
      "covers": "number (intero)",
      "tableSeats": "number[] (interi)",
      "depositDue": "number (decimale) | null"
    }
  ],
  "extras": [
    {
      "id": "string (UUID)",
      "description": "string",
      "amount": "number (decimale)",
      "vatRate": "number (percentuale)",
      "date": "string (data, AAAA-MM-GG)",
      "note": "string | null",
      "isPaid": "boolean"
    }
  ],
  "receipts": [
    {
      "id": "string (UUID)",
      "issuedAt": "string (ISO 8601, UTC)",
      "amount": "number (decimale) | null",
      "isCancelled": "boolean"
    }
  ],
  "entrances": [
    {
      "enteredAt": "string (ISO 8601, UTC)",
      "spotLabel": "string | null",
      "sectorName": "string | null"
    }
  ],
  "moves": [
    {
      "id": "string (UUID)",
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "fromSpotId": "string (UUID)",
      "fromSpotLabel": "string | null",
      "fromSectorName": "string | null",
      "toSpotId": "string (UUID)",
      "toSpotLabel": "string | null",
      "toSectorName": "string | null",
      "movedAt": "string (ISO 8601, UTC)"
    }
  ],
  "version": "number (intero)"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `customer` | CustomerInput (oggetto) \| null |
| `customer.customerId` | string (UUID) \| null |
| `customer.fullName` | string \| null (al massimo 200 caratteri) |
| `customer.email` | string \| null (email, al massimo 255 caratteri) |
| `customer.phoneCountryCode` | string \| null (+ facoltativo e da 1 a 6 cifre) |
| `customer.phone` | string \| null (solo cifre e spazi, al massimo 32 caratteri) |
| `customer.isGeneric` | boolean |
| `from` | string (data, AAAA-MM-GG) |
| `to` | string (data, AAAA-MM-GG) |
| `dayPart` | string (enum DayPart: full_day, morning, afternoon) |
| `seasonal` | boolean |
| `spots[]` | ReservationSpotInput[] (array di oggetti, al massimo 50) |
| `spots[].spotId` | string (UUID) |
| `spots[].from` | string (data, AAAA-MM-GG) |
| `spots[].to` | string (data, AAAA-MM-GG) |
| `spots[].priceListId` | string (UUID) \| null (null con agreementPriceListId o con il voucher da solo) |
| `spots[].agreementPartnerId` | string (UUID) \| null |
| `spots[].agreementPriceListId` | string (UUID) \| null (null con priceListId) |
| `spots[].voucherPriceListId` | string (UUID) \| null |
| `spots[].manualPrice` | number (decimale) \| null |
| `spots[].seats` | number (intero, 1-500) \| null |
| `spots[].additionals[]` | AdditionalInput[] (array di oggetti, anche vuoto) |
| `spots[].additionals[].priceListId` | string (UUID) |
| `spots[].additionals[].quantity` | number (intero, 1-100) |
| `spots[].additionals[].dates` | string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno) |
| `spots[].voucherAdditionals[]` | AdditionalInput[] (array di oggetti, anche vuoto) |
| `discountCode` | string \| null |
| `manualDiscount` | AdjustmentInput (oggetto) \| null |
| `manualDiscount.type` | string (enum AdjustmentType: percentage, amount) |
| `manualDiscount.value` | number (decimale) |
| `manualDiscount.label` | string \| null |
| `surcharge` | AdjustmentInput (oggetto) \| null |
| `surcharge.type` | string (enum AdjustmentType: percentage, amount) |
| `surcharge.value` | number (decimale) |
| `surcharge.label` | string \| null |
| `priceOverride` | number (decimale, 0-1.000.000) \| null |
| `note` | string \| null (al massimo 4000 caratteri) |
| `customerTags` | string[] (al massimo 20) |
| `guests[]` | ReservationGuest[] (array di oggetti, al massimo 50; chiesto al backend: oggi solo i nomi, string[]) |
| `guests[].id` | string \| null (null per un ospite nuovo) |
| `guests[].fullName` | string (al massimo 160 caratteri) |
| `guests[].phoneCountryCode` | string \| null (+ facoltativo e da 1 a 6 cifre) |
| `guests[].phone` | string \| null (solo cifre e spazi, al massimo 32 caratteri) |
| `guests[].email` | string \| null (email, al massimo 255 caratteri) |
| `services[]` | ReservationServiceInput[] \| null (array di oggetti, al massimo 200) |
| `services[].serviceId` | string (UUID) |
| `services[].quantity` | number (intero, 1-500) |
| `services[].variant` | string \| null (al massimo 100 caratteri) |
| `services[].date` | string (data, AAAA-MM-GG) |
| `services[].timeSlotId` | string (UUID) \| null |
| `services[].startTime` | string (ora, HH:mm:ss) \| null |
| `services[].manualPrice` | number (decimale) \| null |
| `services[].spotId` | string (UUID) \| null |
| `services[].lineId` | string (UUID) \| null |
| `confirmBlacklisted` | boolean |
| `confirmCapacity` | boolean |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `bookingNumber` | string |
| `reservationCode` | string |
| `status` | string (enum ReservationStatus: pending, confirmed, cancelled) |
| `cancellationReason` | string (enum CancellationReason) \| null |
| `channel` | string (enum BookingChannel: customer, manager) |
| `isSeasonal` | boolean |
| `from` | string (data, AAAA-MM-GG) \| null |
| `to` | string (data, AAAA-MM-GG) \| null |
| `customer` | ReservationCustomer (oggetto) \| null |
| `customer.id` | string (UUID) |
| `customer.fullName` | string \| null |
| `customer.email` | string \| null |
| `customer.phoneCountryCode` | string \| null |
| `customer.phone` | string \| null |
| `customer.isBlacklisted` | boolean |
| `customer.marketingConsent` | string (enum MarketingConsentStatus: unknown, granted, withdrawn) \| null |
| `paymentStatus` | string (enum PaymentStatus: paid, partial, unpaid) |
| `amounts` | ReservationAmounts (oggetto) \| null |
| `amounts.subtotal` | number (decimale) |
| `amounts.codeDiscount` | number (decimale) |
| `amounts.discountCode` | string \| null |
| `amounts.manualDiscount` | AdjustmentInput (oggetto) \| null |
| `amounts.manualDiscount.type` | string (enum AdjustmentType: percentage, amount) |
| `amounts.manualDiscount.value` | number (decimale) |
| `amounts.manualDiscount.label` | string \| null |
| `amounts.manualDiscountAmount` | number (decimale) |
| `amounts.surcharge` | AdjustmentInput (oggetto) \| null |
| `amounts.surcharge.type` | string (enum AdjustmentType: percentage, amount) |
| `amounts.surcharge.value` | number (decimale) |
| `amounts.surcharge.label` | string \| null |
| `amounts.surchargeAmount` | number (decimale) |
| `amounts.priceOverride` | number (decimale) \| null |
| `amounts.total` | number (decimale) |
| `amounts.deposit` | number (decimale) |
| `amounts.paid` | number (decimale) |
| `amounts.balanceDue` | number (decimale) |
| `amounts.creditAmount` | number (decimale) |
| `amounts.prevalentPaymentMode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) \| null |
| `amounts.isMarkedPaid` | boolean |
| `note` | string \| null |
| `noteUpdatedAt` | string (ISO 8601, UTC) \| null |
| `noteUpdatedBy` | string (UUID) \| null |
| `customerTags` | string[] |
| `guests[]` | ReservationGuest[] (array di oggetti, chiesto al backend: oggi solo i nomi, string[]) |
| `guests[].id` | string |
| `guests[].fullName` | string |
| `guests[].phoneCountryCode` | string \| null |
| `guests[].phone` | string \| null |
| `guests[].email` | string \| null |
| `lines[]` | ReservationLine[] (array di oggetti) |
| `lines[].id` | string (UUID) |
| `lines[].lineNumber` | string |
| `lines[].spotId` | string (UUID) \| null |
| `lines[].spotLabel` | string \| null |
| `lines[].spotType` | string \| null |
| `lines[].sectorId` | string (UUID) \| null |
| `lines[].sectorName` | string \| null |
| `lines[].from` | string (data, AAAA-MM-GG) |
| `lines[].to` | string (data, AAAA-MM-GG) |
| `lines[].dayPart` | string (enum DayPart: full_day, morning, afternoon) |
| `lines[].seats` | number (intero) |
| `lines[].isArea` | boolean |
| `lines[].priceListId` | string (UUID) \| null |
| `lines[].packageName` | string \| null |
| `lines[].manualPrice` | number (decimale) \| null |
| `lines[].amount` | number (decimale) \| null |
| `lines[].agreementPartnerId` | string (UUID) \| null |
| `lines[].agreementPriceListId` | string (UUID) \| null |
| `lines[].voucherPriceListId` | string (UUID) \| null |
| `lines[].voucherName` | string \| null |
| `lines[].voucherAmount` | number (decimale) \| null |
| `lines[].voucherAdditionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) |
| `lines[].additionals[]` | ReservationAdditional[] (array di oggetti, anche vuoto) |
| `lines[].additionals[].priceListId` | string (UUID) \| null |
| `lines[].additionals[].name` | string |
| `lines[].additionals[].quantity` | number (intero) |
| `lines[].additionals[].dates` | string[] (date, AAAA-MM-GG; vuoto = tutto il soggiorno) |
| `lines[].additionals[].amount` | number (decimale) \| null |
| `lines[].enteredToday` | boolean |
| `lines[].releasedDays[]` | ReleasedDay[] (array di oggetti, anche vuoto) |
| `lines[].releasedDays[].offerId` | string (UUID) |
| `lines[].releasedDays[].date` | string (data, AAAA-MM-GG) |
| `lines[].releasedDays[].dayPart` | string (enum DayPart: full_day, morning, afternoon) |
| `lines[].releasedDays[].kind` | string (enum ReleaseKind: sharing, absence) |
| `lines[].releasedDays[].state` | string (enum ResaleOfferState: available, reassigned, withdrawn) |
| `lines[].releasedDays[].excludesFromPrice` | boolean |
| `lines[].releasedDays[].takenByReservationId` | string (UUID) \| null |
| `checkedInAt` | string (ISO 8601, UTC) \| null |
| `checkedOutAt` | string (ISO 8601, UTC) \| null |
| `isTrashed` | boolean |
| `trashedAt` | string (ISO 8601, UTC) \| null |
| `createdAt` | string (ISO 8601, UTC) |
| `createdBy` | string (UUID) \| null |
| `updatedAt` | string (ISO 8601, UTC) |
| `updatedByName` | string \| null |
| `warnings` | string[] |
| `group` | ReservationGroup (oggetto) \| null |
| `group.id` | string (UUID) |
| `group.name` | string |
| `group.reservationCount` | number (intero) |
| `isRenewal` | boolean |
| `isSplitPart` | boolean |
| `kind` | string (enum ReservationKind: spot, service) |
| `services[]` | ReservationService[] (array di oggetti) |
| `services[].id` | string (UUID) |
| `services[].serviceId` | string (UUID) \| null |
| `services[].kind` | string (enum ServiceKind: bar, normal, hourly, automatic_price) |
| `services[].name` | string |
| `services[].variant` | string \| null |
| `services[].quantity` | number (intero) |
| `services[].date` | string (data, AAAA-MM-GG) \| null |
| `services[].slotStart` | string (ora, HH:mm:ss) \| null |
| `services[].slotEnd` | string (ora, HH:mm:ss) \| null |
| `services[].timeSlotId` | string (UUID) \| null |
| `services[].amount` | number (decimale) \| null |
| `services[].spotId` | string (UUID) \| null |
| `services[].isPaidWithCard` | boolean |
| `tables[]` | ReservationTable[] (array di oggetti) |
| `tables[].id` | string (UUID) |
| `tables[].tableServiceId` | string (UUID) |
| `tables[].name` | string |
| `tables[].date` | string (data, AAAA-MM-GG) |
| `tables[].slotStart` | string (ora, HH:mm:ss) |
| `tables[].slotEnd` | string (ora, HH:mm:ss) |
| `tables[].covers` | number (intero) |
| `tables[].tableSeats` | number[] (interi) |
| `tables[].depositDue` | number (decimale) \| null |
| `extras[]` | ReservationExtra[] (array di oggetti, anche vuoto) |
| `extras[].id` | string (UUID) |
| `extras[].description` | string |
| `extras[].amount` | number (decimale) |
| `extras[].vatRate` | number (percentuale) |
| `extras[].date` | string (data, AAAA-MM-GG) |
| `extras[].note` | string \| null |
| `extras[].isPaid` | boolean |
| `receipts[]` | ReservationReceipt[] (array di oggetti, anche vuoto) |
| `receipts[].id` | string (UUID) |
| `receipts[].issuedAt` | string (ISO 8601, UTC) |
| `receipts[].amount` | number (decimale) \| null |
| `receipts[].isCancelled` | boolean |
| `entrances[]` | ReservationEntrance[] (array di oggetti, anche vuoto) |
| `entrances[].enteredAt` | string (ISO 8601, UTC) |
| `entrances[].spotLabel` | string \| null |
| `entrances[].sectorName` | string \| null |
| `moves[]` | ReservationMove[] (array di oggetti, anche vuoto) |
| `moves[].id` | string (UUID) |
| `moves[].from` | string (data, AAAA-MM-GG) |
| `moves[].to` | string (data, AAAA-MM-GG) |
| `moves[].fromSpotId` | string (UUID) |
| `moves[].fromSpotLabel` | string \| null |
| `moves[].fromSectorName` | string \| null |
| `moves[].toSpotId` | string (UUID) |
| `moves[].toSpotLabel` | string \| null |
| `moves[].toSectorName` | string \| null |
| `moves[].movedAt` | string (ISO 8601, UTC) |
| `version` | number (intero) |

### POST `/api/booking/reservations/{id}/check-in`

**Payload JSON**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/check-out`

**Payload JSON**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/mark-paid`

**Payload JSON**

```json
{
  "mode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other) | null"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) \| null |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### DELETE `/api/booking/reservations/{id}/mark-paid`

**Payload JSON**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/payments`

**Payload JSON**

```json
{
  "amount": "number (decimale)",
  "mode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other) | null",
  "isDeposit": "boolean",
  "confirmOverBalance": "boolean",
  "date": "string (data, AAAA-MM-GG)",
  "note": "string | null"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `amount` | number (decimale) |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) \| null |
| `isDeposit` | boolean |
| `confirmOverBalance` | boolean |
| `date` | string (data, AAAA-MM-GG) |
| `note` | string \| null |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/extras`

**Payload JSON**

```json
{
  "description": "string",
  "amount": "number (decimale)",
  "vatRate": "number (percentuale: 22, 10, 4, 0)",
  "date": "string (data, AAAA-MM-GG)",
  "note": "string | null",
  "paid": "boolean",
  "mode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other) | null"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `description` | string |
| `amount` | number (decimale) |
| `vatRate` | number (percentuale: 22, 10, 4, 0) |
| `date` | string (data, AAAA-MM-GG) |
| `note` | string \| null |
| `paid` | boolean |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) \| null |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### PUT `/api/booking/reservations/{id}/extras/{extraId}`

**Payload JSON**

```json
{
  "description": "string",
  "amount": "number (decimale)",
  "vatRate": "number (percentuale: 22, 10, 4, 0)",
  "date": "string (data, AAAA-MM-GG)",
  "note": "string | null"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `description` | string |
| `amount` | number (decimale) |
| `vatRate` | number (percentuale: 22, 10, 4, 0) |
| `date` | string (data, AAAA-MM-GG) |
| `note` | string \| null |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### DELETE `/api/booking/reservations/{id}/extras/{extraId}`

**Payload JSON**

Nessun corpo: gli id della prenotazione e dell'extra vanno nell'indirizzo.

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

Nessun corpo: gli id della prenotazione e dell'extra vanno nell'indirizzo.

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/card-services`

**Payload JSON**

```json
{
  "services": [
    {
      "serviceId": "string (UUID)",
      "quantity": "number (intero)",
      "variant": "string | null",
      "date": "string (data, AAAA-MM-GG)",
      "timeSlotId": "string (UUID) | null",
      "startTime": "string (ora, HH:mm:ss) | null"
    }
  ],
  "confirmCapacity": "boolean"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `services[]` | CardServiceInput[] (array di oggetti) |
| `services[].serviceId` | string (UUID) |
| `services[].quantity` | number (intero) |
| `services[].variant` | string \| null |
| `services[].date` | string (data, AAAA-MM-GG) |
| `services[].timeSlotId` | string (UUID) \| null |
| `services[].startTime` | string (ora, HH:mm:ss) \| null |
| `confirmCapacity` | boolean |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### DELETE `/api/booking/reservations/{id}/card-services/{lineId}`

**Payload JSON**

Nessun corpo: gli id della prenotazione e del servizio vanno nell'indirizzo.

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

Nessun corpo: gli id della prenotazione e del servizio vanno nell'indirizzo.

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### GET `/api/booking/reservations/{id}/attachments`

**Payload JSON**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "fileName": "string",
    "contentType": "string (application/pdf, image/jpeg, image/png)",
    "sizeBytes": "number (intero)",
    "createdAt": "string (ISO 8601, UTC)",
    "uploadedBy": "string (UUID) | null",
    "url": "string (URL) | null",
    "fileDeletedAt": "string (ISO 8601, UTC) | null"
  }
]
```

**Payload tabella**

Nessun corpo: l'id della prenotazione va nell'indirizzo.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].fileName` | string |
| `[].contentType` | string (application/pdf, image/jpeg, image/png) |
| `[].sizeBytes` | number (intero) |
| `[].createdAt` | string (ISO 8601, UTC) |
| `[].uploadedBy` | string (UUID) \| null |
| `[].url` | string (URL) \| null |
| `[].fileDeletedAt` | string (ISO 8601, UTC) \| null |

### POST `/api/booking/reservations/{id}/attachments`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "fileName": "string",
  "contentType": "string (application/pdf, image/jpeg, image/png)",
  "sizeBytes": "number (intero)",
  "createdAt": "string (ISO 8601, UTC)",
  "uploadedBy": "string (UUID) | null",
  "url": "string (URL) | null",
  "fileDeletedAt": "string (ISO 8601, UTC) | null"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `fileName` | string |
| `contentType` | string (application/pdf, image/jpeg, image/png) |
| `sizeBytes` | number (intero) |
| `createdAt` | string (ISO 8601, UTC) |
| `uploadedBy` | string (UUID) \| null |
| `url` | string (URL) \| null |
| `fileDeletedAt` | string (ISO 8601, UTC) \| null |

### DELETE `/api/booking/reservations/{id}/attachments/{attachmentId}`

**Payload JSON**

Nessun corpo: gli id della prenotazione e del file vanno nell'indirizzo.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun corpo: gli id della prenotazione e del file vanno nell'indirizzo.

**Response tabella**

Nessun corpo (204).

### POST `/api/booking/reservations/{id}/entrances`

**Payload JSON**

```json
{
  "lineId": "string (UUID)"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `lineId` | string (UUID) |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/repeat-plan`

**Payload JSON**

```json
{
  "spotId": "string (UUID)",
  "from": "string (data, AAAA-MM-GG)",
  "to": "string (data, AAAA-MM-GG)",
  "weekdays": ["number (intero, da 1 lunedì a 7 domenica)"],
  "dayPart": "string (enum DayPart)",
  "excludeReservationId": "string (UUID) | null"
}
```

**Response JSON**

```json
{
  "spotId": "string (UUID)",
  "blocks": [
    {
      "from": "string (data, AAAA-MM-GG)",
      "to": "string (data, AAAA-MM-GG)",
      "busyDays": ["string (data, AAAA-MM-GG)"]
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `spotId` | string (UUID) |
| `from` | string (data, AAAA-MM-GG) |
| `to` | string (data, AAAA-MM-GG) |
| `weekdays[]` | number[] (interi, da 1 lunedì a 7 domenica) |
| `dayPart` | string (enum DayPart) |
| `excludeReservationId` | string (UUID) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `spotId` | string (UUID) |
| `blocks[]` | RepeatBlock[] (array di oggetti) |
| `blocks[].from` | string (data, AAAA-MM-GG) |
| `blocks[].to` | string (data, AAAA-MM-GG) |
| `blocks[].busyDays[]` | string[] (date, AAAA-MM-GG) |

### POST `/api/booking/reservations/{id}/move`

**Payload JSON**

```json
{
  "lineId": "string (UUID)",
  "toSpotId": "string (UUID)",
  "from": "string (data, AAAA-MM-GG)",
  "to": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `lineId` | string (UUID) |
| `toSpotId` | string (UUID) |
| `from` | string (data, AAAA-MM-GG) |
| `to` | string (data, AAAA-MM-GG) |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### DELETE `/api/booking/reservations/{id}/moves/{moveId}`

**Payload JSON**

Nessun corpo: gli id della prenotazione e dello spostamento vanno nell'indirizzo.

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

Nessun corpo: gli id della prenotazione e dello spostamento vanno nell'indirizzo.

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/released-days`

**Payload JSON**

```json
{
  "kind": "string (enum ReleaseKind: sharing, absence)",
  "lineId": "string (UUID)",
  "dates": ["string (data, AAAA-MM-GG)"],
  "recalculatePrice": "boolean"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `kind` | string (enum ReleaseKind: sharing, absence) |
| `lineId` | string (UUID) |
| `dates[]` | string[] (date, AAAA-MM-GG) |
| `recalculatePrice` | boolean |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/released-days/withdraw`

**Payload JSON**

```json
{
  "offerIds": ["string (UUID)"]
}
```

**Response JSON**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `offerIds[]` | string[] (UUID) |

**Response tabella**

Lo stesso corpo di GET `/api/booking/reservations/{id}`.

### POST `/api/booking/reservations/{id}/split`

**Payload JSON**

```json
{
  "mode": "string (enum SplitMode: proportional, manual)",
  "shares": [
    {
      "spotId": "string (UUID)",
      "total": "number (€)",
      "paid": "number (€) | null"
    }
  ]
}
```

**Response JSON**

```json
{
  "reservations": "Reservation[] (come GET /api/booking/reservations/{id})"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `mode` | string (enum SplitMode: proportional, manual) |
| `shares[]` | SplitShare[] (array di oggetti, solo con manual) \| null |
| `shares[].spotId` | string (UUID) |
| `shares[].total` | number (€) |
| `shares[].paid` | number (€) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `reservations[]` | Reservation[] (come GET `/api/booking/reservations/{id}`) |

### POST `/api/payment/reservations/{id}/payment-links`

**Payload JSON**

```json
{
  "amount": "number (€)",
  "expiresAt": "string (data e ora UTC, ISO 8601)",
  "cancelReservationOnExpiry": "boolean",
  "sendEmail": "boolean",
  "atBookingCreation": "boolean"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "lastSentAt": "string (data e ora UTC, ISO 8601) | null"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `amount` | number (€) |
| `expiresAt` | string (data e ora UTC, ISO 8601) |
| `cancelReservationOnExpiry` | boolean |
| `sendEmail` | boolean |
| `atBookingCreation` | boolean |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `lastSentAt` | string (data e ora UTC, ISO 8601) \| null |

### GET `/api/payment/reservations/{id}/entries`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "reservationId": "string (UUID) | null",
    "type": "string (enum LedgerEntryType: deposit, payment, expense, refund, adjustment)",
    "mode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) | null",
    "source": "string (enum LedgerSource: manual, online_gateway, payment_link, pos_ofsale, pos_teamsystem, wallet, agreement, reservation_split, opening_balance)",
    "online": "boolean",
    "amount": "number (decimale, con segno)",
    "occurredAt": "string (ISO 8601, UTC)",
    "note": "string | null",
    "recordedByUserId": "string (UUID) | null"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].reservationId` | string (UUID) \| null |
| `[].type` | string (enum LedgerEntryType: deposit, payment, expense, refund, adjustment) |
| `[].mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other, prepaid_card, online_card, paypal, klarna, satispay) \| null |
| `[].source` | string (enum LedgerSource: manual, online_gateway, payment_link, pos_ofsale, pos_teamsystem, wallet, agreement, reservation_split, opening_balance) |
| `[].online` | boolean |
| `[].amount` | number (decimale, con segno) |
| `[].occurredAt` | string (ISO 8601, UTC) |
| `[].note` | string \| null |
| `[].recordedByUserId` | string (UUID) \| null |

### PUT `/api/payment/entries/{id}`

**Payload JSON**

```json
{
  "amount": "number (decimale)",
  "mode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other) | null",
  "confirmOverBalance": "boolean",
  "date": "string (data, AAAA-MM-GG)",
  "note": "string | null"
}
```

**Response JSON**

Una voce di GET `/api/payment/reservations/{id}/entries`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `amount` | number (decimale) |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) \| null |
| `confirmOverBalance` | boolean |
| `date` | string (data, AAAA-MM-GG) |
| `note` | string \| null |

**Response tabella**

Una voce di GET `/api/payment/reservations/{id}/entries`.

### DELETE `/api/payment/entries/{id}`

**Payload JSON**

Nessun corpo: l'id del pagamento va nell'indirizzo.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun corpo: l'id del pagamento va nell'indirizzo.

**Response tabella**

Nessun corpo (204).

# Magazzino

### GET `/api/payment/prepaid-cards/by-customer/{customerId}`

**Payload JSON**

Nessun corpo: l'id del cliente va nell'indirizzo.

**Response JSON**

```json
{
  "id": "string (UUID)",
  "cardNumber": "string",
  "customerId": "string (UUID)",
  "customerName": "string | null",
  "email": "string | null",
  "balance": "number (decimale, €)",
  "openedAt": "string (ISO 8601, UTC)",
  "lastMovementAt": "string (ISO 8601, UTC) | null",
  "movements": [
    {
      "id": "string (UUID)",
      "source": "string (enum PrepaidCardMovementSource: top_up, service_consumption, resale_credit_earned, reservation_settlement, reversal, adjustment, expiry)",
      "amount": "number (decimale, €)",
      "balanceAfter": "number (decimale, €)",
      "occurredAt": "string (ISO 8601, UTC)",
      "items": [
        {
          "description": "string",
          "quantity": "number (intero)",
          "unitPrice": "number (decimale, €)",
          "lineTotal": "number (decimale, €)"
        }
      ],
      "reversible": "boolean"
    }
  ]
}
```

Senza tessera, nessun corpo (204).

**Payload tabella**

Nessun corpo: l'id del cliente va nell'indirizzo.

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `cardNumber` | string |
| `customerId` | string (UUID) |
| `customerName` | string \| null |
| `email` | string \| null |
| `balance` | number (decimale, €) |
| `openedAt` | string (ISO 8601, UTC) |
| `lastMovementAt` | string (ISO 8601, UTC) \| null |
| `movements[].id` | string (UUID) |
| `movements[].source` | string (enum PrepaidCardMovementSource: top_up, service_consumption, resale_credit_earned, reservation_settlement, reversal, adjustment, expiry) |
| `movements[].amount` | number (decimale, €) |
| `movements[].balanceAfter` | number (decimale, €) |
| `movements[].occurredAt` | string (ISO 8601, UTC) |
| `movements[].items[].description` | string |
| `movements[].items[].quantity` | number (intero) |
| `movements[].items[].unitPrice` | number (decimale, €) |
| `movements[].items[].lineTotal` | number (decimale, €) |
| `movements[].reversible` | boolean |

### POST `/api/payment/prepaid-cards`

**Payload JSON**

```json
{
  "customerId": "string (UUID)"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/payment/prepaid-cards/by-customer/{customerId}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `customerId` | string (UUID) |

**Response tabella**

Lo stesso corpo di GET `/api/payment/prepaid-cards/by-customer/{customerId}`.

### POST `/api/payment/prepaid-cards/{id}/top-ups`

**Payload JSON**

```json
{
  "amount": "number (decimale, €)",
  "mode": "string (enum PaymentMode: cash, credit_card, bank_transfer, other) | null"
}
```

**Response JSON**

Lo stesso corpo di GET `/api/payment/prepaid-cards/by-customer/{customerId}`.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `amount` | number (decimale, €) |
| `mode` | string (enum PaymentMode: cash, credit_card, bank_transfer, other) \| null |

**Response tabella**

Lo stesso corpo di GET `/api/payment/prepaid-cards/by-customer/{customerId}`.

### POST `/api/payment/prepaid-cards/{id}/send`

**Payload JSON**

Nessun corpo: l'id della tessera va nell'indirizzo.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun corpo: l'id della tessera va nell'indirizzo.

**Response tabella**

Nessun corpo (204).

### DELETE `/api/payment/prepaid-cards/{id}`

**Payload JSON**

Nessun corpo: l'id della tessera va nell'indirizzo e `confirm` (boolean) nella query.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `confirm` (nella query) | boolean |

**Response tabella**

Nessun corpo (204).

## POST `/api/catalog/inventory-items/warehouse-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idArticle": "string (UUID)",
      "name": "string",
      "totalQuantity": "number (intero)",
      "availableQuantity": "number (intero)",
      "lowStockThreshold": "number (intero) | null",
      "lowStockAlertEnabled": "boolean"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | WarehouseItem[] (array di oggetti) |
| `rows[].idArticle` | string (UUID) |
| `rows[].name` | string |
| `rows[].totalQuantity` | number (intero) |
| `rows[].availableQuantity` | number (intero) |
| `rows[].lowStockThreshold` | number (intero) \| null |
| `rows[].lowStockAlertEnabled` | boolean |

# Configurazione

## GET `/api/catalog/map`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "settings": {
    "rows": "number (intero)",
    "columns": "number (intero)",
    "tiltDegrees": "number (intero)",
    "backgroundColor": "string (#RRGGBB) | null",
    "background": {
      "iconId": "string (UUID) | null",
      "name": "string | null",
      "url": "string (URL) | null",
      "isCustom": "boolean"
    },
    "icons": {
      "umbrella": {
        "free": {
          "iconId": "string (UUID) | null",
          "name": "string | null",
          "url": "string (URL) | null",
          "isDefault": "boolean"
        },
        "occupied": {
          "iconId": "string (UUID) | null",
          "name": "string | null",
          "url": "string (URL) | null",
          "isDefault": "boolean"
        }
      },
      "customArticles": [
        {
          "variant": "number (intero)",
          "icons": {
            "free": {
              "iconId": "string (UUID) | null",
              "name": "string | null",
              "url": "string (URL) | null",
              "isDefault": "boolean"
            },
            "occupied": {
              "iconId": "string (UUID) | null",
              "name": "string | null",
              "url": "string (URL) | null",
              "isDefault": "boolean"
            }
          }
        }
      ]
    },
    "resetDeletesBookings": "boolean",
    "backgroundVersion": "string",
    "configurationVersion": "string"
  },
  "spots": [
    {
      "id": "string (UUID)",
      "row": "number",
      "column": "number",
      "rowSpan": "number",
      "columnSpan": "number",
      "spotType": "string",
      "label": "string | null",
      "sectorId": "string (UUID) | null",
      "isArea": "boolean",
      "areaSeatCount": "number | null",
      "isAgreementOnly": "boolean",
      "rotationDegrees": "number",
      "offsetX": "number",
      "offsetY": "number",
      "beachElementId": "string (UUID) | null",
      "version": "string"
    }
  ],
  "sectors": "array di oggetti",
  "beachElements": [
    {
      "id": "string (UUID)",
      "code": "string | null",
      "name": "string",
      "iconUrl": "string | null"
    }
  ]
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `settings` | MapSettings |
| `settings.rows` | number (intero) |
| `settings.columns` | number (intero) |
| `settings.tiltDegrees` | number (intero) |
| `settings.backgroundColor` | string (#RRGGBB) \| null |
| `settings.background` | MapBackground \| null |
| `settings.background.iconId` | string (UUID) \| null |
| `settings.background.name` | string \| null |
| `settings.background.url` | string (URL) \| null |
| `settings.background.isCustom` | boolean |
| `settings.icons` | MapIcons |
| `settings.icons.umbrella` | MapIconPair |
| `settings.icons.umbrella.free` | MapIcon |
| `settings.icons.umbrella.free.iconId` | string (UUID) \| null |
| `settings.icons.umbrella.free.name` | string \| null |
| `settings.icons.umbrella.free.url` | string (URL) \| null |
| `settings.icons.umbrella.free.isDefault` | boolean |
| `settings.icons.umbrella.occupied` | MapIcon |
| `settings.icons.umbrella.occupied.iconId` | string (UUID) \| null |
| `settings.icons.umbrella.occupied.name` | string \| null |
| `settings.icons.umbrella.occupied.url` | string (URL) \| null |
| `settings.icons.umbrella.occupied.isDefault` | boolean |
| `settings.icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) |
| `settings.icons.customArticles[].variant` | number (intero) |
| `settings.icons.customArticles[].icons` | MapIconPair |
| `settings.icons.customArticles[].icons.free` | MapIcon |
| `settings.icons.customArticles[].icons.free.iconId` | string (UUID) \| null |
| `settings.icons.customArticles[].icons.free.name` | string \| null |
| `settings.icons.customArticles[].icons.free.url` | string (URL) \| null |
| `settings.icons.customArticles[].icons.free.isDefault` | boolean |
| `settings.icons.customArticles[].icons.occupied` | MapIcon |
| `settings.icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null |
| `settings.icons.customArticles[].icons.occupied.name` | string \| null |
| `settings.icons.customArticles[].icons.occupied.url` | string (URL) \| null |
| `settings.icons.customArticles[].icons.occupied.isDefault` | boolean |
| `settings.resetDeletesBookings` | boolean |
| `settings.backgroundVersion` | string |
| `settings.configurationVersion` | string |
| `spots[]` | MapSpot[] (array di oggetti) |
| `spots[].id` | string (UUID) |
| `spots[].row` | number |
| `spots[].column` | number |
| `spots[].rowSpan` | number |
| `spots[].columnSpan` | number |
| `spots[].spotType` | string |
| `spots[].label` | string \| null |
| `spots[].sectorId` | string (UUID) \| null |
| `spots[].isArea` | boolean |
| `spots[].areaSeatCount` | number \| null |
| `spots[].isAgreementOnly` | boolean |
| `spots[].rotationDegrees` | number |
| `spots[].offsetX` | number |
| `spots[].offsetY` | number |
| `spots[].beachElementId` | string (UUID) \| null |
| `spots[].version` | string |
| `sectors` | array di oggetti |
| `beachElements[]` | MapBeachElement[] (array di oggetti) |
| `beachElements[].id` | string (UUID) |
| `beachElements[].code` | string \| null |
| `beachElements[].name` | string |
| `beachElements[].iconUrl` | string \| null |

## GET `/api/catalog/inventory-articles`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "code": "string",
    "mapPlaceable": "boolean",
    "isArea": "boolean"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].code` | string |
| `[].mapPlaceable` | boolean |
| `[].isArea` | boolean |

## GET `/api/catalog/map/beach-elements`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "code": "string | null",
    "name": "string",
    "iconUrl": "string | null"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].code` | string \| null |
| `[].name` | string |
| `[].iconUrl` | string \| null |

## POST `/api/catalog/sectors/sector-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

## POST `/api/catalog/map/spots`

**Payload JSON**

```json
{
  "cells": [
    {
      "row": "number",
      "column": "number"
    }
  ],
  "spotType": "string",
  "firstLabel": "string | null",
  "sectorId": "string (UUID) | null",
  "areaSeatCount": "number | null",
  "isAgreementOnly": "boolean",
  "numbering": {
    "vertical": "boolean",
    "leftToRight": "boolean",
    "seaToInland": "boolean"
  },
  "beachElementId": "string (UUID) | null"
}
```

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "row": "number",
    "column": "number",
    "rowSpan": "number",
    "columnSpan": "number",
    "spotType": "string",
    "label": "string | null",
    "sectorId": "string (UUID) | null",
    "isArea": "boolean",
    "areaSeatCount": "number | null",
    "isAgreementOnly": "boolean",
    "rotationDegrees": "number",
    "offsetX": "number",
    "offsetY": "number",
    "beachElementId": "string (UUID) | null",
    "version": "string"
  }
]
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `cells[]` | MapCell[] (array di oggetti) |
| `cells[].row` | number |
| `cells[].column` | number |
| `spotType` | string |
| `firstLabel` | string \| null |
| `sectorId` | string (UUID) \| null |
| `areaSeatCount` | number \| null |
| `isAgreementOnly` | boolean |
| `numbering` | MapNumbering (oggetto) |
| `numbering.vertical` | boolean |
| `numbering.leftToRight` | boolean |
| `numbering.seaToInland` | boolean |
| `beachElementId` | string (UUID) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].row` | number |
| `[].column` | number |
| `[].rowSpan` | number |
| `[].columnSpan` | number |
| `[].spotType` | string |
| `[].label` | string \| null |
| `[].sectorId` | string (UUID) \| null |
| `[].isArea` | boolean |
| `[].areaSeatCount` | number \| null |
| `[].isAgreementOnly` | boolean |
| `[].rotationDegrees` | number |
| `[].offsetX` | number |
| `[].offsetY` | number |
| `[].beachElementId` | string (UUID) \| null |
| `[].version` | string |

## PUT `/api/catalog/map/spots/{id}`

Query facoltativa `force=true`: solo dopo che l'utente ha confermato di abbassare il massimo di un'area sotto i posti
già prenotati (409 `map.area_overbooked`).

**Payload JSON**

```json
{
  "spotType": "string",
  "label": "string | null",
  "sectorId": "string (UUID) | null",
  "areaSeatCount": "number | null",
  "isAgreementOnly": "boolean",
  "beachElementId": "string (UUID) | null"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "row": "number",
  "column": "number",
  "rowSpan": "number",
  "columnSpan": "number",
  "spotType": "string",
  "label": "string | null",
  "sectorId": "string (UUID) | null",
  "isArea": "boolean",
  "areaSeatCount": "number | null",
  "isAgreementOnly": "boolean",
  "rotationDegrees": "number",
  "offsetX": "number",
  "offsetY": "number",
  "beachElementId": "string (UUID) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `spotType` | string |
| `label` | string \| null |
| `sectorId` | string (UUID) \| null |
| `areaSeatCount` | number \| null |
| `isAgreementOnly` | boolean |
| `beachElementId` | string (UUID) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `row` | number |
| `column` | number |
| `rowSpan` | number |
| `columnSpan` | number |
| `spotType` | string |
| `label` | string \| null |
| `sectorId` | string (UUID) \| null |
| `isArea` | boolean |
| `areaSeatCount` | number \| null |
| `isAgreementOnly` | boolean |
| `rotationDegrees` | number |
| `offsetX` | number |
| `offsetY` | number |
| `beachElementId` | string (UUID) \| null |
| `version` | string |

## DELETE `/api/catalog/map/spots/{id}`

**Payload JSON**

Nessun payload.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun payload.

**Response tabella**

Nessun corpo (204).

# Impostazioni

## Informazioni stabilimento

### GET `/api/catalog/property-info/bathhouse-configuration-general`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "bathhouseName": "string | null",
  "address": "string | null",
  "postalCode": "string | null",
  "city": "string | null",
  "province": "string | null",
  "region": "string | null",
  "country": "string (ISO 3166-1 alpha-2) | null",
  "phone": "string | null",
  "whatsapp": "string | null",
  "email": "string | null",
  "website": "string | null",
  "facebook": "string | null",
  "instagram": "string | null",
  "description": "string (HTML) | null",
  "openingTime": "string (HH:mm) | null",
  "closingTime": "string (HH:mm) | null",
  "isFreeCancellation": "boolean",
  "cancellationNoticeHours": "number (intero) | null",
  "petPolicy": "string (enum PetPolicy)",
  "regulation": "string (HTML) | null",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `bathhouseName` | string \| null |
| `address` | string \| null |
| `postalCode` | string \| null |
| `city` | string \| null |
| `province` | string \| null |
| `region` | string \| null |
| `country` | string (ISO 3166-1 alpha-2) \| null |
| `phone` | string \| null |
| `whatsapp` | string \| null |
| `email` | string \| null |
| `website` | string \| null |
| `facebook` | string \| null |
| `instagram` | string \| null |
| `description` | string (HTML) \| null |
| `openingTime` | string (HH:mm) \| null |
| `closingTime` | string (HH:mm) \| null |
| `isFreeCancellation` | boolean |
| `cancellationNoticeHours` | number (intero) \| null |
| `petPolicy` | string (enum PetPolicy) |
| `regulation` | string (HTML) \| null |
| `version` | string |

### GET `/api/catalog/lookups/countries`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "code": "string (ISO 3166-1 alpha-2)",
    "name": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].code` | string (ISO 3166-1 alpha-2) |
| `[].name` | string |

### POST `/api/catalog/property-info/save-bathhouse-configuration-general`

**Payload JSON**

```json
{
  "bathhouseName": "string | null",
  "address": "string | null",
  "postalCode": "string | null",
  "city": "string | null",
  "province": "string | null",
  "region": "string | null",
  "country": "string (ISO 3166-1 alpha-2) | null",
  "phone": "string | null",
  "whatsapp": "string | null",
  "email": "string | null",
  "website": "string | null",
  "facebook": "string | null",
  "instagram": "string | null",
  "description": "string (HTML) | null",
  "openingTime": "string (HH:mm) | null",
  "closingTime": "string (HH:mm) | null",
  "isFreeCancellation": "boolean",
  "cancellationNoticeHours": "number (intero) | null",
  "petPolicy": "string (enum PetPolicy)",
  "regulation": "string (HTML) | null"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `bathhouseName` | string \| null |
| `address` | string \| null |
| `postalCode` | string \| null |
| `city` | string \| null |
| `province` | string \| null |
| `region` | string \| null |
| `country` | string (ISO 3166-1 alpha-2) \| null |
| `phone` | string \| null |
| `whatsapp` | string \| null |
| `email` | string \| null |
| `website` | string \| null |
| `facebook` | string \| null |
| `instagram` | string \| null |
| `description` | string (HTML) \| null |
| `openingTime` | string (HH:mm) \| null |
| `closingTime` | string (HH:mm) \| null |
| `isFreeCancellation` | boolean |
| `cancellationNoticeHours` | number (intero) \| null |
| `petPolicy` | string (enum PetPolicy) |
| `regulation` | string (HTML) \| null |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/property-info/bathhouse-configuration-services`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "services": [
    {
      "idService": "number (intero)",
      "name": "string",
      "categoryCode": "string (enum BathhouseServiceGroup)",
      "iconUrl": "string | null",
      "isSelected": "boolean"
    }
  ],
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `services[]` | BathhouseServiceItem[] (array di oggetti) |
| `services[].idService` | number (intero) |
| `services[].name` | string |
| `services[].categoryCode` | string (enum BathhouseServiceGroup) |
| `services[].iconUrl` | string \| null |
| `services[].isSelected` | boolean |
| `version` | string |

### POST `/api/catalog/property-info/save-bathhouse-configuration-services`

**Payload JSON**

```json
{
  "services": [
    {
      "idService": "number (intero)",
      "name": "string",
      "categoryCode": "string (enum BathhouseServiceGroup)",
      "iconUrl": "string | null",
      "isSelected": "boolean"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `services[]` | BathhouseServiceItem[] (array di oggetti) |
| `services[].idService` | number (intero) |
| `services[].name` | string |
| `services[].categoryCode` | string (enum BathhouseServiceGroup) |
| `services[].iconUrl` | string \| null |
| `services[].isSelected` | boolean |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/property-info/bathhouse-configuration-media`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "idPhoto": "string (UUID)",
      "url": "string"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number (decimale, 6 cifre) | null",
  "longitude": "number (decimale, 6 cifre) | null",
  "priceListPdfUrl": "string | null",
  "priceListPdfFileName": "string | null",
  "menuPdfUrl": "string | null",
  "menuPdfFileName": "string | null",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | BathhousePhoto[] (array di oggetti) |
| `photos[].idPhoto` | string (UUID) |
| `photos[].url` | string |
| `virtualTourUrl` | string \| null |
| `latitude` | number (decimale, 6 cifre) \| null |
| `longitude` | number (decimale, 6 cifre) \| null |
| `priceListPdfUrl` | string \| null |
| `priceListPdfFileName` | string \| null |
| `menuPdfUrl` | string \| null |
| `menuPdfFileName` | string \| null |
| `version` | string |

### POST `/api/catalog/property-info/save-bathhouse-configuration-media`

**Payload JSON**

```json
{
  "virtualTourUrl": "string | null",
  "latitude": "number (decimale, 6 cifre) | null",
  "longitude": "number (decimale, 6 cifre) | null"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `virtualTourUrl` | string \| null |
| `latitude` | number (decimale, 6 cifre) \| null |
| `longitude` | number (decimale, 6 cifre) \| null |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/property-info/main-photo`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "id": "string (UUID)",
      "url": "string | null",
      "sortOrder": "number (intero)"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number | null",
  "longitude": "number | null",
  "priceListPdf": {
    "fileName": "string",
    "url": "string | null"
  },
  "menuPdf": {
    "fileName": "string",
    "url": "string | null"
  }
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) |
| `photos[].id` | string (UUID) |
| `photos[].url` | string \| null |
| `photos[].sortOrder` | number (intero) |
| `virtualTourUrl` | string \| null |
| `latitude` | number \| null |
| `longitude` | number \| null |
| `priceListPdf` | PropertyInfoDocument \| null |
| `priceListPdf.fileName` | string |
| `priceListPdf.url` | string \| null |
| `menuPdf` | PropertyInfoDocument \| null |
| `menuPdf.fileName` | string |
| `menuPdf.url` | string \| null |

### DELETE `/api/catalog/property-info/main-photo`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "id": "string (UUID)",
      "url": "string | null",
      "sortOrder": "number (intero)"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number | null",
  "longitude": "number | null",
  "priceListPdf": {
    "fileName": "string",
    "url": "string | null"
  },
  "menuPdf": {
    "fileName": "string",
    "url": "string | null"
  }
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) |
| `photos[].id` | string (UUID) |
| `photos[].url` | string \| null |
| `photos[].sortOrder` | number (intero) |
| `virtualTourUrl` | string \| null |
| `latitude` | number \| null |
| `longitude` | number \| null |
| `priceListPdf` | PropertyInfoDocument \| null |
| `priceListPdf.fileName` | string |
| `priceListPdf.url` | string \| null |
| `menuPdf` | PropertyInfoDocument \| null |
| `menuPdf.fileName` | string |
| `menuPdf.url` | string \| null |

### POST `/api/catalog/property-info/photos`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "id": "string (UUID)",
      "url": "string | null",
      "sortOrder": "number (intero)"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number | null",
  "longitude": "number | null",
  "priceListPdf": {
    "fileName": "string",
    "url": "string | null"
  },
  "menuPdf": {
    "fileName": "string",
    "url": "string | null"
  }
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) |
| `photos[].id` | string (UUID) |
| `photos[].url` | string \| null |
| `photos[].sortOrder` | number (intero) |
| `virtualTourUrl` | string \| null |
| `latitude` | number \| null |
| `longitude` | number \| null |
| `priceListPdf` | PropertyInfoDocument \| null |
| `priceListPdf.fileName` | string |
| `priceListPdf.url` | string \| null |
| `menuPdf` | PropertyInfoDocument \| null |
| `menuPdf.fileName` | string |
| `menuPdf.url` | string \| null |

### DELETE `/api/catalog/property-info/photos/{id}`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "id": "string (UUID)",
      "url": "string | null",
      "sortOrder": "number (intero)"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number | null",
  "longitude": "number | null",
  "priceListPdf": {
    "fileName": "string",
    "url": "string | null"
  },
  "menuPdf": {
    "fileName": "string",
    "url": "string | null"
  }
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) |
| `photos[].id` | string (UUID) |
| `photos[].url` | string \| null |
| `photos[].sortOrder` | number (intero) |
| `virtualTourUrl` | string \| null |
| `latitude` | number \| null |
| `longitude` | number \| null |
| `priceListPdf` | PropertyInfoDocument \| null |
| `priceListPdf.fileName` | string |
| `priceListPdf.url` | string \| null |
| `menuPdf` | PropertyInfoDocument \| null |
| `menuPdf.fileName` | string |
| `menuPdf.url` | string \| null |

### POST `/api/catalog/property-info/documents/{document}`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "id": "string (UUID)",
      "url": "string | null",
      "sortOrder": "number (intero)"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number | null",
  "longitude": "number | null",
  "priceListPdf": {
    "fileName": "string",
    "url": "string | null"
  },
  "menuPdf": {
    "fileName": "string",
    "url": "string | null"
  }
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) |
| `photos[].id` | string (UUID) |
| `photos[].url` | string \| null |
| `photos[].sortOrder` | number (intero) |
| `virtualTourUrl` | string \| null |
| `latitude` | number \| null |
| `longitude` | number \| null |
| `priceListPdf` | PropertyInfoDocument \| null |
| `priceListPdf.fileName` | string |
| `priceListPdf.url` | string \| null |
| `menuPdf` | PropertyInfoDocument \| null |
| `menuPdf.fileName` | string |
| `menuPdf.url` | string \| null |

### DELETE `/api/catalog/property-info/documents/{document}`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "mainPhotoUrl": "string | null",
  "photos": [
    {
      "id": "string (UUID)",
      "url": "string | null",
      "sortOrder": "number (intero)"
    }
  ],
  "virtualTourUrl": "string | null",
  "latitude": "number | null",
  "longitude": "number | null",
  "priceListPdf": {
    "fileName": "string",
    "url": "string | null"
  },
  "menuPdf": {
    "fileName": "string",
    "url": "string | null"
  }
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `mainPhotoUrl` | string \| null |
| `photos[]` | PropertyInfoPhoto[] (array di oggetti) |
| `photos[].id` | string (UUID) |
| `photos[].url` | string \| null |
| `photos[].sortOrder` | number (intero) |
| `virtualTourUrl` | string \| null |
| `latitude` | number \| null |
| `longitude` | number \| null |
| `priceListPdf` | PropertyInfoDocument \| null |
| `priceListPdf.fileName` | string |
| `priceListPdf.url` | string \| null |
| `menuPdf` | PropertyInfoDocument \| null |
| `menuPdf.fileName` | string |
| `menuPdf.url` | string \| null |

## Gestione utenti

### POST `/api/identity/property-users/users-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idUser": "string (UUID)",
      "email": "string",
      "phoneCountryCode": "string | null",
      "phone": "string | null",
      "role": "string (enum UserRole)"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | UserItem[] (array di oggetti) |
| `rows[].idUser` | string (UUID) |
| `rows[].email` | string |
| `rows[].phoneCountryCode` | string \| null |
| `rows[].phone` | string \| null |
| `rows[].role` | string (enum UserRole) |

### POST `/api/identity/property-users/create-user`

**Payload JSON**

```json
{
  "email": "string",
  "emailIsContact": "boolean",
  "password": "string",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "phoneIsContact": "boolean",
  "role": "string (enum UserRole)"
}
```

**Response JSON**

```json
{
  "idUser": "string (UUID)",
  "email": "string",
  "emailIsContact": "boolean",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "phoneIsContact": "boolean",
  "role": "string (enum UserRole)"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `email` | string |
| `emailIsContact` | boolean |
| `password` | string |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `phoneIsContact` | boolean |
| `role` | string (enum UserRole) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idUser` | string (UUID) |
| `email` | string |
| `emailIsContact` | boolean |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `phoneIsContact` | boolean |
| `role` | string (enum UserRole) |

### GET `/api/identity/property-users/get-selected-user?idUser={idUser}`

**Payload JSON** (query string)

```json
{
  "idUser": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idUser": "string (UUID)",
  "email": "string",
  "emailIsContact": "boolean",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "phoneIsContact": "boolean",
  "role": "string (enum UserRole)",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idUser` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idUser` | string (UUID) |
| `email` | string |
| `emailIsContact` | boolean |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `phoneIsContact` | boolean |
| `role` | string (enum UserRole) |
| `version` | string |

### POST `/api/identity/property-users/update-user`

**Payload JSON**

```json
{
  "idUser": "string (UUID)",
  "email": "string",
  "emailIsContact": "boolean",
  "password": "string | null",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "phoneIsContact": "boolean",
  "role": "string (enum UserRole)"
}
```

**Response JSON**

```json
{
  "idUser": "string (UUID)",
  "email": "string",
  "emailIsContact": "boolean",
  "phoneCountryCode": "string | null",
  "phone": "string | null",
  "phoneIsContact": "boolean",
  "role": "string (enum UserRole)"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idUser` | string (UUID) |
| `email` | string |
| `emailIsContact` | boolean |
| `password` | string \| null |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `phoneIsContact` | boolean |
| `role` | string (enum UserRole) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idUser` | string (UUID) |
| `email` | string |
| `emailIsContact` | boolean |
| `phoneCountryCode` | string \| null |
| `phone` | string \| null |
| `phoneIsContact` | boolean |
| `role` | string (enum UserRole) |

### DELETE `/api/identity/property-users/{id}`

**Payload JSON**

Nessun payload.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun payload.

**Response tabella**

Nessun corpo (204).

### POST `/api/audit/entries-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idAuditEntry": "string",
      "bookingNumber": "string | null",
      "actorName": "string | null",
      "spotLabel": "string | null",
      "actionCode": "string",
      "occurredAt": "string (data e ora ISO 8601 UTC)"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | AuditEntryItem[] (array di oggetti) |
| `rows[].idAuditEntry` | string |
| `rows[].bookingNumber` | string \| null |
| `rows[].actorName` | string \| null |
| `rows[].spotLabel` | string \| null |
| `rows[].actionCode` | string |
| `rows[].occurredAt` | string (data e ora ISO 8601 UTC) |

### POST `/api/identity/property-users/user-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/audit/export-log`

**Payload JSON**

```json
{
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

File (binario), non JSON.

**Payload tabella**

| Campo | Tipo |
|---|---|
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

File (binario), non JSON.

## Stagioni e periodi

### GET `/api/catalog/season`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "startsOn": "string (data, AAAA-MM-GG)",
  "endsOn": "string (data, AAAA-MM-GG)",
  "nextStartsOn": "string (data, AAAA-MM-GG) | null",
  "nextEndsOn": "string (data, AAAA-MM-GG) | null",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `startsOn` | string (data, AAAA-MM-GG) |
| `endsOn` | string (data, AAAA-MM-GG) |
| `nextStartsOn` | string (data, AAAA-MM-GG) \| null |
| `nextEndsOn` | string (data, AAAA-MM-GG) \| null |
| `version` | string |

### PUT `/api/catalog/season`

**Payload JSON**

```json
{
  "startsOn": "string (data, AAAA-MM-GG)",
  "endsOn": "string (data, AAAA-MM-GG)",
  "nextStartsOn": "string (data, AAAA-MM-GG)",
  "nextEndsOn": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

```json
{
  "startsOn": "string (data, AAAA-MM-GG)",
  "endsOn": "string (data, AAAA-MM-GG)",
  "nextStartsOn": "string (data, AAAA-MM-GG) | null",
  "nextEndsOn": "string (data, AAAA-MM-GG) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `startsOn` | string (data, AAAA-MM-GG) |
| `endsOn` | string (data, AAAA-MM-GG) |
| `nextStartsOn` | string (data, AAAA-MM-GG) |
| `nextEndsOn` | string (data, AAAA-MM-GG) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `startsOn` | string (data, AAAA-MM-GG) |
| `endsOn` | string (data, AAAA-MM-GG) |
| `nextStartsOn` | string (data, AAAA-MM-GG) \| null |
| `nextEndsOn` | string (data, AAAA-MM-GG) \| null |
| `version` | string |

### GET `/api/catalog/tariff-periods`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "key": "number (intero)",
    "name": "string",
    "ranges": [
      {
        "startsOn": "string (data, AAAA-MM-GG)",
        "endsOn": "string (data, AAAA-MM-GG)"
      }
    ],
    "continuesPeriodKey": "number (intero) | null",
    "version": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].key` | number (intero) |
| `[].name` | string |
| `[].ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `[].ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `[].ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `[].continuesPeriodKey` | number (intero) \| null |
| `[].version` | string |

### GET `/api/catalog/next-season/tariff-periods`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "key": "number (intero)",
    "name": "string",
    "ranges": [
      {
        "startsOn": "string (data, AAAA-MM-GG)",
        "endsOn": "string (data, AAAA-MM-GG)"
      }
    ],
    "continuesPeriodKey": "number (intero) | null",
    "version": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].key` | number (intero) |
| `[].name` | string |
| `[].ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `[].ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `[].ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `[].continuesPeriodKey` | number (intero) \| null |
| `[].version` | string |

### POST `/api/catalog/tariff-periods`

**Payload JSON**

```json
{
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null"
}
```

**Response JSON**

```json
{
  "key": "number (intero)",
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `key` | number (intero) |
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |
| `version` | string |

### POST `/api/catalog/next-season/tariff-periods`

**Payload JSON**

```json
{
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null"
}
```

**Response JSON**

```json
{
  "key": "number (intero)",
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `key` | number (intero) |
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |
| `version` | string |

### DELETE `/api/catalog/tariff-periods/{key}`

**Payload JSON**

Nessun payload.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun payload.

**Response tabella**

Nessun corpo (204).

### DELETE `/api/catalog/next-season/tariff-periods/{key}`

**Payload JSON**

Nessun payload.

**Response JSON**

Nessun corpo (204).

**Payload tabella**

Nessun payload.

**Response tabella**

Nessun corpo (204).

### PUT `/api/catalog/tariff-periods/{key}`

**Payload JSON**

```json
{
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null"
}
```

**Response JSON**

```json
{
  "key": "number (intero)",
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `key` | number (intero) |
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |
| `version` | string |

### PUT `/api/catalog/next-season/tariff-periods/{key}`

**Payload JSON**

```json
{
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null"
}
```

**Response JSON**

```json
{
  "key": "number (intero)",
  "name": "string",
  "ranges": [
    {
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ],
  "continuesPeriodKey": "number (intero) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `key` | number (intero) |
| `name` | string |
| `ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `continuesPeriodKey` | number (intero) \| null |
| `version` | string |

### POST `/api/catalog/tariff-periods/bulk-delete-ranges`

**Payload JSON**

```json
{
  "ranges": [
    {
      "key": "number (intero)",
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ranges[]` | SeasonPeriodIntervalItem[] (array di oggetti, da 1 a 300) |
| `ranges[].key` | number (intero) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/next-season/tariff-periods/bulk-delete-ranges`

**Payload JSON**

```json
{
  "ranges": [
    {
      "key": "number (intero)",
      "startsOn": "string (data, AAAA-MM-GG)",
      "endsOn": "string (data, AAAA-MM-GG)"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ranges[]` | SeasonPeriodIntervalItem[] (array di oggetti, da 1 a 300) |
| `ranges[].key` | number (intero) |
| `ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `ranges[].endsOn` | string (data, AAAA-MM-GG) |

**Response tabella**

Nessun corpo (204).

## Settori e file

### POST `/api/catalog/sectors/sectors-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idSector": "string (UUID)",
      "sectorName": "string | null",
      "version": "string"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | SectorItem[] (array di oggetti) |
| `rows[].idSector` | string (UUID) |
| `rows[].sectorName` | string \| null |
| `rows[].version` | string |

### POST `/api/catalog/sectors`

**Payload JSON**

```json
{
  "name": "string"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "name": "string",
  "sortOrder": "number (intero)"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `name` | string |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `name` | string |
| `sortOrder` | number (intero) |

### PUT `/api/catalog/sectors/{id}`

**Payload JSON**

```json
{
  "name": "string"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "name": "string",
  "sortOrder": "number (intero)"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `name` | string |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `name` | string |
| `sortOrder` | number (intero) |

### POST `/api/catalog/sectors/bulk-delete`

**Payload JSON**

```json
{
  "idSectors": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idSectors` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/sectors/bulk-duplicate`

**Payload JSON**

```json
{
  "idSectors": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idSectors` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

## Configura mappa

### GET `/api/catalog/map/settings`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "rows": "number (intero)",
  "columns": "number (intero)",
  "tiltDegrees": "number (intero)",
  "backgroundColor": "string (#RRGGBB) | null",
  "background": {
    "iconId": "string (UUID) | null",
    "name": "string | null",
    "url": "string (URL) | null",
    "isCustom": "boolean"
  },
  "icons": {
    "umbrella": {
      "free": {
        "iconId": "string (UUID) | null",
        "name": "string | null",
        "url": "string (URL) | null",
        "isDefault": "boolean"
      },
      "occupied": {
        "iconId": "string (UUID) | null",
        "name": "string | null",
        "url": "string (URL) | null",
        "isDefault": "boolean"
      }
    },
    "customArticles": [
      {
        "variant": "number (intero)",
        "icons": {
          "free": {
            "iconId": "string (UUID) | null",
            "name": "string | null",
            "url": "string (URL) | null",
            "isDefault": "boolean"
          },
          "occupied": {
            "iconId": "string (UUID) | null",
            "name": "string | null",
            "url": "string (URL) | null",
            "isDefault": "boolean"
          }
        }
      }
    ]
  },
  "resetDeletesBookings": "boolean",
  "backgroundVersion": "string",
  "configurationVersion": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `rows` | number (intero) |
| `columns` | number (intero) |
| `tiltDegrees` | number (intero) |
| `backgroundColor` | string (#RRGGBB) \| null |
| `background` | MapBackground \| null |
| `background.iconId` | string (UUID) \| null |
| `background.name` | string \| null |
| `background.url` | string (URL) \| null |
| `background.isCustom` | boolean |
| `icons` | MapIcons |
| `icons.umbrella` | MapIconPair |
| `icons.umbrella.free` | MapIcon |
| `icons.umbrella.free.iconId` | string (UUID) \| null |
| `icons.umbrella.free.name` | string \| null |
| `icons.umbrella.free.url` | string (URL) \| null |
| `icons.umbrella.free.isDefault` | boolean |
| `icons.umbrella.occupied` | MapIcon |
| `icons.umbrella.occupied.iconId` | string (UUID) \| null |
| `icons.umbrella.occupied.name` | string \| null |
| `icons.umbrella.occupied.url` | string (URL) \| null |
| `icons.umbrella.occupied.isDefault` | boolean |
| `icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) |
| `icons.customArticles[].variant` | number (intero) |
| `icons.customArticles[].icons` | MapIconPair |
| `icons.customArticles[].icons.free` | MapIcon |
| `icons.customArticles[].icons.free.iconId` | string (UUID) \| null |
| `icons.customArticles[].icons.free.name` | string \| null |
| `icons.customArticles[].icons.free.url` | string (URL) \| null |
| `icons.customArticles[].icons.free.isDefault` | boolean |
| `icons.customArticles[].icons.occupied` | MapIcon |
| `icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null |
| `icons.customArticles[].icons.occupied.name` | string \| null |
| `icons.customArticles[].icons.occupied.url` | string (URL) \| null |
| `icons.customArticles[].icons.occupied.isDefault` | boolean |
| `resetDeletesBookings` | boolean |
| `backgroundVersion` | string |
| `configurationVersion` | string |

### PUT `/api/catalog/map/update-background`

**Payload JSON**

```json
{
  "backgroundName": "string"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `backgroundName` | string |

**Response tabella**

Nessun corpo (204).

### PUT `/api/catalog/map/update-configuration`

**Payload JSON**

```json
{
  "rowQuantity": "number (intero)",
  "maxRowItemQuantity": "number (intero)",
  "tiltDegrees": "number (intero)",
  "umbrellaIcons": {
    "freeIcon": "string | null",
    "occupiedIcon": "string | null"
  },
  "customArticleIcons": [
    {
      "variant": "number (intero)",
      "freeIcon": "string | null",
      "occupiedIcon": "string | null"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `rowQuantity` | number (intero) |
| `maxRowItemQuantity` | number (intero) |
| `tiltDegrees` | number (intero) |
| `umbrellaIcons` | MapElementIcons |
| `umbrellaIcons.freeIcon` | string \| null |
| `umbrellaIcons.occupiedIcon` | string \| null |
| `customArticleIcons[]` | MapArticleIcons[] (array di oggetti) |
| `customArticleIcons[].variant` | number (intero) |
| `customArticleIcons[].freeIcon` | string \| null |
| `customArticleIcons[].occupiedIcon` | string \| null |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/map/background`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

```json
{
  "rows": "number (intero)",
  "columns": "number (intero)",
  "tiltDegrees": "number (intero)",
  "backgroundColor": "string (#RRGGBB) | null",
  "background": {
    "iconId": "string (UUID) | null",
    "name": "string | null",
    "url": "string (URL) | null",
    "isCustom": "boolean"
  },
  "icons": {
    "umbrella": {
      "free": {
        "iconId": "string (UUID) | null",
        "name": "string | null",
        "url": "string (URL) | null",
        "isDefault": "boolean"
      },
      "occupied": {
        "iconId": "string (UUID) | null",
        "name": "string | null",
        "url": "string (URL) | null",
        "isDefault": "boolean"
      }
    },
    "customArticles": [
      {
        "variant": "number (intero)",
        "icons": {
          "free": {
            "iconId": "string (UUID) | null",
            "name": "string | null",
            "url": "string (URL) | null",
            "isDefault": "boolean"
          },
          "occupied": {
            "iconId": "string (UUID) | null",
            "name": "string | null",
            "url": "string (URL) | null",
            "isDefault": "boolean"
          }
        }
      }
    ]
  },
  "resetDeletesBookings": "boolean",
  "backgroundVersion": "string",
  "configurationVersion": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `rows` | number (intero) |
| `columns` | number (intero) |
| `tiltDegrees` | number (intero) |
| `backgroundColor` | string (#RRGGBB) \| null |
| `background` | MapBackground \| null |
| `background.iconId` | string (UUID) \| null |
| `background.name` | string \| null |
| `background.url` | string (URL) \| null |
| `background.isCustom` | boolean |
| `icons` | MapIcons |
| `icons.umbrella` | MapIconPair |
| `icons.umbrella.free` | MapIcon |
| `icons.umbrella.free.iconId` | string (UUID) \| null |
| `icons.umbrella.free.name` | string \| null |
| `icons.umbrella.free.url` | string (URL) \| null |
| `icons.umbrella.free.isDefault` | boolean |
| `icons.umbrella.occupied` | MapIcon |
| `icons.umbrella.occupied.iconId` | string (UUID) \| null |
| `icons.umbrella.occupied.name` | string \| null |
| `icons.umbrella.occupied.url` | string (URL) \| null |
| `icons.umbrella.occupied.isDefault` | boolean |
| `icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) |
| `icons.customArticles[].variant` | number (intero) |
| `icons.customArticles[].icons` | MapIconPair |
| `icons.customArticles[].icons.free` | MapIcon |
| `icons.customArticles[].icons.free.iconId` | string (UUID) \| null |
| `icons.customArticles[].icons.free.name` | string \| null |
| `icons.customArticles[].icons.free.url` | string (URL) \| null |
| `icons.customArticles[].icons.free.isDefault` | boolean |
| `icons.customArticles[].icons.occupied` | MapIcon |
| `icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null |
| `icons.customArticles[].icons.occupied.name` | string \| null |
| `icons.customArticles[].icons.occupied.url` | string (URL) \| null |
| `icons.customArticles[].icons.occupied.isDefault` | boolean |
| `resetDeletesBookings` | boolean |
| `backgroundVersion` | string |
| `configurationVersion` | string |

### DELETE `/api/catalog/map/background`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "rows": "number (intero)",
  "columns": "number (intero)",
  "tiltDegrees": "number (intero)",
  "backgroundColor": "string (#RRGGBB) | null",
  "background": {
    "iconId": "string (UUID) | null",
    "name": "string | null",
    "url": "string (URL) | null",
    "isCustom": "boolean"
  },
  "icons": {
    "umbrella": {
      "free": {
        "iconId": "string (UUID) | null",
        "name": "string | null",
        "url": "string (URL) | null",
        "isDefault": "boolean"
      },
      "occupied": {
        "iconId": "string (UUID) | null",
        "name": "string | null",
        "url": "string (URL) | null",
        "isDefault": "boolean"
      }
    },
    "customArticles": [
      {
        "variant": "number (intero)",
        "icons": {
          "free": {
            "iconId": "string (UUID) | null",
            "name": "string | null",
            "url": "string (URL) | null",
            "isDefault": "boolean"
          },
          "occupied": {
            "iconId": "string (UUID) | null",
            "name": "string | null",
            "url": "string (URL) | null",
            "isDefault": "boolean"
          }
        }
      }
    ]
  },
  "resetDeletesBookings": "boolean",
  "backgroundVersion": "string",
  "configurationVersion": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `rows` | number (intero) |
| `columns` | number (intero) |
| `tiltDegrees` | number (intero) |
| `backgroundColor` | string (#RRGGBB) \| null |
| `background` | MapBackground \| null |
| `background.iconId` | string (UUID) \| null |
| `background.name` | string \| null |
| `background.url` | string (URL) \| null |
| `background.isCustom` | boolean |
| `icons` | MapIcons |
| `icons.umbrella` | MapIconPair |
| `icons.umbrella.free` | MapIcon |
| `icons.umbrella.free.iconId` | string (UUID) \| null |
| `icons.umbrella.free.name` | string \| null |
| `icons.umbrella.free.url` | string (URL) \| null |
| `icons.umbrella.free.isDefault` | boolean |
| `icons.umbrella.occupied` | MapIcon |
| `icons.umbrella.occupied.iconId` | string (UUID) \| null |
| `icons.umbrella.occupied.name` | string \| null |
| `icons.umbrella.occupied.url` | string (URL) \| null |
| `icons.umbrella.occupied.isDefault` | boolean |
| `icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) |
| `icons.customArticles[].variant` | number (intero) |
| `icons.customArticles[].icons` | MapIconPair |
| `icons.customArticles[].icons.free` | MapIcon |
| `icons.customArticles[].icons.free.iconId` | string (UUID) \| null |
| `icons.customArticles[].icons.free.name` | string \| null |
| `icons.customArticles[].icons.free.url` | string (URL) \| null |
| `icons.customArticles[].icons.free.isDefault` | boolean |
| `icons.customArticles[].icons.occupied` | MapIcon |
| `icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null |
| `icons.customArticles[].icons.occupied.name` | string \| null |
| `icons.customArticles[].icons.occupied.url` | string (URL) \| null |
| `icons.customArticles[].icons.occupied.isDefault` | boolean |
| `resetDeletesBookings` | boolean |
| `backgroundVersion` | string |
| `configurationVersion` | string |

### POST `/api/catalog/map/reset`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "settings": {
    "rows": "number (intero)",
    "columns": "number (intero)",
    "tiltDegrees": "number (intero)",
    "backgroundColor": "string (#RRGGBB) | null",
    "background": {
      "iconId": "string (UUID) | null",
      "name": "string | null",
      "url": "string (URL) | null",
      "isCustom": "boolean"
    },
    "icons": {
      "umbrella": {
        "free": {
          "iconId": "string (UUID) | null",
          "name": "string | null",
          "url": "string (URL) | null",
          "isDefault": "boolean"
        },
        "occupied": {
          "iconId": "string (UUID) | null",
          "name": "string | null",
          "url": "string (URL) | null",
          "isDefault": "boolean"
        }
      },
      "customArticles": [
        {
          "variant": "number (intero)",
          "icons": {
            "free": {
              "iconId": "string (UUID) | null",
              "name": "string | null",
              "url": "string (URL) | null",
              "isDefault": "boolean"
            },
            "occupied": {
              "iconId": "string (UUID) | null",
              "name": "string | null",
              "url": "string (URL) | null",
              "isDefault": "boolean"
            }
          }
        }
      ]
    },
    "resetDeletesBookings": "boolean",
    "backgroundVersion": "string",
    "configurationVersion": "string"
  },
  "spots": [
    {
      "id": "string (UUID)",
      "row": "number",
      "column": "number",
      "rowSpan": "number",
      "columnSpan": "number",
      "spotType": "string",
      "label": "string | null",
      "sectorId": "string (UUID) | null",
      "isArea": "boolean",
      "areaSeatCount": "number | null",
      "isAgreementOnly": "boolean",
      "rotationDegrees": "number",
      "offsetX": "number",
      "offsetY": "number",
      "beachElementId": "string (UUID) | null",
      "version": "string"
    }
  ],
  "sectors": "array di oggetti",
  "beachElements": [
    {
      "id": "string (UUID)",
      "code": "string | null",
      "name": "string",
      "iconUrl": "string | null"
    }
  ]
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `settings` | MapSettings |
| `settings.rows` | number (intero) |
| `settings.columns` | number (intero) |
| `settings.tiltDegrees` | number (intero) |
| `settings.backgroundColor` | string (#RRGGBB) \| null |
| `settings.background` | MapBackground \| null |
| `settings.background.iconId` | string (UUID) \| null |
| `settings.background.name` | string \| null |
| `settings.background.url` | string (URL) \| null |
| `settings.background.isCustom` | boolean |
| `settings.icons` | MapIcons |
| `settings.icons.umbrella` | MapIconPair |
| `settings.icons.umbrella.free` | MapIcon |
| `settings.icons.umbrella.free.iconId` | string (UUID) \| null |
| `settings.icons.umbrella.free.name` | string \| null |
| `settings.icons.umbrella.free.url` | string (URL) \| null |
| `settings.icons.umbrella.free.isDefault` | boolean |
| `settings.icons.umbrella.occupied` | MapIcon |
| `settings.icons.umbrella.occupied.iconId` | string (UUID) \| null |
| `settings.icons.umbrella.occupied.name` | string \| null |
| `settings.icons.umbrella.occupied.url` | string (URL) \| null |
| `settings.icons.umbrella.occupied.isDefault` | boolean |
| `settings.icons.customArticles[]` | MapCustomArticleIcons[] (array di oggetti) |
| `settings.icons.customArticles[].variant` | number (intero) |
| `settings.icons.customArticles[].icons` | MapIconPair |
| `settings.icons.customArticles[].icons.free` | MapIcon |
| `settings.icons.customArticles[].icons.free.iconId` | string (UUID) \| null |
| `settings.icons.customArticles[].icons.free.name` | string \| null |
| `settings.icons.customArticles[].icons.free.url` | string (URL) \| null |
| `settings.icons.customArticles[].icons.free.isDefault` | boolean |
| `settings.icons.customArticles[].icons.occupied` | MapIcon |
| `settings.icons.customArticles[].icons.occupied.iconId` | string (UUID) \| null |
| `settings.icons.customArticles[].icons.occupied.name` | string \| null |
| `settings.icons.customArticles[].icons.occupied.url` | string (URL) \| null |
| `settings.icons.customArticles[].icons.occupied.isDefault` | boolean |
| `settings.resetDeletesBookings` | boolean |
| `settings.backgroundVersion` | string |
| `settings.configurationVersion` | string |
| `spots[]` | MapSpot[] (array di oggetti) |
| `spots[].id` | string (UUID) |
| `spots[].row` | number |
| `spots[].column` | number |
| `spots[].rowSpan` | number |
| `spots[].columnSpan` | number |
| `spots[].spotType` | string |
| `spots[].label` | string \| null |
| `spots[].sectorId` | string (UUID) \| null |
| `spots[].isArea` | boolean |
| `spots[].areaSeatCount` | number \| null |
| `spots[].isAgreementOnly` | boolean |
| `spots[].rotationDegrees` | number |
| `spots[].offsetX` | number |
| `spots[].offsetY` | number |
| `spots[].beachElementId` | string (UUID) \| null |
| `spots[].version` | string |
| `sectors` | array di oggetti |
| `beachElements[]` | MapBeachElement[] (array di oggetti) |
| `beachElements[].id` | string (UUID) |
| `beachElements[].code` | string \| null |
| `beachElements[].name` | string |
| `beachElements[].iconUrl` | string \| null |

## Impostazioni magazzino

### POST `/api/catalog/inventory-items/inventory-items-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idArticle": "string (UUID)",
      "name": "string",
      "totalQuantity": "number (intero)",
      "lowStockThreshold": "number (intero) | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | WarehouseSettingItem[] (array di oggetti) |
| `rows[].idArticle` | string (UUID) |
| `rows[].name` | string |
| `rows[].totalQuantity` | number (intero) |
| `rows[].lowStockThreshold` | number (intero) \| null |

### POST `/api/catalog/inventory-items/article-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/catalog/inventory-items/add-warehouse-item`

**Payload JSON**

```json
{
  "idArticle": "string (UUID)",
  "totalQuantity": "number (intero > 0)",
  "lowStockThreshold": "number (intero ≥ 0) | null",
  "lowStockAlertEnabled": "boolean | null"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idArticle` | string (UUID) |
| `totalQuantity` | number (intero > 0) |
| `lowStockThreshold` | number (intero ≥ 0) \| null |
| `lowStockAlertEnabled` | boolean \| null |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/inventory-items/{id}`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "id": "string (UUID)",
  "articleCode": "string | null",
  "name": "string",
  "totalQuantity": "number (intero)",
  "lowStockThreshold": "number (intero) | null",
  "lowStockAlertEnabled": "boolean",
  "mapPlaceable": "boolean",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `articleCode` | string \| null |
| `name` | string |
| `totalQuantity` | number (intero) |
| `lowStockThreshold` | number (intero) \| null |
| `lowStockAlertEnabled` | boolean |
| `mapPlaceable` | boolean |
| `version` | string |

### PUT `/api/catalog/inventory-items/edit-warehouse-item/{id}`

Query facoltativa `force=true`: solo dopo che l'utente ha confermato di salvare una quantità più bassa dei pezzi già
prenotati (409 `inventory.item_booked`).

**Payload JSON**

```json
{
  "articleCode": "string | null",
  "name": "string",
  "totalQuantity": "number (intero ≥ 0)",
  "lowStockThreshold": "number (intero ≥ 0) | null",
  "lowStockAlertEnabled": "boolean"
}
```

**Response JSON**

```json
{
  "id": "string (UUID)",
  "articleCode": "string | null",
  "name": "string",
  "totalQuantity": "number (intero)",
  "lowStockThreshold": "number (intero) | null",
  "lowStockAlertEnabled": "boolean",
  "mapPlaceable": "boolean",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `articleCode` | string \| null |
| `name` | string |
| `totalQuantity` | number (intero ≥ 0) |
| `lowStockThreshold` | number (intero ≥ 0) \| null |
| `lowStockAlertEnabled` | boolean |

**Response tabella**

| Campo | Tipo |
|---|---|
| `id` | string (UUID) |
| `articleCode` | string \| null |
| `name` | string |
| `totalQuantity` | number (intero) |
| `lowStockThreshold` | number (intero) \| null |
| `lowStockAlertEnabled` | boolean |
| `mapPlaceable` | boolean |
| `version` | string |

### POST `/api/catalog/inventory-items/delete-warehouse-item`

**Payload JSON**

```json
{
  "idItems": "string[] (UUID, da 1 a 300)",
  "force": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idItems` | string[] (UUID, da 1 a 300) |
| `force` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/inventory-items/duplicate-warehouse-item`

**Payload JSON**

```json
{
  "idItems": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idItems` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

## Listino

### GET `/api/catalog/lookups/vat-options`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "countryCode": "string (ISO 3166-1 alpha-2)",
  "rates": "number[]",
  "exemptNatures": "string[]",
  "defaultExemptNature": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `countryCode` | string (ISO 3166-1 alpha-2) |
| `rates` | number[] |
| `exemptNatures` | string[] |
| `defaultExemptNature` | string |

### POST `/api/catalog/price-lists/packages-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idPackage": "string (UUID)",
      "packageName": "string | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | PackageItem[] (array di oggetti) |
| `rows[].idPackage` | string (UUID) |
| `rows[].packageName` | string \| null |

### POST `/api/catalog/price-lists/delete-package-item`

**Payload JSON**

```json
{
  "idPackages": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idPackages` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/price-lists/duplicate-package-item`

**Payload JSON**

```json
{
  "idPackages": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idPackages` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/price-lists/additional-services-articles-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idAdditionalItem": "string (UUID)",
      "additionalItemName": "string | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | AdditionalItem[] (array di oggetti) |
| `rows[].idAdditionalItem` | string (UUID) |
| `rows[].additionalItemName` | string \| null |

### POST `/api/catalog/price-lists/delete-additional-services-article-item`

**Payload JSON**

```json
{
  "idAdditionalItems": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAdditionalItems` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/price-lists/duplicate-additional-services-article-item`

**Payload JSON**

```json
{
  "idAdditionalItems": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAdditionalItems` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/price-lists/create-additional-services-article-item`

**Payload JSON**

```json
{
  "idFirstSector": "string (UUID) | null",
  "idArticle": "string (UUID)",
  "idPackages": "string[] (UUID)",
  "isOnlineEnabled": "boolean",
  "isOnlineOnly": "boolean",
  "isMapAssignable": "boolean",
  "sectorPrices": [
    {
      "idSector": "string (UUID)",
      "seasonalHalfDayPrice": "number (decimale, €) | null",
      "seasonalPrice": "number (decimale, €) | null"
    }
  ],
  "periodPrices": [
    {
      "idSector": "string (UUID) | null",
      "idPeriod": "number (intero) | null",
      "halfDayPrice": "number (decimale, €) | null",
      "dailyPrice": "number (decimale, €) | null",
      "weekendPrice": "number (decimale, €) | null",
      "halfDayWeekendPrice": "number (decimale, €) | null",
      "halfDaySevenDaysPrice": "number (decimale, €) | null",
      "sevenDaysPrice": "number (decimale, €) | null",
      "halfDayFourteenDaysPrice": "number (decimale, €) | null",
      "fourteenDaysPrice": "number (decimale, €) | null",
      "halfDayMonthlyPrice": "number (decimale, €) | null",
      "monthlyPrice": "number (decimale, €) | null"
    }
  ],
  "vatRate": "number | null",
  "calculationMethod": "string (enum PriceCalculationMethod) | null",
  "isCumulative": "boolean",
  "monthlySetting": "string (enum PriceMonthlySetting) | null",
  "weekendSetting": "string (enum PriceWeekendSetting) | null",
  "isPublicHolidaysIncluded": "boolean",
  "publicHolidayDates": "string[] (date UTC ISO 8601)",
  "isIntermediatePricesIncluded": "boolean",
  "intermediatePrices": [
    {
      "idPeriod": "number (intero)",
      "isFirstRow": "boolean",
      "dayQuantity": "number (intero)",
      "price": "number"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idFirstSector` | string (UUID) \| null |
| `idArticle` | string (UUID) |
| `idPackages` | string[] (UUID) |
| `isOnlineEnabled` | boolean |
| `isOnlineOnly` | boolean |
| `isMapAssignable` | boolean |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `sectorPrices[].idSector` | string (UUID) |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) |
| `periodPrices[].idSector` | string (UUID) \| null |
| `periodPrices[].idPeriod` | number (intero) \| null |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null |
| `vatRate` | number \| null |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null |
| `isCumulative` | boolean |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null |
| `isPublicHolidaysIncluded` | boolean |
| `publicHolidayDates` | string[] (date UTC ISO 8601) |
| `isIntermediatePricesIncluded` | boolean |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) |
| `intermediatePrices[].idPeriod` | number (intero) |
| `intermediatePrices[].isFirstRow` | boolean |
| `intermediatePrices[].dayQuantity` | number (intero) |
| `intermediatePrices[].price` | number |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/price-lists/get-additional-services-article-item?idAdditionalItem={idAdditionalItem}`

**Payload JSON** (query string)

```json
{
  "idAdditionalItem": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idAdditionalItem": "string (UUID)",
  "idArticle": "string (UUID) | null",
  "idPackages": "string[] (UUID)",
  "isOnlineEnabled": "boolean",
  "isOnlineOnly": "boolean",
  "isMapAssignable": "boolean",
  "sectorPrices": [
    {
      "idSector": "string (UUID)",
      "seasonalHalfDayPrice": "number (decimale, €) | null",
      "seasonalPrice": "number (decimale, €) | null"
    }
  ],
  "periodPrices": [
    {
      "idSector": "string (UUID) | null",
      "idPeriod": "number (intero) | null",
      "halfDayPrice": "number (decimale, €) | null",
      "dailyPrice": "number (decimale, €) | null",
      "weekendPrice": "number (decimale, €) | null",
      "halfDayWeekendPrice": "number (decimale, €) | null",
      "halfDaySevenDaysPrice": "number (decimale, €) | null",
      "sevenDaysPrice": "number (decimale, €) | null",
      "halfDayFourteenDaysPrice": "number (decimale, €) | null",
      "fourteenDaysPrice": "number (decimale, €) | null",
      "halfDayMonthlyPrice": "number (decimale, €) | null",
      "monthlyPrice": "number (decimale, €) | null"
    }
  ],
  "vatRate": "number | null",
  "calculationMethod": "string (enum PriceCalculationMethod) | null",
  "isCumulative": "boolean",
  "monthlySetting": "string (enum PriceMonthlySetting) | null",
  "weekendSetting": "string (enum PriceWeekendSetting) | null",
  "isPublicHolidaysIncluded": "boolean",
  "publicHolidayDates": "string[] (date UTC ISO 8601)",
  "isIntermediatePricesIncluded": "boolean",
  "intermediatePrices": [
    {
      "idPeriod": "number (intero)",
      "isFirstRow": "boolean",
      "dayQuantity": "number (intero)",
      "price": "number"
    }
  ],
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idAdditionalItem` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idAdditionalItem` | string (UUID) |
| `idArticle` | string (UUID) \| null |
| `idPackages` | string[] (UUID) |
| `isOnlineEnabled` | boolean |
| `isOnlineOnly` | boolean |
| `isMapAssignable` | boolean |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `sectorPrices[].idSector` | string (UUID) |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) |
| `periodPrices[].idSector` | string (UUID) \| null |
| `periodPrices[].idPeriod` | number (intero) \| null |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null |
| `vatRate` | number \| null |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null |
| `isCumulative` | boolean |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null |
| `isPublicHolidaysIncluded` | boolean |
| `publicHolidayDates` | string[] (date UTC ISO 8601) |
| `isIntermediatePricesIncluded` | boolean |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) |
| `intermediatePrices[].idPeriod` | number (intero) |
| `intermediatePrices[].isFirstRow` | boolean |
| `intermediatePrices[].dayQuantity` | number (intero) |
| `intermediatePrices[].price` | number |
| `version` | string |

### POST `/api/catalog/price-lists/update-additional-services-article-item`

**Payload JSON**

```json
{
  "idAdditionalItem": "string (UUID)",
  "idFirstSector": "string (UUID) | null",
  "idArticle": "string (UUID)",
  "idPackages": "string[] (UUID)",
  "isOnlineEnabled": "boolean",
  "isOnlineOnly": "boolean",
  "isMapAssignable": "boolean",
  "sectorPrices": [
    {
      "idSector": "string (UUID)",
      "seasonalHalfDayPrice": "number (decimale, €) | null",
      "seasonalPrice": "number (decimale, €) | null"
    }
  ],
  "periodPrices": [
    {
      "idSector": "string (UUID) | null",
      "idPeriod": "number (intero) | null",
      "halfDayPrice": "number (decimale, €) | null",
      "dailyPrice": "number (decimale, €) | null",
      "weekendPrice": "number (decimale, €) | null",
      "halfDayWeekendPrice": "number (decimale, €) | null",
      "halfDaySevenDaysPrice": "number (decimale, €) | null",
      "sevenDaysPrice": "number (decimale, €) | null",
      "halfDayFourteenDaysPrice": "number (decimale, €) | null",
      "fourteenDaysPrice": "number (decimale, €) | null",
      "halfDayMonthlyPrice": "number (decimale, €) | null",
      "monthlyPrice": "number (decimale, €) | null"
    }
  ],
  "vatRate": "number | null",
  "calculationMethod": "string (enum PriceCalculationMethod) | null",
  "isCumulative": "boolean",
  "monthlySetting": "string (enum PriceMonthlySetting) | null",
  "weekendSetting": "string (enum PriceWeekendSetting) | null",
  "isPublicHolidaysIncluded": "boolean",
  "publicHolidayDates": "string[] (date UTC ISO 8601)",
  "isIntermediatePricesIncluded": "boolean",
  "intermediatePrices": [
    {
      "idPeriod": "number (intero)",
      "isFirstRow": "boolean",
      "dayQuantity": "number (intero)",
      "price": "number"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAdditionalItem` | string (UUID) |
| `idFirstSector` | string (UUID) \| null |
| `idArticle` | string (UUID) |
| `idPackages` | string[] (UUID) |
| `isOnlineEnabled` | boolean |
| `isOnlineOnly` | boolean |
| `isMapAssignable` | boolean |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `sectorPrices[].idSector` | string (UUID) |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) |
| `periodPrices[].idSector` | string (UUID) \| null |
| `periodPrices[].idPeriod` | number (intero) \| null |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null |
| `vatRate` | number \| null |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null |
| `isCumulative` | boolean |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null |
| `isPublicHolidaysIncluded` | boolean |
| `publicHolidayDates` | string[] (date UTC ISO 8601) |
| `isIntermediatePricesIncluded` | boolean |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) |
| `intermediatePrices[].idPeriod` | number (intero) |
| `intermediatePrices[].isFirstRow` | boolean |
| `intermediatePrices[].dayQuantity` | number (intero) |
| `intermediatePrices[].price` | number |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/price-lists/package-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/catalog/price-lists/additional-item-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string",
    "packages": [
      {
        "idPackage": "string (UUID)",
        "maxQuantity": "number (intero) | null"
      }
    ]
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |
| `[].packages[]` | AdditionalPackageLink[] (vuoto = tutti) |
| `[].packages[].idPackage` | string (UUID) |
| `[].packages[].maxQuantity` | number (intero) \| null |

### POST `/api/catalog/inventory-items/article-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/catalog/quotes`

**Payload JSON**

```json
{
  "from": "string (data, AAAA-MM-GG)",
  "to": "string (data, AAAA-MM-GG)",
  "dayPart": "string (enum DayPart)",
  "seasonal": "boolean",
  "spots": [
    {
      "spotId": "string (UUID)",
      "priceListId": "string (UUID) | null",
      "agreementPriceListId": "string (UUID) | null",
      "voucherPriceListId": "string (UUID) | null",
      "absences": ["string (data, AAAA-MM-GG)"],
      "voucherAdditionals": "ReservationAdditionalInput[] (come additionals)",
      "manualPrice": "number (decimale, €) | null",
      "additionals": [
        {
          "priceListId": "string (UUID)",
          "quantity": "number (intero)",
          "dates": ["string (data, AAAA-MM-GG)"]
        }
      ]
    }
  ],
  "services": [
    {
      "serviceId": "string (UUID)",
      "quantity": "number (intero)",
      "variant": "string | null",
      "date": "string (data, AAAA-MM-GG)",
      "timeSlotId": "string (UUID) | null"
    }
  ],
  "discountCode": "string | null"
}
```

**Response JSON**

```json
{
  "lines": [
    {
      "kind": "string (enum QuoteLineKind)",
      "refId": "string (UUID) | null",
      "spotId": "string (UUID) | null",
      "description": "string | null",
      "quantity": "number (intero)",
      "amount": "number (decimale, €)"
    }
  ],
  "subtotal": "number (decimale, €)",
  "discount": {
    "amount": "number (decimale, €)"
  }
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `from` | string (data, AAAA-MM-GG) |
| `to` | string (data, AAAA-MM-GG) |
| `dayPart` | string (enum DayPart) |
| `seasonal` | boolean |
| `spots[]` | QuoteSpotRequest[] (array di oggetti) |
| `spots[].spotId` | string (UUID) |
| `spots[].priceListId` | string (UUID) \| null |
| `spots[].agreementPriceListId` | string (UUID) \| null |
| `spots[].voucherPriceListId` | string (UUID) \| null |
| `spots[].absences` | string[] (date AAAA-MM-GG) |
| `spots[].manualPrice` | number (decimale, €) \| null |
| `spots[].additionals[]` | ReservationAdditionalInput[] (array di oggetti) |
| `spots[].additionals[].priceListId` | string (UUID) |
| `spots[].additionals[].quantity` | number (intero) |
| `spots[].additionals[].dates` | string[] (date AAAA-MM-GG) |
| `spots[].voucherAdditionals` | ReservationAdditionalInput[] |
| `services[]` | QuoteServiceRequest[] (array di oggetti) |
| `services[].serviceId` | string (UUID) |
| `services[].quantity` | number (intero) |
| `services[].variant` | string \| null |
| `services[].date` | string (data, AAAA-MM-GG) |
| `services[].timeSlotId` | string (UUID) \| null |
| `discountCode` | string \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `lines[]` | QuoteLine[] (array di oggetti) |
| `lines[].kind` | string (enum QuoteLineKind) |
| `lines[].refId` | string (UUID) \| null |
| `lines[].spotId` | string (UUID) \| null |
| `lines[].description` | string \| null |
| `lines[].quantity` | number (intero) |
| `lines[].amount` | number (decimale, €) |
| `subtotal` | number (decimale, €) |
| `discount` | object \| null |
| `discount.amount` | number (decimale, €) |

### POST `/api/catalog/price-lists/create-package`

**Payload JSON**

```json
{
  "idFirstSector": "string (UUID) | null",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "packageName": "string | null"
    }
  ],
  "maxAdditionalItemQuantity": "number (intero) | null",
  "maxPeopleQuantity": "number (intero) | null",
  "items": [
    {
      "idInventoryItem": "string (UUID)",
      "quantity": "number (intero)"
    }
  ],
  "includedServices": "string | null",
  "idSectorAreas": "string[] (UUID)",
  "isSectorRestricted": "boolean",
  "idSectors": "string[] (UUID)",
  "isDefault": "boolean",
  "isDefaultOnline": "boolean",
  "isOnlineEnabled": "boolean",
  "isOnlineOnly": "boolean",
  "reducedSeasonalPrices": [
    {
      "startsOn": "string (ISO 8601, mezzanotte UTC)",
      "endsOn": "string (ISO 8601, mezzanotte UTC)",
      "reducedSeasonalPriceName": "string",
      "sectorPrices": [
        {
          "idSector": "string (UUID)",
          "seasonalHalfDayPrice": "number (decimale, €) | null",
          "seasonalPrice": "number (decimale, €) | null"
        }
      ]
    }
  ],
  "sectorPrices": [
    {
      "idSector": "string (UUID)",
      "seasonalHalfDayPrice": "number (decimale, €) | null",
      "seasonalPrice": "number (decimale, €) | null"
    }
  ],
  "periodPrices": [
    {
      "idSector": "string (UUID) | null",
      "idPeriod": "number (intero) | null",
      "halfDayPrice": "number (decimale, €) | null",
      "dailyPrice": "number (decimale, €) | null",
      "weekendPrice": "number (decimale, €) | null",
      "halfDayWeekendPrice": "number (decimale, €) | null",
      "halfDaySevenDaysPrice": "number (decimale, €) | null",
      "sevenDaysPrice": "number (decimale, €) | null",
      "halfDayFourteenDaysPrice": "number (decimale, €) | null",
      "fourteenDaysPrice": "number (decimale, €) | null",
      "halfDayMonthlyPrice": "number (decimale, €) | null",
      "monthlyPrice": "number (decimale, €) | null"
    }
  ],
  "vatRate": "number | null",
  "calculationMethod": "string (enum PriceCalculationMethod) | null",
  "isCumulative": "boolean",
  "monthlySetting": "string (enum PriceMonthlySetting) | null",
  "weekendSetting": "string (enum PriceWeekendSetting) | null",
  "isPublicHolidaysIncluded": "boolean",
  "publicHolidayDates": "string[] (date UTC ISO 8601)",
  "isIntermediatePricesIncluded": "boolean",
  "intermediatePrices": [
    {
      "idPeriod": "number (intero)",
      "isFirstRow": "boolean",
      "dayQuantity": "number (intero)",
      "price": "number"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idFirstSector` | string (UUID) \| null |
| `defaultLanguage` | string |
| `translations[]` | PackageTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].packageName` | string \| null |
| `maxAdditionalItemQuantity` | number (intero) \| null |
| `maxPeopleQuantity` | number (intero) \| null |
| `items[]` | PackageItemQuantity[] (array di oggetti) |
| `items[].idInventoryItem` | string (UUID) |
| `items[].quantity` | number (intero) |
| `includedServices` | string \| null |
| `idSectorAreas` | string[] (UUID) |
| `isSectorRestricted` | boolean |
| `idSectors` | string[] (UUID) |
| `isDefault` | boolean |
| `isDefaultOnline` | boolean |
| `isOnlineEnabled` | boolean |
| `isOnlineOnly` | boolean |
| `reducedSeasonalPrices[]` | PackageReducedSeasonalPrice[] (array di oggetti) |
| `reducedSeasonalPrices[].startsOn` | string (ISO 8601, mezzanotte UTC) |
| `reducedSeasonalPrices[].endsOn` | string (ISO 8601, mezzanotte UTC) |
| `reducedSeasonalPrices[].reducedSeasonalPriceName` | string |
| `reducedSeasonalPrices[].sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `reducedSeasonalPrices[].sectorPrices[].idSector` | string (UUID) |
| `reducedSeasonalPrices[].sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `reducedSeasonalPrices[].sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `sectorPrices[].idSector` | string (UUID) |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) |
| `periodPrices[].idSector` | string (UUID) \| null |
| `periodPrices[].idPeriod` | number (intero) \| null |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null |
| `vatRate` | number \| null |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null |
| `isCumulative` | boolean |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null |
| `isPublicHolidaysIncluded` | boolean |
| `publicHolidayDates` | string[] (date UTC ISO 8601) |
| `isIntermediatePricesIncluded` | boolean |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) |
| `intermediatePrices[].idPeriod` | number (intero) |
| `intermediatePrices[].isFirstRow` | boolean |
| `intermediatePrices[].dayQuantity` | number (intero) |
| `intermediatePrices[].price` | number |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/price-lists/get-package-articles`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "article": "string (enum InventoryArticle)",
    "items": [
      {
        "idInventoryItem": "string (UUID)",
        "itemName": "string",
        "totalQuantity": "number (intero)"
      }
    ]
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].article` | string (enum InventoryArticle) |
| `[].items[]` | PackageArticleItem[] (array di oggetti) |
| `[].items[].idInventoryItem` | string (UUID) |
| `[].items[].itemName` | string |
| `[].items[].totalQuantity` | number (intero) |

### GET `/api/catalog/price-lists/get-package?idPackage={idPackage}`

**Payload JSON** (query string)

```json
{
  "idPackage": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idPackage": "string (UUID)",
  "translations": [
    {
      "language": "string",
      "packageName": "string | null"
    }
  ],
  "maxAdditionalItemQuantity": "number (intero) | null",
  "maxPeopleQuantity": "number (intero) | null",
  "items": [
    {
      "idInventoryItem": "string (UUID)",
      "quantity": "number (intero)"
    }
  ],
  "includedServices": "string | null",
  "idSectorAreas": "string[] (UUID)",
  "isSectorRestricted": "boolean",
  "idSectors": "string[] (UUID)",
  "isDefault": "boolean",
  "isDefaultOnline": "boolean",
  "isOnlineEnabled": "boolean",
  "isOnlineOnly": "boolean",
  "reducedSeasonalPrices": [
    {
      "startsOn": "string (ISO 8601, mezzanotte UTC)",
      "endsOn": "string (ISO 8601, mezzanotte UTC)",
      "reducedSeasonalPriceName": "string",
      "sectorPrices": [
        {
          "idSector": "string (UUID)",
          "seasonalHalfDayPrice": "number (decimale, €) | null",
          "seasonalPrice": "number (decimale, €) | null"
        }
      ]
    }
  ],
  "sectorPrices": [
    {
      "idSector": "string (UUID)",
      "seasonalHalfDayPrice": "number (decimale, €) | null",
      "seasonalPrice": "number (decimale, €) | null"
    }
  ],
  "periodPrices": [
    {
      "idSector": "string (UUID) | null",
      "idPeriod": "number (intero) | null",
      "halfDayPrice": "number (decimale, €) | null",
      "dailyPrice": "number (decimale, €) | null",
      "weekendPrice": "number (decimale, €) | null",
      "halfDayWeekendPrice": "number (decimale, €) | null",
      "halfDaySevenDaysPrice": "number (decimale, €) | null",
      "sevenDaysPrice": "number (decimale, €) | null",
      "halfDayFourteenDaysPrice": "number (decimale, €) | null",
      "fourteenDaysPrice": "number (decimale, €) | null",
      "halfDayMonthlyPrice": "number (decimale, €) | null",
      "monthlyPrice": "number (decimale, €) | null"
    }
  ],
  "vatRate": "number | null",
  "calculationMethod": "string (enum PriceCalculationMethod) | null",
  "isCumulative": "boolean",
  "monthlySetting": "string (enum PriceMonthlySetting) | null",
  "weekendSetting": "string (enum PriceWeekendSetting) | null",
  "isPublicHolidaysIncluded": "boolean",
  "publicHolidayDates": "string[] (date UTC ISO 8601)",
  "isIntermediatePricesIncluded": "boolean",
  "intermediatePrices": [
    {
      "idPeriod": "number (intero)",
      "isFirstRow": "boolean",
      "dayQuantity": "number (intero)",
      "price": "number"
    }
  ],
  "version": "string",
  "defaultLanguage": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idPackage` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idPackage` | string (UUID) |
| `translations[]` | PackageTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].packageName` | string \| null |
| `maxAdditionalItemQuantity` | number (intero) \| null |
| `maxPeopleQuantity` | number (intero) \| null |
| `items[]` | PackageItemQuantity[] (array di oggetti) |
| `items[].idInventoryItem` | string (UUID) |
| `items[].quantity` | number (intero) |
| `includedServices` | string \| null |
| `idSectorAreas` | string[] (UUID) |
| `isSectorRestricted` | boolean |
| `idSectors` | string[] (UUID) |
| `isDefault` | boolean |
| `isDefaultOnline` | boolean |
| `isOnlineEnabled` | boolean |
| `isOnlineOnly` | boolean |
| `reducedSeasonalPrices[]` | PackageReducedSeasonalPrice[] (array di oggetti) |
| `reducedSeasonalPrices[].startsOn` | string (ISO 8601, mezzanotte UTC) |
| `reducedSeasonalPrices[].endsOn` | string (ISO 8601, mezzanotte UTC) |
| `reducedSeasonalPrices[].reducedSeasonalPriceName` | string |
| `reducedSeasonalPrices[].sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `reducedSeasonalPrices[].sectorPrices[].idSector` | string (UUID) |
| `reducedSeasonalPrices[].sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `reducedSeasonalPrices[].sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `sectorPrices[].idSector` | string (UUID) |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) |
| `periodPrices[].idSector` | string (UUID) \| null |
| `periodPrices[].idPeriod` | number (intero) \| null |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null |
| `vatRate` | number \| null |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null |
| `isCumulative` | boolean |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null |
| `isPublicHolidaysIncluded` | boolean |
| `publicHolidayDates` | string[] (date UTC ISO 8601) |
| `isIntermediatePricesIncluded` | boolean |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) |
| `intermediatePrices[].idPeriod` | number (intero) |
| `intermediatePrices[].isFirstRow` | boolean |
| `intermediatePrices[].dayQuantity` | number (intero) |
| `intermediatePrices[].price` | number |
| `version` | string |
| `defaultLanguage` | string |

### POST `/api/catalog/price-lists/update-package`

**Payload JSON**

```json
{
  "idPackage": "string (UUID)",
  "idFirstSector": "string (UUID) | null",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "packageName": "string | null"
    }
  ],
  "maxAdditionalItemQuantity": "number (intero) | null",
  "maxPeopleQuantity": "number (intero) | null",
  "items": [
    {
      "idInventoryItem": "string (UUID)",
      "quantity": "number (intero)"
    }
  ],
  "includedServices": "string | null",
  "idSectorAreas": "string[] (UUID)",
  "isSectorRestricted": "boolean",
  "idSectors": "string[] (UUID)",
  "isDefault": "boolean",
  "isDefaultOnline": "boolean",
  "isOnlineEnabled": "boolean",
  "isOnlineOnly": "boolean",
  "reducedSeasonalPrices": [
    {
      "startsOn": "string (ISO 8601, mezzanotte UTC)",
      "endsOn": "string (ISO 8601, mezzanotte UTC)",
      "reducedSeasonalPriceName": "string",
      "sectorPrices": [
        {
          "idSector": "string (UUID)",
          "seasonalHalfDayPrice": "number (decimale, €) | null",
          "seasonalPrice": "number (decimale, €) | null"
        }
      ]
    }
  ],
  "sectorPrices": [
    {
      "idSector": "string (UUID)",
      "seasonalHalfDayPrice": "number (decimale, €) | null",
      "seasonalPrice": "number (decimale, €) | null"
    }
  ],
  "periodPrices": [
    {
      "idSector": "string (UUID) | null",
      "idPeriod": "number (intero) | null",
      "halfDayPrice": "number (decimale, €) | null",
      "dailyPrice": "number (decimale, €) | null",
      "weekendPrice": "number (decimale, €) | null",
      "halfDayWeekendPrice": "number (decimale, €) | null",
      "halfDaySevenDaysPrice": "number (decimale, €) | null",
      "sevenDaysPrice": "number (decimale, €) | null",
      "halfDayFourteenDaysPrice": "number (decimale, €) | null",
      "fourteenDaysPrice": "number (decimale, €) | null",
      "halfDayMonthlyPrice": "number (decimale, €) | null",
      "monthlyPrice": "number (decimale, €) | null"
    }
  ],
  "vatRate": "number | null",
  "calculationMethod": "string (enum PriceCalculationMethod) | null",
  "isCumulative": "boolean",
  "monthlySetting": "string (enum PriceMonthlySetting) | null",
  "weekendSetting": "string (enum PriceWeekendSetting) | null",
  "isPublicHolidaysIncluded": "boolean",
  "publicHolidayDates": "string[] (date UTC ISO 8601)",
  "isIntermediatePricesIncluded": "boolean",
  "intermediatePrices": [
    {
      "idPeriod": "number (intero)",
      "isFirstRow": "boolean",
      "dayQuantity": "number (intero)",
      "price": "number"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idPackage` | string (UUID) |
| `idFirstSector` | string (UUID) \| null |
| `defaultLanguage` | string |
| `translations[]` | PackageTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].packageName` | string \| null |
| `maxAdditionalItemQuantity` | number (intero) \| null |
| `maxPeopleQuantity` | number (intero) \| null |
| `items[]` | PackageItemQuantity[] (array di oggetti) |
| `items[].idInventoryItem` | string (UUID) |
| `items[].quantity` | number (intero) |
| `includedServices` | string \| null |
| `idSectorAreas` | string[] (UUID) |
| `isSectorRestricted` | boolean |
| `idSectors` | string[] (UUID) |
| `isDefault` | boolean |
| `isDefaultOnline` | boolean |
| `isOnlineEnabled` | boolean |
| `isOnlineOnly` | boolean |
| `reducedSeasonalPrices[]` | PackageReducedSeasonalPrice[] (array di oggetti) |
| `reducedSeasonalPrices[].startsOn` | string (ISO 8601, mezzanotte UTC) |
| `reducedSeasonalPrices[].endsOn` | string (ISO 8601, mezzanotte UTC) |
| `reducedSeasonalPrices[].reducedSeasonalPriceName` | string |
| `reducedSeasonalPrices[].sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `reducedSeasonalPrices[].sectorPrices[].idSector` | string (UUID) |
| `reducedSeasonalPrices[].sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `reducedSeasonalPrices[].sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `sectorPrices[]` | PackageSectorPrice[] (array di oggetti) |
| `sectorPrices[].idSector` | string (UUID) |
| `sectorPrices[].seasonalHalfDayPrice` | number (decimale, €) \| null |
| `sectorPrices[].seasonalPrice` | number (decimale, €) \| null |
| `periodPrices[]` | PackagePeriodPrice[] (array di oggetti) |
| `periodPrices[].idSector` | string (UUID) \| null |
| `periodPrices[].idPeriod` | number (intero) \| null |
| `periodPrices[].halfDayPrice` | number (decimale, €) \| null |
| `periodPrices[].dailyPrice` | number (decimale, €) \| null |
| `periodPrices[].weekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayWeekendPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDaySevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].sevenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayFourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].fourteenDaysPrice` | number (decimale, €) \| null |
| `periodPrices[].halfDayMonthlyPrice` | number (decimale, €) \| null |
| `periodPrices[].monthlyPrice` | number (decimale, €) \| null |
| `vatRate` | number \| null |
| `calculationMethod` | string (enum PriceCalculationMethod) \| null |
| `isCumulative` | boolean |
| `monthlySetting` | string (enum PriceMonthlySetting) \| null |
| `weekendSetting` | string (enum PriceWeekendSetting) \| null |
| `isPublicHolidaysIncluded` | boolean |
| `publicHolidayDates` | string[] (date UTC ISO 8601) |
| `isIntermediatePricesIncluded` | boolean |
| `intermediatePrices[]` | PackageIntermediatePrice[] (array di oggetti) |
| `intermediatePrices[].idPeriod` | number (intero) |
| `intermediatePrices[].isFirstRow` | boolean |
| `intermediatePrices[].dayQuantity` | number (intero) |
| `intermediatePrices[].price` | number |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/sectors/sector-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/catalog/sectors/sector-area-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### GET `/api/catalog/tariff-periods`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "key": "number (intero)",
    "name": "string",
    "ranges": [
      {
        "startsOn": "string (data, AAAA-MM-GG)",
        "endsOn": "string (data, AAAA-MM-GG)"
      }
    ],
    "continuesPeriodKey": "number (intero) | null",
    "version": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].key` | number (intero) |
| `[].name` | string |
| `[].ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `[].ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `[].ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `[].continuesPeriodKey` | number (intero) \| null |
| `[].version` | string |

## Sconti e voucher

### POST `/api/catalog/discounts/voucher-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idVoucher": "string (UUID)",
      "voucherName": "string",
      "validFrom": "string (data ISO 8601 UTC) | null",
      "validTo": "string (data ISO 8601 UTC) | null",
      "discountType": "string (enum DiscountType)",
      "discountValue": "number (decimale)"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | VoucherItem[] (array di oggetti) |
| `rows[].idVoucher` | string (UUID) |
| `rows[].voucherName` | string |
| `rows[].validFrom` | string (data ISO 8601 UTC) \| null |
| `rows[].validTo` | string (data ISO 8601 UTC) \| null |
| `rows[].discountType` | string (enum DiscountType) |
| `rows[].discountValue` | number (decimale) |

### POST `/api/catalog/discounts/add-voucher-item`

**Payload JSON**

```json
{
  "voucherName": "string",
  "voucherCode": "string",
  "isCodeRequired": "boolean",
  "validityPeriods": [
    {
      "validFrom": "string (data ISO 8601 UTC)",
      "validTo": "string (data ISO 8601 UTC)",
      "daysOfWeek": "number[] (interi da 1 a 7, almeno uno)",
      "timeSlots": [
        {
          "from": "string (HH:mm, 24 ore)",
          "to": "string (HH:mm, 24 ore)"
        }
      ]
    }
  ],
  "discountType": "string (enum DiscountType)",
  "discountValue": "number (decimale)",
  "discountScope": "string (enum DiscountScope)",
  "serviceCategories": "string[] (enum DiscountServiceCategory, anche vuoto)",
  "idSectors": "string[] (UUID, anche vuoto)",
  "maxUseQuantity": "number (intero, 1-2.147.483.647) | null",
  "isEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `voucherName` | string |
| `voucherCode` | string |
| `isCodeRequired` | boolean |
| `validityPeriods[]` | VoucherValidityPeriod[] (array di oggetti, al massimo 50) |
| `validityPeriods[].validFrom` | string (data ISO 8601 UTC) |
| `validityPeriods[].validTo` | string (data ISO 8601 UTC) |
| `validityPeriods[].daysOfWeek` | number[] (interi da 1 a 7, almeno uno) |
| `validityPeriods[].timeSlots[]` | VoucherTimeSlot[] (array di oggetti, al massimo 20, anche vuoto) |
| `validityPeriods[].timeSlots[].from` | string (HH:mm, 24 ore) |
| `validityPeriods[].timeSlots[].to` | string (HH:mm, 24 ore) |
| `discountType` | string (enum DiscountType) |
| `discountValue` | number (decimale) |
| `discountScope` | string (enum DiscountScope) |
| `serviceCategories` | string[] (enum DiscountServiceCategory, anche vuoto) |
| `idSectors` | string[] (UUID, anche vuoto) |
| `maxUseQuantity` | number (intero, 1-2.147.483.647) \| null |
| `isEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/discounts/get-selected-item?idVoucher={idVoucher}`

**Payload JSON** (query string)

```json
{
  "idVoucher": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idVoucher": "string (UUID)",
  "voucherName": "string | null",
  "voucherCode": "string",
  "isCodeRequired": "boolean",
  "validityPeriods": [
    {
      "validFrom": "string (data ISO 8601 UTC)",
      "validTo": "string (data ISO 8601 UTC)",
      "daysOfWeek": "number[] (interi da 1 a 7, almeno uno)",
      "timeSlots": [
        {
          "from": "string (HH:mm, 24 ore)",
          "to": "string (HH:mm, 24 ore)"
        }
      ]
    }
  ],
  "discountType": "string (enum DiscountType)",
  "discountValue": "number (decimale)",
  "discountScope": "string (enum DiscountScope)",
  "serviceCategories": "string[] (enum DiscountServiceCategory, anche vuoto)",
  "idSectors": "string[] (UUID, anche vuoto)",
  "maxUseQuantity": "number (intero) | null",
  "isEnabled": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idVoucher` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idVoucher` | string (UUID) |
| `voucherName` | string \| null |
| `voucherCode` | string |
| `isCodeRequired` | boolean |
| `validityPeriods[]` | VoucherValidityPeriod[] (array di oggetti, anche vuoto) |
| `validityPeriods[].validFrom` | string (data ISO 8601 UTC) |
| `validityPeriods[].validTo` | string (data ISO 8601 UTC) |
| `validityPeriods[].daysOfWeek` | number[] (interi da 1 a 7, almeno uno) |
| `validityPeriods[].timeSlots[]` | VoucherTimeSlot[] (array di oggetti, al massimo 20, anche vuoto) |
| `validityPeriods[].timeSlots[].from` | string (HH:mm, 24 ore) |
| `validityPeriods[].timeSlots[].to` | string (HH:mm, 24 ore) |
| `discountType` | string (enum DiscountType) |
| `discountValue` | number (decimale) |
| `discountScope` | string (enum DiscountScope) |
| `serviceCategories` | string[] (enum DiscountServiceCategory, anche vuoto) |
| `idSectors` | string[] (UUID, anche vuoto) |
| `maxUseQuantity` | number (intero) \| null |
| `isEnabled` | boolean |
| `version` | string |

### POST `/api/catalog/discounts/update-voucher-item`

**Payload JSON**

```json
{
  "idVoucher": "string (UUID)",
  "voucherName": "string",
  "voucherCode": "string",
  "isCodeRequired": "boolean",
  "validityPeriods": [
    {
      "validFrom": "string (data ISO 8601 UTC)",
      "validTo": "string (data ISO 8601 UTC)",
      "daysOfWeek": "number[] (interi da 1 a 7, almeno uno)",
      "timeSlots": [
        {
          "from": "string (HH:mm, 24 ore)",
          "to": "string (HH:mm, 24 ore)"
        }
      ]
    }
  ],
  "discountType": "string (enum DiscountType)",
  "discountValue": "number (decimale)",
  "discountScope": "string (enum DiscountScope)",
  "serviceCategories": "string[] (enum DiscountServiceCategory, anche vuoto)",
  "idSectors": "string[] (UUID, anche vuoto)",
  "maxUseQuantity": "number (intero, 1-2.147.483.647) | null",
  "isEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idVoucher` | string (UUID) |
| `voucherName` | string |
| `voucherCode` | string |
| `isCodeRequired` | boolean |
| `validityPeriods[]` | VoucherValidityPeriod[] (array di oggetti, al massimo 50) |
| `validityPeriods[].validFrom` | string (data ISO 8601 UTC) |
| `validityPeriods[].validTo` | string (data ISO 8601 UTC) |
| `validityPeriods[].daysOfWeek` | number[] (interi da 1 a 7, almeno uno) |
| `validityPeriods[].timeSlots[]` | VoucherTimeSlot[] (array di oggetti, al massimo 20, anche vuoto) |
| `validityPeriods[].timeSlots[].from` | string (HH:mm, 24 ore) |
| `validityPeriods[].timeSlots[].to` | string (HH:mm, 24 ore) |
| `discountType` | string (enum DiscountType) |
| `discountValue` | number (decimale) |
| `discountScope` | string (enum DiscountScope) |
| `serviceCategories` | string[] (enum DiscountServiceCategory, anche vuoto) |
| `idSectors` | string[] (UUID, anche vuoto) |
| `maxUseQuantity` | number (intero, 1-2.147.483.647) \| null |
| `isEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/discounts/delete-voucher-item`

**Payload JSON**

```json
{
  "idVouchers": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idVouchers` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/discounts/duplicate-voucher-item`

**Payload JSON**

```json
{
  "idVouchers": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idVouchers` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

## Servizi

### GET `/api/catalog/lookups/vat-options`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "countryCode": "string (ISO 3166-1 alpha-2)",
  "rates": "number[]",
  "exemptNatures": "string[]",
  "defaultExemptNature": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `countryCode` | string (ISO 3166-1 alpha-2) |
| `rates` | number[] |
| `exemptNatures` | string[] |
| `defaultExemptNature` | string |

### POST `/api/catalog/services/bar-service-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idBarService": "string (UUID)",
      "serviceName": "string | null",
      "category": "string (enum BarServiceCategory) | null",
      "price": "number (decimale, €) | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | BarServiceItem[] (array di oggetti) |
| `rows[].idBarService` | string (UUID) |
| `rows[].serviceName` | string \| null |
| `rows[].category` | string (enum BarServiceCategory) \| null |
| `rows[].price` | number (decimale, €) \| null |

### POST `/api/catalog/sectors/sector-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### GET `/api/catalog/tariff-periods`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "key": "number (intero)",
    "name": "string",
    "ranges": [
      {
        "startsOn": "string (data, AAAA-MM-GG)",
        "endsOn": "string (data, AAAA-MM-GG)"
      }
    ],
    "continuesPeriodKey": "number (intero) | null",
    "version": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].key` | number (intero) |
| `[].name` | string |
| `[].ranges[]` | SeasonPeriodInterval[] (array di oggetti) |
| `[].ranges[].startsOn` | string (data, AAAA-MM-GG) |
| `[].ranges[].endsOn` | string (data, AAAA-MM-GG) |
| `[].continuesPeriodKey` | number (intero) \| null |
| `[].version` | string |

### POST `/api/catalog/services/reservation-bar-service-list`

**Payload JSON**

```json
{
  "date": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

```json
[
  {
    "idBarService": "string (UUID)",
    "serviceName": "string",
    "description": "string | null",
    "category": "string (enum BarServiceCategory) | null",
    "price": "number (decimale, €)",
    "icon": "string | null",
    "imageUrl": "string (URL) | null",
    "variants": [
      {
        "variantName": "string",
        "price": "number (decimale, €)"
      }
    ]
  }
]
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `date` | string (data, AAAA-MM-GG) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].idBarService` | string (UUID) |
| `[].serviceName` | string |
| `[].description` | string \| null |
| `[].category` | string (enum BarServiceCategory) \| null |
| `[].price` | number (decimale, €) |
| `[].icon` | string \| null |
| `[].imageUrl` | string (URL) \| null |
| `[].variants[]` | ServiceVariant[] (array di oggetti) |
| `[].variants[].variantName` | string |
| `[].variants[].price` | number (decimale, €) |

### POST `/api/catalog/services/reservation-standard-service-list`

**Payload JSON**

```json
{
  "date": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

```json
[
  {
    "idStandardService": "string (UUID)",
    "serviceName": "string",
    "description": "string | null",
    "price": "number (decimale, €)",
    "icon": "string | null",
    "imageUrl": "string (URL) | null"
  }
]
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `date` | string (data, AAAA-MM-GG) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].idStandardService` | string (UUID) |
| `[].serviceName` | string |
| `[].description` | string \| null |
| `[].price` | number (decimale, €) |
| `[].icon` | string \| null |
| `[].imageUrl` | string (URL) \| null |

### POST `/api/catalog/services/reservation-hourly-service-list`

**Payload JSON**

```json
{
  "date": "string (data, AAAA-MM-GG)"
}
```

**Response JSON**

```json
[
  {
    "idHourlyService": "string (UUID)",
    "serviceName": "string",
    "description": "string | null",
    "icon": "string | null",
    "imageUrl": "string (URL) | null",
    "availabilities": [
      {
        "startTime": "string (ora, HH:mm:ss) | null",
        "endTime": "string (ora, HH:mm:ss) | null",
        "timeSlots": [
          {
            "idTimeSlot": "string (UUID)",
            "durationMinutes": "number (intero)",
            "price": "number (decimale, €)",
            "startTimes": "string[] (ora, HH:mm:ss) | null"
          }
        ]
      }
    ]
  }
]
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `date` | string (data, AAAA-MM-GG) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].idHourlyService` | string (UUID) |
| `[].serviceName` | string |
| `[].description` | string \| null |
| `[].icon` | string \| null |
| `[].imageUrl` | string (URL) \| null |
| `[].availabilities[]` | ReservationHourlyAvailability[] (array di oggetti) |
| `[].availabilities[].startTime` | string (ora, HH:mm:ss) \| null |
| `[].availabilities[].endTime` | string (ora, HH:mm:ss) \| null |
| `[].availabilities[].timeSlots[]` | ReservationHourlyTimeSlot[] (array di oggetti) |
| `[].availabilities[].timeSlots[].idTimeSlot` | string (UUID) |
| `[].availabilities[].timeSlots[].durationMinutes` | number (intero) |
| `[].availabilities[].timeSlots[].price` | number (decimale, €) |
| `[].availabilities[].timeSlots[].startTimes` | string[] (ora, HH:mm:ss) \| null |

### POST `/api/catalog/services/create-bar-service`

**Payload JSON**

```json
{
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "category": "string (enum BarServiceCategory) | null",
  "icon": "string (enum BarServiceIcon) | null",
  "isHighlighted": "boolean",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "variants": [
    {
      "variantName": "string",
      "price": "number (decimale, €)"
    }
  ],
  "isPeriodPricingEnabled": "boolean",
  "periodPrices": [
    {
      "idPeriod": "number (intero)",
      "price": "number (decimale, €) | null"
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean",
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, mezzanotte UTC) | null",
      "dateTo": "string (ISO 8601, mezzanotte UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null"
    }
  ],
  "defaultLanguage": "string"
}
```

**Response JSON**

```json
"string"
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `category` | string (enum BarServiceCategory) \| null |
| `icon` | string (enum BarServiceIcon) \| null |
| `isHighlighted` | boolean |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `variants[]` | ServiceVariant[] (array di oggetti) |
| `variants[].variantName` | string |
| `variants[].price` | number (decimale, €) |
| `isPeriodPricingEnabled` | boolean |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) |
| `periodPrices[].idPeriod` | number (intero) |
| `periodPrices[].price` | number (decimale, €) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `defaultLanguage` | string |

**Response tabella**

| Campo | Tipo |
|---|---|
| `(corpo)` | string |

### POST `/api/catalog/services/{id}/image`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

200 OK (il servizio, che il frontend non legge).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

200 OK (il servizio, che il frontend non legge).

### DELETE `/api/catalog/services/{id}/image`

**Payload JSON**

Nessun payload.

**Response JSON**

200 OK (il servizio, che il frontend non legge).

**Payload tabella**

Nessun payload.

**Response tabella**

200 OK (il servizio, che il frontend non legge).

### GET `/api/catalog/services/get-bar-service-general-info?idBarService={idBarService}`

**Payload JSON** (query string)

```json
{
  "idBarService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idBarService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "category": "string (enum BarServiceCategory) | null",
  "icon": "string | null",
  "imageUrl": "string (URL) | null",
  "isHighlighted": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `category` | string (enum BarServiceCategory) \| null |
| `icon` | string \| null |
| `imageUrl` | string (URL) \| null |
| `isHighlighted` | boolean |
| `version` | string |

### GET `/api/catalog/services/get-bar-service-prices?idBarService={idBarService}`

**Payload JSON** (query string)

```json
{
  "idBarService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "variants": [
    {
      "variantName": "string",
      "price": "number (decimale, €)"
    }
  ],
  "isPeriodPricingEnabled": "boolean",
  "periodPrices": [
    {
      "idPeriod": "number (intero)",
      "price": "number (decimale, €) | null"
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `variants[]` | ServiceVariant[] (array di oggetti) |
| `variants[].variantName` | string |
| `variants[].price` | number (decimale, €) |
| `isPeriodPricingEnabled` | boolean |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) |
| `periodPrices[].idPeriod` | number (intero) |
| `periodPrices[].price` | number (decimale, €) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |
| `version` | string |

### GET `/api/catalog/services/get-bar-service-booking-options?idBarService={idBarService}`

**Payload JSON** (query string)

```json
{
  "idBarService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, mezzanotte UTC) | null",
      "dateTo": "string (ISO 8601, mezzanotte UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null"
    }
  ],
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `version` | string |

### POST `/api/catalog/services/update-bar-service-general`

**Payload JSON**

```json
{
  "idBarService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "category": "string (enum BarServiceCategory) | null",
  "icon": "string | null",
  "isHighlighted": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `category` | string (enum BarServiceCategory) \| null |
| `icon` | string \| null |
| `isHighlighted` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/update-bar-service-prices`

**Payload JSON**

```json
{
  "idBarService": "string (UUID)",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "variants": [
    {
      "variantName": "string",
      "price": "number (decimale, €)"
    }
  ],
  "isPeriodPricingEnabled": "boolean",
  "periodPrices": [
    {
      "idPeriod": "number (intero)",
      "price": "number (decimale, €) | null"
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `variants[]` | ServiceVariant[] (array di oggetti) |
| `variants[].variantName` | string |
| `variants[].price` | number (decimale, €) |
| `isPeriodPricingEnabled` | boolean |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) |
| `periodPrices[].idPeriod` | number (intero) |
| `periodPrices[].price` | number (decimale, €) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/update-bar-service-booking`

**Payload JSON**

```json
{
  "idBarService": "string (UUID)",
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, mezzanotte UTC) | null",
      "dateTo": "string (ISO 8601, mezzanotte UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idBarService` | string (UUID) |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/delete-bar-service-item`

**Payload JSON**

```json
{
  "idBarServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idBarServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/duplicate-bar-service-item`

**Payload JSON**

```json
{
  "idBarServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idBarServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/standard-service-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idStandardService": "string (UUID)",
      "serviceName": "string | null",
      "price": "number (decimale, €) | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | StandardServiceItem[] (array di oggetti) |
| `rows[].idStandardService` | string (UUID) |
| `rows[].serviceName` | string \| null |
| `rows[].price` | number (decimale, €) \| null |

### POST `/api/catalog/services/create-standard-service`

**Payload JSON**

```json
{
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string (enum StandardServiceIcon) | null",
  "isHighlighted": "boolean",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isPeriodPricingEnabled": "boolean",
  "periodPrices": [
    {
      "idPeriod": "number (intero)",
      "price": "number (decimale, €) | null"
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean",
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, mezzanotte UTC) | null",
      "dateTo": "string (ISO 8601, mezzanotte UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null"
    }
  ],
  "defaultLanguage": "string"
}
```

**Response JSON**

```json
"string"
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string (enum StandardServiceIcon) \| null |
| `isHighlighted` | boolean |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isPeriodPricingEnabled` | boolean |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) |
| `periodPrices[].idPeriod` | number (intero) |
| `periodPrices[].price` | number (decimale, €) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `defaultLanguage` | string |

**Response tabella**

| Campo | Tipo |
|---|---|
| `(corpo)` | string |

### GET `/api/catalog/services/get-standard-service-general-info?idStandardService={idStandardService}`

**Payload JSON** (query string)

```json
{
  "idStandardService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idStandardService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string | null",
  "imageUrl": "string (URL) | null",
  "isHighlighted": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string \| null |
| `imageUrl` | string (URL) \| null |
| `isHighlighted` | boolean |
| `version` | string |

### GET `/api/catalog/services/get-standard-service-prices?idStandardService={idStandardService}`

**Payload JSON** (query string)

```json
{
  "idStandardService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isPeriodPricingEnabled": "boolean",
  "periodPrices": [
    {
      "idPeriod": "number (intero)",
      "price": "number (decimale, €) | null"
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isPeriodPricingEnabled` | boolean |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) |
| `periodPrices[].idPeriod` | number (intero) |
| `periodPrices[].price` | number (decimale, €) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |
| `version` | string |

### GET `/api/catalog/services/get-standard-service-booking-options?idStandardService={idStandardService}`

**Payload JSON** (query string)

```json
{
  "idStandardService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, mezzanotte UTC) | null",
      "dateTo": "string (ISO 8601, mezzanotte UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null"
    }
  ],
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `version` | string |

### POST `/api/catalog/services/update-standard-service-general`

**Payload JSON**

```json
{
  "idStandardService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string | null",
  "isHighlighted": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string \| null |
| `isHighlighted` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/update-standard-service-prices`

**Payload JSON**

```json
{
  "idStandardService": "string (UUID)",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isPeriodPricingEnabled": "boolean",
  "periodPrices": [
    {
      "idPeriod": "number (intero)",
      "price": "number (decimale, €) | null"
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isPeriodPricingEnabled` | boolean |
| `periodPrices[]` | ServicePeriodPrice[] (array di oggetti) |
| `periodPrices[].idPeriod` | number (intero) |
| `periodPrices[].price` | number (decimale, €) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/update-standard-service-booking`

**Payload JSON**

```json
{
  "idStandardService": "string (UUID)",
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, mezzanotte UTC) | null",
      "dateTo": "string (ISO 8601, mezzanotte UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null"
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idStandardService` | string (UUID) |
| `bookingOptions[]` | ServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, mezzanotte UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/delete-standard-service-item`

**Payload JSON**

```json
{
  "idStandardServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idStandardServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/duplicate-standard-service-item`

**Payload JSON**

```json
{
  "idStandardServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idStandardServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/hourly-service-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idHourlyService": "string (UUID)",
      "serviceName": "string | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | HourlyServiceItem[] (array di oggetti) |
| `rows[].idHourlyService` | string (UUID) |
| `rows[].serviceName` | string \| null |

### POST `/api/catalog/services/delete-hourly-service-item`

**Payload JSON**

```json
{
  "idHourlyServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idHourlyServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/duplicate-hourly-service-item`

**Payload JSON**

```json
{
  "idHourlyServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idHourlyServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/create-hourly-service`

**Payload JSON**

```json
{
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string (enum StandardServiceIcon) | null",
  "isHighlighted": "boolean",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isPeriodPricingEnabled": "boolean",
  "availabilityOptions": [
    {
      "startTime": "string (HH:mm) | null",
      "endTime": "string (HH:mm) | null",
      "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
      "timeSlotPrices": [
        {
          "timeSlot": "string (enum ServiceTimeSlot)",
          "isEnabled": "boolean",
          "price": "number (decimale, €) | null",
          "idTimeSlot": "string (UUID) | null"
        }
      ],
      "isCustomTimeSlotEnabled": "boolean",
      "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
      "customTimeSlotPrice": "number (decimale, €) | null",
      "vatRate": "number (decimale, %) | null",
      "maxBookingPerTimeSlotQuantity": "number (intero) | null",
      "hasFixedTimeSlots": "boolean",
      "idCustomTimeSlot": "string (UUID) | null"
    }
  ],
  "periodAvailabilities": [
    {
      "idPeriod": "number (intero)",
      "availabilityOptions": [
        {
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
          "timeSlotPrices": [
            {
              "timeSlot": "string (enum ServiceTimeSlot)",
              "isEnabled": "boolean",
              "price": "number (decimale, €) | null",
              "idTimeSlot": "string (UUID) | null"
            }
          ],
          "isCustomTimeSlotEnabled": "boolean",
          "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
          "customTimeSlotPrice": "number (decimale, €) | null",
          "vatRate": "number (decimale, %) | null",
          "maxBookingPerTimeSlotQuantity": "number (intero) | null",
          "hasFixedTimeSlots": "boolean",
          "idCustomTimeSlot": "string (UUID) | null"
        }
      ]
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean",
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null",
      "availabilityOptions": [
        {
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
          "timeSlotPrices": [
            {
              "timeSlot": "string (enum ServiceTimeSlot)",
              "isEnabled": "boolean",
              "price": "number (decimale, €) | null",
              "idTimeSlot": "string (UUID) | null"
            }
          ],
          "isCustomTimeSlotEnabled": "boolean",
          "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
          "customTimeSlotPrice": "number (decimale, €) | null",
          "vatRate": "number (decimale, %) | null",
          "maxBookingPerTimeSlotQuantity": "number (intero) | null",
          "hasFixedTimeSlots": "boolean",
          "idCustomTimeSlot": "string (UUID) | null"
        }
      ]
    }
  ],
  "defaultLanguage": "string"
}
```

**Response JSON**

```json
"string"
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string (enum StandardServiceIcon) \| null |
| `isHighlighted` | boolean |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isPeriodPricingEnabled` | boolean |
| `availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) |
| `availabilityOptions[].startTime` | string (HH:mm) \| null |
| `availabilityOptions[].endTime` | string (HH:mm) \| null |
| `availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `availabilityOptions[].hasFixedTimeSlots` | boolean |
| `availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `periodAvailabilities[]` | ServicePeriodAvailability[] (array di oggetti) |
| `periodAvailabilities[].idPeriod` | number (intero) |
| `periodAvailabilities[].availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) |
| `periodAvailabilities[].availabilityOptions[].startTime` | string (HH:mm) \| null |
| `periodAvailabilities[].availabilityOptions[].endTime` | string (HH:mm) \| null |
| `periodAvailabilities[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `periodAvailabilities[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `periodAvailabilities[].availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `periodAvailabilities[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `periodAvailabilities[].availabilityOptions[].hasFixedTimeSlots` | boolean |
| `periodAvailabilities[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |
| `bookingOptions[]` | HourlyServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].availabilityOptions[]` | ServiceAvailabilityOption[] (anche vuoto, al massimo 20) |
| `bookingOptions[].availabilityOptions[].startTime` | string (HH:mm) \| null |
| `bookingOptions[].availabilityOptions[].endTime` | string (HH:mm) \| null |
| `bookingOptions[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `bookingOptions[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `bookingOptions[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `bookingOptions[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `bookingOptions[].availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `bookingOptions[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `bookingOptions[].availabilityOptions[].hasFixedTimeSlots` | boolean |
| `bookingOptions[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `defaultLanguage` | string |

**Response tabella**

| Campo | Tipo |
|---|---|
| `(corpo)` | string |

### GET `/api/catalog/services/get-hourly-service-general-info?idHourlyService={idHourlyService}`

**Payload JSON** (query string)

```json
{
  "idHourlyService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idHourlyService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string | null",
  "imageUrl": "string (URL) | null",
  "isHighlighted": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string \| null |
| `imageUrl` | string (URL) \| null |
| `isHighlighted` | boolean |
| `version` | string |

### GET `/api/catalog/services/get-hourly-service-prices?idHourlyService={idHourlyService}`

**Payload JSON** (query string)

```json
{
  "idHourlyService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isPeriodPricingEnabled": "boolean",
  "availabilityOptions": [
    {
      "startTime": "string (HH:mm) | null",
      "endTime": "string (HH:mm) | null",
      "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
      "timeSlotPrices": [
        {
          "timeSlot": "string (enum ServiceTimeSlot)",
          "isEnabled": "boolean",
          "price": "number (decimale, €) | null",
          "idTimeSlot": "string (UUID) | null"
        }
      ],
      "isCustomTimeSlotEnabled": "boolean",
      "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
      "customTimeSlotPrice": "number (decimale, €) | null",
      "vatRate": "number (decimale, %) | null",
      "maxBookingPerTimeSlotQuantity": "number (intero) | null",
      "hasFixedTimeSlots": "boolean",
      "idCustomTimeSlot": "string (UUID) | null"
    }
  ],
  "periodAvailabilities": [
    {
      "idPeriod": "number (intero)",
      "availabilityOptions": [
        {
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
          "timeSlotPrices": [
            {
              "timeSlot": "string (enum ServiceTimeSlot)",
              "isEnabled": "boolean",
              "price": "number (decimale, €) | null",
              "idTimeSlot": "string (UUID) | null"
            }
          ],
          "isCustomTimeSlotEnabled": "boolean",
          "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
          "customTimeSlotPrice": "number (decimale, €) | null",
          "vatRate": "number (decimale, %) | null",
          "maxBookingPerTimeSlotQuantity": "number (intero) | null",
          "hasFixedTimeSlots": "boolean",
          "idCustomTimeSlot": "string (UUID) | null"
        }
      ]
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isPeriodPricingEnabled` | boolean |
| `availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) |
| `availabilityOptions[].startTime` | string (HH:mm) \| null |
| `availabilityOptions[].endTime` | string (HH:mm) \| null |
| `availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `availabilityOptions[].hasFixedTimeSlots` | boolean |
| `availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `periodAvailabilities[]` | ServicePeriodAvailability[] (array di oggetti) |
| `periodAvailabilities[].idPeriod` | number (intero) |
| `periodAvailabilities[].availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) |
| `periodAvailabilities[].availabilityOptions[].startTime` | string (HH:mm) \| null |
| `periodAvailabilities[].availabilityOptions[].endTime` | string (HH:mm) \| null |
| `periodAvailabilities[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `periodAvailabilities[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `periodAvailabilities[].availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `periodAvailabilities[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `periodAvailabilities[].availabilityOptions[].hasFixedTimeSlots` | boolean |
| `periodAvailabilities[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |
| `version` | string |

### GET `/api/catalog/services/get-hourly-service-booking-options?idHourlyService={idHourlyService}`

**Payload JSON** (query string)

```json
{
  "idHourlyService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null",
      "availabilityOptions": [
        {
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
          "timeSlotPrices": [
            {
              "timeSlot": "string (enum ServiceTimeSlot)",
              "isEnabled": "boolean",
              "price": "number (decimale, €) | null",
              "idTimeSlot": "string (UUID) | null"
            }
          ],
          "isCustomTimeSlotEnabled": "boolean",
          "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
          "customTimeSlotPrice": "number (decimale, €) | null",
          "vatRate": "number (decimale, %) | null",
          "maxBookingPerTimeSlotQuantity": "number (intero) | null",
          "hasFixedTimeSlots": "boolean",
          "idCustomTimeSlot": "string (UUID) | null"
        }
      ]
    }
  ],
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `bookingOptions[]` | HourlyServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].availabilityOptions[]` | ServiceAvailabilityOption[] (anche vuoto, al massimo 20) |
| `bookingOptions[].availabilityOptions[].startTime` | string (HH:mm) \| null |
| `bookingOptions[].availabilityOptions[].endTime` | string (HH:mm) \| null |
| `bookingOptions[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `bookingOptions[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `bookingOptions[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `bookingOptions[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `bookingOptions[].availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `bookingOptions[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `bookingOptions[].availabilityOptions[].hasFixedTimeSlots` | boolean |
| `bookingOptions[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `version` | string |

### POST `/api/catalog/services/update-hourly-service-general`

**Payload JSON**

```json
{
  "idHourlyService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string | null",
  "isHighlighted": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string \| null |
| `isHighlighted` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/update-hourly-service-prices`

**Payload JSON**

```json
{
  "idHourlyService": "string (UUID)",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isPeriodPricingEnabled": "boolean",
  "availabilityOptions": [
    {
      "startTime": "string (HH:mm) | null",
      "endTime": "string (HH:mm) | null",
      "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
      "timeSlotPrices": [
        {
          "timeSlot": "string (enum ServiceTimeSlot)",
          "isEnabled": "boolean",
          "price": "number (decimale, €) | null",
          "idTimeSlot": "string (UUID) | null"
        }
      ],
      "isCustomTimeSlotEnabled": "boolean",
      "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
      "customTimeSlotPrice": "number (decimale, €) | null",
      "vatRate": "number (decimale, %) | null",
      "maxBookingPerTimeSlotQuantity": "number (intero) | null",
      "hasFixedTimeSlots": "boolean",
      "idCustomTimeSlot": "string (UUID) | null"
    }
  ],
  "periodAvailabilities": [
    {
      "idPeriod": "number (intero)",
      "availabilityOptions": [
        {
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
          "timeSlotPrices": [
            {
              "timeSlot": "string (enum ServiceTimeSlot)",
              "isEnabled": "boolean",
              "price": "number (decimale, €) | null",
              "idTimeSlot": "string (UUID) | null"
            }
          ],
          "isCustomTimeSlotEnabled": "boolean",
          "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
          "customTimeSlotPrice": "number (decimale, €) | null",
          "vatRate": "number (decimale, %) | null",
          "maxBookingPerTimeSlotQuantity": "number (intero) | null",
          "hasFixedTimeSlots": "boolean",
          "idCustomTimeSlot": "string (UUID) | null"
        }
      ]
    }
  ],
  "idSectors": "string[] (UUID)",
  "isOnlinePurchaseEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isPeriodPricingEnabled` | boolean |
| `availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) |
| `availabilityOptions[].startTime` | string (HH:mm) \| null |
| `availabilityOptions[].endTime` | string (HH:mm) \| null |
| `availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `availabilityOptions[].hasFixedTimeSlots` | boolean |
| `availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `periodAvailabilities[]` | ServicePeriodAvailability[] (array di oggetti) |
| `periodAvailabilities[].idPeriod` | number (intero) |
| `periodAvailabilities[].availabilityOptions[]` | ServiceAvailabilityOption[] (array di oggetti) |
| `periodAvailabilities[].availabilityOptions[].startTime` | string (HH:mm) \| null |
| `periodAvailabilities[].availabilityOptions[].endTime` | string (HH:mm) \| null |
| `periodAvailabilities[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `periodAvailabilities[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `periodAvailabilities[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `periodAvailabilities[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `periodAvailabilities[].availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `periodAvailabilities[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `periodAvailabilities[].availabilityOptions[].hasFixedTimeSlots` | boolean |
| `periodAvailabilities[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |
| `idSectors` | string[] (UUID) |
| `isOnlinePurchaseEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/services/update-hourly-service-booking`

**Payload JSON**

```json
{
  "idHourlyService": "string (UUID)",
  "bookingOptions": [
    {
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "weekdays": "string[] (enum Weekday)",
      "managementStartTime": "string (HH:mm) | null",
      "managementEndTime": "string (HH:mm) | null",
      "onlineStartTime": "string (HH:mm) | null",
      "onlineEndTime": "string (HH:mm) | null",
      "maxBookingPerHourQuantity": "number (intero) | null",
      "maxBookingPerDayQuantity": "number (intero) | null",
      "maxPerSlot": "number (intero) | null",
      "intervalMinutes": "number (intero) | null",
      "minItemPerBookingQuantity": "number (intero) | null",
      "maxItemPerBookingQuantity": "number (intero) | null",
      "availabilityOptions": [
        {
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
          "timeSlotPrices": [
            {
              "timeSlot": "string (enum ServiceTimeSlot)",
              "isEnabled": "boolean",
              "price": "number (decimale, €) | null",
              "idTimeSlot": "string (UUID) | null"
            }
          ],
          "isCustomTimeSlotEnabled": "boolean",
          "customTimeSlotMinuteQuantity": "number (intero, minuti) | null",
          "customTimeSlotPrice": "number (decimale, €) | null",
          "vatRate": "number (decimale, %) | null",
          "maxBookingPerTimeSlotQuantity": "number (intero) | null",
          "hasFixedTimeSlots": "boolean",
          "idCustomTimeSlot": "string (UUID) | null"
        }
      ]
    }
  ]
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idHourlyService` | string (UUID) |
| `bookingOptions[]` | HourlyServiceBookingOption[] (array di oggetti) |
| `bookingOptions[].dateFrom` | string (ISO 8601, UTC) \| null |
| `bookingOptions[].dateTo` | string (ISO 8601, UTC) \| null |
| `bookingOptions[].weekdays` | string[] (enum Weekday) |
| `bookingOptions[].managementStartTime` | string (HH:mm) \| null |
| `bookingOptions[].managementEndTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineStartTime` | string (HH:mm) \| null |
| `bookingOptions[].onlineEndTime` | string (HH:mm) \| null |
| `bookingOptions[].maxBookingPerHourQuantity` | number (intero) \| null |
| `bookingOptions[].maxBookingPerDayQuantity` | number (intero) \| null |
| `bookingOptions[].maxPerSlot` | number (intero) \| null |
| `bookingOptions[].intervalMinutes` | number (intero) \| null |
| `bookingOptions[].minItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].maxItemPerBookingQuantity` | number (intero) \| null |
| `bookingOptions[].availabilityOptions[]` | ServiceAvailabilityOption[] (anche vuoto, al massimo 20) |
| `bookingOptions[].availabilityOptions[].startTime` | string (HH:mm) \| null |
| `bookingOptions[].availabilityOptions[].endTime` | string (HH:mm) \| null |
| `bookingOptions[].availabilityOptions[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[]` | ServiceTimeSlotPrice[] (array di oggetti) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].timeSlot` | string (enum ServiceTimeSlot) |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].isEnabled` | boolean |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].price` | number (decimale, €) \| null |
| `bookingOptions[].availabilityOptions[].timeSlotPrices[].idTimeSlot` | string (UUID) \| null |
| `bookingOptions[].availabilityOptions[].isCustomTimeSlotEnabled` | boolean |
| `bookingOptions[].availabilityOptions[].customTimeSlotMinuteQuantity` | number (intero, minuti) \| null |
| `bookingOptions[].availabilityOptions[].customTimeSlotPrice` | number (decimale, €) \| null |
| `bookingOptions[].availabilityOptions[].vatRate` | number (decimale, %) \| null |
| `bookingOptions[].availabilityOptions[].maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `bookingOptions[].availabilityOptions[].hasFixedTimeSlots` | boolean |
| `bookingOptions[].availabilityOptions[].idCustomTimeSlot` | string (UUID) \| null |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/automatic-prices/automatic-price-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idAutomaticPrice": "string (UUID)",
      "serviceName": "string | null",
      "price": "number (decimale, €) | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | AutomaticPriceItem[] (array di oggetti) |
| `rows[].idAutomaticPrice` | string (UUID) |
| `rows[].serviceName` | string \| null |
| `rows[].price` | number (decimale, €) \| null |

### GET `/api/catalog/automatic-prices/get-automatic-price-services`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "barServices": [
    {
      "id": "string (UUID)",
      "value": "string"
    }
  ],
  "standardServices": [
    {
      "id": "string (UUID)",
      "value": "string"
    }
  ],
  "hourlyServices": [
    {
      "id": "string (UUID)",
      "value": "string"
    }
  ]
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `barServices[]` | ComboboxItem[] (array di oggetti) |
| `barServices[].id` | string (UUID) |
| `barServices[].value` | string |
| `standardServices[]` | ComboboxItem[] (array di oggetti) |
| `standardServices[].id` | string (UUID) |
| `standardServices[].value` | string |
| `hourlyServices[]` | ComboboxItem[] (array di oggetti) |
| `hourlyServices[].id` | string (UUID) |
| `hourlyServices[].value` | string |

### POST `/api/catalog/automatic-prices/create-automatic-price`

**Payload JSON**

```json
{
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string (enum BarServiceIcon o StandardServiceIcon) | null",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isOnlinePurchaseEnabled": "boolean",
  "validityPeriods": [
    {
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
      "timeSlots": [
        {
          "startTime": "string (HH:mm)",
          "endTime": "string (HH:mm)"
        }
      ]
    }
  ],
  "defaultLanguage": "string",
  "idBarServices": "string[] (UUID)",
  "idStandardServices": "string[] (UUID)",
  "idHourlyServices": "string[] (UUID)",
  "isPricePerServiceEnabled": "boolean",
  "idSectors": "string[] (UUID)"
}
```

**Response JSON**

```json
"string"
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string (enum BarServiceIcon o StandardServiceIcon) \| null |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isOnlinePurchaseEnabled` | boolean |
| `validityPeriods[]` | AutomaticPriceValidityPeriod[] (array di oggetti) |
| `validityPeriods[].dateFrom` | string (ISO 8601, UTC) \| null |
| `validityPeriods[].dateTo` | string (ISO 8601, UTC) \| null |
| `validityPeriods[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `validityPeriods[].timeSlots[]` | AutomaticPriceTimeSlot[] (array di oggetti) |
| `validityPeriods[].timeSlots[].startTime` | string (HH:mm) |
| `validityPeriods[].timeSlots[].endTime` | string (HH:mm) |
| `defaultLanguage` | string |
| `idBarServices` | string[] (UUID) |
| `idStandardServices` | string[] (UUID) |
| `idHourlyServices` | string[] (UUID) |
| `isPricePerServiceEnabled` | boolean |
| `idSectors` | string[] (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `(corpo)` | string |

### GET `/api/catalog/automatic-prices/get-automatic-price-general-info?idAutomaticPrice={idAutomaticPrice}`

**Payload JSON** (query string)

```json
{
  "idAutomaticPrice": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idAutomaticPrice": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string | null",
  "imageUrl": "string (URL) | null",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idAutomaticPrice` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idAutomaticPrice` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string \| null |
| `imageUrl` | string (URL) \| null |
| `version` | string |

### GET `/api/catalog/automatic-prices/get-automatic-price-prices-validity?idAutomaticPrice={idAutomaticPrice}`

**Payload JSON** (query string)

```json
{
  "idAutomaticPrice": "string (UUID)"
}
```

**Response JSON**

```json
{
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isOnlinePurchaseEnabled": "boolean",
  "validityPeriods": [
    {
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
      "timeSlots": [
        {
          "startTime": "string (HH:mm)",
          "endTime": "string (HH:mm)"
        }
      ]
    }
  ],
  "idBarServices": "string[] (UUID)",
  "idStandardServices": "string[] (UUID)",
  "idHourlyServices": "string[] (UUID)",
  "isPricePerServiceEnabled": "boolean",
  "idSectors": "string[] (UUID)",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idAutomaticPrice` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isOnlinePurchaseEnabled` | boolean |
| `validityPeriods[]` | AutomaticPriceValidityPeriod[] (array di oggetti) |
| `validityPeriods[].dateFrom` | string (ISO 8601, UTC) \| null |
| `validityPeriods[].dateTo` | string (ISO 8601, UTC) \| null |
| `validityPeriods[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `validityPeriods[].timeSlots[]` | AutomaticPriceTimeSlot[] (array di oggetti) |
| `validityPeriods[].timeSlots[].startTime` | string (HH:mm) |
| `validityPeriods[].timeSlots[].endTime` | string (HH:mm) |
| `idBarServices` | string[] (UUID) |
| `idStandardServices` | string[] (UUID) |
| `idHourlyServices` | string[] (UUID) |
| `isPricePerServiceEnabled` | boolean |
| `idSectors` | string[] (UUID) |
| `version` | string |

### POST `/api/catalog/automatic-prices/update-automatic-price-general`

**Payload JSON**

```json
{
  "idAutomaticPrice": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "icon": "string | null"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAutomaticPrice` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `icon` | string \| null |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/automatic-prices/update-automatic-price-prices-validity`

**Payload JSON**

```json
{
  "idAutomaticPrice": "string (UUID)",
  "price": "number (decimale, €)",
  "vatRate": "number (decimale, %) | null",
  "isOnlinePurchaseEnabled": "boolean",
  "validityPeriods": [
    {
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "daysOfWeek": "number[] (interi ISO 8601: 1 = lunedì … 7 = domenica)",
      "timeSlots": [
        {
          "startTime": "string (HH:mm)",
          "endTime": "string (HH:mm)"
        }
      ]
    }
  ],
  "idBarServices": "string[] (UUID)",
  "idStandardServices": "string[] (UUID)",
  "idHourlyServices": "string[] (UUID)",
  "isPricePerServiceEnabled": "boolean",
  "idSectors": "string[] (UUID)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAutomaticPrice` | string (UUID) |
| `price` | number (decimale, €) |
| `vatRate` | number (decimale, %) \| null |
| `isOnlinePurchaseEnabled` | boolean |
| `validityPeriods[]` | AutomaticPriceValidityPeriod[] (array di oggetti) |
| `validityPeriods[].dateFrom` | string (ISO 8601, UTC) \| null |
| `validityPeriods[].dateTo` | string (ISO 8601, UTC) \| null |
| `validityPeriods[].daysOfWeek` | number[] (interi ISO 8601: 1 = lunedì … 7 = domenica) |
| `validityPeriods[].timeSlots[]` | AutomaticPriceTimeSlot[] (array di oggetti) |
| `validityPeriods[].timeSlots[].startTime` | string (HH:mm) |
| `validityPeriods[].timeSlots[].endTime` | string (HH:mm) |
| `idBarServices` | string[] (UUID) |
| `idStandardServices` | string[] (UUID) |
| `idHourlyServices` | string[] (UUID) |
| `isPricePerServiceEnabled` | boolean |
| `idSectors` | string[] (UUID) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/automatic-prices/{id}/image`

**Payload JSON**

```json
{
  "file": "file (multipart/form-data)"
}
```

**Response JSON**

200 OK (il prezzo automatico, che il frontend non legge).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `file` | file (multipart/form-data) |

**Response tabella**

200 OK (il prezzo automatico, che il frontend non legge).

### DELETE `/api/catalog/automatic-prices/{id}/image`

**Payload JSON**

Nessun payload.

**Response JSON**

200 OK (il prezzo automatico, che il frontend non legge).

**Payload tabella**

Nessun payload.

**Response tabella**

200 OK (il prezzo automatico, che il frontend non legge).

### POST `/api/catalog/automatic-prices/delete-automatic-price-item`

**Payload JSON**

```json
{
  "idAutomaticPrices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAutomaticPrices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/automatic-prices/duplicate-automatic-price-item`

**Payload JSON**

```json
{
  "idAutomaticPrices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idAutomaticPrices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/table-services/table-service-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idTableService": "string (UUID)",
      "serviceName": "string | null"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | TableServiceItem[] (array di oggetti) |
| `rows[].idTableService` | string (UUID) |
| `rows[].serviceName` | string \| null |

### POST `/api/catalog/table-services/delete-table-service-item`

**Payload JSON**

```json
{
  "idTableServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idTableServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/table-services/duplicate-table-service-item`

**Payload JSON**

```json
{
  "idTableServices": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idTableServices` | string[] (UUID, da 1 a 300) |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/table-services/create-table-service`

**Payload JSON**

```json
{
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "isHighlighted": "boolean",
  "availabilities": [
    {
      "dateFrom": "string (ISO 8601, UTC)",
      "dateTo": "string (ISO 8601, UTC)",
      "days": [
        {
          "dayOfWeek": "number (intero ISO 8601: 1 = lunedì … 7 = domenica)",
          "isEnabled": "boolean",
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "otherTimeSlots": [
            {
              "startTime": "string (HH:mm)",
              "endTime": "string (HH:mm)"
            }
          ]
        }
      ]
    }
  ],
  "availabilityMode": "string (enum TableServiceAvailabilityMode: tables, seats)",
  "tableGroups": [
    {
      "tableQuantity": "number (intero)",
      "seatPerTableQuantity": "number (intero)"
    }
  ],
  "defaultLanguage": "string",
  "totalSeatQuantity": "number (intero) | null",
  "averageMealMinutes": "number (intero, minuti) | null",
  "maxBookingPerTimeSlotQuantity": "number (intero) | null",
  "minSeatPerBookingQuantity": "number (intero) | null",
  "maxSeatPerBookingQuantity": "number (intero) | null",
  "bookingPayment": "string (enum TableServiceBookingPayment: none, deposit)",
  "depositMode": "string (enum TableServiceDepositMode: total, per_person)",
  "depositPercentage": "number (decimale, %) | null",
  "depositAmount": "number (decimale, €) | null",
  "isOnlineBookingEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `isHighlighted` | boolean |
| `availabilities[]` | TableServiceAvailability[] (array di oggetti) |
| `availabilities[].dateFrom` | string (ISO 8601, UTC) |
| `availabilities[].dateTo` | string (ISO 8601, UTC) |
| `availabilities[].days[]` | TableServiceAvailabilityDay[] (array di 7 oggetti) |
| `availabilities[].days[].dayOfWeek` | number (intero ISO 8601: 1 = lunedì … 7 = domenica) |
| `availabilities[].days[].isEnabled` | boolean |
| `availabilities[].days[].startTime` | string (HH:mm) \| null |
| `availabilities[].days[].endTime` | string (HH:mm) \| null |
| `availabilities[].days[].otherTimeSlots[]` | TableServiceTimeSlot[] (array di oggetti) |
| `availabilities[].days[].otherTimeSlots[].startTime` | string (HH:mm) |
| `availabilities[].days[].otherTimeSlots[].endTime` | string (HH:mm) |
| `availabilityMode` | string (enum TableServiceAvailabilityMode: tables, seats) |
| `tableGroups[]` | TableServiceTableGroup[] (array di oggetti) |
| `tableGroups[].tableQuantity` | number (intero) |
| `tableGroups[].seatPerTableQuantity` | number (intero) |
| `defaultLanguage` | string |
| `totalSeatQuantity` | number (intero) \| null |
| `averageMealMinutes` | number (intero, minuti) \| null |
| `maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `minSeatPerBookingQuantity` | number (intero) \| null |
| `maxSeatPerBookingQuantity` | number (intero) \| null |
| `bookingPayment` | string (enum TableServiceBookingPayment: none, deposit) |
| `depositMode` | string (enum TableServiceDepositMode: total, per_person) |
| `depositPercentage` | number (decimale, %) \| null |
| `depositAmount` | number (decimale, €) \| null |
| `isOnlineBookingEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### GET `/api/catalog/table-services/get-table-service-general-info?idTableService={idTableService}`

**Payload JSON** (query string)

```json
{
  "idTableService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "idTableService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "isHighlighted": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idTableService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `idTableService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `isHighlighted` | boolean |
| `version` | string |

### GET `/api/catalog/table-services/get-table-service-availability-bookings?idTableService={idTableService}`

**Payload JSON** (query string)

```json
{
  "idTableService": "string (UUID)"
}
```

**Response JSON**

```json
{
  "availabilities": [
    {
      "dateFrom": "string (ISO 8601, UTC)",
      "dateTo": "string (ISO 8601, UTC)",
      "days": [
        {
          "dayOfWeek": "number (intero ISO 8601: 1 = lunedì … 7 = domenica)",
          "isEnabled": "boolean",
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "otherTimeSlots": [
            {
              "startTime": "string (HH:mm)",
              "endTime": "string (HH:mm)"
            }
          ]
        }
      ]
    }
  ],
  "availabilityMode": "string (enum TableServiceAvailabilityMode: tables, seats)",
  "tableGroups": [
    {
      "tableQuantity": "number (intero)",
      "seatPerTableQuantity": "number (intero)"
    }
  ],
  "totalSeatQuantity": "number (intero) | null",
  "averageMealMinutes": "number (intero, minuti) | null",
  "maxBookingPerTimeSlotQuantity": "number (intero) | null",
  "minSeatPerBookingQuantity": "number (intero) | null",
  "maxSeatPerBookingQuantity": "number (intero) | null",
  "bookingPayment": "string (enum TableServiceBookingPayment: none, deposit)",
  "depositMode": "string (enum TableServiceDepositMode: total, per_person)",
  "depositPercentage": "number (decimale, %) | null",
  "depositAmount": "number (decimale, €) | null",
  "isOnlineBookingEnabled": "boolean",
  "version": "string"
}
```

**Payload tabella** (query string)

| Campo | Tipo |
|---|---|
| `idTableService` | string (UUID) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `availabilities[]` | TableServiceAvailability[] (array di oggetti) |
| `availabilities[].dateFrom` | string (ISO 8601, UTC) |
| `availabilities[].dateTo` | string (ISO 8601, UTC) |
| `availabilities[].days[]` | TableServiceAvailabilityDay[] (array di 7 oggetti) |
| `availabilities[].days[].dayOfWeek` | number (intero ISO 8601: 1 = lunedì … 7 = domenica) |
| `availabilities[].days[].isEnabled` | boolean |
| `availabilities[].days[].startTime` | string (HH:mm) \| null |
| `availabilities[].days[].endTime` | string (HH:mm) \| null |
| `availabilities[].days[].otherTimeSlots[]` | TableServiceTimeSlot[] (array di oggetti) |
| `availabilities[].days[].otherTimeSlots[].startTime` | string (HH:mm) |
| `availabilities[].days[].otherTimeSlots[].endTime` | string (HH:mm) |
| `availabilityMode` | string (enum TableServiceAvailabilityMode: tables, seats) |
| `tableGroups[]` | TableServiceTableGroup[] (array di oggetti) |
| `tableGroups[].tableQuantity` | number (intero) |
| `tableGroups[].seatPerTableQuantity` | number (intero) |
| `totalSeatQuantity` | number (intero) \| null |
| `averageMealMinutes` | number (intero, minuti) \| null |
| `maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `minSeatPerBookingQuantity` | number (intero) \| null |
| `maxSeatPerBookingQuantity` | number (intero) \| null |
| `bookingPayment` | string (enum TableServiceBookingPayment: none, deposit) |
| `depositMode` | string (enum TableServiceDepositMode: total, per_person) |
| `depositPercentage` | number (decimale, %) \| null |
| `depositAmount` | number (decimale, €) \| null |
| `isOnlineBookingEnabled` | boolean |
| `version` | string |

### POST `/api/catalog/table-services/update-table-service-general`

**Payload JSON**

```json
{
  "idTableService": "string (UUID)",
  "defaultLanguage": "string",
  "translations": [
    {
      "language": "string",
      "serviceName": "string | null",
      "description": "string | null"
    }
  ],
  "isHighlighted": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idTableService` | string (UUID) |
| `defaultLanguage` | string |
| `translations[]` | ServiceTranslation[] (array di oggetti, una per lingua) |
| `translations[].language` | string |
| `translations[].serviceName` | string \| null |
| `translations[].description` | string \| null |
| `isHighlighted` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/catalog/table-services/update-table-service-availability-bookings`

**Payload JSON**

```json
{
  "idTableService": "string (UUID)",
  "availabilities": [
    {
      "dateFrom": "string (ISO 8601, UTC)",
      "dateTo": "string (ISO 8601, UTC)",
      "days": [
        {
          "dayOfWeek": "number (intero ISO 8601: 1 = lunedì … 7 = domenica)",
          "isEnabled": "boolean",
          "startTime": "string (HH:mm) | null",
          "endTime": "string (HH:mm) | null",
          "otherTimeSlots": [
            {
              "startTime": "string (HH:mm)",
              "endTime": "string (HH:mm)"
            }
          ]
        }
      ]
    }
  ],
  "availabilityMode": "string (enum TableServiceAvailabilityMode: tables, seats)",
  "tableGroups": [
    {
      "tableQuantity": "number (intero)",
      "seatPerTableQuantity": "number (intero)"
    }
  ],
  "totalSeatQuantity": "number (intero) | null",
  "averageMealMinutes": "number (intero, minuti) | null",
  "maxBookingPerTimeSlotQuantity": "number (intero) | null",
  "minSeatPerBookingQuantity": "number (intero) | null",
  "maxSeatPerBookingQuantity": "number (intero) | null",
  "bookingPayment": "string (enum TableServiceBookingPayment: none, deposit)",
  "depositMode": "string (enum TableServiceDepositMode: total, per_person)",
  "depositPercentage": "number (decimale, %) | null",
  "depositAmount": "number (decimale, €) | null",
  "isOnlineBookingEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idTableService` | string (UUID) |
| `availabilities[]` | TableServiceAvailability[] (array di oggetti) |
| `availabilities[].dateFrom` | string (ISO 8601, UTC) |
| `availabilities[].dateTo` | string (ISO 8601, UTC) |
| `availabilities[].days[]` | TableServiceAvailabilityDay[] (array di 7 oggetti) |
| `availabilities[].days[].dayOfWeek` | number (intero ISO 8601: 1 = lunedì … 7 = domenica) |
| `availabilities[].days[].isEnabled` | boolean |
| `availabilities[].days[].startTime` | string (HH:mm) \| null |
| `availabilities[].days[].endTime` | string (HH:mm) \| null |
| `availabilities[].days[].otherTimeSlots[]` | TableServiceTimeSlot[] (array di oggetti) |
| `availabilities[].days[].otherTimeSlots[].startTime` | string (HH:mm) |
| `availabilities[].days[].otherTimeSlots[].endTime` | string (HH:mm) |
| `availabilityMode` | string (enum TableServiceAvailabilityMode: tables, seats) |
| `tableGroups[]` | TableServiceTableGroup[] (array di oggetti) |
| `tableGroups[].tableQuantity` | number (intero) |
| `tableGroups[].seatPerTableQuantity` | number (intero) |
| `totalSeatQuantity` | number (intero) \| null |
| `averageMealMinutes` | number (intero, minuti) \| null |
| `maxBookingPerTimeSlotQuantity` | number (intero) \| null |
| `minSeatPerBookingQuantity` | number (intero) \| null |
| `maxSeatPerBookingQuantity` | number (intero) \| null |
| `bookingPayment` | string (enum TableServiceBookingPayment: none, deposit) |
| `depositMode` | string (enum TableServiceDepositMode: total, per_person) |
| `depositPercentage` | number (decimale, %) \| null |
| `depositAmount` | number (decimale, €) \| null |
| `isOnlineBookingEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

## Sharing

### GET `/api/booking/sharing/settings`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "isEnabled": "boolean",
  "minBookingDays": "number (intero, 1-366) | null",
  "seasonalOnly": "boolean",
  "allArticles": "boolean",
  "absencesAsSharing": "boolean",
  "manualCreditEnabled": "boolean",
  "manualCreditUnitsPerDay": "number (intero, 0-1000)",
  "manualCreditAmount": "number (decimale, €, 0-100.000)",
  "voucherCreditEnabled": "boolean",
  "voucherCreditAmount": "number (decimale, €, 0-100.000)",
  "cardTopUpEnabled": "boolean",
  "cardTopUpAmount": "number (decimale, €, 0-100.000)",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `minBookingDays` | number (intero, 1-366) \| null |
| `seasonalOnly` | boolean |
| `allArticles` | boolean |
| `absencesAsSharing` | boolean |
| `manualCreditEnabled` | boolean |
| `manualCreditUnitsPerDay` | number (intero, 0-1000) |
| `manualCreditAmount` | number (decimale, €, 0-100.000) |
| `voucherCreditEnabled` | boolean |
| `voucherCreditAmount` | number (decimale, €, 0-100.000) |
| `cardTopUpEnabled` | boolean |
| `cardTopUpAmount` | number (decimale, €, 0-100.000) |
| `version` | string |

### PUT `/api/booking/sharing/settings`

**Payload JSON**

```json
{
  "isEnabled": "boolean",
  "minBookingDays": "number (intero, 1-366) | null",
  "seasonalOnly": "boolean",
  "allArticles": "boolean",
  "absencesAsSharing": "boolean",
  "manualCreditEnabled": "boolean",
  "manualCreditUnitsPerDay": "number (intero, 0-1000)",
  "manualCreditAmount": "number (decimale, €, 0-100.000)",
  "voucherCreditEnabled": "boolean",
  "voucherCreditAmount": "number (decimale, €, 0-100.000)",
  "cardTopUpEnabled": "boolean",
  "cardTopUpAmount": "number (decimale, €, 0-100.000)"
}
```

**Response JSON**

```json
{
  "isEnabled": "boolean",
  "minBookingDays": "number (intero, 1-366) | null",
  "seasonalOnly": "boolean",
  "allArticles": "boolean",
  "absencesAsSharing": "boolean",
  "manualCreditEnabled": "boolean",
  "manualCreditUnitsPerDay": "number (intero, 0-1000)",
  "manualCreditAmount": "number (decimale, €, 0-100.000)",
  "voucherCreditEnabled": "boolean",
  "voucherCreditAmount": "number (decimale, €, 0-100.000)",
  "cardTopUpEnabled": "boolean",
  "cardTopUpAmount": "number (decimale, €, 0-100.000)",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `minBookingDays` | number (intero, 1-366) \| null |
| `seasonalOnly` | boolean |
| `allArticles` | boolean |
| `absencesAsSharing` | boolean |
| `manualCreditEnabled` | boolean |
| `manualCreditUnitsPerDay` | number (intero, 0-1000) |
| `manualCreditAmount` | number (decimale, €, 0-100.000) |
| `voucherCreditEnabled` | boolean |
| `voucherCreditAmount` | number (decimale, €, 0-100.000) |
| `cardTopUpEnabled` | boolean |
| `cardTopUpAmount` | number (decimale, €, 0-100.000) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `minBookingDays` | number (intero, 1-366) \| null |
| `seasonalOnly` | boolean |
| `allArticles` | boolean |
| `absencesAsSharing` | boolean |
| `manualCreditEnabled` | boolean |
| `manualCreditUnitsPerDay` | number (intero, 0-1000) |
| `manualCreditAmount` | number (decimale, €, 0-100.000) |
| `voucherCreditEnabled` | boolean |
| `voucherCreditAmount` | number (decimale, €, 0-100.000) |
| `cardTopUpEnabled` | boolean |
| `cardTopUpAmount` | number (decimale, €, 0-100.000) |
| `version` | string |

## Prenotazioni online

### GET `/api/payment/get-stripe-information`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
"string | null"
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `(corpo)` | string \| null |

### GET `/api/catalog/online-settings`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "isEnabled": "boolean",
  "isSuspendedByPlatform": "boolean",
  "slug": "string | null",
  "isMapPick": "boolean",
  "isLocationRestricted": "boolean",
  "allowedSpotIds": "string[] (UUID)",
  "isPeriodRestricted": "boolean",
  "allowedPeriods": [
    {
      "startsOn": "string (giorno AAAA-MM-GG)",
      "endsOn": "string (giorno AAAA-MM-GG)"
    }
  ],
  "surchargeType": "string (enum SupplementType)",
  "surchargeValue": "number (decimale)",
  "isBlocked": "boolean",
  "onlineBookingBlock": "string (enum OnlineBookingBlock)",
  "requiresManualConfirmation": "boolean",
  "allowsSameDayBooking": "boolean",
  "allowsHalfDay": "boolean",
  "morningFrom": "string (HH:mm:ss in lettura, HH:mm in salvataggio) | null",
  "morningTo": "string (come morningFrom) | null",
  "afternoonFrom": "string (come morningFrom) | null",
  "afternoonTo": "string (come morningFrom) | null",
  "afternoonConversionTime": "string (come morningFrom) | null",
  "allowsSeasonal": "boolean",
  "allowsSharing": "boolean",
  "maxSpotsPerBooking": "number (intero da 1) | null",
  "bookingHorizonDays": "number (intero 0-730) | null",
  "scope": "string (enum OnlineBookingAudience)",
  "maxBookingsPerDay": "number (intero da 1) | null",
  "paymentMethods": "string[] (enum OnlinePaymentMethod, anche vuoto)",
  "stayLimits": [
    {
      "id": "string (UUID) | null",
      "sectorId": "string (UUID)",
      "startsOn": "string (giorno AAAA-MM-GG)",
      "endsOn": "string (giorno AAAA-MM-GG)",
      "minDays": "number (intero 1-366) | null",
      "maxDays": "number (intero 1-366) | null"
    }
  ],
  "legend": [
    {
      "id": "string (UUID) | null",
      "label": "string (al massimo 100 caratteri)",
      "iconId": "string (UUID) | null",
      "iconUrl": "string (URL) | null"
    }
  ],
  "goodToKnow": "string (HTML, al massimo 10.000 caratteri) | null",
  "usefulInfo": "string (HTML, al massimo 10.000 caratteri) | null",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `isSuspendedByPlatform` | boolean |
| `slug` | string \| null |
| `isMapPick` | boolean |
| `isLocationRestricted` | boolean |
| `allowedSpotIds` | string[] (UUID) |
| `isPeriodRestricted` | boolean |
| `allowedPeriods[]` | OnlineBookingPeriod[] (array di oggetti, al massimo 50) |
| `allowedPeriods[].startsOn` | string (giorno AAAA-MM-GG) |
| `allowedPeriods[].endsOn` | string (giorno AAAA-MM-GG) |
| `surchargeType` | string (enum SupplementType) |
| `surchargeValue` | number (decimale) |
| `isBlocked` | boolean |
| `onlineBookingBlock` | string (enum OnlineBookingBlock) |
| `requiresManualConfirmation` | boolean |
| `allowsSameDayBooking` | boolean |
| `allowsHalfDay` | boolean |
| `morningFrom` | string (HH:mm:ss in lettura, HH:mm in salvataggio) \| null |
| `morningTo` | string (come morningFrom) \| null |
| `afternoonFrom` | string (come morningFrom) \| null |
| `afternoonTo` | string (come morningFrom) \| null |
| `afternoonConversionTime` | string (come morningFrom) \| null |
| `allowsSeasonal` | boolean |
| `allowsSharing` | boolean |
| `maxSpotsPerBooking` | number (intero da 1) \| null |
| `bookingHorizonDays` | number (intero 0-730) \| null |
| `scope` | string (enum OnlineBookingAudience) |
| `maxBookingsPerDay` | number (intero da 1) \| null |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) |
| `stayLimits[]` | BookingLimitRule[] (array di oggetti) |
| `stayLimits[].id` | string (UUID) \| null |
| `stayLimits[].sectorId` | string (UUID) |
| `stayLimits[].startsOn` | string (giorno AAAA-MM-GG) |
| `stayLimits[].endsOn` | string (giorno AAAA-MM-GG) |
| `stayLimits[].minDays` | number (intero 1-366) \| null |
| `stayLimits[].maxDays` | number (intero 1-366) \| null |
| `legend[]` | LegendItem[] (array di oggetti, al massimo 30) |
| `legend[].id` | string (UUID) \| null |
| `legend[].label` | string (al massimo 100 caratteri) |
| `legend[].iconId` | string (UUID) \| null |
| `legend[].iconUrl` | string (URL) \| null |
| `goodToKnow` | string (HTML, al massimo 10.000 caratteri) \| null |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null |
| `version` | string |

### PUT `/api/catalog/online-settings`

**Payload JSON**

```json
{
  "isEnabled": "boolean",
  "isMapPick": "boolean",
  "isLocationRestricted": "boolean",
  "allowedSpotIds": "string[] (UUID)",
  "isPeriodRestricted": "boolean",
  "allowedPeriods": [
    {
      "startsOn": "string (giorno AAAA-MM-GG)",
      "endsOn": "string (giorno AAAA-MM-GG)"
    }
  ],
  "surchargeType": "string (enum SupplementType)",
  "surchargeValue": "number (decimale)",
  "isBlocked": "boolean",
  "onlineBookingBlock": "string (enum OnlineBookingBlock)",
  "requiresManualConfirmation": "boolean",
  "allowsSameDayBooking": "boolean",
  "allowsHalfDay": "boolean",
  "morningFrom": "string (HH:mm:ss in lettura, HH:mm in salvataggio) | null",
  "morningTo": "string (come morningFrom) | null",
  "afternoonFrom": "string (come morningFrom) | null",
  "afternoonTo": "string (come morningFrom) | null",
  "afternoonConversionTime": "string (come morningFrom) | null",
  "allowsSeasonal": "boolean",
  "allowsSharing": "boolean",
  "maxSpotsPerBooking": "number (intero da 1) | null",
  "bookingHorizonDays": "number (intero 0-730) | null",
  "scope": "string (enum OnlineBookingAudience)",
  "maxBookingsPerDay": "number (intero da 1) | null",
  "paymentMethods": "string[] (enum OnlinePaymentMethod, anche vuoto)",
  "stayLimits": [
    {
      "id": "string (UUID) | null",
      "sectorId": "string (UUID)",
      "startsOn": "string (giorno AAAA-MM-GG)",
      "endsOn": "string (giorno AAAA-MM-GG)",
      "minDays": "number (intero 1-366) | null",
      "maxDays": "number (intero 1-366) | null"
    }
  ],
  "legend": [
    {
      "id": "string (UUID) | null",
      "label": "string (al massimo 100 caratteri)",
      "iconId": "string (UUID) | null",
      "iconUrl": "string (URL) | null"
    }
  ],
  "goodToKnow": "string (HTML, al massimo 10.000 caratteri) | null",
  "usefulInfo": "string (HTML, al massimo 10.000 caratteri) | null"
}
```

**Response JSON**

```json
{
  "isEnabled": "boolean",
  "isSuspendedByPlatform": "boolean",
  "slug": "string | null",
  "isMapPick": "boolean",
  "isLocationRestricted": "boolean",
  "allowedSpotIds": "string[] (UUID)",
  "isPeriodRestricted": "boolean",
  "allowedPeriods": [
    {
      "startsOn": "string (giorno AAAA-MM-GG)",
      "endsOn": "string (giorno AAAA-MM-GG)"
    }
  ],
  "surchargeType": "string (enum SupplementType)",
  "surchargeValue": "number (decimale)",
  "isBlocked": "boolean",
  "onlineBookingBlock": "string (enum OnlineBookingBlock)",
  "requiresManualConfirmation": "boolean",
  "allowsSameDayBooking": "boolean",
  "allowsHalfDay": "boolean",
  "morningFrom": "string (HH:mm:ss in lettura, HH:mm in salvataggio) | null",
  "morningTo": "string (come morningFrom) | null",
  "afternoonFrom": "string (come morningFrom) | null",
  "afternoonTo": "string (come morningFrom) | null",
  "afternoonConversionTime": "string (come morningFrom) | null",
  "allowsSeasonal": "boolean",
  "allowsSharing": "boolean",
  "maxSpotsPerBooking": "number (intero da 1) | null",
  "bookingHorizonDays": "number (intero 0-730) | null",
  "scope": "string (enum OnlineBookingAudience)",
  "maxBookingsPerDay": "number (intero da 1) | null",
  "paymentMethods": "string[] (enum OnlinePaymentMethod, anche vuoto)",
  "stayLimits": [
    {
      "id": "string (UUID) | null",
      "sectorId": "string (UUID)",
      "startsOn": "string (giorno AAAA-MM-GG)",
      "endsOn": "string (giorno AAAA-MM-GG)",
      "minDays": "number (intero 1-366) | null",
      "maxDays": "number (intero 1-366) | null"
    }
  ],
  "legend": [
    {
      "id": "string (UUID) | null",
      "label": "string (al massimo 100 caratteri)",
      "iconId": "string (UUID) | null",
      "iconUrl": "string (URL) | null"
    }
  ],
  "goodToKnow": "string (HTML, al massimo 10.000 caratteri) | null",
  "usefulInfo": "string (HTML, al massimo 10.000 caratteri) | null",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `isMapPick` | boolean |
| `isLocationRestricted` | boolean |
| `allowedSpotIds` | string[] (UUID) |
| `isPeriodRestricted` | boolean |
| `allowedPeriods[]` | OnlineBookingPeriod[] (array di oggetti, al massimo 50) |
| `allowedPeriods[].startsOn` | string (giorno AAAA-MM-GG) |
| `allowedPeriods[].endsOn` | string (giorno AAAA-MM-GG) |
| `surchargeType` | string (enum SupplementType) |
| `surchargeValue` | number (decimale) |
| `isBlocked` | boolean |
| `onlineBookingBlock` | string (enum OnlineBookingBlock) |
| `requiresManualConfirmation` | boolean |
| `allowsSameDayBooking` | boolean |
| `allowsHalfDay` | boolean |
| `morningFrom` | string (HH:mm:ss in lettura, HH:mm in salvataggio) \| null |
| `morningTo` | string (come morningFrom) \| null |
| `afternoonFrom` | string (come morningFrom) \| null |
| `afternoonTo` | string (come morningFrom) \| null |
| `afternoonConversionTime` | string (come morningFrom) \| null |
| `allowsSeasonal` | boolean |
| `allowsSharing` | boolean |
| `maxSpotsPerBooking` | number (intero da 1) \| null |
| `bookingHorizonDays` | number (intero 0-730) \| null |
| `scope` | string (enum OnlineBookingAudience) |
| `maxBookingsPerDay` | number (intero da 1) \| null |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) |
| `stayLimits[]` | BookingLimitRule[] (array di oggetti) |
| `stayLimits[].id` | string (UUID) \| null |
| `stayLimits[].sectorId` | string (UUID) |
| `stayLimits[].startsOn` | string (giorno AAAA-MM-GG) |
| `stayLimits[].endsOn` | string (giorno AAAA-MM-GG) |
| `stayLimits[].minDays` | number (intero 1-366) \| null |
| `stayLimits[].maxDays` | number (intero 1-366) \| null |
| `legend[]` | LegendItem[] (array di oggetti, al massimo 30) |
| `legend[].id` | string (UUID) \| null |
| `legend[].label` | string (al massimo 100 caratteri) |
| `legend[].iconId` | string (UUID) \| null |
| `legend[].iconUrl` | string (URL) \| null |
| `goodToKnow` | string (HTML, al massimo 10.000 caratteri) \| null |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null |

**Response tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `isSuspendedByPlatform` | boolean |
| `slug` | string \| null |
| `isMapPick` | boolean |
| `isLocationRestricted` | boolean |
| `allowedSpotIds` | string[] (UUID) |
| `isPeriodRestricted` | boolean |
| `allowedPeriods[]` | OnlineBookingPeriod[] (array di oggetti, al massimo 50) |
| `allowedPeriods[].startsOn` | string (giorno AAAA-MM-GG) |
| `allowedPeriods[].endsOn` | string (giorno AAAA-MM-GG) |
| `surchargeType` | string (enum SupplementType) |
| `surchargeValue` | number (decimale) |
| `isBlocked` | boolean |
| `onlineBookingBlock` | string (enum OnlineBookingBlock) |
| `requiresManualConfirmation` | boolean |
| `allowsSameDayBooking` | boolean |
| `allowsHalfDay` | boolean |
| `morningFrom` | string (HH:mm:ss in lettura, HH:mm in salvataggio) \| null |
| `morningTo` | string (come morningFrom) \| null |
| `afternoonFrom` | string (come morningFrom) \| null |
| `afternoonTo` | string (come morningFrom) \| null |
| `afternoonConversionTime` | string (come morningFrom) \| null |
| `allowsSeasonal` | boolean |
| `allowsSharing` | boolean |
| `maxSpotsPerBooking` | number (intero da 1) \| null |
| `bookingHorizonDays` | number (intero 0-730) \| null |
| `scope` | string (enum OnlineBookingAudience) |
| `maxBookingsPerDay` | number (intero da 1) \| null |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) |
| `stayLimits[]` | BookingLimitRule[] (array di oggetti) |
| `stayLimits[].id` | string (UUID) \| null |
| `stayLimits[].sectorId` | string (UUID) |
| `stayLimits[].startsOn` | string (giorno AAAA-MM-GG) |
| `stayLimits[].endsOn` | string (giorno AAAA-MM-GG) |
| `stayLimits[].minDays` | number (intero 1-366) \| null |
| `stayLimits[].maxDays` | number (intero 1-366) \| null |
| `legend[]` | LegendItem[] (array di oggetti, al massimo 30) |
| `legend[].id` | string (UUID) \| null |
| `legend[].label` | string (al massimo 100 caratteri) |
| `legend[].iconId` | string (UUID) \| null |
| `legend[].iconUrl` | string (URL) \| null |
| `goodToKnow` | string (HTML, al massimo 10.000 caratteri) \| null |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null |
| `version` | string |

### GET `/api/catalog/online-settings/services`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "isEnabled": "boolean",
  "surchargeType": "string (enum SupplementType)",
  "surchargeValue": "number (decimale)",
  "requiresManualConfirmation": "boolean",
  "sectionTitle": "string (HTML, al massimo 2.000 caratteri) | null",
  "usefulInfo": "string (HTML, al massimo 10.000 caratteri) | null",
  "paymentMethods": "string[] (enum OnlinePaymentMethod, anche vuoto)",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `surchargeType` | string (enum SupplementType) |
| `surchargeValue` | number (decimale) |
| `requiresManualConfirmation` | boolean |
| `sectionTitle` | string (HTML, al massimo 2.000 caratteri) \| null |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) |
| `version` | string |

### PUT `/api/catalog/online-settings/services`

**Payload JSON**

```json
{
  "isEnabled": "boolean",
  "surchargeType": "string (enum SupplementType)",
  "surchargeValue": "number (decimale)",
  "requiresManualConfirmation": "boolean",
  "sectionTitle": "string (HTML, al massimo 2.000 caratteri) | null",
  "usefulInfo": "string (HTML, al massimo 10.000 caratteri) | null",
  "paymentMethods": "string[] (enum OnlinePaymentMethod, anche vuoto)"
}
```

**Response JSON**

```json
{
  "isEnabled": "boolean",
  "surchargeType": "string (enum SupplementType)",
  "surchargeValue": "number (decimale)",
  "requiresManualConfirmation": "boolean",
  "sectionTitle": "string (HTML, al massimo 2.000 caratteri) | null",
  "usefulInfo": "string (HTML, al massimo 10.000 caratteri) | null",
  "paymentMethods": "string[] (enum OnlinePaymentMethod, anche vuoto)",
  "version": "string"
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `surchargeType` | string (enum SupplementType) |
| `surchargeValue` | number (decimale) |
| `requiresManualConfirmation` | boolean |
| `sectionTitle` | string (HTML, al massimo 2.000 caratteri) \| null |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `isEnabled` | boolean |
| `surchargeType` | string (enum SupplementType) |
| `surchargeValue` | number (decimale) |
| `requiresManualConfirmation` | boolean |
| `sectionTitle` | string (HTML, al massimo 2.000 caratteri) \| null |
| `usefulInfo` | string (HTML, al massimo 10.000 caratteri) \| null |
| `paymentMethods` | string[] (enum OnlinePaymentMethod, anche vuoto) |
| `version` | string |

### POST `/api/catalog/sectors/sector-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### GET `/api/catalog/map/icon-catalog`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "category": "string (enum MapIconCategory)",
    "state": "string",
    "name": "string",
    "url": "string (URL) | null",
    "isDefault": "boolean"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].category` | string (enum MapIconCategory) |
| `[].state` | string |
| `[].name` | string |
| `[].url` | string (URL) \| null |
| `[].isDefault` | boolean |

## Fiscalizzazione

### POST `/api/fiscalprint/printers/printer-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idPrinter": "string (UUID)",
      "printerName": "string",
      "printerIP": "string | null",
      "printerMode": "string (enum PrinterMode)",
      "isEnabled": "boolean"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | PrinterItemListResponse[] (array di oggetti) |
| `rows[].idPrinter` | string (UUID) |
| `rows[].printerName` | string |
| `rows[].printerIP` | string \| null |
| `rows[].printerMode` | string (enum PrinterMode) |
| `rows[].isEnabled` | boolean |

### POST `/api/fiscalprint/printers/set-is-active`

**Payload JSON**

```json
{
  "idPrinter": "string (UUID)",
  "isEnabled": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idPrinter` | string (UUID) |
| `isEnabled` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/fiscalprint/printers/add-printer`

**Payload JSON**

```json
{
  "printerName": "string (al massimo 120 caratteri)",
  "printerIP": "string (al massimo 255 caratteri)",
  "printerPort": "number (intero, 1-65535)",
  "printerModel": "string (enum PrinterModel)",
  "printerMode": "string (enum PrinterMode)",
  "isSsl": "boolean",
  "departmentVatRates": "(number | null)[] (5 elementi)",
  "firstHeader": "string | null (al massimo 160 caratteri)",
  "secondHeader": "string | null (al massimo 160 caratteri)",
  "footer": "string | null (al massimo 160 caratteri)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `printerName` | string (al massimo 120 caratteri) |
| `printerIP` | string (al massimo 255 caratteri) |
| `printerPort` | number (intero, 1-65535) |
| `printerModel` | string (enum PrinterModel) |
| `printerMode` | string (enum PrinterMode) |
| `isSsl` | boolean |
| `departmentVatRates` | (number \| null)[] (5 elementi) |
| `firstHeader` | string \| null (al massimo 160 caratteri) |
| `secondHeader` | string \| null (al massimo 160 caratteri) |
| `footer` | string \| null (al massimo 160 caratteri) |

**Response tabella**

Nessun corpo (204).

### POST `/api/fiscalprint/printers/delete-printer`

**Payload JSON**

```json
{
  "idPrinter": "string (UUID)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `idPrinter` | string (UUID) |

**Response tabella**

Nessun corpo (204).

### GET `/api/fiskaly/electronic-receipt`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
"string (HTML) | null"
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `(corpo)` | string (HTML) \| null |

### POST `/api/fiskaly/electronic-receipt-activation`

**Payload JSON**

```json
{
  "isElectronicReceiptAccepted": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `isElectronicReceiptAccepted` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/fiskaly/download-guide-electronic-receipt`

**Payload JSON**

Nessun payload.

**Response JSON**

File (binario), non JSON.

**Payload tabella**

Nessun payload.

**Response tabella**

File (binario), non JSON.

### POST `/api/fiskaly/save-electronic-receipt-account`

**Payload JSON**

```json
{
  "companyName": "string (al massimo 128 caratteri)",
  "companyAddress": "string (al massimo 128 caratteri)",
  "streetNumber": "string (al massimo 16 caratteri)",
  "postalCode": "string (al massimo 5 caratteri)",
  "city": "string (al massimo 128 caratteri)",
  "country": "string",
  "taxCode": "string (al massimo 16 caratteri)",
  "revenueAgencyCode": "string",
  "vatNumber": "string (al massimo 13 caratteri)",
  "pin": "string | null",
  "password": "string | null"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `companyName` | string (al massimo 128 caratteri) |
| `companyAddress` | string (al massimo 128 caratteri) |
| `streetNumber` | string (al massimo 16 caratteri) |
| `postalCode` | string (al massimo 5 caratteri) |
| `city` | string (al massimo 128 caratteri) |
| `country` | string |
| `taxCode` | string (al massimo 16 caratteri) |
| `revenueAgencyCode` | string |
| `vatNumber` | string (al massimo 13 caratteri) |
| `pin` | string \| null |
| `password` | string \| null |

**Response tabella**

Nessun corpo (204).

## Configurazione email

### GET `/api/notification/email-configuration`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "fromEmail": "string | null",
  "fromName": "string | null",
  "smtpHost": "string | null",
  "smtpPort": "number (intero)",
  "smtpUsername": "string | null",
  "hasSmtpPassword": "boolean",
  "security": "string (enum SmtpSecurity)",
  "verifyCertificate": "boolean",
  "testRecipients": "string[] (anche vuoto)",
  "isActive": "boolean",
  "lastVerificationAt": "string (data e ora UTC) | null",
  "lastVerificationError": "string | null",
  "version": "string"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `fromEmail` | string \| null |
| `fromName` | string \| null |
| `smtpHost` | string \| null |
| `smtpPort` | number (intero) |
| `smtpUsername` | string \| null |
| `hasSmtpPassword` | boolean |
| `security` | string (enum SmtpSecurity) |
| `verifyCertificate` | boolean |
| `testRecipients` | string[] (anche vuoto) |
| `isActive` | boolean |
| `lastVerificationAt` | string (data e ora UTC) \| null |
| `lastVerificationError` | string \| null |
| `version` | string |

### POST `/api/notification/send-test-email`

**Payload JSON**

```json
{
  "fromEmail": "string (email, al massimo 320 caratteri)",
  "fromName": "string (al massimo 160 caratteri) | null",
  "smtpHost": "string (al massimo 255 caratteri)",
  "smtpPort": "number (intero 1–65535)",
  "smtpUsername": "string (al massimo 320 caratteri)",
  "smtpPassword": "string | null",
  "security": "string (enum SmtpSecurity)",
  "verifyCertificate": "boolean",
  "testRecipients": "string[] (email di al massimo 320 caratteri, da 1 a 10)",
  "isActive": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `fromEmail` | string (email, al massimo 320 caratteri) |
| `fromName` | string (al massimo 160 caratteri) \| null |
| `smtpHost` | string (al massimo 255 caratteri) |
| `smtpPort` | number (intero 1–65535) |
| `smtpUsername` | string (al massimo 320 caratteri) |
| `smtpPassword` | string \| null |
| `security` | string (enum SmtpSecurity) |
| `verifyCertificate` | boolean |
| `testRecipients` | string[] (email di al massimo 320 caratteri, da 1 a 10) |
| `isActive` | boolean |

**Response tabella**

Nessun corpo (204).

### POST `/api/notification/save-email-configuration`

**Payload JSON**

```json
{
  "fromEmail": "string (email, al massimo 320 caratteri)",
  "fromName": "string (al massimo 160 caratteri) | null",
  "smtpHost": "string (al massimo 255 caratteri)",
  "smtpPort": "number (intero 1–65535)",
  "smtpUsername": "string (al massimo 320 caratteri)",
  "smtpPassword": "string | null",
  "security": "string (enum SmtpSecurity)",
  "verifyCertificate": "boolean",
  "testRecipients": "string[] (email di al massimo 320 caratteri, al massimo 10, anche vuoto)",
  "isActive": "boolean"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `fromEmail` | string (email, al massimo 320 caratteri) |
| `fromName` | string (al massimo 160 caratteri) \| null |
| `smtpHost` | string (al massimo 255 caratteri) |
| `smtpPort` | number (intero 1–65535) |
| `smtpUsername` | string (al massimo 320 caratteri) |
| `smtpPassword` | string \| null |
| `security` | string (enum SmtpSecurity) |
| `verifyCertificate` | boolean |
| `testRecipients` | string[] (email di al massimo 320 caratteri, al massimo 10, anche vuoto) |
| `isActive` | boolean |

**Response tabella**

Nessun corpo (204).

## Database

### POST `/api/booking/reservations/reservation-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idBooking": "string (UUID)",
      "customerName": "string | null",
      "reservationKind": "string (enum ReservationKind) | null",
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "agreementName": "string | null",
      "reservationStatus": "string (enum ReservationStatus) | null",
      "isTrashed": "boolean"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | ExistingBookingItem[] (array di oggetti) |
| `rows[].idBooking` | string (UUID) |
| `rows[].customerName` | string \| null |
| `rows[].reservationKind` | string (enum ReservationKind) \| null |
| `rows[].dateFrom` | string (ISO 8601, UTC) \| null |
| `rows[].dateTo` | string (ISO 8601, UTC) \| null |
| `rows[].agreementName` | string \| null |
| `rows[].reservationStatus` | string (enum ReservationStatus) \| null |
| `rows[].isTrashed` | boolean |

### POST `/api/catalog/agreement-partners/agreement-partner-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "id": "string (UUID)",
    "value": "string"
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].id` | string (UUID) |
| `[].value` | string |

### POST `/api/catalog/agreement-partners/agreement-price-list-combobox`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
[
  {
    "idAgreementPartner": "string (UUID)",
    "priceList": {
      "packages": [
        {
          "id": "string (UUID)",
          "value": "string"
        }
      ],
      "additionals": [
        {
          "id": "string (UUID)",
          "value": "string",
          "packages": [
            {
              "idPackage": "string (UUID)",
              "maxQuantity": "number (intero) | null"
            }
          ]
        }
      ]
    },
    "voucher": {
      "packages": [
        {
          "id": "string (UUID)",
          "value": "string",
          "minBookingDays": "number (intero) | null"
        }
      ],
      "additionals": [
        {
          "id": "string (UUID)",
          "value": "string",
          "packages": [
            {
              "idPackage": "string (UUID)",
              "maxQuantity": "number (intero) | null"
            }
          ],
          "minBookingDays": "number (intero) | null"
        }
      ]
    }
  }
]
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `[].idAgreementPartner` | string (UUID) |
| `[].priceList` | AgreementPriceList (oggetto) \| null |
| `[].priceList.packages[]` | ComboboxItem[] |
| `[].priceList.additionals[]` | PriceListAdditional[] |
| `[].voucher` | VoucherPriceList (oggetto) \| null |
| `[].voucher.packages[]` | ComboboxItem[] con minBookingDays |
| `[].voucher.packages[].minBookingDays` | number (intero) \| null |
| `[].voucher.additionals[]` | PriceListAdditional[] con minBookingDays |
| `[].voucher.additionals[].minBookingDays` | number (intero) \| null |

### POST `/api/booking/cleanup/move-to-trash`

**Payload JSON**

```json
{
  "ids": "string[] (UUID, da 1 a 300)",
  "password": "string (al massimo 256 caratteri)"
}
```

**Response JSON**

```json
{
  "succeeded": "string[] (UUID)",
  "failed": [
    {
      "id": "string (UUID)",
      "code": "string"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ids` | string[] (UUID, da 1 a 300) |
| `password` | string (al massimo 256 caratteri) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `succeeded` | string[] (UUID) |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) |
| `failed[].id` | string (UUID) |
| `failed[].code` | string |

### POST `/api/booking/trash/trash-list`

**Payload JSON**

```json
{
  "page": "number (intero, da 1)",
  "pageSize": "number (intero)",
  "search": "string",
  "filters": [
    {
      "field": "string",
      "value": "string[] (array di stringhe, almeno una)"
    }
  ],
  "sortField": "string",
  "sortDirection": "string (enum SortDirection)"
}
```

**Response JSON**

```json
{
  "total": "number (intero)",
  "rows": [
    {
      "idBooking": "string (UUID)",
      "customerName": "string | null",
      "reservationKind": "string (enum ReservationKind) | null",
      "dateFrom": "string (ISO 8601, UTC) | null",
      "dateTo": "string (ISO 8601, UTC) | null",
      "agreementName": "string | null",
      "reservationStatus": "string (enum ReservationStatus) | null",
      "isTrashed": "boolean"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `page` | number (intero, da 1) |
| `pageSize` | number (intero) |
| `search` | string |
| `filters[]` | PageFilter[] (array di oggetti) |
| `filters[].field` | string |
| `filters[].value` | string[] (array di stringhe, almeno una) |
| `sortField` | string |
| `sortDirection` | string (enum SortDirection) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `total` | number (intero) |
| `rows[]` | ExistingBookingItem[] (array di oggetti) |
| `rows[].idBooking` | string (UUID) |
| `rows[].customerName` | string \| null |
| `rows[].reservationKind` | string (enum ReservationKind) \| null |
| `rows[].dateFrom` | string (ISO 8601, UTC) \| null |
| `rows[].dateTo` | string (ISO 8601, UTC) \| null |
| `rows[].agreementName` | string \| null |
| `rows[].reservationStatus` | string (enum ReservationStatus) \| null |
| `rows[].isTrashed` | boolean |

### POST `/api/booking/trash/empty`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "purged": "number (intero)"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `purged` | number (intero) |

### POST `/api/booking/trash/restore`

**Payload JSON**

```json
{
  "ids": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

```json
{
  "succeeded": "string[] (UUID)",
  "failed": [
    {
      "id": "string (UUID)",
      "code": "string"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ids` | string[] (UUID, da 1 a 300) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `succeeded` | string[] (UUID) |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) |
| `failed[].id` | string (UUID) |
| `failed[].code` | string |

### POST `/api/booking/trash/purge`

**Payload JSON**

```json
{
  "ids": "string[] (UUID, da 1 a 300)"
}
```

**Response JSON**

```json
{
  "succeeded": "string[] (UUID)",
  "failed": [
    {
      "id": "string (UUID)",
      "code": "string"
    }
  ]
}
```

**Payload tabella**

| Campo | Tipo |
|---|---|
| `ids` | string[] (UUID, da 1 a 300) |

**Response tabella**

| Campo | Tipo |
|---|---|
| `succeeded` | string[] (UUID) |
| `failed[]` | BulkFailure[] (array di oggetti, anche vuoto) |
| `failed[].id` | string (UUID) |
| `failed[].code` | string |

## Assistenza e guide

### GET `/api/notification/support/info`

**Payload JSON**

Nessun payload.

**Response JSON**

```json
{
  "phoneNumber": "string",
  "mailAddress": "string",
  "supportHour": "string[]"
}
```

**Payload tabella**

Nessun payload.

**Response tabella**

| Campo | Tipo |
|---|---|
| `phoneNumber` | string |
| `mailAddress` | string |
| `supportHour` | string[] |

### POST `/api/notification/support/contact`

**Payload JSON**

```json
{
  "firstName": "string (al massimo 100 caratteri)",
  "lastName": "string (al massimo 100 caratteri)",
  "email": "string (email, al massimo 255 caratteri)",
  "mobilePhone": "string | null (solo cifre e spazi, al massimo 32 caratteri)",
  "message": "string (al massimo 2000 caratteri)"
}
```

**Response JSON**

Nessun corpo (204).

**Payload tabella**

| Campo | Tipo |
|---|---|
| `firstName` | string (al massimo 100 caratteri) |
| `lastName` | string (al massimo 100 caratteri) |
| `email` | string (email, al massimo 255 caratteri) |
| `mobilePhone` | string \| null (solo cifre e spazi, al massimo 32 caratteri) |
| `message` | string (al massimo 2000 caratteri) |

**Response tabella**

Nessun corpo (204).
