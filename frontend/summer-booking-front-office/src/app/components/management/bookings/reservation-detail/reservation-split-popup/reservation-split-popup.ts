import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormField, disabled, form } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { SplitReservationRequest } from '../../../../../entities/bookings/split-reservation-request';
import { SplitMode } from '../../../../../entities/enums/split-mode';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { TextPart, boldParts } from '../../../../shared/ui/texts/bold-text';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';
import { cents, spotLabelOf, splitPartsOf } from './split-parts';

interface SplitDraft {
  mode: SplitMode;
  shares: { total: number | null; paid: number | null }[];
}

/**
 * "Dividi conto": a booking for each spot. In proportion the amounts are those the backend gives each
 * spot; written by hand they start from them and must add up to the total and to what is paid. The
 * page splits the booking; the popup then shows the bookings it became.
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
  readonly reservation = input<Reservation | null>(null);
  /** The bookings after the split, this one first; none before it. */
  readonly splitReservations = input<readonly Reservation[]>([]);
  readonly canChangePrices = input(false);
  /** The page has changes not saved yet, which the split loses. */
  readonly hasUnsavedChanges = input(false);
  readonly isLoading = input(false);
  readonly error = input<string | null>();
  readonly confirmed = output<SplitReservationRequest>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly SplitMode = SplitMode;
  protected readonly modes = [SplitMode.Proportional, SplitMode.Manual] as const;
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
  protected readonly isConfirmDisabled = computed(
    () => this.isLoading() || !!this.totalMismatch() || !!this.paidMismatch(),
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
    this.confirmed.emit({
      mode,
      shares:
        mode === SplitMode.Manual
          ? this.parts().map(({ spotId }, index) => ({
              spotId,
              total: shares[index].total ?? 0,
              paid: this.hasPaid() ? (shares[index].paid ?? 0) : null,
            }))
          : null,
    });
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
