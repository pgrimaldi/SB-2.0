import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { firstFieldProblemOf } from '../../../../../behaviours/validation/api-field-errors';
import { RepeatBlock } from '../../../../../entities/bookings/repeat-block';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
import { MAX_RESERVATION_SPOTS } from '../../../../../entities/bookings/save-reservation-request';
import { DayPart } from '../../../../../entities/enums/day-part';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { eachDayOf, reservationFormatsOf } from '../reservation-formats';

/** From Monday to Sunday, any week: only their names are read. */
const WEEK = eachDayOf('2024-01-01', '2024-01-07');

/** 1 is Monday, 7 Sunday, as the backend counts them. */
function weekdayOf(day: string): number {
  return new Date(day).getUTCDay() || 7;
}

/**
 * "Prenotazione ripetuta": the days of the week on which to book a spot again, between its Dal and
 * Al. The spot becomes one for each period in the form of the page, and only Salva books them. The
 * days already occupied are shown first, then left out.
 */
@Component({
  selector: 'app-reservation-repeat-popup',
  imports: [Button, Checkbox, TranslatePipe],
  templateUrl: './reservation-repeat-popup.html',
  styleUrl: './reservation-repeat-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationRepeatPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  readonly spot = input.required<ReservationSpotDraft>();
  readonly dayPart = input.required<DayPart | null>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly repeatIcon = '/assets/images/UserManagement_ActionRepeat.svg';
  protected readonly createIcon = ['/assets/images/Configuration_ArrowRight.svg'] as const;
  protected readonly maxSpots = MAX_RESERVATION_SPOTS;

  protected readonly isLoading = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  private readonly chosenWeekdays = signal<readonly number[]>([]);
  private readonly stayWeekdays = computed(() => {
    const { from, to } = this.spot();
    return new Set(from && to ? eachDayOf(from, to).map(weekdayOf) : []);
  });
  protected readonly weekdays = computed(() => {
    const name = new Intl.DateTimeFormat(this.dateLanguage.locale(), {
      weekday: 'narrow',
      timeZone: 'UTC',
    });
    return WEEK.map((day) => ({
      number: weekdayOf(day),
      name: name.format(new Date(day)),
      isInStay: this.stayWeekdays().has(weekdayOf(day)),
      isChosen: this.chosenWeekdays().includes(weekdayOf(day)),
    }));
  });
  /** The answer for the days of the week chosen, until they change. */
  private readonly blocks = signal<readonly RepeatBlock[] | null>(null);
  private readonly plan = computed(() => {
    const busyDays: string[] = [];
    const periods: { from: string; to: string }[] = [];
    for (const block of this.blocks() ?? []) {
      let isNewPeriod = true;
      for (const day of eachDayOf(block.from, block.to)) {
        if (block.busyDays.includes(day)) {
          busyDays.push(day);
          isNewPeriod = true;
        } else if (isNewPeriod) {
          periods.push({ from: day, to: day });
          isNewPeriod = false;
        } else {
          periods[periods.length - 1].to = day;
        }
      }
    }
    return { busyDays, periods };
  });
  protected readonly busyDays = computed(() => {
    const { day } = reservationFormatsOf(this.dateLanguage.locale());
    return this.plan().busyDays.map(day).join(', ');
  });
  protected readonly isAllBusy = computed(
    () => this.blocks() !== null && !this.plan().periods.length,
  );
  /** How many spots the booking would have. */
  protected readonly spotCount = computed(() => {
    const spots = this.booking.draft().spots.filter(({ isRemoved }) => !isRemoved);
    return spots.length - 1 + this.plan().periods.length;
  });
  protected readonly isCreateDisabled = computed(
    () =>
      this.isLoading() ||
      !this.chosenWeekdays().length ||
      this.isAllBusy() ||
      this.spotCount() > MAX_RESERVATION_SPOTS,
  );
  private planning?: Subscription;

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => this.chooseWeekdays([]));
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && this.chosenWeekdays().length > 0;
  }

  protected toggleWeekday(weekday: number, isChosen: boolean): void {
    const others = this.chosenWeekdays().filter((chosen) => chosen !== weekday);
    this.chooseWeekdays(isChosen ? [...others, weekday].sort() : others);
  }

  protected create(): void {
    if (this.isCreateDisabled()) {
      return;
    }
    if (this.blocks() !== null) {
      this.repeat();
      return;
    }
    const { spotId, from, to } = this.spot();
    this.error.set(null);
    this.isLoading.set(true);
    this.planning = this.reservations
      .repeatPlan({
        spotId,
        from,
        to,
        weekdays: [...this.chosenWeekdays()],
        dayPart: this.dayPart(),
        excludeReservationId: this.booking.idReservation(),
      })
      .subscribe({
        next: (blocks) => {
          this.isLoading.set(false);
          this.blocks.set(blocks);
          if (!this.plan().busyDays.length && !this.isCreateDisabled()) {
            this.repeat();
          }
        },
        error: (error: unknown) => {
          this.isLoading.set(false);
          this.error.set(firstFieldProblemOf(toApiProblem(error)));
        },
      });
  }

  protected override closeRequested(): void {
    if (!this.isLoading()) {
      void this.leave();
    }
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(46rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__repeat__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }

  private chooseWeekdays(weekdays: readonly number[]): void {
    this.chosenWeekdays.set(weekdays);
    this.blocks.set(null);
    this.error.set(null);
  }

  private repeat(): void {
    const { periods } = this.plan();
    this.close();
    this.blocks.set(null);
    this.booking.repeatSpot(this.spot(), periods);
  }

  private async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.planning?.unsubscribe();
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
