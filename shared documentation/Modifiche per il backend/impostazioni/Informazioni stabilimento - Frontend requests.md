# Informazioni stabilimento - Frontend requests

Quello che il backend deve ancora fare perché la pagina **Informazioni stabilimento** del gestionale funzioni come la
vuole il frontend: i link `https://` dei file con origine `external`. Il documento è pensato per chi lo implementa
(anche un agente).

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

Ogni altra origine ha il suo indirizzo `https://` in `Storage:PublicBaseUrls` (`MediaOriginsCheck`,
`Module.Catalog/Infrastructure/Infras/MediaOriginsCheck.cs`). Per l'origine `external` invece il link è il percorso
salvato così com'è (`PublicFileUrlResolver.Resolve`,
`BuildingBlocks.Infrastructure/Storage/PublicFileUrlResolver.cs:30-31`) e, secondo
`Informazioni per il frontend/Impostazioni - API implementate.md` (Informazioni stabilimento, punto 9), oggi un file
non ha come percorso un link `https://` e resta senza link valido.

**Cosa ci serve**: i file con origine `external` hanno come percorso un link `https://`. Come sistemarlo lo decide lo
sviluppatore: l'agente glielo chiede.

## Verifica

1. In ogni ambiente ogni file con origine `external` ha come link un indirizzo `https://`.
