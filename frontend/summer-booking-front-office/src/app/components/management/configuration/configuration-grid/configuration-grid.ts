import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { MapIconSpotType } from '../../../../entities/enums/map-icon-spot-type';
import { MapMixedSpotIcon } from '../../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../../entities/enums/map-umbrella-icon';
import { ActionMenu } from '../../../shared/ui/menus/action-menu/action-menu';
import { BookedSpot, BookedSpotContent } from '../../beachmap/booked-spot/booked-spot';
import { BookingBox } from '../../beachmap/booking-box/booking-box';
import { ButtonMenuItem } from '../../../shared/ui/menus/button-menu/button-menu';
import {
  ARTICLE_FREE_ICONS,
  ARTICLE_OCCUPIED_ICONS,
  OCCUPIED_UMBRELLA_ICONS,
} from '../../../../entities/settings/map-configuration/map-grid';
import {
  MapIcons,
  MapSettings,
} from '../../../../entities/settings/map-configuration/map-settings';
import { beachElementIconOf, isBeachElementSurface } from '../beach-element-icon';
import { mapIconUrl } from '../map-icon';

const UMBRELLA_ICONS: readonly string[] = Object.values(MapUmbrellaIcon);
const FREE_ARTICLES: readonly string[] = ARTICLE_FREE_ICONS;
const OCCUPIED_UMBRELLAS: readonly string[] = OCCUPIED_UMBRELLA_ICONS;
const OCCUPIED_ARTICLES: readonly string[] = ARTICLE_OCCUPIED_ICONS;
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

/** The booking a spot shows in place of its icon, with its texts ready to show. */
export interface SpotBooking extends BookedSpotContent {
  spotId: string;
  idReservation: string | null;
  idLine: string | null;
}

/** The spot a booking has now, with the text of its balloon ready to show. */
export interface CurrentMapSpot {
  spotId: string | null;
  text: string;
}

/** A booked spot clicked on the map: its booking, with the icon of the spot. */
export interface ChosenSpotBooking extends SpotBooking {
  icon: string;
}

/**
 * Articles without an icon in Configura mappa, and unknown names, get MixedSpot6; an occupied spot
 * without an occupied icon keeps the free one.
 */
function iconOf(spotType: string | null, icons: MapIcons, isOccupied = false): string {
  const isUmbrella = spotType !== null && UMBRELLAS.includes(spotType);
  const variant = spotType === null ? undefined : CUSTOM_ARTICLE_VARIANTS.get(spotType);
  const pair = isUmbrella
    ? icons.umbrella
    : icons.customArticles.find((article) => article.variant === variant)?.icons;
  const occupied = isOccupied ? pair?.occupied.name : null;
  const free = pair?.free.name;
  const icon =
    occupied && (isUmbrella ? OCCUPIED_UMBRELLAS : OCCUPIED_ARTICLES).includes(occupied)
      ? occupied
      : free && (isUmbrella ? UMBRELLA_ICONS : FREE_ARTICLES).includes(free)
        ? free
        : MapMixedSpotIcon.MixedSpot6;
  return mapIconUrl(icon);
}

