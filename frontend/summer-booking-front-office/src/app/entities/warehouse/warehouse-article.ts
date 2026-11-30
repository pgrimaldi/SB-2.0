/** An article of the fixed list of the warehouse (`GET /api/catalog/inventory-articles`). */
export class WarehouseArticle {
  /** Code of the backend, e.g. `sunbed_xl`. */
  code: string | null = null;
  /** It can be put on the map; the others only exist in the warehouse. */
  mapPlaceable = false;
  /** On the map it is an area, with a maximum number of seats. */
  isArea = false;
}
