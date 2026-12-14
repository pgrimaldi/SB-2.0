# Stagioni e periodi - Frontend requests

La modifica che il backend deve ancora fare perché la pagina **Stagioni e periodi** del gestionale funzioni come la vuole
il frontend. Il documento è pensato per chi la implementa (anche un agente).

La pagina è `/settings/seasons`: in alto le date delle stagioni, sotto due tab, "Stagione Corrente"
(`/settings/seasons/1`) e "Prossima Stagione" (`/settings/seasons/2`), ognuna con i periodi tariffari della sua stagione
e i loro intervalli di date. In una tab si possono spuntare intervalli di periodi diversi e cancellarli tutti insieme
con "Cancella selezionati".

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 6 | POST | `/api/catalog/tariff-periods/bulk-delete-ranges`, `/api/catalog/next-season/tariff-periods/bulk-delete-ranges` | Con più di 300 elementi `validation.max_items` con `args.max`, come le operazioni in blocco delle altre pagine di Impostazioni |

## 6. Più di 300 intervalli: `validation.max_items`

**Oggi** le due API rispondono a più di 300 elementi con `validation.invalid` su `ranges`
(`DeleteTariffPeriodRangesRequestValidator`, `Module.Catalog/Application/Validators/SeasonValidators.cs:27`), mentre le
operazioni in blocco delle altre pagine di Impostazioni (Listino, Sconti e voucher, Impostazioni magazzino, Settori e file,
Servizi), con lo stesso tetto, rispondono `validation.max_items` con `args.max` (`CommonRules.BulkIds`,
`BuildingBlocks.Application/Validation/CommonRules.cs:23-27`).

**Cosa ci serve**: lo stesso errore delle altre. Più di 300 elementi (`BulkIdsRequest.MaxIds`) danno `errors[]` con solo
`field` `ranges`, `code` `validation.max_items` e `args` `{ "max": 300 }`. Il resto non cambia: il limite vale sulla lista
come arriva e oltre il limite gli elementi non si controllano. Come scriverlo (per esempio con `WithState`, come
`BulkIds`) lo sceglie lo sviluppatore del backend.

Il frontend non manda più di 300 elementi (mostra un avviso); il codice ha già il suo testo, `error.validation.max_items`.

## Verifica

1. Le due API con 301 elementi: 400 `validation.failed` con `errors[]` `[{ "field": "ranges", "code": "validation.max_items",
   "args": { "max": 300 } }]`; con 300 elementi la richiesta passa ai controlli successivi, come oggi.
