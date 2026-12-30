import { Directionality } from '@angular/cdk/bidi';
import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  OnDestroy,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HttpStatusCode } from '@angular/common/http';
import { Observable, Subscription } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../behaviours/auth/me.behaviour';
import { PermissionBehaviour } from '../../behaviours/auth/permission.behaviour';
import { utcDayStart } from '../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../behaviours/i18n/date-language.behaviour';
import { ManagementFiltersBehaviour } from '../../behaviours/management/management-filters.behaviour';
import {
  BOOKING_PANEL_MIN_WIDTH_REM,
  BOOKING_PANEL_WIDTH_PERCENT,
  BookingPanel,
} from '../../components/management/beachmap/booking-panel/booking-panel';
import {
  BOOKING_BOX_DAY,
  DayPartTexts,
} from '../../components/management/beachmap/booking-box/booking-box';
import {
  ChosenSpotBooking,
  ConfigurationGrid,
  SpotBooking,
} from '../../components/management/configuration/configuration-grid/configuration-grid';
import {
  mapBackgroundImageOf,
  mapBackgroundNameOf,
} from '../../components/management/configuration/map-background';
import { LegendPanel } from '../../components/management/beachmap/legend-panel/legend-panel';
import { ReadErrorPopup } from '../../components/management/read-error-popup/read-error-popup';
import {
  IconButton,
  IconButtonTooltipPosition,
} from '../../components/shared/ui/buttons/icon-button/icon-button';
import { DATA_RELOAD } from '../../components/shared/ui/data/data-reload';
import { DayBar } from '../../components/shared/ui/datepickers/day-bar/day-bar';
import { AlertPopup } from '../../components/shared/ui/dialogs/alert-popup/alert-popup';
import { SIDE_PANEL_POPUP } from '../../components/shared/ui/dialogs/side-panel-config';
import { ButtonMenuItem } from '../../components/shared/ui/menus/button-menu/button-menu';
import { Spinner } from '../../components/shared/ui/spinners/spinner/spinner';
import { Permission } from '../../entities/auth/permission';
import { MapDay } from '../../entities/beachmap/map-day';
import { MapOccupant } from '../../entities/beachmap/map-occupant';
import { BookingChannel } from '../../entities/enums/booking-channel';
import { BookingDayType } from '../../entities/enums/booking-day-type';
import { DayPart } from '../../entities/enums/day-part';
import { MapOccupantKind } from '../../entities/enums/map-occupant-kind';
import { PaymentStatus } from '../../entities/enums/payment-status';
import { ReleaseKind } from '../../entities/enums/release-kind';
import { ResaleOfferState } from '../../entities/enums/resale-offer-state';
import { BookedSpotMenuAction } from '../../entities/enums/booked-spot-menu-action';
import { ReservationDetailOrigin } from '../../entities/enums/reservation-detail-origin';
import { SpotMenuAction } from '../../entities/enums/spot-menu-action';
import { MapBeachElement } from '../../entities/configuration/map-beach-element';
import { MapSpot } from '../../entities/configuration/map-spot';
import { ApiProblem } from '../../entities/errors/api-problem';
import { MapSettings } from '../../entities/settings/map-configuration/map-settings';
import { BookingMapService } from '../../services/api/booking/booking-map.service';
import { ReservationsService } from '../../services/api/booking/reservations.service';
import {
  NEW_RESERVATION,
  RESERVATION_ORIGIN_STATE,
  RESERVATION_SPOT_STATE,
  reservationDetailUrl,
} from '../bookings/bookings-pages';
import { lineSpotOf } from '../../components/management/bookings/reservation-detail/chosen-spot';
import { Sector } from '../../entities/settings/rows-and-sectors/sector';
import { MapService } from '../../services/api/catalog/map.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';
import { NO_VALUE } from '../../components/shared/ui/texts/no-value';

