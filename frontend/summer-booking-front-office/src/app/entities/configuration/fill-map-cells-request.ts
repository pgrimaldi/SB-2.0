/**
 * What goes in the chosen cell of the map, with the names of the backend (`FillMapCellsRequest` of
 * `POST /api/catalog/map/spots`): the form of the panel of Configurazione.
 */
export class FillMapCellsRequest {
  /** Code of the article (`GET /api/catalog/inventory-articles`), e.g. `sunbed_xl`. */
  spotType: string | null = null;
  /** Number or name of the spot, e.g. A1. */
  firstLabel: string | null = null;
  sectorId: string | null = null;
  /** Maximum number of seats, only for an area. */
  areaSeatCount: number | null = null;
  /** Reserved for the partner structures: it cannot be booked online. */
  isAgreementOnly = false;
}
