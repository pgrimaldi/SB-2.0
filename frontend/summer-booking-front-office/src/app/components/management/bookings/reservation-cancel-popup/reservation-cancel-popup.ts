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
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EMPTY, Observable } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { DeleteReservationsRequest } from '../../../../entities/bookings/delete-reservations-request';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { greaterThan } from '../../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../shared/ui/checkboxes/checkbox/checkbox';
import { IconButton } from '../../../shared/ui/buttons/icon-button/icon-button';
import { AlertPopup } from '../../../shared/ui/dialogs/alert-popup/alert-popup';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { InfoPopup } from '../../../shared/ui/dialogs/info-popup/info-popup';
import { FilledNumberField } from '../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledSelect } from '../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../shared/ui/selects/select/select';
import { PageSpinner } from '../../../shared/ui/spinners/page-spinner/page-spinner';
import { TextPart, boldParts } from '../../../shared/ui/texts/bold-text';

interface CancelChoice {
  isRefund: boolean;
  isVoucher: boolean;
  voucherPercentage: number | null;
  idVoucher: string;
}

const MAX_PERCENTAGE = 100;
/** "Nessun voucher", the first option of the existing vouchers. */
const NO_VOUCHER = '';
const EMPTY_CHOICE: CancelChoice = {
  isRefund: false,
  isVoucher: false,
  voucherPercentage: null,
  idVoucher: NO_VOUCHER,
};

/** Bookings into the trash; with something paid, also the refund or a voucher. */
@Component({
  selector: 'app-reservation-cancel-popup',
  imports: [
    AlertPopup,
    Button,
    Checkbox,
    FilledNumberField,
    FilledSelect,
    FormField,
    IconButton,
    InfoPopup,
    PageSpinner,
    TranslatePipe,
  ],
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
  private readonly reservations = inject(ReservationsService);
  private readonly translateService = inject(TranslateService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly isRefundDenied = inject(PermissionBehaviour).isDenied(Permission.PaymentsRefund);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly infoIcon = ['/assets/images/GeneralIcon_Info.svg'] as const;
  /** [X, before the title]. */
  protected readonly infoPopupIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_InfoTitle.svg',
  ] as const;
  protected readonly isRefundInfoShown = signal(false);
  protected readonly isVoucherInfoShown = signal(false);
  private readonly choice = signal<CancelChoice>(EMPTY_CHOICE);
  /**
   * The refund or the voucher, never both; the voucher is a percentage or an existing voucher, never
   * both: one filled switches the other off, so it stays empty. Unticking the voucher empties both.
   */
  protected readonly choiceForm = form(this.choice, (path) => {
    disabled(path.isRefund, ({ valueOf }) => this.isRefundDenied() || valueOf(path.isVoucher));
    disabled(path.isVoucher, ({ valueOf }) => valueOf(path.isRefund));
    disabled(
      path.voucherPercentage,
      ({ valueOf }) => !valueOf(path.isVoucher) || valueOf(path.idVoucher) !== NO_VOUCHER,
    );
    disabled(
      path.idVoucher,
      ({ valueOf }) => !valueOf(path.isVoucher) || valueOf(path.voucherPercentage) !== null,
    );
    applyWhen(
      path.voucherPercentage,
      ({ valueOf }) => valueOf(path.isVoucher) && valueOf(path.idVoucher) === NO_VOUCHER,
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
  protected readonly vouchers = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.reservations.discountCombobox() : EMPTY),
    this.errorText,
  );
  private readonly noVoucherText = toSignal(
    this.translateService.stream('management.bookings.reservations.cancel.no_voucher'),
    { initialValue: '' },
  );
  protected readonly voucherOptions = computed<readonly SelectOption[]>(() => [
    { value: NO_VOUCHER, label: this.noVoucherText() },
    ...this.vouchers.items().map((voucher) => ({ value: voucher.id, label: voucher.value })),
  ]);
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
          this.choice.set(EMPTY_CHOICE);
          this.choiceForm().reset();
          this.vouchers.clear();
          if (this.hasPayment()) {
            this.vouchers.load();
          }
        });
      }
    });
    effect(() => {
      if (!this.choiceForm.isVoucher().value()) {
        untracked(() => {
          this.choiceForm.voucherPercentage().reset(null);
          this.choiceForm.idVoucher().reset(NO_VOUCHER);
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
    const { isRefund, isVoucher, voucherPercentage, idVoucher } = this.choice();
    const request: DeleteReservationsRequest = {
      ids,
      refund: isRefund,
      voidReceipts: isRefund,
      isVoucher,
      voucherPercentageValue: isVoucher ? voucherPercentage : null,
      idVoucher: isVoucher && idVoucher !== NO_VOUCHER ? idVoucher : null,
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

  override ngOnDestroy(): void {
    this.vouchers.destroy();
    super.ngOnDestroy();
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
