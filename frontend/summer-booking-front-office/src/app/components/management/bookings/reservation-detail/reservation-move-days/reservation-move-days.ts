import { HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom, from as fromPromise } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { firstFieldProblemOf } from '../../../../../behaviours/validation/api-field-errors';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { MAX_RESERVATION_SPOTS } from '../../../../../entities/bookings/save-reservation-request';
import { ReservationMoveChoice } from '../../../../../entities/enums/reservation-move-choice';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { DayCalendar } from '../../../../shared/ui/datepickers/day-calendar/day-calendar';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FailurePopup } from '../../../../shared/ui/dialogs/failure-popup/failure-popup';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import {
  DayPeriod,
  busySpotsOf,
  eachDayOf,
  periodText,
  periodsOf,
  reservationFormatsOf,
} from '../reservation-formats';

const FAILURE_LINE = 'management.bookings.reservation_detail.move_popup.failure.line';

interface MoveFailure extends DayPeriod {
  problem: ApiProblem;
}

/** The booking after the last move that went through; `null` when none did. */
interface MoveOutcome {
  reservation: Reservation | null;
  failures: MoveFailure[];
}

/**
 * Which days of a spot go to the one chosen on the map: all, those from today or from tomorrow to the
 * last, or some chosen on a calendar. Each period of days in a row is moved, and saved, by a call of
 * its own: when some fail the others are moved all the same, and a popup says which are not and why.
 */
