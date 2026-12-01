import { MapCell } from './map-cell';
import { MapNumbering } from './map-numbering';

/**
 * What goes in the chosen cell of the map, with the names of the backend (`FillMapCellsRequest` of
 * `POST /api/catalog/map/spots`): the form of the panel of Configurazione.
 */
export class FillMapCellsRequest {
  /** The cells to fill: the panel sends the chosen one when it saves. */
  cells: MapCell[] = [];
  /** Code of the article (`GET /api/catalog/inventory-articles`), e.g. `sunbed_xl`. */
  spotType: string | null = null;
  /** Number or name of the spot, e.g. A1. */
  firstLabel: string | null = null;
  sectorId: string | null = null;
  /** Maximum number of seats, only for an area. */
  areaSeatCount: number | null = null;
  /** Reserved for the partner structures: it cannot be booked online. */
  isAgreementOnly = false;
  /** The element of `GET /api/catalog/map/beach-elements`, only with `spotType` `beach_element`. */
  beachElementId: string | null = null;
  /** The order of the numbers of more cells, chosen with the buttons of the order. */
  numbering = new MapNumbering();
}
