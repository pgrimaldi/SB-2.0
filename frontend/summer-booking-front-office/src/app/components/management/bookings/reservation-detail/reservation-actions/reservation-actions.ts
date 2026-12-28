import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { RenewResult } from '../../../../../entities/bookings/renew-result';
import { PaymentStatus } from '../../../../../entities/enums/payment-status';
import { ReservationDetailAction } from '../../../../../entities/enums/reservation-detail-action';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { BulkResult } from '../../../../../entities/shared/bulk-result';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { AlertPopup } from '../../../../shared/ui/dialogs/alert-popup/alert-popup';
import { ButtonMenu, ButtonMenuItem } from '../../../../shared/ui/menus/button-menu/button-menu';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { BookingLabel } from '../../booking-label';
import { ReservationCancelPopup } from '../../reservation-cancel-popup/reservation-cancel-popup';
import { ReservationRenewPopup } from '../../reservation-renew-popup/reservation-renew-popup';
import { SpotHistoryPopup } from '../../spot-history-popup/spot-history-popup';
import { ReservationCheckOutPopup } from '../reservation-check-out-popup/reservation-check-out-popup';
import { ReservationCodePopup } from '../reservation-code-popup/reservation-code-popup';
import { ReservationDiscountCodePopup } from '../reservation-discount-code-popup/reservation-discount-code-popup';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationManualDiscountPopup } from '../reservation-manual-discount-popup/reservation-manual-discount-popup';
import { ReservationPaymentLinkPopup } from '../reservation-payment-link-popup/reservation-payment-link-popup';
import { entranceLinesOf, todayLinesOf } from '../reservation-report-entrance-popup/entrance-lines';
import { ReservationReportEntrancePopup } from '../reservation-report-entrance-popup/reservation-report-entrance-popup';
import { ReservationSendSummaryPopup } from '../reservation-send-summary-popup/reservation-send-summary-popup';
import { ReservationSplitPopup } from '../reservation-split-popup/reservation-split-popup';
import { spotLabelOf } from '../reservation-split-popup/split-parts';
import { ReservationSummaryPrint } from '../reservation-summary-print/reservation-summary-print';
import { ReservationSurchargePopup } from '../reservation-surcharge-popup/reservation-surcharge-popup';

/** Translation group `management.bookings.reservation_detail.actions_menu`. */
type ActionTexts = Readonly<Record<ReservationDetailAction | 'entrance_done', string>>;

const ACTIONS = Object.values(ReservationDetailAction);
/** "Dividi conto" makes a booking for each spot: the backend refuses fewer (`booking.split_needs_two_spots`). */
const MIN_SPLIT_SPOT_QUANTITY = 2;
const CALENDAR_ICON = '/assets/images/GeneralIcon_Calendar.svg';
const CLIPBOARD_ICON = '/assets/images/ReservationDetail_Clipboard.svg';
const PAYMENT_ICON = '/assets/images/ReservationDetail_Payment.svg';
const ACTION_ICONS: Readonly<Record<ReservationDetailAction, string>> = {
  [ReservationDetailAction.CheckIn]: CALENDAR_ICON,
  [ReservationDetailAction.CheckOut]: CALENDAR_ICON,
  [ReservationDetailAction.ReportEntrance]: CALENDAR_ICON,
  [ReservationDetailAction.ShowCode]: CLIPBOARD_ICON,
  [ReservationDetailAction.SendSummary]: CLIPBOARD_ICON,
  [ReservationDetailAction.SendPayment]: PAYMENT_ICON,
  [ReservationDetailAction.SplitBill]: PAYMENT_ICON,
  [ReservationDetailAction.ApplyDiscountCode]: PAYMENT_ICON,
  [ReservationDetailAction.ApplyDiscount]: PAYMENT_ICON,
  [ReservationDetailAction.AddSurcharge]: PAYMENT_ICON,
  [ReservationDetailAction.Print]: '/assets/images/Beachmap_Print.svg',
  [ReservationDetailAction.History]: CLIPBOARD_ICON,
  [ReservationDetailAction.Renew]: '/assets/images/GeneralIcon_Renew.svg',
  [ReservationDetailAction.Cancel]: '/assets/images/ReservationDetail_Cancel.svg',
};

