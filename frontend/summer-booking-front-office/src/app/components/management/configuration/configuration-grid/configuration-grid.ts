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
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { ActionMenu } from '../../../shared/ui/menus/action-menu/action-menu';
import { DropdownMenuItem } from '../../../shared/ui/menus/dropdown-menu/dropdown-menu';
import {
  MapIcons,
  MapSettings,
} from '../../../../entities/settings/map-configuration/map-settings';
import { beachElementIconOf, isBeachElementSurface } from '../beach-element-icon';

const UMBRELLA_ICONS: readonly string[] = Object.values(MapUmbrellaIcon);
const MIXED_SPOT_ICONS: readonly string[] = Object.values(MapMixedSpotIcon);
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
export interface SpotBooking {
  spotId: string;
  idReservation: string | null;
  idLine: string | null;
  /** On the left of the number, the note icon. */
  hasNote: boolean;
  /** On the right of the number, for a half-day booking: M or P in Italian. */
  dayPartLetter: string | null;
  customerName: string | null;
  /** First and last day of the spot, as the language chosen writes them: `06/12` in Italian. */
  startDate: string | null;
  endDate: string | null;
  /** The booking arrives on the day shown: its first day in a thin frame. */
  isArrival: boolean;
  /** The booking leaves on the day shown: its last day in a thin frame. */
  isDeparture: boolean;
  /** It leaves without having paid everything: that last day red and blinking. */
  isUnpaidDeparture: boolean;
  /** At the bottom on the left, for a booking made with an agreement: Hotel in Italian. */
  agreementBadge: string | null;
  /** Without check-in, a red dot at the bottom on the right. */
  isCheckedIn: boolean;
  /** The bar on top of the box: green paid, yellow paid in part, red to pay. */
  paymentStatus: PaymentStatus | null;
  /** The bar on the left: light blue daily, purple seasonal; online its lower half orange. */
  isSeasonal: boolean;
  isOnline: boolean;
}

/** A booked spot clicked on the map: its booking, with the icon of the spot. */
export interface ChosenSpotBooking extends SpotBooking {
  icon: string;
}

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

@Component({
  selector: 'app-configuration-grid',
  imports: [ActionMenu, NgTemplateOutlet],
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
  /**
   * The look of Mappa: bigger cells and icons, without the lines of the grid. Spots show the hand
   * under the mouse even when `disabled`; beach elements and empty cells do not.
   */
  readonly isBookingMap = input(false);
  /** Spots neither booked nor beach elements open this menu on a click (Mappa), even when `disabled`. */
  readonly spotMenu = input<readonly DropdownMenuItem[]>([]);
  /** Icons of `spotMenu` as image paths, one per item. */
  readonly spotMenuIcons = input<readonly string[]>([]);
  /** Booked spots open this menu on a click, besides `bookingChosen` (Mappa), even when `disabled`. */
  readonly bookedSpotMenu = input<readonly DropdownMenuItem[]>([]);
  /** Icons of `bookedSpotMenu` as image paths, one per item. */
  readonly bookedSpotMenuIcons = input<readonly string[]>([]);
  /** Umbrellas, also in areas, shown as the slot where they stand, neither free nor occupied. */
  readonly showsUmbrellaSlots = input(false);
  readonly disabled = input(false);
  /** Only spots are chosen, more together; beach elements, which are not booked, stay off. */
  readonly choosesSpots = input(false);
  /** Row by row from the top left. */
  readonly selectedCells = model<readonly number[]>([]);
  /** A spot of `spotMenu` was clicked (Mappa), even when `disabled`. */
  readonly freeSpotChosen = output<void>();
  /** A booked spot was clicked (Mappa), even when `disabled`. */
  readonly bookingChosen = output<ChosenSpotBooking>();
  /** An item of `bookedSpotMenu` was chosen (its value), on the spot of the last `bookingChosen`. */
  readonly bookedSpotActionChosen = output<string>();

  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly PaymentStatus = PaymentStatus;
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
    const bookings = new Map(this.bookings().map((booking) => [booking.spotId, booking]));
    const showsUmbrellaSlots = this.showsUmbrellaSlots();
    const corners = new Map<
      number,
      {
        icon: string;
        label: string | null;
        isArea: boolean;
        isElement: boolean;
        isSurface: boolean;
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
      const booking = (!element && !isSpotArea && id !== null && bookings.get(id)) || null;
      const isUmbrellaSlot =
        showsUmbrellaSlots && spotType !== null && UMBRELLAS.includes(spotType);
      const icon =
        (element && beachElementIconOf(element, this.origin)) ||
        (isUmbrellaSlot ? UMBRELLA_SLOT_ICON : iconOf(spotType, icons));
      corners.set((row - 1) * columns + column - 1, {
        icon,
        label,
        isArea: isSpotArea,
        isElement: beachElementId !== null,
        isSurface: element !== undefined && isBeachElementSurface(element),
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
    if (this.spotCells().corners.get(cell)?.isElement) {
      return;
    }
    const cells = this.selectedCells();
    this.selectedCells.set(
      cells.includes(cell) ? cells.filter((chosen) => chosen !== cell) : [...cells, cell],
    );
  }
}
