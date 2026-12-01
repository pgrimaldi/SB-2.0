import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { MapIconSpotType } from '../../../../entities/enums/map-icon-spot-type';
import { MapMixedSpotIcon } from '../../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../../entities/enums/map-umbrella-icon';
import {
  MapIcons,
  MapSettings,
} from '../../../../entities/settings/map-configuration/map-settings';

const UMBRELLA_ICONS: readonly string[] = Object.values(MapUmbrellaIcon);
const MIXED_SPOT_ICONS: readonly string[] = Object.values(MapMixedSpotIcon);
/** The custom articles in the order of their variant, from 1. */
const CUSTOM_ARTICLES: readonly string[] = Object.values(MapIconSpotType).filter(
  (spotType) => spotType !== MapIconSpotType.Umbrella,
);

/**
 * The icon chosen in Configura mappa for the umbrella and the custom articles; MixedSpot1 for the
 * other articles, which have none, and for a name the frontend does not know.
 */
function iconOf(spotType: string | null, icons: MapIcons): string {
  const type = spotType?.trim() ?? null;
  const variant = type === null ? 0 : CUSTOM_ARTICLES.indexOf(type) + 1;
  const name =
    type === MapIconSpotType.Umbrella
      ? icons.umbrella.free.name?.trim()
      : icons.customArticles
          .find((article) => variant && article.variant === variant)
          ?.icons.free.name?.trim();
  const choices = type === MapIconSpotType.Umbrella ? UMBRELLA_ICONS : MIXED_SPOT_ICONS;
  const icon = name && choices.includes(name) ? name : MapMixedSpotIcon.MixedSpot1;
  return `/assets/images/MapConfiguration_${icon}.svg`;
}

/**
 * The cells of the map, `rows` × `columns`, tilted by `tiltDegrees`: a click on a circle chooses its
 * cell. A cell with a spot shows its icon instead of the circle, and a click on it chooses the cell too.
 */
@Component({
  selector: 'app-configuration-grid',
  templateUrl: './configuration-grid.html',
  styleUrl: './configuration-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationGrid {
  readonly settings = input.required<MapSettings>();
  readonly spots = input<readonly MapSpot[]>([]);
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

  /** The cells with a spot: its icon goes in the top left one, the others it covers stay empty. */
  protected readonly spotCells = computed(() => {
    const { rows, columns, icons } = this.settings();
    const corners = new Map<number, string>();
    const covered = new Set<number>();
    for (const { row, column, rowSpan, columnSpan, spotType } of this.spots()) {
      if (row === null || column === null || !rows || !columns) {
        continue;
      }
      corners.set((row - 1) * columns + column - 1, iconOf(spotType, icons));
      for (let r = row; r < row + (rowSpan ?? 1) && r <= rows; r++) {
        for (let c = column; c < column + (columnSpan ?? 1) && c <= columns; c++) {
          covered.add((r - 1) * columns + c - 1);
        }
      }
    }
    return { corners, covered };
  });
}
