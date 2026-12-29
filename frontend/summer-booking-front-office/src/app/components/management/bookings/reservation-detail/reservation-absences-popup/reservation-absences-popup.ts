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
import { DateAdapter } from '@angular/material/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReleasedDay } from '../../../../../entities/bookings/released-day';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReleaseKind } from '../../../../../entities/enums/release-kind';
import { ResaleOfferState } from '../../../../../entities/enums/resale-offer-state';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { RowOrStack } from '../../../../shared/layout/row-or-stack/row-or-stack';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import {
  FilledDateField,
  FilledDateFieldPeriod,
} from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { reservationFormatsOf } from '../reservation-formats';

const KINDS = [ReleaseKind.Sharing, ReleaseKind.Absence] as const;

/**
 * "Aggiungi assenze programmate": the days when the customer leaves a spot free, chosen one at a time
 * from today on and confirmed together. Under them the days already given away, as Sharing or as
 * absences: the bin gives a day back, once confirmed, unless another customer has taken it.
 */
@Component({
  selector: 'app-reservation-absences-popup',
  imports: [Button, ConfirmPopup, FilledDateField, IconButton, RowOrStack, TranslatePipe],
  templateUrl: './reservation-absences-popup.html',
  styleUrl: './reservation-absences-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationAbsencesPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  /** The spot as saved; that of a new booking has the days of the form. */
  readonly line = input.required<ReservationDetailLine>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;
  protected readonly recalculateIcon = ['/assets/images/ReservationDetail_EuroWhite.svg'] as const;
  protected readonly keepPriceIcon = ['/assets/images/ReservationDetail_EuroOffWhite.svg'] as const;

  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  /** A new booking has no id to add the absences to. */
  protected readonly isSaveFirstShown = signal(false);
  protected readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  /** The day in the field, the last one chosen. */
  protected readonly day = signal<string | null>(null);
  private readonly chosenDays = signal<readonly string[]>([]);
  /** The days with nothing left to give: given away already, or freed by the check-out. */
  private readonly goneDates = computed(() => {
    const { releasedDays, freedDates } = this.line();
    return [...releasedDays.flatMap(({ date }) => date ?? []), ...freedDates];
  });
  /** Without the days gone in the meantime. */
  protected readonly days = computed(() =>
    this.chosenDays().filter((day) => !this.goneDates().includes(day)),
  );
  protected readonly firstDay = computed(() => {
    const { from } = this.line();
    const today = utcDayStart(this.dateAdapter.today());
    return from !== null && from > today ? from : today;
  });
  protected readonly takenDays = computed<readonly FilledDateFieldPeriod[]>(() =>
    [...this.goneDates(), ...this.chosenDays()].map((day) => ({ startsOn: day, endsOn: day })),
  );
  protected readonly releasedGroups = computed(() =>
    KINDS.map((kind) => ({
      kind,
      days: this.line()
        .releasedDays.filter((day) => day.kind === kind)
        .map((day) => ({
          day,
          isTaken: day.state === ResaleOfferState.Reassigned,
          dayPart: day.dayPart === this.line().dayPart ? null : day.dayPart,
        })),
    })).filter(({ days }) => days.length > 0),
  );
  /** The button pressed, for its spinner. */
  protected readonly recalculates = signal<boolean | null>(null);
  protected readonly isConfirmDisabled = computed(() => !this.days().length || this.isLoading());
  protected readonly isWithdrawAsked = signal(false);
  protected readonly dayToWithdraw = signal<ReleasedDay | null>(null);
  private readonly withdrawError = signal<ApiProblem | null>(null);
  protected readonly withdrawErrorMessage = this.errorText.message(this.withdrawError);

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.error.set(null);
          this.isSaveFirstShown.set(false);
          this.day.set(null);
          this.chosenDays.set([]);
        });
      }
    });
    effect(() => {
      if (!this.isLoading()) {
        this.recalculates.set(null);
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && this.days().length > 0;
  }

  protected addDay(day: string | null): void {
    this.day.set(day);
    if (day !== null) {
      this.chosenDays.update((days) => [...new Set([...days, day])].sort());
    }
  }

  protected removeDay(removed: string): void {
    this.chosenDays.update((days) => days.filter((day) => day !== removed));
    if (this.day() === removed) {
      this.day.set(null);
    }
  }

  protected confirm(recalculatePrice: boolean): void {
    if (this.isConfirmDisabled()) {
      return;
    }
    this.recalculates.set(recalculatePrice);
    this.error.set(null);
    const isSaved = this.line().id !== null;
    this.isSaveFirstShown.set(!isSaved);
    if (!isSaved) {
      return;
    }
    this.booking.run(
      (idReservation) =>
        this.reservations.releaseDays(idReservation, {
          kind: ReleaseKind.Absence,
          lineId: this.line().id,
          dates: this.days(),
          recalculatePrice,
        }),
      () => this.close(),
      (problem) => this.error.set(problem),
    );
  }

  protected askWithdraw(day: ReleasedDay): void {
    this.error.set(null);
    this.withdrawError.set(null);
    this.dayToWithdraw.set(day);
    this.isWithdrawAsked.set(true);
  }

  protected withdraw(): void {
    const idOffer = this.dayToWithdraw()?.offerId;
    if (!idOffer) {
      return;
    }
    this.booking.run(
      (idReservation) => this.reservations.withdrawReleasedDays(idReservation, [idOffer]),
      () => this.isWithdrawAsked.set(false),
      (problem) => this.withdrawError.set(problem),
    );
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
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
      panelClass: 'reservation__absences__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
