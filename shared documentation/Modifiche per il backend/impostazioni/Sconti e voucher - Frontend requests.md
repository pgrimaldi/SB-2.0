# Sconti e voucher - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Sconti e voucher** del gestionale funzioni come la vuole il
frontend: due casi di codici salvati nello stesso momento. Il documento è pensato per chi li implementa (anche un agente).

La pagina è `/settings/vouchers`: la tabella degli sconti, con Elimina e Duplica, e i popup "Aggiungi" e "Modifica".

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 3 | POST | `/api/catalog/discounts/duplicate-voucher-item` | La duplicazione non risponde mai con un errore per il codice |
| 4, 6 | POST | `/api/catalog/discounts/add-voucher-item`, `/api/catalog/discounts/update-voucher-item` | Il 409 `pricing.discount_code_taken` ha sempre `args.code` |

## 3. Duplicazione: mai un errore per il codice

Il codice ha un indice unico (`uq_catalog_pricing_discounts_property_code`). Se fra la scelta del codice della copia e il
salvataggio un'altra richiesta lo prende, si prende il successivo libero: la duplicazione non risponde mai con un errore
per il codice.

Oggi `DuplicateAllAsync` riprova con codici nuovi, ma al massimo 3 volte (`CopyAttempts`,
`Module.Catalog/Application/Services/DiscountsService.cs:26`); dopo la terza risponde 409 `pricing.discount_code_taken`
(`:228-229`). Nella duplicazione il codice non lo sceglie l'utente, che quindi non può correggerlo.

**Cosa ci serve**: la duplicazione arriva sempre in fondo, con i codici liberi al momento del salvataggio. Come garantirlo
(per esempio un lock sui codici dello stabilimento durante la scelta, o più tentativi) lo decide lo sviluppatore:
l'agente glielo chiede.

## 4, 6. Codice già usato: sempre con `args.code`

`CheckAsync` controlla il codice prima di salvare e risponde 409 `pricing.discount_code_taken` con `args.code`
(`DiscountsService.cs:285-287`). Due salvataggi nello stesso momento con lo stesso codice (due "Aggiungi", o un
"Aggiungi" e un "Modifica" di un altro sconto) passano però tutti e due il controllo: `AddAsync` non prende nessun lock
(`:151-160`) e il secondo viola l'indice unico. La violazione diventa 409 `pricing.discount_code_taken`
(`Module.Catalog/Infrastructure/CatalogConstraintErrors.cs:23`), ma senza `args` (`Boot/Web/ProblemDetailsWriter.cs:65-67`).

Il frontend mostra il codice nel testo dell'errore ("Il codice {{code}} è già usato da un altro sconto."): senza
`args.code` il testo resta senza codice.

**Cosa ci serve**: il 409 `pricing.discount_code_taken` di `add-voucher-item` e `update-voucher-item` ha sempre
`args.code` con il codice salvato (senza spazi ai lati), anche nella gara fra due salvataggi. Come farlo lo decide lo
sviluppatore.

## Verifica

1. Due `duplicate-voucher-item` dello stesso sconto nello stesso momento, ripetuti più volte: rispondono sempre 204 e le
   copie hanno codici diversi.
2. Due `add-voucher-item` nello stesso momento con lo stesso codice: uno 204, l'altro 409 `pricing.discount_code_taken`
   con `args.code`. Lo stesso con un `add-voucher-item` e un `update-voucher-item` di un altro sconto.