@Component({
  selector: 'app-reservation-move-days',
  imports: [
    Button,
    CenteredMessagePopup,
    ConfirmPopup,
    DayCalendar,
    FailurePopup,
    IconButton,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-move-days.html',
  styleUrl: './reservation-move-days.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationMoveDays implements UnsavedChanges, OnDestroy {
  readonly line = input.required<ReservationDetailLine>();
  readonly toSpotId = input.required<string>();
  /** The days of the line on which the chosen spot is taken. */
  readonly busyDays = input.required<ReadonlySet<string>>();
  readonly closeRequest = output<void>();
  /** All the chosen days are on the other spot. */
  readonly moved = output<void>();
  /** The first of the days still on their spot after a move that did not take them all. */
  readonly notMoved = output<string>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly calendarIcons = [
    '/assets/images/GeneralIcon_Previous.svg',
    '/assets/images/GeneralIcon_Next.svg',
  ] as const;
  protected readonly failureIcons = ['', '/assets/images/GeneralIcon_CloseRed.svg'] as const;
  protected readonly maxSpots = MAX_RESERVATION_SPOTS;

  protected readonly isLoading = this.booking.isActing;
  /** The changes of the page not saved yet do not fit the spots as they are after the move. */
  protected readonly losesChanges = this.booking.hasUnsavedChanges;
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  private readonly stayDays = computed(() => {
    const { from, to } = this.line();
    return from && to ? eachDayOf(from, to) : [];
  });
  protected readonly choices = computed(() => {
    const today = this.dateAdapter.today();
    const days = this.stayDays();
    const { day } = this.formats();
    const whole = periodsOf(days).at(0);
    return [
      {
        value: ReservationMoveChoice.Whole,
        text: whole ? periodText(whole, day) : '',
        days,
      },
      ...[
        { value: ReservationMoveChoice.Today, first: utcDayStart(today) },
        {
          value: ReservationMoveChoice.Tomorrow,
          first: utcDayStart(this.dateAdapter.addCalendarDays(today, 1)),
        },
      ].map(({ value, first }) => ({
        value,
        text: day(first),
        days: days.includes(first) ? days.filter((stayDay) => stayDay >= first) : [],
      })),
    ].map((choice) => ({
      ...choice,
      isOff: !choice.days.length || choice.days.some((stayDay) => this.busyDays().has(stayDay)),
    }));
  });
  /** The choice to confirm before its days are moved. */
  protected readonly asked = signal<{
    choice: ReservationMoveChoice;
    days: readonly string[];
  } | null>(null);
  /** The choice that is moving its days, for its spinner. */
  protected readonly movingChoice = signal<ReservationMoveChoice | null>(null);

  protected readonly MoveChoice = ReservationMoveChoice;
  readonly isCustom = signal(false);
  protected readonly busyDates = computed(() => [...this.busyDays()]);
  private readonly pickedDays = signal<readonly string[]>([]);
  /** Without those taken on the spot chosen after them. */
  protected readonly chosenDays = computed(() =>
    this.pickedDays().filter((day) => !this.busyDays().has(day)),
  );
  /** How many spots the booking would have: each period, moved or left, is one. */
  protected readonly spotCount = computed(() => {
    const chosen = this.chosenDays();
    const left = this.stayDays().filter((day) => !chosen.includes(day));
    const spots = this.booking.reservation()?.lines.length ?? 0;
    return spots - 1 + periodsOf(chosen).length + periodsOf(left).length;
  });
  protected readonly isConfirmDisabled = computed(
    () => this.isLoading() || !this.chosenDays().length || this.spotCount() > MAX_RESERVATION_SPOTS,
  );

  private readonly outcome = signal<MoveOutcome>({ reservation: null, failures: [] });
  protected readonly isMovedShown = signal(false);
  protected readonly isFailureShown = signal(false);
  protected readonly isPartlyMoved = computed(() => this.outcome().reservation !== null);
  protected readonly failureLines = computed(() => {
    const formats = this.formats();
    return this.outcome().failures.map(({ problem, ...period }) => {
      const spots = busySpotsOf(problem.conflicts ?? [], formats);
      return this.translateService.instant(FAILURE_LINE, {
        days: periodText(period, formats.day),
        reason: [
          this.errorText.instant(problem.code, problem.args),
          ...spots.map(({ label, days }) => `${label}: ${days}`),
        ].join(' '),
      }) as string;
    });
  });

  constructor() {
    this.unsaved.watch(this);
  }

  hasUnsavedChanges(): boolean {
    return !this.isMovedShown() && this.chosenDays().length > 0;
  }

  protected chooseDays(days: readonly string[]): void {
    this.pickedDays.set(days);
  }

  protected back(): void {
    this.pickedDays.set([]);
    this.isCustom.set(false);
  }

  protected confirm(): void {
    if (!this.isConfirmDisabled()) {
      this.asked.set({ choice: ReservationMoveChoice.Custom, days: this.chosenDays() });
    }
  }

  /** Nothing is moved, and the spot is to choose again. */
  protected cancel(): void {
    this.asked.set(null);
    this.back();
    this.closeRequest.emit();
  }

  protected move(): void {
    const asked = this.asked();
    if (!asked) {
      return;
    }
    this.asked.set(null);
    this.movingChoice.set(asked.choice);
    this.booking.send(
      (idReservation) => fromPromise(this.movePeriods(idReservation, periodsOf(asked.days))),
      (outcome) => {
        this.outcome.set(outcome);
        const isMoved = outcome.reservation !== null && !outcome.failures.length;
        (isMoved ? this.isMovedShown : this.isFailureShown).set(true);
      },
      () => this.booking.reload(),
    );
  }

  /** The map closes on the booking as it is after the move. */
  protected closeMoved(): void {
    const { reservation } = this.outcome();
    this.isMovedShown.set(false);
    this.moved.emit();
    if (reservation) {
      this.booking.show(reservation);
    }
  }

  /**
   * The map stays open on the days still to move. The booking is read again as the backend has it,
   * after an error that says it has changed too.
   */
  protected closeFailure(): void {
    const { reservation, failures } = this.outcome();
    this.isFailureShown.set(false);
    this.notMoved.emit(failures[0].from);
    if (
      reservation ||
      failures.some(
        ({ problem: { status, code } }) =>
          status === HttpStatusCode.NotFound ||
          status === HttpStatusCode.Conflict ||
          code === ApiErrorCode.BookingMoveOutsideLine,
      )
    ) {
      this.booking.reload();
    }
  }

  /** Leaving the page does not stop it half way: a promise goes on to the last period. */
  private async movePeriods(
    idReservation: string,
    periods: readonly DayPeriod[],
  ): Promise<MoveOutcome> {
    const { id, spotId } = this.line();
    const toSpotId = this.toSpotId();
    const failures: MoveFailure[] = [];
    let reservation: Reservation | null = null;
    for (const { from, to } of periods) {
      // A move makes new lines of the days left on the old spot.
      const line: Pick<ReservationDetailLine, 'id'> | undefined = reservation
        ? reservation.lines.find(
            (left) =>
              left.spotId === spotId &&
              !!left.from &&
              left.from <= from &&
              !!left.to &&
              to <= left.to,
          )
        : { id };
      try {
        reservation = await firstValueFrom(
          this.reservations.moveReservation(idReservation, {
            lineId: line?.id ?? null,
            toSpotId,
            from,
            to,
          }),
        );
      } catch (error: unknown) {
        failures.push({ from, to, problem: firstFieldProblemOf(toApiProblem(error)) });
      }
    }
    return { reservation, failures };
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
  }
}
