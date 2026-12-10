# Informazioni stabilimento - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Informazioni stabilimento** del gestionale funzioni come la
vuole il frontend: i link `https://` di tutti i file, in ogni ambiente. Il documento è pensato per chi
lo implementa (anche un agente).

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

## Verifica

1. In ogni ambiente ogni link di icone, foto e PDF delle API sopra comincia con `https://`, e nessun file che esiste ha il
   link `null`.