@Component({
  selector: 'app-configuration-grid',
  imports: [ActionMenu, BookedSpot, BookingBox, NgTemplateOutlet],
  templateUrl: './configuration-grid.html',
  styleUrl: './configuration-grid.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationGrid {
  readonly settings = input.required<MapSettings>();
  readonly spots = input<readonly MapSpot[]>([]);
  readonly beachElements = input<readonly MapBeachElement[]>([]);
  /** Booked spots show their number and the booking in place of the icon; areas keep theirs. */
  readonly bookings = input<readonly SpotBooking[]>([]);
  /** Booked spots show, in place of the box, their occupied icon with the dots of the booking. */
  readonly hidesBookings = input(false);
  /** Free spots show under the icon, in a box with their name, the day written here for their id. */
  readonly freeSpotDays = input<ReadonlyMap<string, string>>(new Map());
  /**
   * The look of Mappa: bigger cells and icons, without the lines of the grid. Spots show the hand
   * under the mouse even when `disabled`; beach elements and empty cells do not.
   */
  readonly isBookingMap = input(false);
  /** How many times bigger the whole map is drawn (the zoom of Mappa): 1 is its size. */
  readonly zoom = input(1);
  /** Spots neither booked nor beach elements open this menu on a click (Mappa), even when `disabled`. */
  readonly spotMenu = input<readonly ButtonMenuItem[]>([]);
  /** Icons of `spotMenu` as image paths, one per item. */
  readonly spotMenuIcons = input<readonly string[]>([]);
  /** Booked spots open this menu on a click, besides `bookingChosen` (Mappa), even when `disabled`. */
  readonly bookedSpotMenu = input<readonly ButtonMenuItem[]>([]);
  /** Icons of `bookedSpotMenu` as image paths, one per item. */
  readonly bookedSpotMenuIcons = input<readonly string[]>([]);
  /** Umbrellas, also in areas, shown as the slot where they stand, neither free nor occupied. */
  readonly showsUmbrellaSlots = input(false);
  /** Spots shown with their occupied icon, faded, which cannot be chosen. */
  readonly occupiedSpotIds = input<ReadonlySet<string>>(new Set());
  /** Spots free only in some of the days asked: their occupied icon with green diagonal stripes. */
  readonly partlyFreeSpotIds = input<ReadonlySet<string>>(new Set());
  /** Shown with its occupied icon, not faded, under a balloon with the text; it cannot be chosen. */
  readonly currentSpot = input<CurrentMapSpot | null>(null);
  readonly disabled = input(false);
  /** Only spots are chosen, more together; beach elements, which are not booked, stay off. */
  readonly choosesSpots = input(false);
  /** Row by row from the top left. */
  readonly selectedCells = model<readonly number[]>([]);
  /** A spot of `spotMenu` was clicked (Mappa), even when `disabled`: its id. */
  readonly freeSpotChosen = output<string | null>();
  /** An item of `spotMenu` was chosen (its value), on the spot of the last `freeSpotChosen`. */
  readonly freeSpotActionChosen = output<string>();
  /** A booked spot was clicked (Mappa), even when `disabled`. */
  readonly bookingChosen = output<ChosenSpotBooking>();
  /** An item of `bookedSpotMenu` was chosen (its value), on the spot of the last `bookingChosen`. */
  readonly bookedSpotActionChosen = output<string>();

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
  protected readonly spotCells = computed(() => {
    const { rows, columns, icons } = this.settings();
    const bookings = new Map(this.bookings().map((booking) => [booking.spotId, booking]));
    const freeSpotDays = this.freeSpotDays();
    const showsUmbrellaSlots = this.showsUmbrellaSlots();
    const occupiedSpotIds = this.occupiedSpotIds();
    const partlyFreeSpotIds = this.partlyFreeSpotIds();
    const currentSpot = this.currentSpot();
    const corners = new Map<
      number,
      {
        id: string | null;
        icon: string;
        occupiedIcon: string;
        label: string | null;
        freeDay: string | null;
        isArea: boolean;
        isElement: boolean;
        isSurface: boolean;
        isOccupied: boolean;
        isPartlyFree: boolean;
        currentText: string | null;
        booking: SpotBooking | null;
      }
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
      beachElementId,
    } of this.spots()) {
      if (row === null || column === null || !rows || !columns) {
        continue;
      }
      const element = this.beachElements().find(
        (beachElement) => beachElement.id === beachElementId,
      );
      const isSpotArea = !element && isArea === true;
      const booking = (!element && !isSpotArea && id !== null && bookings.get(id)) || null;
      const currentText =
        !element && id !== null && id === currentSpot?.spotId ? currentSpot.text : null;
      const isOccupied = !element && id !== null && currentText === null && occupiedSpotIds.has(id);
      const isPartlyFree =
        !element && id !== null && currentText === null && partlyFreeSpotIds.has(id);
      const isUmbrellaSlot =
        showsUmbrellaSlots && spotType !== null && UMBRELLAS.includes(spotType);
      const icon =
        (element && beachElementIconOf(element, this.origin)) ||
        (isUmbrellaSlot
          ? UMBRELLA_SLOT_ICON
          : iconOf(spotType, icons, isOccupied || currentText !== null));
      corners.set((row - 1) * columns + column - 1, {
        id,
        icon,
        occupiedIcon:
          isPartlyFree || (booking && !booking.isShared) ? iconOf(spotType, icons, true) : icon,
        label,
        freeDay:
          element || isSpotArea || booking || id === null ? null : (freeSpotDays.get(id) ?? null),
        isArea: isSpotArea,
        isElement: beachElementId !== null,
        isSurface: element !== undefined && isBeachElementSurface(element),
        isOccupied,
        isPartlyFree,
        currentText,
        booking,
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

  protected chooseBooking(booking: SpotBooking, icon: string): void {
    this.bookingChosen.emit({ ...booking, icon });
  }

  protected chooseSpot(cell: number): void {
    if (!this.canChooseSpots()) {
      return;
    }
    if (!this.choosesSpots()) {
      this.selectedCells.set([cell]);
      return;
    }
    const spot = this.spotCells().corners.get(cell);
    if (spot?.isElement || spot?.isOccupied || (spot && spot.currentText !== null)) {
      return;
    }
    const cells = this.selectedCells();
    this.selectedCells.set(
      cells.includes(cell) ? cells.filter((chosen) => chosen !== cell) : [...cells, cell],
    );
  }
}
