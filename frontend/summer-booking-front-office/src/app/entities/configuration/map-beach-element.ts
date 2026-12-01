/**
 * An element of the catalogue of the beach elements (`MapBeachElementDto` of the backend): only a
 * picture on the map, with no number or row. `code` is asked to the backend (Configurazione Mappa -
 * Frontend requests.md, section 4).
 */
export class MapBeachElement {
  id: string | null = null;
  /** Fixed code (e.g. `shower`): the frontend translates its name; null for an element without one. */
  code: string | null = null;
  /** Name in the catalogue, shown when there is no code. */
  name: string | null = null;
  /** Picture uploaded by the systemadmin, if any. */
  iconUrl: string | null = null;
}
