# Servizi - Frontend requests

Le modifiche che il backend deve fare perché le icone che il gestionale fa scegliere nella pagina **Servizi**
(`/settings/services`) si vedano anche sul sito pubblico e nell'app. Il documento è pensato per chi le implementa (anche
un agente): ogni sezione dice cosa fare, con regole e verifiche.

## Riepilogo

| # | Metodo | Rotta | Cosa cambia |
|---|---|---|---|
| 1 | — | — | Caricare le immagini PNG, già pronte, di 26 icone di bar e servizi, così `iconUrl` è pieno anche per il sito pubblico e l'app |

## Scelte che l'agente chiede allo sviluppatore

- I file e la riga a cui va ognuno sono fissi (sezione 1). Oggi però non c'è un modo di caricare l'immagine di
  un'icona dei servizi (vedi "Come è oggi"): come farlo (una nuova API da systemadmin come quella degli elementi
  spiaggia, una migration, un caricamento iniziale dei dati o altro) e in quali ambienti lo decide lo sviluppatore
  backend. L'agente glielo chiede prima di scrivere codice o dati.

## Come è oggi

- Le icone che il gestionale fa scegliere sono righe di `catalog.service_type_icons` (`ServiceTypeIcon`,
  `Module.Catalog/Domain/Entities/ServiceTypeIcon.cs`), riconosciute dal codice fisso `Code` (riga 17); l'immagine è
  `IconAssetId`, null finché non è caricata (riga 19).
- I codici sono in `Module.Catalog/Domain/ServiceIconCodes.cs:11-21`: `Bar` per i bar, `Normal` per i servizi e per i
  servizi orari, che usano gli stessi codici.
- La migration `Module.Catalog/Infrastructure/Migrations/20261201162917_ServicesSettingsPage.cs` ha legato i codici
  alle righe che avevano già un'immagine, cercandole per nome (riga 82), e ha creato senza immagine le righe mancanti
  (riga 83). Sono rimaste senza immagine 16 icone dei bar e 10 dei servizi, nei tipi `normal` e `hourly`: lo dice anche
  lo sviluppatore backend nelle note di Servizi in `Informazioni per il frontend/Impostazioni - API implementate.md`.
- `ServiceTypeIcon` ha solo il costruttore privato (riga 25): nessun metodo cambia `IconAssetId` e nessuna API carica
  l'immagine. Le API da systemadmin (`Module.Catalog/Endpoints/PlatformEndpoints.cs`) caricano immagini solo per le
  icone della mappa e per gli elementi spiaggia.
- `GET /api/catalog/lookups/service-icons?type=` (`Module.Catalog/Endpoints/LookupEndpoints.cs:28`, permesso
  `catalog.read`) dà `[{ id, type, name, iconUrl, code }]` (`ServiceIconDto`,
  `Module.Catalog/Application/Dtos/LookupDtos.cs:9`); `iconUrl` è null per le righe senza immagine
  (`LookupService.ListServiceIconsAsync`, `Module.Catalog/Application/Services/LookupService.cs:49-57`).

## 1. Immagini di 26 icone di bar e servizi

### Cosa ci serve

- Ogni riga di `catalog.service_type_icons` con il `code` e il `type` della tabella ha come immagine il file della
  cartella `shared documentation/Modifiche per il backend/Icone bar e servizi/`. I file sono già pronti e vanno solo
  caricati.

| File | `code` | `type` |
|---|---|---|
| `Services_BarCroissant.png` | `Croissant` | `bar` |
| `Services_BarJuice.png` | `Juice` | `bar` |
| `Services_BarDrink.png` | `Drink` | `bar` |
| `Services_BarWaterBottle.png` | `WaterBottle` | `bar` |
| `Services_BarBeer.png` | `Beer` | `bar` |
| `Services_BarJam.png` | `Jam` | `bar` |
| `Services_BarCookie.png` | `Cookie` | `bar` |
| `Services_BarMacaron.png` | `Macaron` | `bar` |
| `Services_BarIceCream.png` | `IceCream` | `bar` |
| `Services_BarCupcake.png` | `Cupcake` | `bar` |
| `Services_BarRoomService.png` | `RoomService` | `bar` |
| `Services_BarSandwich.png` | `Sandwich` | `bar` |
| `Services_BarFastFood.png` | `FastFood` | `bar` |
| `Services_BarRiceBowl.png` | `RiceBowl` | `bar` |
| `Services_BarCake.png` | `Cake` | `bar` |
| `Services_BarPancakes.png` | `Pancakes` | `bar` |
| `Services_StandardSurfboard.png` | `Surfboard` | `normal`, `hourly` |
| `Services_StandardSailing.png` | `Sailing` | `normal`, `hourly` |
| `Services_StandardBaseball.png` | `Baseball` | `normal`, `hourly` |
| `Services_StandardBasketball.png` | `Basketball` | `normal`, `hourly` |
| `Services_StandardCricket.png` | `Cricket` | `normal`, `hourly` |
| `Services_StandardSportsField.png` | `SportsField` | `normal`, `hourly` |
| `Services_StandardLock.png` | `Lock` | `normal`, `hourly` |
| `Services_StandardBaby.png` | `Baby` | `normal`, `hourly` |
| `Services_StandardPets.png` | `Pets` | `normal`, `hourly` |
| `Services_StandardMotorcycle.png` | `Motorcycle` | `normal`, `hourly` |

- Sono le icone del gestionale (`frontend/summer-booking-front-office/src/assets/images/`) copiate così come sono, con
  il loro nome: `Services_Bar<code>.png` per i bar, `Services_Standard<code>.png` per servizi e servizi orari. Sono PNG
  di 29×29 pixel con lo sfondo trasparente.
- Ogni file dei servizi va sia sulla riga `normal` sia sulla riga `hourly` con lo stesso `code`.
- Tutto il resto resta com'è: nomi, `isActive`, le altre icone e le API.

Perché: il sito pubblico e l'app non hanno le icone del gestionale e le disegnano con `iconUrl`.

## Cosa fa il frontend

- Il gestionale disegna ogni icona con il suo file, scelto dal `code`, e non legge `iconUrl`: il caricamento non
  cambia il gestionale.

## Verifica

Con un token che ha `catalog.read`, in ogni ambiente dove le immagini sono state caricate:

1. `GET /api/catalog/lookups/service-icons?type=bar` ha `iconUrl` pieno per i 16 `code` dei bar della tabella;
   `type=normal` e `type=hourly` per i 10 `code` dei servizi. Ogni indirizzo apre il PNG con quel `code` nel nome.
2. Gli altri campi di quelle righe e le altre icone sono come prima.
