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
import { EMPTY } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import { firstFieldProblemOf } from '../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { DeleteReservationsRequest } from '../../../../entities/bookings/delete-reservations-request';
import { DeleteReservationsResult } from '../../../../entities/bookings/delete-reservations-result';
import { VoucherEmail } from '../../../../entities/bookings/voucher-email';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { BulkFailure, BulkResult } from '../../../../entities/shared/bulk-result';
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
import { NO_VALUE } from '../../../shared/ui/texts/no-value';
import { BookingLabel, bookingLabelParams } from '../booking-label';
import { ReservationPendingRefundsPopup } from '../reservation-pending-refunds-popup/reservation-pending-refunds-popup';
import {
  BookingWithoutEmail,
  ReservationVoucherEmailsPopup,
} from '../reservation-voucher-emails-popup/reservation-voucher-emails-popup';
import {
  ReservationVoucherRecipientsPopup,
  VoucherRecipient,
} from '../reservation-voucher-recipients-popup/reservation-voucher-recipients-popup';
import { ReservationVouchersPopup } from '../reservation-vouchers-popup/reservation-vouchers-popup';

interface CancelChoice {
  isRefund: boolean;
  isVoucher: boolean;
  voucherPercentage: number | null;
  idVoucher: string;
}

const MAX_PERCENTAGE = 100;
const BOOKING_LABEL_TEXT = 'management.bookings.reservations.cancel.booking';
/** "Nessun voucher", the first option of the existing vouchers. */
const NO_VOUCHER = '';
const EMPTY_CHOICE: CancelChoice = {
  isRefund: false,
  isVoucher: false,
  voucherPercentage: null,
  idVoucher: NO_VOUCHER,
};

const NO_RESULT = new DeleteReservationsResult();

function isWithoutEmail({ code }: BulkFailure): boolean {
  return code === ApiErrorCode.BookingVoucherEmailRequired;
}