/**
 * "Cosa vuoi fare?": what can be done with the booking as saved, each action in its own popup. An
 * action is off when the booking, or the permissions of the user, do not allow it.
 */
@Component({
  selector: 'app-reservation-actions',
  imports: [
    AlertPopup,
    ButtonMenu,
    ReservationCancelPopup,
    ReservationCheckOutPopup,
    ReservationCodePopup,
    ReservationDiscountCodePopup,
    ReservationManualDiscountPopup,
    ReservationPaymentLinkPopup,
    ReservationRenewPopup,
    ReservationReportEntrancePopup,
    ReservationSendSummaryPopup,
    ReservationSplitPopup,
    ReservationSummaryPrint,
    ReservationSurchargePopup,
    SpotHistoryPopup,
    TranslatePipe,
  ],
  templateUrl: './reservation-actions.html',
  styleUrl: './reservation-actions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationActions {
  /** The id of the booking to open in place of this one. */
  readonly openRequest = output<string>();
  /** The booking is in the trash. */
  readonly cancelled = output<void>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly permissions = inject(PermissionBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly isCheckInDenied = this.permissions.isDenied(Permission.BookingsCheckIn);
  private readonly isDeleteDenied = this.permissions.isDenied(Permission.BookingsDelete);
  private readonly isLinksDenied = this.permissions.isDenied(Permission.PaymentsLinks);
  private readonly isListDenied = this.permissions.isDenied(Permission.BookingsList);
  private readonly isMoveDenied = this.permissions.isDenied(Permission.BookingsMove);
  private readonly isWriteDenied = this.permissions.isDenied(Permission.BookingsWrite);

  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  /** [X, warning]. */
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  /** One per item, in their order. */
  protected readonly actionIcons = ACTIONS.map((action) => ACTION_ICONS[action]);

  protected readonly reservation = this.booking.reservation;
  protected readonly isActing = this.booking.isActing;
  protected readonly isDisabled = computed(
    () =>
      !this.reservation() ||
      this.booking.isNew() ||
      this.booking.isLoading() ||
      this.booking.isSaving(),
  );
  private readonly texts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.actions_menu',
    ) as Observable<ActionTexts>,
  );
  /** The spots of the booking, once each. */
  protected readonly spots = computed<readonly SelectOption[]>(() => {
    const spots = new Map<string, string>();
    for (const line of this.reservation()?.lines ?? []) {
      if (line.spotId && !spots.has(line.spotId)) {
        spots.set(line.spotId, spotLabelOf(line));
      }
    }
    return [...spots].map(([value, label]) => ({ value, label }));
  });
  protected readonly items = computed<readonly ButtonMenuItem[]>(() => {
    const reservation = this.reservation();
    const texts = this.texts();
    const today = utcDayStart(this.dateAdapter.today());
    const canReportEntrance = entranceLinesOf(reservation, today).length > 0;
    const isEntranceDone = todayLinesOf(reservation, today).length > 0 && !canReportEntrance;
    const isGone = this.booking.isGone();
    const isClosed = isGone || this.isCheckInDenied();
    const spotQuantity = this.spots().length;
    const hasBalance = (reservation?.amounts?.balanceDue ?? 0) > 0;
    const isOff: Readonly<Record<ReservationDetailAction, boolean>> = {
      [ReservationDetailAction.CheckIn]: isClosed || !!reservation?.checkedInAt,
      [ReservationDetailAction.CheckOut]: isClosed,
      [ReservationDetailAction.ReportEntrance]: isClosed || !canReportEntrance,
      [ReservationDetailAction.ShowCode]: false,
      [ReservationDetailAction.SendSummary]: isGone,
      [ReservationDetailAction.SendPayment]: isGone || this.isLinksDenied() || !hasBalance,
      [ReservationDetailAction.SplitBill]:
        isGone || this.isWriteDenied() || spotQuantity < MIN_SPLIT_SPOT_QUANTITY,
      [ReservationDetailAction.ApplyDiscountCode]: !this.booking.isEditable(),
      [ReservationDetailAction.ApplyDiscount]: !this.booking.canChangePrices(),
      [ReservationDetailAction.AddSurcharge]: !this.booking.canChangePrices(),
      [ReservationDetailAction.Print]: isGone,
      [ReservationDetailAction.History]: this.isListDenied() || !spotQuantity,
      [ReservationDetailAction.Renew]: isGone || this.isMoveDenied(),
      [ReservationDetailAction.Cancel]:
        !reservation || reservation.isTrashed === true || this.isDeleteDenied(),
    };
    return ACTIONS.map((action) => ({
      value: action,
      label:
        texts?.[
          action === ReservationDetailAction.ReportEntrance && isEntranceDone
            ? 'entrance_done'
            : action
        ] ?? '',
      disabled: isOff[action],
    }));
  });

  private readonly summaryPrint = viewChild.required(ReservationSummaryPrint);
  private readonly sendSummaryPopup = viewChild.required(ReservationSendSummaryPopup);
  /** The action whose popup is open. */
  protected readonly opened = signal<ReservationDetailAction | null>(null);
  protected readonly ReservationDetailAction = ReservationDetailAction;

  protected readonly idBookings = computed(() => {
    const idReservation = this.booking.idReservation();
    return idReservation === null ? [] : [idReservation];
  });
  /** With something paid the cancellation offers the refund or a voucher. */
  protected readonly idPaidBookings = computed(() => {
    const paymentStatus = this.reservation()?.paymentStatus;
    return paymentStatus && paymentStatus !== PaymentStatus.Unpaid ? this.idBookings() : [];
  });
  protected readonly customerName = computed(
    () => this.reservation()?.customer?.fullName ?? NO_VALUE,
  );
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isErrorShown = signal(false);

  protected readonly labelOf = (): BookingLabel => {
    const { day } = reservationFormatsOf(this.dateLanguage.locale());
    const { from, to } = this.reservation() ?? { from: null, to: null };
    return { customerName: this.customerName(), dateFrom: day(from), dateTo: day(to) };
  };

  protected act(action: string): void {
    if (action === ReservationDetailAction.CheckIn) {
      this.checkIn();
    } else if (action === ReservationDetailAction.Print) {
      this.summaryPrint().start();
    } else if (action === ReservationDetailAction.SendSummary) {
      this.sendSummaryPopup().start();
    } else {
      this.opened.set(ACTIONS.find((value) => value === action) ?? null);
    }
  }

  protected show(action: ReservationDetailAction, isOpen: boolean): void {
    this.opened.set(isOpen ? action : null);
  }

  /** Left without the email of the voucher, the booking is still there. */
  protected afterCancel({ succeeded, failed }: BulkResult): void {
    if (failed.length) {
      this.booking.reload();
    } else if (succeeded.length) {
      this.cancelled.emit();
    }
  }

  /** The popup shows the error; the booking is read again, as it is now. */
  protected afterCancelError(): void {
    this.booking.reload();
  }

  protected afterRenew({ failed: [failure] }: RenewResult): void {
    if (
      failure?.code === ApiErrorCode.BookingReservationNotFound ||
      failure?.code === ApiErrorCode.BookingReservationCancelled
    ) {
      this.booking.reload();
    }
  }

  protected openReservation(idReservation: string): void {
    this.opened.set(null);
    this.openRequest.emit(idReservation);
  }

  private checkIn(): void {
    this.booking.run(
      this.reservations.checkIn,
      () => undefined,
      (problem) => {
        this.error.set(problem);
        this.isErrorShown.set(true);
      },
    );
  }
}
