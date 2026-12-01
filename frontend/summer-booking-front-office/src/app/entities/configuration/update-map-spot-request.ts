/**
 * The change of a spot already on the map, with the names of the backend (`UpdateMapSpotRequest` of
 * `PUT /api/catalog/map/spots/{id}`). `spotType` and `beachElementId` are asked to the backend
 * (Configurazione Mappa - Frontend requests.md, section 3).
 */
export class UpdateMapSpotRequest {
  /** Code of the article (`GET /api/catalog/inventory-articles`), e.g. `tent`, or `beach_element`. */
  spotType: string | null = null;
  /** Number or name of the spot, e.g. A1. */
  label: string | null = null;
  sectorId: string | null = null;
  /** Maximum number of seats, only for an area. */
  areaSeatCount: number | null = null;
  /** Reserved for the partner structures: it cannot be booked online. */
  isAgreementOnly = false;
  /** The element of `GET /api/catalog/map/beach-elements`, only with `spotType` `beach_element`. */
  beachElementId: string | null = null;
}
