# Informazioni stabilimento - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Informazioni stabilimento** del gestionale funzioni come la
vuole il frontend: i link `https://` di tutti i file, in ogni ambiente, e le voci «Cibo vegano» e «Cibo senza
glutine» separate nella tab Servizi. Il documento è pensato per chi lo implementa (anche un agente).

La pagina è `/settings/bathhouse-configuration`, con tre tab: Informazioni Generali, Servizi (con le icone dei servizi) e
Media (immagini e PDF di listino e menù).

## 9. Link di foto, PDF e icone

Valgono per ogni link di un file che la pagina riceve: `iconUrl` di
`GET /api/catalog/property-info/bathhouse-configuration-services`; `mainPhotoUrl`, `photos[].url`, `priceListPdfUrl` e
`menuPdfUrl` di `GET /api/catalog/property-info/bathhouse-configuration-media`; `mainPhotoUrl`, `photos[].url`,
`priceListPdf.url` e `menuPdf.url` nelle risposte delle API di foto e PDF.

Cosa fa il frontend: in `src` e `href` usa solo link https o dell'app stessa (`fileLinkOf`), nella tab Media e per le
icone della tab Servizi. Una foto della galleria, l'immagine principale o un PDF con un link diverso restano visibili
senza anteprima (il PDF con il nome del file, senza "Apri il documento"), con la X per cancellarli; una foto conta nei
30 posti. Con il link `null` l'immagine principale risulta assente, mentre un PDF che ha il nome del file e una foto
della galleria restano, come con un link diverso. Un'icona con un link diverso non si mostra.

Oggi in sviluppo `Storage:PublicBaseUrls` (`Boot/appsettings.Development.json:86-88`) ha l'indirizzo `https://` della
sola origine `s3_us_east_2`: un file con origine `s3_us_east_1` o `cloudfront` riceve il link `null`
(`PublicFileUrlResolver.Resolve`, `BuildingBlocks.Infrastructure/Storage/PublicFileUrlResolver.cs:32-34`). Resta da fare:

1. In ogni ambiente, sviluppo compreso, `Storage:PublicBaseUrls` ha un indirizzo `https://` per ogni origine che compare
   in `catalog.media_assets.origin` (tranne `external`). Fuori dallo sviluppo è nella configurazione dell'ambiente, fuori
   dal repository.
2. I file con origine `external` hanno come percorso un link `https://`. Secondo
   `Informazioni per il frontend/Impostazioni - API implementate.md` (Informazioni stabilimento, punto 9) oggi uno non ce
   l'ha e resta senza link valido.
3. Un file che esiste ha sempre il suo link: mai `null`.

## 10. Servizi: «Cibo vegano» e «Cibo senza glutine» separati

`GET /api/catalog/property-info/bathhouse-configuration-services` restituisce in `services` una voce per ogni riga
attiva di `catalog.service_amenities` con `settings_section` valorizzata, in ordine di `settings_sort_order`
(`PropertyInfoRepository.ListSettingsAmenitiesAsync`,
`Module.Catalog/Infrastructure/Repositories/PropertyInfoRepository.cs:25-29`; `PropertyInfoService.GetServicesAsync`,
`Module.Catalog/Application/Services/PropertyInfoService.cs:175-185`). Il nome è quello di
`catalog.service_amenity_translations` nella lingua di `Accept-Language`, poi italiano, poi inglese, poi la colonna
`name` (`Translations.Pick`, `Module.Catalog/Application/Services/Translations.cs:9-19`). Nel catalogo c'è una sola
voce «Cibo vegano - Cibo senza glutine», nella sezione `food_extra`, e la tab la mostra con una sola checkbox. Le voci
del catalogo non sono nel codice del backend: nessuna migration le inserisce, stanno solo nei dati del database di ogni
ambiente.

Cosa ci serve:

1. Al posto della voce di oggi, due voci attive di `catalog.service_amenities` nella sezione `food_extra`
   (`AmenitySettingsSection.FoodExtra`): «Cibo vegano» nella posizione della voce di oggi e «Cibo senza glutine» subito
   dopo, prima della voce che oggi la segue. Tutte e due hanno la categoria (`category_id`), la posizione nel catalogo
   (`sort_order`) e l'icona (`icon_asset_id`) della voce di oggi, e un `code` proprio: `vegan_food` e
   `gluten_free_food`. La colonna `name` ha il nome italiano.
2. Il nome di ognuna nelle 7 lingue dell'app, in `catalog.service_amenity_translations`:

   | Lingua | `vegan_food` | `gluten_free_food` |
   |---|---|---|
   | it | Cibo vegano | Cibo senza glutine |
   | en | Vegan food | Gluten-free food |
   | fr | Cuisine végane | Cuisine sans gluten |
   | es | Comida vegana | Comida sin gluten |
   | de | Veganes Essen | Glutenfreies Essen |
   | zh | 纯素食品 | 无麸质食品 |
   | ar | طعام نباتي | طعام خالٍ من الغلوتين |

3. La voce di oggi non compare più nella tab: la lettura non la restituisce, e un salvataggio che rimanda il suo
   `idService` risponde 404 `resource.not_found`, come per ogni `idService` che non è nella pagina
   (`PropertyInfoService.SaveServicesAsync`, `PropertyInfoService.cs:206-209`).

Lo decide lo sviluppatore backend, e l'agente glielo chiede prima di scrivere codice:

- come si toglie la voce di oggi (disattivata con `is_active`, cancellata con `deleted_at` o tolta solo dalla tab con
  `settings_section`);
- cosa diventa negli stabilimenti che oggi la hanno selezionata (`catalog.bathhouse_amenities`);
- come la modifica arriva nel database di ogni ambiente.

Cosa fa il frontend: una checkbox per ogni voce di `services`, nella sezione del suo `categoryCode` e nell'ordine della
risposta, con `name` così come arriva (`sectionsOf`, `bathhouse-services-settings.ts:208-217`;
`bathhouse-services-settings.html:11-19`). Con le due voci nuove mostra due checkbox senza nessuna modifica.

## Verifica

1. In ogni ambiente ogni link di icone, foto e PDF delle API sopra comincia con `https://`, e nessun file che esiste ha il
   link `null`.
2. `GET /api/catalog/property-info/bathhouse-configuration-services` con `Accept-Language: it`: nella sezione
   `food_extra` ci sono «Cibo vegano» e subito dopo «Cibo senza glutine», ognuna con il suo `idService` e l'`iconUrl`
   della voce di oggi, e nessuna voce «Cibo vegano - Cibo senza glutine». Con le altre 6 lingue i nomi sono quelli della
   tabella della sezione 10.
3. `POST /api/catalog/property-info/save-bathhouse-configuration-services` con la versione letta in `If-Match`, tutti i
   servizi letti, «Cibo vegano» selezionato e «Cibo senza glutine» no: 204, e la lettura dopo ha `isSelected` vero
   solo sulla prima delle due.
4. Lo stesso salvataggio con in più l'`idService` della voce di oggi: 404 `resource.not_found` e niente cambia.
