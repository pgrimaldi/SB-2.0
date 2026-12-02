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
import { TranslateService } from '@ngx-translate/core';
import { Observable, forkJoin } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { utcDayStart } from '../../behaviours/dates/date-periods';
import { DateLanguageBehaviour } from '../../behaviours/i18n/date-language.behaviour';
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
import { DropdownMenuItem } from '../../components/shared/ui/menus/dropdown-menu/dropdown-menu';
import { Spinner } from '../../components/shared/ui/spinners/spinner/spinner';
import { MapDay } from '../../entities/beachmap/map-day';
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

const AFTERNOON_FROM_HOUR = 14;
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

/** The morning until 13:59, then the afternoon, at the browser's time. */
function dayPartAt(time: Date): DayPart {
  return time.getHours() < AFTERNOON_FROM_HOUR ? DayPart.Morning : DayPart.Afternoon;
}

@Component({
  selector: 'app-beachmap',
  imports: [BookingPanel, ConfigurationGrid, ReadErrorPopup, Spinner],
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
  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly settings = signal<MapSettings | null>(null);
  protected readonly spots = signal<readonly MapSpot[]>([]);
  protected readonly beachElements = signal<readonly MapBeachElement[]>([]);
  /** The bookings and holds of the day shown, read together with the map. */
  protected readonly day = signal<MapDay | null>(null);
  private readonly dayPart = dayPartAt(new Date());
  /** The bookings of the half day shown and the full-day ones; holds leave the spot free. */
  protected readonly bookings = computed(() => {
    const format = new Intl.DateTimeFormat(this.dateLanguage.locale(), BOOKING_DAY);
    return (this.day()?.occupants ?? []).flatMap(
      ({
        spotId,
        dayPart,
        kind,
        reservationId,
        lineId,
        customerName,
        from,
        to,
        paymentStatus,
      }): SpotBooking[] =>
        spotId !== null &&
        kind === MapOccupantKind.Reservation &&
        (dayPart === DayPart.FullDay || dayPart === this.dayPart)
          ? [
              {
                spotId,
                idReservation: reservationId,
                idLine: lineId,
                customerName,
                dates:
                  from && to
                    ? `${format.format(new Date(from))} - ${format.format(new Date(to))}`
                    : null,
                paymentStatus,
              },
            ]
          : [],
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
  protected readonly isReading = signal(false);
  protected readonly readError = signal<ApiProblem | null>(null);
  private readonly readAttempt = signal(0);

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
      this.readAttempt();
      if (!this.auth.user()) {
        return;
      }
      const subscription = untracked(() => {
        this.isReading.set(true);
        this.readError.set(null);
        return forkJoin([
          this.mapService.layout(),
          this.bookingMapService.day(utcDayStart(new Date())),
        ]).subscribe({
          next: ([{ settings, spots, beachElements }, day]) => {
            this.settings.set(settings);
            this.spots.set(spots);
            this.beachElements.set(beachElements);
            this.day.set(day);
            this.isReading.set(false);
          },
          error: (error: unknown) => {
            this.readError.set(toApiProblem(error));
            this.isReading.set(false);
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

  protected readAgain(): void {
    this.readAttempt.update((attempt) => attempt + 1);
  }
}
