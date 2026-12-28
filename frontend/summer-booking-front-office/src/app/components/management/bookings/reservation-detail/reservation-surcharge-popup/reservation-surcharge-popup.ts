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
import { FormField, applyWhen, disabled, form, max, min, required } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { AdjustmentType } from '../../../../../entities/enums/adjustment-type';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';

interface SurchargeChoice {
  type: AdjustmentType | null;
  value: number | null;
}

/** From 0; a percentage up to 100, an amount up to 1.000.000, the most the backend takes. */
const MAX_PERCENTAGE = 100;
const MAX_AMOUNT = 1_000_000;

/**
 * "Aggiungi incremento": the surcharge of the booking, fixed or a percentage, starting from the one it
 * has. The value opens once a type is chosen; 0 removes the surcharge. It has no name: the label stays
 * as read. Saved at once, on the booking as read.
 */
@Component({
  selector: 'app-reservation-surcharge-popup',
  imports: [Button, FilledNumberField, FormField, TranslatePipe],
  templateUrl: './reservation-surcharge-popup.html',
  styleUrl: './reservation-surcharge-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationSurchargePopup extends BasePopup {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  private readonly surcharge = computed(
    () => this.booking.reservation()?.amounts?.surcharge ?? null,
  );
  protected readonly types = [AdjustmentType.Amount, AdjustmentType.Percentage] as const;
  protected readonly choice = signal<SurchargeChoice>({ type: null, value: null });
  protected readonly surchargeForm = form(this.choice, (path) => {
    disabled(path.value, ({ valueOf }) => valueOf(path.type) === null || this.isLoading());
    required(path.value);
    min(path.value, 0);
    max(path.value, MAX_AMOUNT);
    applyWhen(
      path.value,
      ({ valueOf }) => valueOf(path.type) === AdjustmentType.Percentage,
      (value) => max(value, MAX_PERCENTAGE),
    );
  });
  protected readonly valueError = this.validationText.message(this.surchargeForm.value);
  /** On with a type chosen and a valid value. */
  protected readonly isApplyDisabled = computed(
    () => this.choice().type === null || this.surchargeForm().invalid() || this.isLoading(),
  );

  constructor() {
    super();
    effect(() => this.setClosable(!this.isLoading()));
    effect(() => {
      if (this.open()) {
        untracked(() => {
          const surcharge = this.surcharge();
          this.error.set(null);
          this.choice.set({ type: surcharge?.type ?? null, value: surcharge?.value ?? null });
          this.surchargeForm().reset();
        });
      }
    });
  }

  protected chooseType(type: AdjustmentType): void {
    this.choice.update((choice) => ({ ...choice, type }));
  }

  protected apply(): void {
    const { type, value } = this.choice();
    if (
      this.isApplyDisabled() ||
      !this.booking.canChangePrices() ||
      type === null ||
      value === null
    ) {
      return;
    }
    this.error.set(null);
    this.booking.saveAsRead(
      { surcharge: value === 0 ? null : { type, value, label: this.surcharge()?.label ?? null } },
      () => this.close(),
      (problem) => this.error.set(problem),
    );
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__surcharge__popup__panel',
      // No type looks chosen when the popup opens.
      autoFocus: 'dialog',
    };
  }
}
