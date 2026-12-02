import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { MapIconSpotType } from '../../../../entities/enums/map-icon-spot-type';
import { MapMixedSpotIcon } from '../../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../../entities/enums/map-umbrella-icon';
import { OCCUPIED_UMBRELLA_ICONS } from '../../../../entities/settings/map-configuration/map-grid';
import {
  MapIcons,
  MapSettings,
} from '../../../../entities/settings/map-configuration/map-settings';
import { beachElementIconOf } from '../beach-element-icon';

const UMBRELLA_ICONS: readonly string[] = Object.values(MapUmbrellaIcon);
const MIXED_SPOT_ICONS: readonly string[] = Object.values(MapMixedSpotIcon);
const OCCUPIED_UMBRELLAS: readonly string[] = OCCUPIED_UMBRELLA_ICONS;
const UMBRELLAS: readonly string[] = [MapIconSpotType.Umbrella, MapIconSpotType.UmbrellaArea];
const CUSTOM_ARTICLE_VARIANTS = new Map<string, number>([
  [MapIconSpotType.CustomArticle1, 1],
  [MapIconSpotType.CustomArticle2, 2],
  [MapIconSpotType.CustomArticle3, 3],
  [MapIconSpotType.CustomArticle4, 4],
  [MapIconSpotType.CustomArticle5, 5],
  [MapIconSpotType.CustomArticle6, 6],
  [MapIconSpotType.CustomArticle7, 7],
  [MapIconSpotType.CustomArticle8, 8],
]);
const AREA_ICONS = 4;
const UMBRELLA_SLOT_ICON = '/assets/images/MapConfiguration_UmbrellaSlot.svg';

/** Articles without an icon in Configura mappa, and unknown names, get MixedSpot1. */
function iconOf(spotType: string | null, icons: MapIcons): string {
  const isUmbrella = spotType !== null && UMBRELLAS.includes(spotType);
  const variant = spotType === null ? undefined : CUSTOM_ARTICLE_VARIANTS.get(spotType);
  const name = isUmbrella
    ? icons.umbrella.free.name
    : icons.customArticles.find((article) => article.variant === variant)?.icons.free.name;
  const choices = isUmbrella ? UMBRELLA_ICONS : MIXED_SPOT_ICONS;
  const icon = name && choices.includes(name) ? name : MapMixedSpotIcon.MixedSpot1;
  return `/assets/images/MapConfiguration_${icon}.svg`;
}

/** A custom article's own occupied icon, otherwise the umbrella's, otherwise the first one Configura mappa offers. */
function occupiedIconOf(spotType: string | null, icons: MapIcons): string {
  const variant = spotType === null ? undefined : CUSTOM_ARTICLE_VARIANTS.get(spotType);
  const own =
    variant === undefined
      ? undefined
      : icons.customArticles.find((article) => article.variant === variant)?.icons.occupied.name;
  const umbrella = icons.umbrella.occupied.name;
  const icon =
    own && MIXED_SPOT_ICONS.includes(own)
      ? own
      : umbrella && OCCUPIED_UMBRELLAS.includes(umbrella)
        ? umbrella
        : OCCUPIED_UMBRELLA_ICONS[0];
  return `/assets/images/MapConfiguration_${icon}.svg`;
}

@Component({
  selector: 'app-configuration-grid',
  templateUrl: './configuration-grid.html',
  styleUrl: './configuration-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationGrid {
  readonly settings = input.required<MapSettings>();
  readonly spots = input<readonly MapSpot[]>([]);
  readonly beachElements = input<readonly MapBeachElement[]>([]);
  /** Spots shown with their occupied icon; areas and beach elements keep theirs. */
  readonly occupiedSpotIds = input<readonly string[]>([]);
  /** Umbrellas, also in areas, shown as the slot where they stand, neither free nor occupied. */
  readonly showsUmbrellaSlots = input(false);
  readonly disabled = input(false);
  /** Only spots are chosen, more together; beach elements, which are not booked, stay off. */
  readonly choosesSpots = input(false);
  /** Row by row from the top left. */
  readonly selectedCells = model<readonly number[]>([]);

  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly areaIcons = Array.from({ length: AREA_ICONS }, (_, index) => index);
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
  /** Until the backend sends `isArea`, a spot is an area when it has a maximum of seats. */
  protected readonly spotCells = computed(() => {
    const { rows, columns, icons } = this.settings();
    const occupied = new Set(this.occupiedSpotIds());
    const showsUmbrellaSlots = this.showsUmbrellaSlots();
    const corners = new Map<
      number,
      { icon: string; label: string | null; isArea: boolean; isElement: boolean }
    >();
    const covered = new Set<number>();
    for (const {
      id,
      row,
      column,
      rowSpan,
      columnSpan,
      spotType,
      label,
      isArea,
      areaSeatCount,
      beachElementId,
    } of this.spots()) {
      if (row === null || column === null || !rows || !columns) {
        continue;
      }
      const element = this.beachElements().find(
        (beachElement) => beachElement.id === beachElementId,
      );
      const isSpotArea = !element && (isArea ?? areaSeatCount !== null);
      const isOccupied = !element && !isSpotArea && id !== null && occupied.has(id);
      const isUmbrellaSlot =
        showsUmbrellaSlots && spotType !== null && UMBRELLAS.includes(spotType);
      const icon =
        (element && beachElementIconOf(element, this.origin)) ||
        (isUmbrellaSlot
          ? UMBRELLA_SLOT_ICON
          : isOccupied
            ? occupiedIconOf(spotType, icons)
            : iconOf(spotType, icons));
      corners.set((row - 1) * columns + column - 1, {
        icon,
        label,
        isArea: isSpotArea,
        isElement: beachElementId !== null,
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
  private readonly isSpotChosen = computed(() =>
    this.selectedCells().some((cell) => this.spotCells().corners.has(cell)),
  );
  protected readonly canChooseFreeCells = computed(
    () => !this.disabled() && !this.choosesSpots() && !this.isSpotChosen(),
  );
  protected readonly canChooseSpots = computed(
    () => !this.disabled() && (this.choosesSpots() || this.selectedCells().length === 0),
  );

  /** The last chosen cell stays: the panel closes with X or Annulla, which ask first. */
  protected chooseFreeCell(cell: number): void {
    if (!this.canChooseFreeCells()) {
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
    if (!this.canChooseSpots()) {
      return;
    }
    if (!this.choosesSpots()) {
      this.selectedCells.set([cell]);
      return;
    }
    if (this.spotCells().corners.get(cell)?.isElement) {
      return;
    }
    const cells = this.selectedCells();
    this.selectedCells.set(
      cells.includes(cell) ? cells.filter((chosen) => chosen !== cell) : [...cells, cell],
    );
  }
}
