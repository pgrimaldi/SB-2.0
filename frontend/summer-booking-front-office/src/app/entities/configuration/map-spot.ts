/** A spot placed on the map (`MapSpotDto` of the backend): an article, an area or a beach element. */
export class MapSpot {
  id: string | null = null;
  /** Cell of the top left corner, from 1. */
  row: number | null = null;
  column: number | null = null;
  rowSpan: number | null = null;
  columnSpan: number | null = null;
  spotType: string | null = null;
  /** Number or name of the spot; null for a beach element. */
  label: string | null = null;
  sectorId: string | null = null;
  areaSeatCount: number | null = null;
  isAgreementOnly = false;
  rotationDegrees: number | null = null;
  offsetX: number | null = null;
  offsetY: number | null = null;
  beachElementId: string | null = null;
}
