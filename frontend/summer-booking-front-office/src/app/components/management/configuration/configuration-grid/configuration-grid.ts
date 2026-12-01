import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { MapIconSpotType } from '../../../../entities/enums/map-icon-spot-type';
import { MapMixedSpotIcon } from '../../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../../entities/enums/map-umbrella-icon';
import {
  MapIcons,
  MapSettings,
} from '../../../../entities/settings/map-configuration/map-settings';
import { beachElementIconOf } from '../beach-element-icon';

const UMBRELLA_ICONS: readonly string[] = Object.values(MapUmbrellaIcon);
const MIXED_SPOT_ICONS: readonly string[] = Object.values(MapMixedSpotIcon);
const UMBRELLAS: readonly string[] = [MapIconSpotType.Umbrella, MapIconSpotType.UmbrellaArea];
/** The custom articles in the order of their variant, from 1. */
const CUSTOM_ARTICLES: readonly string[] = Object.values(MapIconSpotType).filter(
  (spotType) => !UMBRELLAS.includes(spotType),
);
/** The small icons of an area in its cell. */
const AREA_ICONS = 4;

/**
 * The icon chosen in Configura mappa for the umbrella (and its area) and the custom articles;
 * MixedSpot1 for the other articles, which have none, and for a name the frontend does not know.
 */
function iconOf(spotType: string | null, icons: MapIcons): string {
  const type = spotType?.trim() ?? null;
  const isUmbrella = type !== null && UMBRELLAS.includes(type);
  const variant = type === null ? 0 : CUSTOM_ARTICLES.indexOf(type) + 1;
  const name = isUmbrella
    ? icons.umbrella.free.name?.trim()
    : icons.customArticles
        .find((article) => variant && article.variant === variant)
        ?.icons.free.name?.trim();
  const choices = isUmbrella ? UMBRELLA_ICONS : MIXED_SPOT_ICONS;
  const icon = name && choices.includes(name) ? name : MapMixedSpotIcon.MixedSpot1;
  return `/assets/images/MapConfiguration_${icon}.svg`;
}

/**
 * The cells of the map, `rows` × `columns`, tilted by `tiltDegrees`: a click on a circle chooses its
 * cell. A cell with a spot shows its icon instead of the circle (an area four small ones), with its
 * number or name under it, and a click on it chooses the cell too. Empty cells can be chosen together,
 * a cell with a spot only on its own.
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
  /** The beach elements of the spots (`beachElements` of the map), for their pictures. */
  readonly beachElements = input<readonly MapBeachElement[]>([]);
  /** False while the chosen cell gets an area, which takes one cell: no other can be added. */
  readonly canAddCells = input(true);

  private readonly origin = inject(DOCUMENT).location.origin;
  /** Indexes of the chosen cells, row by row from the top left; empty when none is chosen. */
  readonly selectedCells = model<readonly number[]>([]);

  protected readonly areaIcons = Array.from({ length: AREA_ICONS }, (_, index) => index);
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

  /**
   * The cells with a spot: its icon and its number or name go in the top left one, the others it
   * covers stay empty. A spot is an area when it has a maximum of seats: the backend keeps one only
   * for its areas.
   */
  protected readonly spotCells = computed(() => {
    const { rows, columns, icons } = this.settings();
    const corners = new Map<number, { icon: string; label: string | null; isArea: boolean }>();
    const covered = new Set<number>();
    for (const {
      row,
      column,
      rowSpan,
      columnSpan,
      spotType,
      label,
      areaSeatCount,
      beachElementId,
    } of this.spots()) {
      if (row === null || column === null || !rows || !columns) {
        continue;
      }
      const element = this.beachElements().find(({ id }) => id === beachElementId);
      const icon = (element && beachElementIconOf(element, this.origin)) || iconOf(spotType, icons);
      corners.set((row - 1) * columns + column - 1, {
        icon,
        label,
        isArea: !element && areaSeatCount !== null,
      });
      for (let r = row; r < row + (rowSpan ?? 1) && r <= rows; r++) {
        for (let c = column; c < column + (columnSpan ?? 1) && c <= columns; c++) {
          covered.add((r - 1) * columns + c - 1);
        }
      }
    }
    return { corners, covered };
  });

  protected readonly chosen = computed(() => new Set(this.selectedCells()));
  /** A cell with a spot is chosen: no other cell can be added to it. */
  private readonly isSpotChosen = computed(() =>
    this.selectedCells().some((cell) => this.spotCells().corners.has(cell)),
  );
  /** Empty cells can be chosen unless a cell with a spot is, or the chosen one gets an area. */
  protected readonly canChooseCircles = computed(() => !this.isSpotChosen() && this.canAddCells());
  /** A cell with a spot can be chosen only when nothing else is. */
  protected readonly canChooseSpots = computed(() => this.selectedCells().length === 0);

  /**
   * An empty cell joins the chosen ones, or leaves them on a second click; the last one stays (the
   * panel closes with X or Annulla, which ask before losing what was written).
   */
  protected chooseCircle(cell: number): void {
    if (!this.canChooseCircles()) {
      return;
    }
    const cells = this.selectedCells();
    if (!cells.includes(cell)) {
      this.selectedCells.set([...cells, cell]);
    } else if (cells.length > 1) {
      this.selectedCells.set(cells.filter((chosen) => chosen !== cell));
    }
  }

  protected chooseSpot(cell: number): void {
    if (this.canChooseSpots()) {
      this.selectedCells.set([cell]);
    }
  }
}
