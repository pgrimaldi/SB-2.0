/**
 * The order in which the backend numbers more spots from `firstLabel` (`MapNumberingDto`): row by row
 * (`vertical` false), each row from the left (`leftToRight`), the rows from the sea (`seaToInland`).
 */
export class MapNumbering {
  /** Always false: the page numbers row by row. */
  vertical = false;
  leftToRight = true;
  seaToInland = true;
}
