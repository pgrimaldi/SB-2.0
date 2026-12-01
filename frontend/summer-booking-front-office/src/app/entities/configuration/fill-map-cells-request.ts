import { MapCell } from './map-cell';
import { MapNumbering } from './map-numbering';

export class FillMapCellsRequest {
  cells: MapCell[] = [];
  spotType: string | null = null;
  firstLabel: string | null = null;
  sectorId: string | null = null;
  areaSeatCount: number | null = null;
  isAgreementOnly = false;
  beachElementId: string | null = null;
  numbering = new MapNumbering();
}