const DAY_PARTS: Readonly<Record<BookingDayType, DayPart>> = {
  [BookingDayType.FullDay]: DayPart.FullDay,
  [BookingDayType.Morning]: DayPart.Morning,
  [BookingDayType.Afternoon]: DayPart.Afternoon,
};
/** The day under a free spot when it is not in the year of the day shown: `10/06/27` in Italian. */
const OTHER_YEAR_DAY: Intl.DateTimeFormatOptions = { ...BOOKING_BOX_DAY, year: '2-digit' };
/** Each Zoom avanti draws the map a quarter bigger than its size, up to four times. */
const MAP_ZOOM_STEP = 0.25;
const MAX_MAP_ZOOM_STEPS = 4;
const SPOT_MENU_ACTIONS = Object.values(SpotMenuAction);
const BOOKED_SPOT_MENU_ACTIONS = Object.values(BookedSpotMenuAction);
const SPOT_MENU_ICONS: Readonly<Record<SpotMenuAction, string>> = {
  [SpotMenuAction.NewBooking]: '/assets/images/Beachmap_Add.svg',
  [SpotMenuAction.BookNow]: '/assets/images/Beachmap_Add.svg',
  [SpotMenuAction.Hold]: '/assets/images/Beachmap_Add.svg',
  [SpotMenuAction.History]: '/assets/images/Beachmap_History.svg',
  [SpotMenuAction.Miniplanner]: '/assets/images/GeneralIcon_Calendar.svg',
};
const BOOKED_SPOT_MENU_ICONS: Readonly<Record<BookedSpotMenuAction, string>> = {
  [BookedSpotMenuAction.ShortInfo]: '/assets/images/GeneralIcon_Info.svg',
  [BookedSpotMenuAction.OpenBooking]: '/assets/images/Beachmap_History.svg',
  [BookedSpotMenuAction.AddScheduledAbsence]: '/assets/images/Beachmap_Add.svg',
  [BookedSpotMenuAction.Miniplanner]: '/assets/images/GeneralIcon_Calendar.svg',
  [BookedSpotMenuAction.History]: '/assets/images/Beachmap_History.svg',
};

/** Translation group `management.beachmap.spot_menu`. */
type SpotMenuTexts = Readonly<Record<SpotMenuAction, string>>;
/** Translation group `management.beachmap.booked_spot_menu`. */
type BookedSpotMenuTexts = Readonly<Record<BookedSpotMenuAction, string>>;

