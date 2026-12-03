import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { utcDayStart } from '../../behaviours/dates/date-periods';
import { DateLanguageBehaviour } from '../../behaviours/i18n/date-language.behaviour';
import { ManagementFiltersBehaviour } from '../../behaviours/management/management-filters.behaviour';
import {
  BOOKING_PANEL_MIN_WIDTH_REM,
  BOOKING_PANEL_WIDTH_PERCENT,
  BookingPanel,
} from '../../components/management/beachmap/booking-panel/booking-panel';
import {
  ChosenSpotBooking,
  ConfigurationGrid,
  SpotBooking,
} from '../../components/management/configuration/configuration-grid/configuration-grid';
import {
  mapBackgroundImageOf,
  mapBackgroundNameOf,
} from '../../components/management/configuration/map-background';
import { ReadErrorPopup } from '../../components/management/read-error-popup/read-error-popup';
import { DATA_RELOAD } from '../../components/shared/ui/data/data-reload';
import { DayBar } from '../../components/shared/ui/datepickers/day-bar/day-bar';
import { DropdownMenuItem } from '../../components/shared/ui/menus/dropdown-menu/dropdown-menu';
import { Spinner } from '../../components/shared/ui/spinners/spinner/spinner';
import { MapDay } from '../../entities/beachmap/map-day';
import { MapOccupant } from '../../entities/beachmap/map-occupant';
import { BookingDayType } from '../../entities/enums/booking-day-type';
import { DayPart } from '../../entities/enums/day-part';
import { MapOccupantKind } from '../../entities/enums/map-occupant-kind';
import { SpotMenuAction } from '../../entities/enums/spot-menu-action';
import { MapBeachElement } from '../../entities/configuration/map-beach-element';
import { MapSpot } from '../../entities/configuration/map-spot';
import { ApiProblem } from '../../entities/errors/api-problem';
import { MapSettings } from '../../entities/settings/map-configuration/map-settings';
import { BookingMapService } from '../../services/api/booking/booking-map.service';
import { MapService } from '../../services/api/catalog/map.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';

const DAY_PARTS: Readonly<Record<BookingDayType, DayPart>> = {
  [BookingDayType.FullDay]: DayPart.FullDay,
  [BookingDayType.Morning]: DayPart.Morning,
  [BookingDayType.Afternoon]: DayPart.Afternoon,
};
const SPOT_MENU_ACTIONS = Object.values(SpotMenuAction);
const SPOT_MENU_ICONS: Readonly<Record<SpotMenuAction, string>> = {
  [SpotMenuAction.NewBooking]: '/assets/images/Beachmap_Add.svg',
  [SpotMenuAction.BookNow]: '/assets/images/Beachmap_Add.svg',
  [SpotMenuAction.Hold]: '/assets/images/Beachmap_Add.svg',
  [SpotMenuAction.History]: '/assets/images/Beachmap_History.svg',
  [SpotMenuAction.Miniplanner]: '/assets/images/GeneralIcon_Calendar.svg',
};
/** Day and month, as `06/12` in Italian. */
const BOOKING_DAY: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
};

/** Translation group `management.beachmap.spot_menu`. */
type SpotMenuTexts = Readonly<Record<SpotMenuAction, string>>;

