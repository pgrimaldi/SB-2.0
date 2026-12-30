import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormField, disabled, form } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { map, tap } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { SplitMode } from '../../../../../entities/enums/split-mode';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { TextPart, boldParts } from '../../../../shared/ui/texts/bold-text';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';
import { cardServicesAmountOf, cents, splitPartsOf, spotLabelOf } from './split-parts';

interface SplitDraft {
  mode: SplitMode;
  shares: { total: number | null; paid: number | null }[];
}

/**
 * "Dividi conto": a booking for each spot, this one left with the first; the changes not saved are
 * lost, as it says. In proportion the amounts are those the backend gives each spot; written by hand
 * they start from them and must add up to the total and to what is paid. Then it shows the bookings
 * this one became.
 */
@Component({
  selector: 'app-reservation-split-popup',
  imports: [Button, FilledNumberField, FormField, TranslatePipe],
  templateUrl: './reservation-split-popup.html',
  styleUrl: './reservation-split-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationSplitPopup extends BasePopup {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly SplitMode = SplitMode;
  protected readonly modes = [SplitMode.Proportional, SplitMode.Manual] as const;
  protected readonly canChangePrices = this.booking.canChangePrices;
  protected readonly hasUnsavedChanges = this.booking.hasUnsavedChanges;
  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  private readonly reservation = this.booking.reservation;
  /** The bookings after the split, this one first; none before it. */
  private readonly splitReservations = signal<readonly Reservation[]>([]);
  protected readonly parts = computed(() => {
    const reservation = this.reservation();
    return reservation ? splitPartsOf(reservation) : [];
  });
  protected readonly hasAmounts = computed(() => !!this.reservation()?.amounts);
  protected readonly hasPaid = computed(() => (this.reservation()?.amounts?.paid ?? 0) > 0);
  protected readonly rows = computed(() =>
    this.parts().map(({ spotId, label, total, paid }) => ({
      spotId,
      label,
      total: this.formats().amount(total),
      paid: this.formats().amount(paid),
    })),
  );
  private readonly draft = signal<SplitDraft>({ mode: SplitMode.Proportional, shares: [] });
  protected readonly splitForm = form(this.draft, (path) => {
    disabled(path.shares, () => this.isLoading());
  });
  protected readonly mode = computed(() => this.draft().mode);
  protected readonly totalMismatch = computed(() =>
    this.mismatchOf(
      this.draft().shares.map(({ total }) => total),
      this.reservation()?.amounts?.total,
    ),
  );
  protected readonly paidMismatch = computed(() =>
    this.hasPaid()
      ? this.mismatchOf(
          this.draft().shares.map(({ paid }) => paid),
          this.reservation()?.amounts?.paid,
        )
      : null,
  );
  /** What the first booking keeps at least, written less by hand: the services paid with the card. */
  protected readonly cardServicesMismatch = computed(() => {
    const reservation = this.reservation();
    const amount = reservation ? cardServicesAmountOf(reservation) : 0;
    const first = this.draft().shares.at(0);
    const paid = Math.min(amount, Math.max(0, reservation?.amounts?.paid ?? 0));
    return this.mode() === SplitMode.Manual &&
      first &&
      (cents(first.total) < cents(amount) || cents(first.paid) < cents(paid))
      ? { amount: this.formats().amount(amount) }
      : null;
  });
  protected readonly isConfirmDisabled = computed(
    () =>
      this.isLoading() ||
      !!this.totalMismatch() ||
      !!this.paidMismatch() ||
      !!this.cardServicesMismatch(),
  );
  protected readonly doneRows = computed(() =>
    this.splitReservations().map(({ id, bookingNumber, lines, amounts }) => ({
      id,
      bookingNumber: bookingNumber ?? NO_VALUE,
      label: lines.length ? spotLabelOf(lines[0]) : NO_VALUE,
      total: this.formats().amount(amounts?.total ?? null) ?? NO_VALUE,
      paid: this.formats().amount(amounts?.paid ?? null) ?? NO_VALUE,
    })),
  );

  constructor() {
    super();
    effect(() => this.setClosable(!this.isLoading()));
    effect(() => {
      if (this.open()) {
        this.error.set(null);
        this.splitReservations.set([]);
      }
    });
    // Also when the booking is read again with the popup open: other amounts to divide.
    effect(() => {
      const parts = this.parts();
      if (this.open()) {
        untracked(() =>
          this.draft.set({
            mode: SplitMode.Proportional,
            shares: parts.map(({ total, paid }) => ({ total, paid })),
          }),
        );
      }
    });
  }

  protected chooseMode(mode: SplitMode): void {
    this.draft.update(({ shares }) => ({
      mode,
      shares:
        mode === SplitMode.Manual
          ? shares
          : this.parts().map(({ total, paid }) => ({ total, paid })),
    }));
  }

  protected confirm(): void {
    if (this.isConfirmDisabled()) {
      return;
    }
    const { mode, shares } = this.draft();
    const request = {
      mode,
      shares:
        mode === SplitMode.Manual
          ? this.parts().map(({ spotId }, index) => ({
              spotId,
              total: shares[index].total ?? 0,
              paid: this.hasPaid() ? (shares[index].paid ?? 0) : null,
            }))
          : null,
    };
    this.error.set(null);
    this.booking.run(
      (idReservation) =>
        this.reservations.splitReservation(idReservation, request).pipe(
          tap((reservations) => {
            this.splitReservations.set(reservations);
            this.booking.discardChanges();
          }),
          map(([reservation]) => reservation),
        ),
      // The payments follow the spots: they are read again.
      () => this.booking.reload(),
      (problem) => {
        this.error.set(problem);
        // The amounts are no longer the ones divided.
        if (
          problem.code === ApiErrorCode.BookingSplitSharesInvalid ||
          problem.code === ApiErrorCode.BookingSplitNeedsTwoSpots
        ) {
          this.booking.reload();
        }
      },
    );
  }

  protected partsOf(text: string): TextPart[] {
    return boldParts(text);
  }

  /** The amount expected and the one written, when they differ. */
  private mismatchOf(
    written: readonly (number | null)[],
    expected: number | null | undefined,
  ): { expected: string; sum: string } | null {
    const sum = written.reduce<number>((total, amount) => total + cents(amount), 0);
    return this.mode() === SplitMode.Manual && sum !== cents(expected)
      ? {
          expected: this.formats().amount(expected ?? 0) ?? NO_VALUE,
          sum: this.formats().amount(sum / 100) ?? NO_VALUE,
        }
      : null;
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(34rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__split__popup__panel',
      // Neither way to divide looks focused when the popup opens.
      autoFocus: 'dialog',
    };
  }
}
