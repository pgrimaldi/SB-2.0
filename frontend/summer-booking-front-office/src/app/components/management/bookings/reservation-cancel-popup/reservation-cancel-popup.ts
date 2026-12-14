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
import { FormField, applyWhen, disabled, form, max, required } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { DeleteReservationsRequest } from '../../../../entities/bookings/delete-reservations-request';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { greaterThan } from '../../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../shared/ui/checkboxes/checkbox/checkbox';
import { AlertPopup } from '../../../shared/ui/dialogs/alert-popup/alert-popup';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledNumberField } from '../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { PageSpinner } from '../../../shared/ui/spinners/page-spinner/page-spinner';
import { TextPart, boldParts } from '../../../shared/ui/texts/bold-text';

interface CancelChoice {
  isRefund: boolean;
  isVoucher: boolean;
  voucherPercentage: number | null;
}

const MAX_PERCENTAGE = 100;

/** Bookings into the trash; with something paid, also the refund or a voucher. */
@Component({
  selector: 'app-reservation-cancel-popup',
  imports: [AlertPopup, Button, Checkbox, FilledNumberField, FormField, PageSpinner, TranslatePipe],
  templateUrl: './reservation-cancel-popup.html',
  styleUrl: './reservation-cancel-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationCancelPopup extends BasePopup {
  readonly idBookings = input<readonly string[]>([]);
  readonly customerName = input<string | null>(null);
  readonly hasPayment = input(false);
  readonly action = input.required<(request: DeleteReservationsRequest) => Observable<void>>();
  readonly cancelled = output<readonly string[]>();
  readonly failed = output<ApiProblem>();

  private readonly auth = inject(AuthBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly isRefundDenied = inject(PermissionBehaviour).isDenied(Permission.PaymentsRefund);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  private readonly choice = signal<CancelChoice>({
    isRefund: false,
    isVoucher: false,
    voucherPercentage: null,
  });
  /** The refund or the voucher, never both. */
  protected readonly choiceForm = form(this.choice, (path) => {
    disabled(path.isRefund, ({ valueOf }) => this.isRefundDenied() || valueOf(path.isVoucher));
    disabled(path.isVoucher, ({ valueOf }) => valueOf(path.isRefund));
    disabled(path.voucherPercentage, ({ valueOf }) => !valueOf(path.isVoucher));
    applyWhen(
      path.voucherPercentage,
      ({ valueOf }) => valueOf(path.isVoucher),
      (voucherPercentage) => {
        required(voucherPercentage);
        greaterThan(voucherPercentage, 0);
        max(voucherPercentage, MAX_PERCENTAGE);
      },
    );
  });
  protected readonly voucherPercentageError = this.validationText.message(
    this.choiceForm.voucherPercentage,
  );
  protected readonly isConfirmDisabled = computed(() => this.choiceForm().invalid());
  protected readonly isLoading = signal(false);
  protected readonly isErrorShown = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.choice.set({ isRefund: false, isVoucher: false, voucherPercentage: null });
          this.choiceForm().reset();
        });
      }
    });
  }

  protected partsOf(text: string): TextPart[] {
    return boldParts(text);
  }

  protected cancelBookings(): void {
    const ids = [...this.idBookings()];
    if (
      this.isLoading() ||
      this.isConfirmDisabled() ||
      !this.auth.user()?.propertyId ||
      !ids.length
    ) {
      return;
    }
    const { isRefund, isVoucher, voucherPercentage } = this.choice();
    const request: DeleteReservationsRequest = {
      ids,
      refund: isRefund,
      voidReceipts: isRefund,
      voucherPercentage: isVoucher ? voucherPercentage : null,
    };
    this.close();
    this.isLoading.set(true);
    this.action()(request).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.cancelled.emit(ids);
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        const [fieldError] = problem.errors ?? [];
        this.isLoading.set(false);
        this.error.set(
          fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
        );
        this.isErrorShown.set(true);
        this.failed.emit(problem);
      },
    });
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__cancel__popup__panel',
      // The keyboard starts on the first choice, or on Annulla: Enter must not cancel by mistake.
      autoFocus: 'first-tabbable',
    };
  }
}
