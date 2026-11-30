import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MapSettings } from '../../../../entities/settings/map-configuration/map-settings';

/** The cells of the map, `rows` × `columns`, tilted by `tiltDegrees`: a click on a circle chooses its cell. */
@Component({
  selector: 'app-configuration-grid',
  templateUrl: './configuration-grid.html',
  styleUrl: './configuration-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationGrid {
  readonly settings = input.required<MapSettings>();
  /** Index of the chosen cell, row by row from the top left; null when none is chosen. */
  readonly selectedCell = model<number | null>(null);

  /** null without rows or columns: there is no grid to draw. */
  protected readonly grid = computed(() => {
    const { rows, columns, tiltDegrees } = this.settings();
    if (!rows || !columns) {
      return null;
    }
    const tilt = tiltDegrees ?? 0;
    return {
      rows,
      columns,
      tilt: `${tilt}deg`,
      angle: `${Math.abs(tilt)}deg`,
      cells: Array.from({ length: rows * columns }, (_, cell) => cell),
    };
  });
}