/**
 * Bookings into the trash; with something paid, also the refund or a voucher. An existing discount for
 * more bookings asks first who gets it. The backend leaves out the vouchers of the customers without an
 * email: the popup asks the address and sends those again. At the end it shows the vouchers given, or
 * what the refund leaves to give back by hand.
 */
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
    ReservationPendingRefundsPopup,
    ReservationVoucherEmailsPopup,
    ReservationVoucherRecipientsPopup,
    ReservationVouchersPopup,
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
  /** Those of `idBookings` with something paid: only with them the refund and the voucher. */
  readonly idPaidBookings = input<readonly string[]>([]);
  /** `null` for a booking the page has not read. */
  readonly labelOf = input.required<(idBooking: string) => BookingLabel | null>();
  /** The bookings that could go are in the trash: the page reads them again. */
  readonly cancelled = output<void>();
  /** Nothing left to answer or to read. `failed` without the bookings the user left without an email. */
  readonly finished = output<BulkResult>();
  readonly failed = output<ApiProblem>();

  protected readonly hasPayment = computed(() => this.idPaidBookings().length > 0);
  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly translateService = inject(TranslateService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  /** The voucher takes the place of the refund: the same permission for both. */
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
    disabled(path.isVoucher, ({ valueOf }) => this.isRefundDenied() || valueOf(path.isRefund));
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
  /** Of all the calls of this cancellation. */
  protected readonly result = signal(NO_RESULT);
  private request: DeleteReservationsRequest | null = null;
  protected readonly isRecipientsAsked = signal(false);
  protected readonly recipients = computed<VoucherRecipient[]>(() =>
    this.idBookings().map((idBooking) => ({
      idBooking,
      label: this.bookingLabel(idBooking),
      isChosen: this.idPaidBookings().includes(idBooking),
    })),
  );
  protected readonly remainingUses = computed(
    () =>
      this.vouchers.items().find(({ id }) => id === this.choice().idVoucher)?.remainingUses ?? null,
  );
  protected readonly isEmailAsked = signal(false);
  protected readonly bookingsWithoutEmail = computed<BookingWithoutEmail[]>(() =>
    this.result()
      .failed.filter(isWithoutEmail)
      .map(({ id }) => ({ idBooking: id, label: this.bookingLabel(id) })),
  );
  protected readonly isVouchersShown = signal(false);
  protected readonly issuedVouchers = computed(() => this.result().vouchers);
  protected readonly isPendingRefundsShown = signal(false);
  protected readonly amountToGiveBack = computed(
    () => this.result().refundPendingOnline + this.result().refundPendingManual,
  );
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

  /** Name and dates. */
  protected readonly bookingLabel = (idBooking: string): string => {
    const label = this.labelOf()(idBooking);
    return label
      ? (this.translateService.instant(BOOKING_LABEL_TEXT, bookingLabelParams(label)) as string)
      : NO_VALUE;
  };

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
      voucherReservationIds: null,
      voucherEmails: null,
    };
    this.close();
    this.result.set(NO_RESULT);
    if (request.idVoucher && ids.length > 1) {
      this.request = request;
      this.isRecipientsAsked.set(true);
    } else {
      this.send(request);
    }
  }

  protected giveDiscountTo(voucherReservationIds: string[]): void {
    this.isRecipientsAsked.set(false);
    if (this.request) {
      this.send({ ...this.request, voucherReservationIds });
    }
  }

  /** The bookings with an address, again with the same voucher. */
  protected sendEmails(voucherEmails: VoucherEmail[]): void {
    this.isEmailAsked.set(false);
    if (this.request) {
      const ids = voucherEmails.flatMap(({ reservationId }) => reservationId ?? []);
      this.send({
        ...this.request,
        ids,
        voucherReservationIds: this.request.voucherReservationIds && ids,
        voucherEmails,
      });
    }
  }

  /** Closed without an address: those bookings stay. */
  protected emailAskedChange(isAsked: boolean): void {
    this.isEmailAsked.set(isAsked);
    if (!isAsked) {
      this.complete();
    }
  }

  /** After a call that failed the vouchers already given are still to be read. */
  protected errorShownChange(isShown: boolean): void {
    this.isErrorShown.set(isShown);
    if (!isShown && this.request && this.issuedVouchers().length) {
      this.isVouchersShown.set(true);
    }
  }

  protected vouchersShownChange(isShown: boolean): void {
    this.isVouchersShown.set(isShown);
    if (!isShown) {
      this.finish();
    }
  }

  protected pendingRefundsShownChange(isShown: boolean): void {
    this.isPendingRefundsShown.set(isShown);
    if (!isShown) {
      this.finish();
    }
  }

  private send(request: DeleteReservationsRequest): void {
    this.request = request;
    this.isLoading.set(true);
    this.reservations.deleteReservations(request).subscribe({
      next: ({ succeeded, failed, vouchers, ...refunds }) => {
        this.isLoading.set(false);
        this.result.update((before) => ({
          // The refund is one call; only the vouchers can take a second one.
          ...refunds,
          succeeded: [...before.succeeded, ...succeeded],
          failed: [...before.failed.filter(({ id }) => !request.ids.includes(id)), ...failed],
          vouchers: [...before.vouchers, ...vouchers],
        }));
        if (failed.some(isWithoutEmail)) {
          this.isEmailAsked.set(true);
        } else {
          this.complete();
        }
      },
      error: (error: unknown) => {
        const problem = firstFieldProblemOf(toApiProblem(error));
        this.isLoading.set(false);
        this.showError(problem);
        this.failed.emit(problem);
      },
    });
  }

  private complete(): void {
    this.cancelled.emit();
    if (this.issuedVouchers().length) {
      this.isVouchersShown.set(true);
    } else if (this.amountToGiveBack() > 0) {
      this.isPendingRefundsShown.set(true);
    } else {
      this.finish();
    }
  }

  /** The first reason why some of the bookings stayed as they were. */
  private finish(): void {
    const { succeeded, failed } = this.result();
    const refused = failed.filter((failure) => !isWithoutEmail(failure));
    this.request = null;
    if (refused.length) {
      this.showError({ status: 0, code: refused[0].code });
    }
    this.finished.emit({ succeeded, failed: refused });
  }

  private showError(problem: ApiProblem): void {
    this.error.set(problem);
    this.isErrorShown.set(true);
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