@Component({
  selector: 'app-beachmap',
  imports: [BookingPanel, ConfigurationGrid, DayBar, ReadErrorPopup, Spinner, TranslatePipe],
  templateUrl: './beachmap.html',
  styleUrl: './beachmap.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Beachmap {
  private readonly auth = inject(AuthBehaviour);
  private readonly mapService = inject(MapService);
  private readonly bookingMapService = inject(BookingMapService);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly filters = inject(ManagementFiltersBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly dayBarIcons = [
    '/assets/images/GeneralIcon_Calendar.svg',
    '/assets/images/GeneralIcon_ArrowLeft.svg',
    '/assets/images/GeneralIcon_ArrowRight.svg',
  ] as const;
  protected readonly settings = signal<MapSettings | null>(null);
  protected readonly spots = signal<readonly MapSpot[]>([]);
  protected readonly beachElements = signal<readonly MapBeachElement[]>([]);
  /** The day shown, today at first, and the month of the day bar: January to December of this year. */
  protected readonly shownDay = signal(this.dateAdapter.today());
  protected readonly shownMonth = signal(this.shownDay());
  protected readonly firstMonth = this.dateAdapter.createDate(
    this.dateAdapter.getYear(this.shownDay()),
    0,
    1,
  );
  protected readonly lastMonth = this.dateAdapter.createDate(
    this.dateAdapter.getYear(this.shownDay()),
    11,
    1,
  );
  /** The bookings and holds of the day shown. */
  protected readonly day = signal<MapDay | null>(null);
  /**
   * The bookings of the part of the day chosen in the header: the full day shows them all, with
   * the morning one where a spot has two halves; holds leave the spot free.
   */
  protected readonly bookings = computed(() => {
    const shown = DAY_PARTS[this.filters.period()];
    const isFullDay = shown === DayPart.FullDay;
    const bySpot = new Map<string, MapOccupant>();
    for (const occupant of this.day()?.occupants ?? []) {
      const { spotId, dayPart, kind } = occupant;
      if (
        spotId !== null &&
        kind === MapOccupantKind.Reservation &&
        (isFullDay || dayPart === DayPart.FullDay || dayPart === shown) &&
        (!bySpot.has(spotId) || dayPart === DayPart.Morning)
      ) {
        bySpot.set(spotId, occupant);
      }
    }
    const format = new Intl.DateTimeFormat(this.dateLanguage.locale(), BOOKING_DAY);
    return [...bySpot].map(
      ([
        spotId,
        { dayPart, reservationId, lineId, customerName, from, to, paymentStatus },
      ]): SpotBooking => ({
        spotId,
        idReservation: reservationId,
        idLine: lineId,
        customerName,
        dates:
          from && to ? `${format.format(new Date(from))} - ${format.format(new Date(to))}` : null,
        paymentStatus,
        isHalfDay: isFullDay && dayPart !== DayPart.FullDay,
      }),
    );
  });
  private readonly spotMenuTexts = toSignal(
    this.translateService.stream('management.beachmap.spot_menu') as Observable<SpotMenuTexts>,
  );
  protected readonly spotMenu = computed(() => {
    const texts = this.spotMenuTexts();
    return SPOT_MENU_ACTIONS.map((action): DropdownMenuItem => ({
      value: action,
      label: texts?.[action] ?? '',
    }));
  });
  protected readonly spotMenuIcons = SPOT_MENU_ACTIONS.map((action) => SPOT_MENU_ICONS[action]);
  /** The booked spot clicked last: the panel beside the map shows its booking. */
  protected readonly chosenBooking = signal<ChosenSpotBooking | null>(null);
  protected readonly isPanelOpen = signal(false);
  protected readonly panelWidth = `max(${BOOKING_PANEL_WIDTH_PERCENT}vw, ${BOOKING_PANEL_MIN_WIDTH_REM}rem)`;
  private readonly isReadingLayout = signal(false);
  protected readonly isReadingDay = signal(false);
  protected readonly isReading = computed(() => this.isReadingLayout() || this.isReadingDay());
  protected readonly readError = signal<ApiProblem | null>(null);
  /** Riprova reads again only what failed: the map, the day or both. */
  private readonly layoutAttempt = signal(0);
  private readonly dayAttempt = signal(0);
  private hasLayoutFailed = false;
  private hasDayFailed = false;

  /** The frontend's backgrounds have the sea at the top: the grid never goes over it. */
  protected readonly hasSea = computed(
    () => mapBackgroundNameOf(this.settings()?.background) !== null,
  );

  protected readonly backgroundImage = computed(() =>
    mapBackgroundImageOf(this.settings()?.background, this.origin),
  );

  constructor() {
    effect((onCleanup) => {
      this.dataReload?.();
      this.layoutAttempt();
      if (!this.auth.user()) {
        return;
      }
      const subscription = untracked(() => {
        this.isReadingLayout.set(true);
        this.hasLayoutFailed = false;
        return this.mapService.layout().subscribe({
          next: ({ settings, spots, beachElements }) => {
            this.settings.set(settings);
            this.spots.set(spots);
            this.beachElements.set(beachElements);
            this.isReadingLayout.set(false);
          },
          error: (error: unknown) => {
            this.hasLayoutFailed = true;
            this.readError.set(toApiProblem(error));
            this.isReadingLayout.set(false);
          },
        });
      });
      onCleanup(() => subscription.unsubscribe());
    });
    effect((onCleanup) => {
      this.dataReload?.();
      this.dayAttempt();
      const shownDay = this.shownDay();
      if (!this.auth.user()) {
        return;
      }
      const subscription = untracked(() => {
        this.isReadingDay.set(true);
        this.hasDayFailed = false;
        return this.bookingMapService.day(utcDayStart(shownDay)).subscribe({
          next: (day) => {
            this.day.set(day);
            this.isReadingDay.set(false);
          },
          error: (error: unknown) => {
            this.hasDayFailed = true;
            this.day.set(null);
            this.readError.set(toApiProblem(error));
            this.isReadingDay.set(false);
          },
        });
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected chooseBooking(booking: ChosenSpotBooking): void {
    this.chosenBooking.set(booking);
    this.isPanelOpen.set(true);
  }

  /** Another day: its bookings are read and the panel of the previous one closes. */
  protected showDay(day: Date): void {
    if (this.dateAdapter.sameDate(day, this.shownDay())) {
      return;
    }
    this.shownDay.set(day);
    this.isPanelOpen.set(false);
  }

  protected readAgain(): void {
    if (this.hasLayoutFailed) {
      this.layoutAttempt.update((attempt) => attempt + 1);
    }
    if (this.hasDayFailed) {
      this.dayAttempt.update((attempt) => attempt + 1);
    }
  }
}