@Component({
  selector: 'app-beachmap',
  imports: [
    AlertPopup,
    BookingPanel,
    ConfigurationGrid,
    DayBar,
    IconButton,
    LegendPanel,
    ReadErrorPopup,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './beachmap.html',
  styleUrl: './beachmap.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Beachmap implements OnDestroy {
  private readonly auth = inject(AuthBehaviour);
  private readonly me = inject(MeBehaviour).me;
  private readonly mapService = inject(MapService);
  private readonly bookingMapService = inject(BookingMapService);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly filters = inject(ManagementFiltersBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly origin = inject(DOCUMENT).location.origin;
  private readonly panelPopupQuery = inject(DOCUMENT).defaultView?.matchMedia?.(SIDE_PANEL_POPUP);
  private readonly directionality = inject(Directionality);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');

  protected readonly IconButtonTooltipPosition = IconButtonTooltipPosition;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly dayBarIcons = [
    '/assets/images/GeneralIcon_Calendar.svg',
    '/assets/images/GeneralIcon_ArrowLeft.svg',
    '/assets/images/GeneralIcon_ArrowRight.svg',
  ] as const;
  /** "Visualizza barra delle date" of the account: shown until read, and when the user does not say. */
  protected readonly isDayBarShown = computed(() => this.me()?.dateBarShown !== false);
  protected readonly settings = signal<MapSettings | null>(null);
  protected readonly spots = signal<readonly MapSpot[]>([]);
  protected readonly beachElements = signal<readonly MapBeachElement[]>([]);
  private readonly sectors = signal<readonly Sector[]>([]);
  /**
   * The day shown, today at first and then kept by the management layout, and the month of the day
   * bar: January to December of this year.
   */
  protected readonly shownDay = this.filters.day.asReadonly();
  protected readonly shownMonth = signal(this.shownDay());
  protected readonly firstMonth = this.dateAdapter.createDate(
    this.dateAdapter.getYear(this.dateAdapter.today()),
    0,
    1,
  );
  protected readonly lastMonth = this.dateAdapter.createDate(
    this.dateAdapter.getYear(this.dateAdapter.today()),
    11,
    1,
  );
  /** The bookings and holds of the day shown. */
  protected readonly day = signal<MapDay | null>(null);
  private readonly dayPartTexts = toSignal(
    this.translateService.stream('management.beachmap.day_part') as Observable<DayPartTexts>,
  );
  private readonly agreementBadge = toSignal(
    this.translateService.stream('management.beachmap.agreement') as Observable<string>,
  );
  /**
   * The bookings of the part of the day chosen in the header: the full day shows them all, with
   * the morning one where a spot has two halves; holds leave the spot free. A booking is shared
   * when its part of the day shown is offered on Sharing and not resold yet. A booking is daily
   * when all its spots (`reservations`) are on one same day; without them, when its spot starts and
   * ends that day.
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
    const shared = (this.day()?.released ?? []).filter(
      ({ kind, state }) => kind === ReleaseKind.Sharing && state === ResaleOfferState.Available,
    );
    const format = new Intl.DateTimeFormat(this.dateLanguage.locale(), BOOKING_BOX_DAY);
    const dayPartTexts = this.dayPartTexts();
    const agreementBadge = this.agreementBadge() ?? null;
    const agreementLines = new Set(
      (this.day()?.reservations ?? []).flatMap(({ lines }) =>
        lines.filter(({ agreementPartnerId }) => agreementPartnerId !== null).map(({ id }) => id),
      ),
    );
    const oneDayBookings = new Map(
      (this.day()?.reservations ?? []).map(({ id, lines }) => {
        const days = new Set(lines.flatMap(({ from, to }) => [from, to]));
        return [id, days.size === 1 && !days.has(null)];
      }),
    );
    return [...bySpot].map(
      ([
        spotId,
        {
          reservationId,
          lineId,
          dayPart,
          customerName,
          from,
          to,
          paymentStatus,
          isSeasonal,
          channel,
          hasNote,
          isCheckedIn,
          isFirstDay,
          isLastDay,
        },
      ]): SpotBooking => ({
        spotId,
        idReservation: reservationId,
        idLine: lineId,
        hasNote,
        dayPartLetter:
          dayPart === null || dayPart === DayPart.FullDay
            ? null
            : (dayPartTexts?.[dayPart] ?? null),
        customerName: customerName ?? NO_VALUE,
        startDate: from === null ? null : format.format(new Date(from)),
        endDate: to === null ? null : format.format(new Date(to)),
        isArrival: isFirstDay,
        isDeparture: isLastDay,
        isUnpaidDeparture:
          isLastDay &&
          (paymentStatus === PaymentStatus.Unpaid || paymentStatus === PaymentStatus.Partial),
        paymentStatus,
        isDaily: !isSeasonal && (oneDayBookings.get(reservationId) ?? (isFirstDay && isLastDay)),
        isSeasonal,
        isOnline: channel === BookingChannel.Customer,
        agreementBadge: lineId !== null && agreementLines.has(lineId) ? agreementBadge : null,
        awaitsCheckIn: isFirstDay && !isCheckedIn,
        isAfternoon: dayPart === DayPart.Afternoon,
        isShared: shared.some(
          (released) =>
            released.spotId === spotId &&
            released.reservationId === reservationId &&
            (released.dayPart === DayPart.FullDay ||
              released.dayPart === (dayPart === DayPart.FullDay ? shown : dayPart)),
        ),
      }),
    );
  });
  /**
   * Under each free spot the first later day a booking takes it, unless the account hides it
   * ("Nascondi data in cui una postazione libera sarà occupata in futuro"): its year only when it
   * is not the year of the day shown.
   */
  protected readonly freeSpotDays = computed(() => {
    const day = this.day();
    if (!day?.date || this.me()?.futureOccupationDateHidden === true) {
      return new Map<string, string>();
    }
    const year = new Date(day.date).getUTCFullYear();
    const locale = this.dateLanguage.locale();
    const sameYear = new Intl.DateTimeFormat(locale, BOOKING_BOX_DAY);
    const otherYear = new Intl.DateTimeFormat(locale, OTHER_YEAR_DAY);
    return new Map(
      day.freeSpots.flatMap(({ spotId, nextOccupiedDate }): [string, string][] => {
        if (spotId === null || nextOccupiedDate === null) {
          return [];
        }
        const next = new Date(nextOccupiedDate);
        return [[spotId, (next.getUTCFullYear() === year ? sameYear : otherYear).format(next)]];
      }),
    );
  });
  private readonly spotMenuTexts = toSignal(
    this.translateService.stream('management.beachmap.spot_menu') as Observable<SpotMenuTexts>,
  );
  private readonly isWriteDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsWrite);
  /** The free spot clicked last. */
  private idFreeSpot: string | null = null;
  protected readonly spotMenu = computed(() => {
    const texts = this.spotMenuTexts();
    const isWriteDenied = this.isWriteDenied();
    return SPOT_MENU_ACTIONS.map((action): ButtonMenuItem => ({
      value: action,
      label: texts?.[action] ?? '',
      disabled: action === SpotMenuAction.NewBooking && isWriteDenied,
    }));
  });
  protected readonly spotMenuIcons = SPOT_MENU_ACTIONS.map((action) => SPOT_MENU_ICONS[action]);
  private readonly bookedSpotMenuTexts = toSignal(
    this.translateService.stream(
      'management.beachmap.booked_spot_menu',
    ) as Observable<BookedSpotMenuTexts>,
  );
  /**
   * Where the booking panel is a popup (phones, portrait screens) a click on a booked spot opens
   * only its menu, whose first item opens the panel: never two popups one over the other.
   */
  protected readonly isPanelPopup = signal(this.panelPopupQuery?.matches ?? false);
  private readonly bookedSpotMenuActions = computed(() =>
    this.isPanelPopup()
      ? BOOKED_SPOT_MENU_ACTIONS
      : BOOKED_SPOT_MENU_ACTIONS.filter((action) => action !== BookedSpotMenuAction.ShortInfo),
  );
  protected readonly bookedSpotMenu = computed(() => {
    const texts = this.bookedSpotMenuTexts();
    return this.bookedSpotMenuActions().map((action): ButtonMenuItem => ({
      value: action,
      label: texts?.[action] ?? '',
    }));
  });
  protected readonly bookedSpotMenuIcons = computed(() =>
    this.bookedSpotMenuActions().map((action) => BOOKED_SPOT_MENU_ICONS[action]),
  );
  /** The booked spot clicked last: the panel beside the map shows its booking. */
  protected readonly chosenBooking = signal<ChosenSpotBooking | null>(null);
  /**
   * Its booking as the read of the day gives it (`reservations`): the panel opens only with it, so
   * not while the backend does not give them.
   */
  protected readonly chosenReservation = computed(() => {
    const idReservation = this.chosenBooking()?.idReservation;
    return idReservation
      ? (this.day()?.reservations.find(({ id }) => id === idReservation) ?? null)
      : null;
  });
  /** Booked spots as their occupied icon in place of the box (the eye). */
  protected readonly areBookingsHidden = signal(false);
  /**
   * Times Zoom avanti was used from the size of the map, the farthest out: kept when the day changes,
   * back to the size when the page opens again.
   */
  private readonly zoomSteps = signal(0);
  protected readonly mapZoom = computed(() => 1 + this.zoomSteps() * MAP_ZOOM_STEP);
  protected readonly canZoomIn = computed(() => this.zoomSteps() < MAX_MAP_ZOOM_STEPS);
  protected readonly canZoomOut = computed(() => this.zoomSteps() > 0);
  protected readonly isPanelOpen = signal(false);
  private readonly isEntranceDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsCheckIn,
  );
  /** Spots (lines) whose entrance of today was reported from the panel. */
  private readonly enteredLines = signal<ReadonlySet<string>>(new Set());
  protected readonly isReportingEntrance = signal(false);
  private reportingEntrance?: Subscription;
  private readonly entranceError = signal<ApiProblem | null>(null);
  protected readonly entranceErrorMessage = this.errorText.message(this.entranceError);
  protected readonly isEntranceErrorShown = signal(false);
  /**
   * "Segnala ingresso" of the panel, with `bookings.checkin`: for the spot clicked when today is one of
   * its days and its entrance of today is not reported yet (known from the read of today, or reported
   * here).
   */
  protected readonly canReportEntrance = computed(() => {
    const idLine = this.chosenBooking()?.idLine ?? null;
    const line = this.chosenReservation()?.lines.find(({ id }) => id === idLine);
    if (idLine === null || !line?.from || !line.to || this.isEntranceDenied()) {
      return false;
    }
    const today = this.dateAdapter.today();
    const todayStart = utcDayStart(today);
    const isEnteredToday =
      this.enteredLines().has(idLine) ||
      (this.dateAdapter.sameDate(this.shownDay(), today) &&
        !!this.day()?.occupants.some(
          (occupant) => occupant.lineId === idLine && occupant.enteredToday,
        ));
    return line.from <= todayStart && todayStart <= line.to && !isEnteredToday;
  });
  /** The legend of the boxes, where the booking panel opens: one of the two at a time. */
  protected readonly isLegendOpen = signal(false);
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
    this.panelPopupQuery?.addEventListener('change', this.panelPopupChanged);
    effect((onCleanup) => {
      this.dataReload?.();
      this.filters.mapReload();
      this.layoutAttempt();
      if (!this.auth.user()) {
        return;
      }
      const subscription = untracked(() => {
        this.isReadingLayout.set(true);
        this.hasLayoutFailed = false;
        return this.mapService.layout().subscribe({
          next: ({ settings, spots, sectors, beachElements }) => {
            this.settings.set(settings);
            this.spots.set(spots);
            this.sectors.set(sectors);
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
      this.filters.mapReload();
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
    // Another day, from the day bar or from "Non oggi" of the header: the bar shows its month and
    // the panel of the previous day closes.
    effect(() => {
      const shownDay = this.shownDay();
      untracked(() => {
        this.shownMonth.set(shownDay);
        this.isPanelOpen.set(false);
      });
    });
    // The booking shown is no longer in the day read again, or that read failed: its panel closes.
    effect(() => {
      if (!this.chosenReservation()) {
        untracked(() => this.isPanelOpen.set(false));
      }
    });
  }

  /** A free spot: the panel of the booking clicked before closes. */
  protected chooseFreeSpot(idSpot: string | null): void {
    this.idFreeSpot = idSpot;
    this.isPanelOpen.set(false);
  }

  protected actOnFreeSpot(action: string): void {
    if (action === SpotMenuAction.NewBooking) {
      this.createReservation();
    }
  }

  protected chooseBooking(booking: ChosenSpotBooking): void {
    this.chosenBooking.set(booking);
    if (!this.isPanelPopup() && this.chosenReservation()) {
      this.openBookingPanel();
    }
  }

  protected actOnBookedSpot(action: string): void {
    if (action === BookedSpotMenuAction.ShortInfo && this.chosenReservation()) {
      this.openBookingPanel();
    } else if (action === BookedSpotMenuAction.OpenBooking) {
      this.openReservation(this.chosenBooking()?.idReservation ?? null);
    }
  }

  /** The page of a new booking, with the spot clicked in the day and the part of the day shown. */
  private createReservation(): void {
    const spot = this.spots().find(({ id }) => id === this.idFreeSpot);
    if (!spot?.id) {
      return;
    }
    const sectorName = this.sectors().find(({ id }) => id === spot.sectorId)?.name ?? null;
    const day = utcDayStart(this.shownDay());
    void this.router.navigate(reservationDetailUrl(NEW_RESERVATION), {
      state: {
        [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Beachmap,
        [RESERVATION_SPOT_STATE]: {
          ...lineSpotOf({ ...spot, sectorName, seats: null }),
          from: day,
          to: day,
          dayPart: DAY_PARTS[this.filters.period()],
        },
      },
    });
  }

  /** The page of the whole booking, which knows it was opened from the map. */
  protected openReservation(idReservation: string | null): void {
    if (idReservation) {
      void this.router.navigate(reservationDetailUrl(idReservation), {
        state: { [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Beachmap },
      });
    }
  }

  /**
   * "Segnala ingresso" on the spot clicked, for today. A spot gone from the booking, or a booking gone
   * or cancelled meanwhile, reads the day again.
   */
  protected reportEntrance(): void {
    const idReservation = this.chosenBooking()?.idReservation ?? null;
    const idLine = this.chosenBooking()?.idLine ?? null;
    if (idReservation === null || idLine === null || this.isReportingEntrance()) {
      return;
    }
    this.isReportingEntrance.set(true);
    this.reportingEntrance?.unsubscribe();
    this.reportingEntrance = this.reservations.reportEntrance(idReservation, idLine).subscribe({
      next: () => {
        this.enteredLines.update((lines) => new Set(lines).add(idLine));
        this.isReportingEntrance.set(false);
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        this.isReportingEntrance.set(false);
        this.entranceError.set(problem);
        this.isEntranceErrorShown.set(true);
        if (
          problem.status === HttpStatusCode.NotFound ||
          problem.status === HttpStatusCode.Conflict
        ) {
          this.dayAttempt.update((attempt) => attempt + 1);
        }
      },
    });
  }

  protected openLegend(): void {
    this.isPanelOpen.set(false);
    this.isLegendOpen.set(true);
  }

  private openBookingPanel(): void {
    this.isLegendOpen.set(false);
    this.isPanelOpen.set(true);
  }

  protected zoomIn(): void {
    this.zoomBy(1);
  }

  protected zoomOut(): void {
    this.zoomBy(-1);
  }

  /** The point in the middle of what is shown stays in the middle. */
  private zoomBy(steps: number): void {
    const viewport = this.viewport().nativeElement;
    // Right to left the scroll goes from 0 below 0.
    const towardsEnd = this.directionality.valueSignal() === 'rtl' ? -1 : 1;
    const middleX =
      (towardsEnd * viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
    const middleY = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
    this.zoomSteps.update((zoomSteps) =>
      Math.min(Math.max(zoomSteps + steps, 0), MAX_MAP_ZOOM_STEPS),
    );
    afterNextRender(
      {
        write: () => {
          viewport.scrollLeft =
            towardsEnd * (middleX * viewport.scrollWidth - viewport.clientWidth / 2);
          viewport.scrollTop = middleY * viewport.scrollHeight - viewport.clientHeight / 2;
        },
      },
      { injector: this.injector },
    );
  }

  /** Another day: its bookings are read. */
  protected showDay(day: Date): void {
    if (!this.dateAdapter.sameDate(day, this.shownDay())) {
      this.filters.day.set(day);
    }
  }

  protected readAgain(): void {
    if (this.hasLayoutFailed) {
      this.layoutAttempt.update((attempt) => attempt + 1);
    }
    if (this.hasDayFailed) {
      this.dayAttempt.update((attempt) => attempt + 1);
    }
  }

  private readonly panelPopupChanged = (event: MediaQueryListEvent): void => {
    this.isPanelPopup.set(event.matches);
  };

  ngOnDestroy(): void {
    this.reportingEntrance?.unsubscribe();
    this.panelPopupQuery?.removeEventListener('change', this.panelPopupChanged);
  }
}
