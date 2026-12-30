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
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormField,
  TreeValidationResult,
  disabled,
  form,
  max,
  min,
  required,
  submit,
} from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { apiFieldErrorsOrGeneral } from '../../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { PAYMENT_MAX_AMOUNT } from '../../../../../entities/bookings/record-payment-request';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { PrepaidCard } from '../../../../../entities/payment/prepaid-card';
import { TopUpPrepaidCardRequest } from '../../../../../entities/payment/top-up-prepaid-card-request';
import { PaymentService } from '../../../../../services/api/payment/payment.service';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';

const MIN_AMOUNT = 0.01;

/** "Aggiungi credito" of the popup of the prepaid card. */
@Component({
  selector: 'app-reservation-prepaid-card-credit',
  imports: [Button, FilledNumberField, FilledSelect, FormField, TranslatePipe],
  templateUrl: './reservation-prepaid-card-credit.html',
  styleUrl: './reservation-prepaid-card-credit.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPrepaidCardCredit implements UnsavedChanges, OnDestroy {
  readonly idCard = input.required<string | null>();
  /** The card with its new credit. */
  readonly added = output<PrepaidCard>();
  /** The card is no longer there. */
  readonly gone = output<ApiProblem>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly payments = inject(PaymentService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);

  protected readonly ButtonSize = ButtonSize;
  protected readonly isLoading = this.booking.isActing;
  private readonly draft = signal<TopUpPrepaidCardRequest>(new TopUpPrepaidCardRequest());
  protected readonly creditForm = form(this.draft, (path) => {
    disabled(path, () => this.isLoading());
    required(path.amount);
    min(path.amount, MIN_AMOUNT);
    max(path.amount, PAYMENT_MAX_AMOUNT);
  });
  protected readonly amountError = this.validationText.message(this.creditForm.amount);
  protected readonly modeError = this.validationText.message(this.creditForm.mode);
  private readonly paymentModeTexts = toSignal(
    inject(TranslateService).stream(
      'management.bookings.reservation_detail.payment_modes',
    ) as Observable<Record<PaymentMode, string>>,
  );
  protected readonly paymentModeOptions = computed<readonly SelectOption<PaymentMode>[]>(() =>
    MANUAL_PAYMENT_MODES.map((mode) => ({
      value: mode,
      label: this.paymentModeTexts()?.[mode] ?? '',
    })),
  );
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  constructor() {
    this.unsaved.watch(this);
  }

  hasUnsavedChanges(): boolean {
    const { amount, mode } = this.draft();
    return amount !== null || mode !== null;
  }

  protected add(): void {
    const idCard = this.idCard();
    if (idCard === null || this.creditForm().invalid() || this.isLoading()) {
      return;
    }
    this.error.set(null);
    void submit(
      this.creditForm,
      () =>
        new Promise<TreeValidationResult>((resolve) =>
          this.booking.send(
            () => this.payments.topUpPrepaidCard(idCard, this.draft()),
            (card) => {
              resolve(undefined);
              this.added.emit(card);
            },
            (problem) => resolve(this.errorsOf(problem)),
            () => false,
          ),
        ),
    );
  }

  private errorsOf(problem: ApiProblem): TreeValidationResult {
    if (problem.code === ApiErrorCode.PaymentPrepaidCardNotFound) {
      this.gone.emit(problem);
      return undefined;
    }
    return apiFieldErrorsOrGeneral(problem, this.creditForm, (general) => this.error.set(general));
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
  }
}
