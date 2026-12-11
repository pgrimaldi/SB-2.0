# Settori e file - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Settori e file** del gestionale funzioni come la vuole il
frontend: un dettaglio dell'eliminazione delle file. Il documento è pensato per chi lo implementa (anche un agente).

La pagina è `/settings/rows-and-sectors`: la tabella delle file, con Elimina e Duplica per riga e per la selezione.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 2 | POST | `/api/catalog/sectors/bulk-delete` | I settori abilitati di un articolo aggiuntivo non contano come uso |

## 2. POST `/api/catalog/sectors/bulk-delete`: settori abilitati di un articolo aggiuntivo

Il pannello di un articolo aggiuntivo non mostra i settori abilitati e non li manda: il backend li conserva, tolti quelli
eliminati (`Module.Catalog/Application/Services/PriceListPanelsService.cs:462`), e il preventivo non li guarda. Per questo, di un articolo aggiuntivo
contano come uso del settore solo le righe che il suo pannello mostra (prezzi stagionali, per periodo e intermedi), non i
settori abilitati e i prezzi ridotti: l'utente non potrebbe toglierli da nessuna parte. È anche quello che dice il
commento di `CountUsagesAsync`.

Oggi `CountUsagesAsync` (`Module.Catalog/Infrastructure/Repositories/SeasonSectorRepositories.cs:134-141`) filtra per
`l.Kind == PriceListKind.Package` i prezzi ridotti (`:140`) ma non i settori abilitati (`PriceListSectors`, `:141`): un
settore che un articolo aggiuntivo ha solo fra gli abilitati risponde 409 `catalog.sector_in_use` con `priceLists` 1,
invece di 204.

**Cosa ci serve**: `PriceListSectors` conta solo per i pacchetti, come i prezzi ridotti. Il resto di `CountUsagesAsync`
resta com'è.

## Verifica

1. Un settore che un articolo aggiuntivo ha solo fra gli abilitati, o solo nei prezzi ridotti, e nessun altro uso:
   `bulk-delete` risponde 204. Lo stesso settore fra gli abilitati di un pacchetto: 409 `catalog.sector_in_use` con
   `priceLists` 1.
