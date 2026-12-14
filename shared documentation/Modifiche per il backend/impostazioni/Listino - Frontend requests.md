# Listino - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Listino** del gestionale funzioni come la vuole il frontend:
tre casi limite dei pannelli di pacchetti e articoli aggiuntivi. Il documento è pensato per chi li implementa (anche un
agente).

La pagina è `/settings/catalog`, con due tab: Pacchetti e Articoli/Servizi aggiuntivi, ognuna con la sua tabella e i
pannelli "Aggiungi" e "Modifica".

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 3, 7, 10, 15 | POST | `update-package`, `update-additional-services-article-item` (sotto `/api/catalog/price-lists`) | Il salvataggio toglie anche i prezzi intermedi di file e periodi eliminati, così la duplicazione torna possibile |
| 16 | POST | `update-package`, `update-additional-services-article-item` | Un primo settore cambiato risponde `pricing.first_sector_changed`, non `resource.version_conflict` |
| 5, 6 | POST | `create-package`, `update-package` | Due lingue uguali in `translations`, scritte con spazi diversi: 400, non 500 |

## 3, 7, 10, 15. Dati di file e periodi eliminati: si risolve salvando

La duplicazione di un listino con righe di file o periodi eliminati risponde 422 `pricing.duplicate_sector_not_found` o
`pricing.duplicate_period_not_found` (`Module.Catalog/Application/Services/PriceListPanelsService.cs:200-207`), e
l'utente risolve modificando e salvando il listino, che scarta quelle righe. Oggi non le scarta tutte:

- il salvataggio salta le righe di file o periodi eliminati (`PriceListPanelsService.cs:551-557`) e `SetPeriodRates`
  alle righe rimaste fuori toglie solo i prezzi (`ClearRates`, `Module.Catalog/Domain/Entities/PriceList.cs:224-239`);
- `DropEmptyPeriodRows` tiene le righe che hanno ancora prezzi intermedi (`PriceList.cs:262-266`);
- i prezzi intermedi si aggiornano solo per file e periodi attivi (`Intermediate`, `PriceListPanelsService.cs:519`, e
  `:570-588`), quindi quelli di una fila o di un periodo eliminati restano.

Una riga così resta finché il listino si salva con i prezzi intermedi (salvandolo senza, `ClearIntermediatePrices` li
toglie a tutte le righe e `DropEmptyPeriodRows` la elimina: `PriceListPanelsService.cs:568-569`, `PriceList.cs:255-259`),
e intanto la duplicazione risponde 422. Succede solo con dati già salvati: oggi una fila o
un periodo usati da un listino non si eliminano.

**Cosa ci serve**: il salvataggio di `update-package` e `update-additional-services-article-item` toglie le righe per
periodo di file o periodi eliminati, prezzi intermedi compresi, come toglie le altre righe che il pannello non mostra.

## 16. Primo settore cambiato: `pricing.first_sector_changed`

Come ha scelto lo sviluppatore (`Informazioni per il frontend/Impostazioni - Risposte del backend.md`, punto 2.5), la
versione non dipende dal primo settore e un primo settore diverso da `idFirstSector` risponde 409
`pricing.first_sector_changed`. Oggi la versione è l'hash di tutta la lettura (`PriceListPanelsService.cs:378` e `:482`),
che divide i prezzi intermedi fra la prima fila e le altre (`:513-533`): se cambia la prima fila e ci sono prezzi
intermedi salvati, cambia la versione, e il
controllo di versione (`:247` e `:417`) arriva prima di quello sul primo settore (`EnsureFirstSector`, `:260` e `:430`).
Il risultato è 409 `resource.version_conflict`. Con i prezzi intermedi accesi ma nessuno salvato la versione non cambia
e la risposta è già 409 `pricing.first_sector_changed`; con i prezzi intermedi spenti il primo settore non si controlla
(`:631`). Oggi la prima fila cambia solo eliminando una fila non usata, perché
l'ordine delle file non si cambia.

Il frontend mostra per i due codici due avvisi diversi ("è cambiato l'ordine delle file" e "un altro utente ha
modificato questi dati"), e in tutti e due i casi rilegge il pannello.

**Cosa ci serve**: con un primo settore cambiato, e nient'altro cambiato, la risposta è 409
`pricing.first_sector_changed`. Se cambiare la versione o l'ordine dei due controlli lo decide lo sviluppatore.

## 5, 6. Lingue ripetute in `translations`: mai un 500

Il validatore confronta le lingue di `translations` senza togliere gli spazi
(`Module.Catalog/Application/Validators/PriceListPanelValidators.cs:89-90`), mentre `SupportedLanguages.TryParse` li
toglie (`Shared/Localization/SupportedLanguages.cs:18`). Due voci `"it"` e `" it"`, tutte e due con un nome, passano il
validatore e poi `ToDictionary` trova la chiave doppia (`PriceListPanelsService.cs:284-285`): 500.

**Cosa ci serve**: due voci della stessa lingua, comunque scritte, danno lo stesso 400 delle lingue ripetute
(`validation.invalid` su `translations`). Il frontend
non manda mai lingue ripetute: è la regola comune "nessun valore del corpo dà un 500".

## Verifica

1. Un pacchetto con una riga per periodo, con prezzi intermedi, di una fila eliminata: dopo `update-package`, la riga non
   c'è più e `duplicate-package-item` risponde 204. Lo stesso con un periodo eliminato e con un articolo aggiuntivo.
2. Un pacchetto ha prezzi intermedi salvati solo per le altre file: la prima fila non è usata da nessuno (una fila usata,
   anche solo dai prezzi intermedi, non si elimina: `SectorService` con `CountUsagesAsync`). Si elimina la prima fila mentre
   è aperto il pannello del pacchetto: `update-package` con la `version` e l'`idFirstSector` letti risponde 409
   `pricing.first_sector_changed`. Lo stesso per un articolo aggiuntivo.
3. `create-package` con `translations` `[{ "language": "it", … }, { "language": " it", … }]`, tutte e due con il nome:
   400, non 500.
