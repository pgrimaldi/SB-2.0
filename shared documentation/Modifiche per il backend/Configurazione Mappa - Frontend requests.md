# Configurazione Mappa - Frontend requests

Le modifiche che il backend deve fare perché la pagina **Configurazione** del gestionale (`/configuration`) e la mappa
funzionino come le vuole il frontend. Il documento è pensato per chi le implementa (anche un agente): ogni sezione dice
cosa fare, con API, regole ed errori attesi.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | PUT | `/api/catalog/admin/beach-elements/{id}/image` | Nessun codice nuovo: caricare le immagini PNG, già pronte, di 10 elementi spiaggia, così `iconUrl` è pieno anche per il sito pubblico e l'app |

## Scelte che l'agente chiede allo sviluppatore

- I file e l'elemento a cui va ognuno sono fissi (sezione 1). Come caricarli (con l'API da systemadmin, dal pannello di
  amministrazione o con un caricamento iniziale dei dati) e in quali ambienti lo decide lo sviluppatore backend:
  l'agente glielo chiede prima di scrivere dati.

## Come è oggi

- `GET /api/catalog/map/beach-elements` (`Module.Catalog/Endpoints/MapEndpoints.cs:76`, permesso `catalog.read`) dà
  `[{ id, code, name, iconUrl }]` (`MapBeachElementDto`, `Module.Catalog/Application/Dtos/MapDtos.cs:90`). `iconUrl` è
  pieno solo per un elemento che ha un'immagine (`MediaAssetId`, `MapSettingsService.ListBeachElementsAsync` in
  `Module.Catalog/Application/Services/MapSettingsService.cs:160-164`).
- L'immagine di un elemento si carica con `PUT /api/catalog/admin/beach-elements/{id}/image`
  (`Module.Catalog/Endpoints/PlatformEndpoints.cs:89-95`, multipart con il campo `file`), con il permesso
  `platform.manage` del gruppo `/admin` (`PlatformEndpoints.cs:17`). `ReplaceBeachElementImageAsync`
  (`Module.Catalog/Application/Services/PlatformMapCatalogService.cs:149`) salva il file e lo lega all'elemento.
- Il caricamento accetta solo `image/png`, `image/jpeg` e `image/webp` fino a 5 MB
  (`Module.Catalog/Application/Services/UploadRules.cs:9-11`), altrimenti 422 `catalog.invalid_image`: per questo le
  icone del frontend, che sono SVG, sono state convertite in PNG.

## 1. Immagini di 10 elementi spiaggia

### Cosa ci serve

- Ogni elemento spiaggia con il `code` della tabella ha come immagine il file della cartella
  `shared documentation/Modifiche per il backend/Icone elementi spiaggia/` con lo stesso nome. I file sono già pronti e
  vanno solo caricati.

| File | `code` | Elemento | Misura in pixel |
|---|---|---|---|
| `walkway_1.png` | `walkway_1` | Passerella 1 | 351×512 |
| `walkway_2.png` | `walkway_2` | Passerella 2 | 351×512 |
| `walkway_3.png` | `walkway_3` | Passerella 3 | 351×512 |
| `lawn.png` | `lawn` | Prato | 512×512 |
| `shower.png` | `shower` | Doccia | 512×512 |
| `lifeguard.png` | `lifeguard` | Guarda spiaggia | 512×512 |
| `plant.png` | `plant` | Pianta | 502×512 |
| `bar.png` | `bar` | Bar | 512×486 |
| `entrance.png` | `entrance` | Ingresso | 512×512 |
| `tower.png` | `tower` | Torretta | 512×512 |

- Passerelle, prato, doccia, guarda spiaggia e pianta sono le icone del frontend
  (`frontend/summer-booking-front-office/src/assets/images/Configuration_*.svg`) in PNG, con le stesse proporzioni.
  Passerelle e prato riempiono tutta l'immagine, perché sulla mappa coprono la loro casella; doccia, guarda spiaggia e
  pianta hanno lo sfondo trasparente. Bar, Ingresso e Torretta invece il frontend non li ha: sono icone grigie a linee,
  con lo sfondo trasparente. Il bar è una tazzina disegnata per questa richiesta; Ingresso e Torretta vengono da due set
  di icone open source con licenza MIT, che chiede di conservare autore e licenza:
  - `entrance.png`: icona `door-enter` di Tabler Icons (https://github.com/tabler/tabler-icons), MIT,
    Copyright (c) 2020-2026 Paweł Kuna;
  - `tower.png`: icona `lifeguard-tower-public` di UIX Icons (https://github.com/mdrakibshekh/uix-icons), MIT,
    Copyright (c) 2026 Rakib Shekh, trading as Sigma Studio.
- L'`id` di ogni elemento è quello con lo stesso `code` in `GET /api/catalog/map/beach-elements`: la risposta da
  systemadmin (`AdminBeachElementDto`, `Module.Catalog/Application/Dtos/PlatformDtos.cs:30`) non ha `code`.
- Tutto il resto resta com'è: nomi, ordine, `isActive` e le API.

Perché: il sito pubblico e l'app non hanno le icone del frontend e disegnano gli elementi spiaggia con `iconUrl`.

## Cosa fa il frontend

- Nel gestionale un elemento con `code` usa l'icona del frontend (`beachElementIconOf`,
  `components/management/configuration/beach-element-icon.ts`); `iconUrl` serve solo agli elementi senza icona del
  frontend, e solo se è https o del nostro dominio. Il caricamento quindi non cambia il gestionale, salvo per Bar,
  Ingresso e Torretta, che non hanno un'icona del frontend: da quando la loro immagine è caricata il gestionale li
  mostra con `iconUrl`.

## Verifica

Con un token che ha `catalog.read`, in ogni ambiente dove le immagini sono state caricate:

1. `GET /api/catalog/map/beach-elements` ha `iconUrl` pieno per i 10 `code` della tabella, e ogni indirizzo apre il PNG
   con lo stesso nome.
2. Gli altri campi dei 10 elementi sono come prima.
