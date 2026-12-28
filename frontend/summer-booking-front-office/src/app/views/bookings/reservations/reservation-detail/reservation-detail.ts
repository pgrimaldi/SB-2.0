import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FormField,
  MAX_LENGTH,
  TreeValidationResult,
  applyEach,
  applyWhen,
  disabled,
  form,
  hidden,
  max,
  metadata,
  min,
  required,
  submit,
} from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HttpStatusCode } from '@angular/common/http';
import { DateAdapter } from '@angular/material/core';
import {
  Observable,
  Subscription,
  catchError,
  concatMap,
  firstValueFrom,
  forkJoin,
  from,
  last,
  map,
  of,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { utcDayStart } from '../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { FileDownloadBehaviour } from '../../../../behaviours/files/file-download.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../behaviours/i18n/date-language.behaviour';
import { PhonePrefixBehaviour } from '../../../../behaviours/i18n/phone-prefix.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
} from '../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import {
  ReservationAbsencesPopup,
  ScheduledAbsences,
} from '../../../../components/management/bookings/reservation-detail/reservation-absences-popup/reservation-absences-popup';
import { ReservationCancelPopup } from '../../../../components/management/bookings/reservation-cancel-popup/reservation-cancel-popup';
import { ReservationCustomerBox } from '../../../../components/management/bookings/reservation-detail/reservation-customer-box/reservation-customer-box';
import { ReservationCodePopup } from '../../../../components/management/bookings/reservation-detail/reservation-code-popup/reservation-code-popup';
import { ReservationDiscountCodePopup } from '../../../../components/management/bookings/reservation-detail/reservation-discount-code-popup/reservation-discount-code-popup';
import { ReservationManualDiscountPopup } from '../../../../components/management/bookings/reservation-detail/reservation-manual-discount-popup/reservation-manual-discount-popup';
import { ReservationSurchargePopup } from '../../../../components/management/bookings/reservation-detail/reservation-surcharge-popup/reservation-surcharge-popup';
import { ReservationEntrancesPopup } from '../../../../components/management/bookings/reservation-detail/reservation-entrances-popup/reservation-entrances-popup';
import {
  EstimateState,
  estimatedReservationOf,
  priceChangeOf,
} from '../../../../components/management/bookings/reservation-detail/reservation-estimate';
import { reservationFormatsOf } from '../../../../components/management/bookings/reservation-detail/reservation-formats';
import { ReservationPaymentLinkPopup } from '../../../../components/management/bookings/reservation-detail/reservation-payment-link-popup/reservation-payment-link-popup';
import { ReservationPayments } from '../../../../components/management/bookings/reservation-detail/reservation-payments/reservation-payments';
import {
  NO_AGREEMENT,
  ReservationSpotBox,
  agreementPriceListOf,
} from '../../../../components/management/bookings/reservation-detail/reservation-spot-box/reservation-spot-box';
import { ReservationPrintPopup } from '../../../../components/management/bookings/reservation-detail/reservation-print-popup/reservation-print-popup';
import { ReservationSendSummaryPopup } from '../../../../components/management/bookings/reservation-detail/reservation-send-summary-popup/reservation-send-summary-popup';
import { ReservationSplitPopup } from '../../../../components/management/bookings/reservation-detail/reservation-split-popup/reservation-split-popup';
import { spotLabelOf } from '../../../../components/management/bookings/reservation-detail/reservation-split-popup/split-parts';
import { ReservationSummary } from '../../../../components/management/bookings/reservation-detail/reservation-summary/reservation-summary';
import { SpotHistoryPopup } from '../../../../components/management/bookings/spot-history-popup/spot-history-popup';
import {
  ChosenMapSpot,
  MapSpotsPopup,
} from '../../../../components/management/map-spots-popup/map-spots-popup';
import { ReadErrorPopup } from '../../../../components/management/read-error-popup/read-error-popup';
import { VersionConflictPopup } from '../../../../components/management/version-conflict-popup/version-conflict-popup';
import {
  comparableJson,
  sameText,
  trimmedText,
} from '../../../../components/shared/forms/text-comparison';
import {
  emailAddress,
  phoneNumber,
  requiredText,
} from '../../../../components/shared/forms/validators';
import { RowOrStack } from '../../../../components/shared/layout/row-or-stack/row-or-stack';
import {
  Button,
  ButtonAppearance,
  ButtonSize,
} from '../../../../components/shared/ui/buttons/button/button';
import { ReadonlyCheckbox } from '../../../../components/shared/ui/checkboxes/readonly-checkbox/readonly-checkbox';
import { AlertPopup } from '../../../../components/shared/ui/dialogs/alert-popup/alert-popup';
import { CenteredMessagePopup } from '../../../../components/shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../../components/shared/ui/dialogs/confirm-popup/confirm-popup';
import { FailurePopup } from '../../../../components/shared/ui/dialogs/failure-popup/failure-popup';
import {
  ButtonMenu,
  ButtonMenuItem,
} from '../../../../components/shared/ui/menus/button-menu/button-menu';
import { DATA_RELOAD } from '../../../../components/shared/ui/data/data-reload';
import { MessagePopup } from '../../../../components/shared/ui/dialogs/message-popup/message-popup';
import { FilledTextarea } from '../../../../components/shared/ui/inputs/filled-textarea/filled-textarea';
import { FilledSelect } from '../../../../components/shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../components/shared/ui/selects/select/select';
import { PageSpinner } from '../../../../components/shared/ui/spinners/page-spinner/page-spinner';
import { NO_VALUE } from '../../../../components/shared/ui/texts/no-value';
import { SectionTitle } from '../../../../components/shared/ui/titles/section-title/section-title';
import { Permission } from '../../../../entities/auth/permission';
import { SpotStay } from '../../../../entities/beachmap/spot-stay';
import { Quote } from '../../../../entities/bookings/quote';
import { QuoteRequest } from '../../../../entities/bookings/quote-request';
import { ReleasedDay } from '../../../../entities/bookings/released-day';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationAdjustment } from '../../../../entities/bookings/reservation-adjustment';
import { ReservationDetailAmounts } from '../../../../entities/bookings/reservation-detail-amounts';
import { ReservationCustomerInput } from '../../../../entities/bookings/reservation-customer-input';
import { ReservationDetailDraft } from '../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ReservationMove } from '../../../../entities/bookings/reservation-move';
import { ReservationGuest } from '../../../../entities/bookings/reservation-guest';
import { ReservationSpotDraft } from '../../../../entities/bookings/reservation-spot-draft';
import { ReservationSpotInput } from '../../../../entities/bookings/reservation-spot-input';
import {
  CUSTOMER_NAME_MAX_LENGTH,
  MAX_ADDITIONAL_QUANTITY,
  MAX_RESERVATION_PRICE,
  MIN_ADDITIONAL_QUANTITY,
  NOTE_MAX_LENGTH,
  SaveReservationRequest,
} from '../../../../entities/bookings/save-reservation-request';
import { SplitReservationRequest } from '../../../../entities/bookings/split-reservation-request';
import { DayPart } from '../../../../entities/enums/day-part';
import { MarketingConsent } from '../../../../entities/enums/marketing-consent';
import { ReservationDetailAction } from '../../../../entities/enums/reservation-detail-action';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { ReleaseKind } from '../../../../entities/enums/release-kind';
import { ReservationPrint } from '../../../../entities/enums/reservation-print';
import { ReservationStatus } from '../../../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { CreatePaymentLinkRequest } from '../../../../entities/payment/create-payment-link-request';
import { LedgerEntry } from '../../../../entities/payment/ledger-entry';
import { BathhouseGeneralInformation } from '../../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { PHONE_MAX_LENGTH } from '../../../../entities/settings/user-management/create-user-request';
import { BulkResult } from '../../../../entities/shared/bulk-result';
import { MAX_EMAIL_LENGTH } from '../../../../entities/shared/email-address';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { PriceListService } from '../../../../services/api/catalog/price-list.service';
import { CatalogService } from '../../../../services/api/catalog/catalog.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { onlyFieldsOf } from '../../../../services/api/only-fields-of';
import {
  NEW_RESERVATION,
  RESERVATIONS_URL,
  RESERVATION_ID_PARAM,
  RESERVATION_ORIGIN_STATE,
  RESERVATION_SOURCE_STATE,
  reservationDetailUrl,
} from '../../bookings-pages';

/** Translation group `management.bookings.reservation_detail.actions_menu`. */
type ActionTexts = Readonly<Record<ReservationDetailAction | 'entrance_done', string>>;
/** Translation group `management.bookings.reservation_detail.entrance_popup`. */
interface EntranceTexts {
  all: string;
}
const SPOT_TITLE = 'management.bookings.reservation_detail.spot.title';
/** "Tutte", the first choice of "Segnala ingresso": every spot still to enter today. */
const ALL_SPOTS = 'all';
const ACTIONS = Object.values(ReservationDetailAction);
const CALENDAR_ICON = '/assets/images/GeneralIcon_Calendar.svg';
/** "Dividi conto" makes a booking for each spot: the backend refuses fewer (`booking.split_needs_two_spots`). */
const MIN_SPLIT_SPOT_QUANTITY = 2;
/** The name of the PDF when the server gives none. */
const PDF_FALLBACK_NAME = 'prenotazione.pdf';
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
const BACK_URLS: Readonly<Record<ReservationDetailOrigin, string>> = {
  [ReservationDetailOrigin.Reservations]: RESERVATIONS_URL,
  [ReservationDetailOrigin.Beachmap]: '/beachmap',
};
/** The texts of the buttons that leave the page, by the page they go back to. */
const LEAVE_TEXTS: Readonly<
  Record<ReservationDetailOrigin, Readonly<{ leave: string; saveAndLeave: string }>>
> = {
  [ReservationDetailOrigin.Reservations]: {
    leave: 'management.bookings.reservation_detail.leave',
    saveAndLeave: 'management.bookings.reservation_detail.save_and_leave',
  },
  [ReservationDetailOrigin.Beachmap]: {
    leave: 'management.bookings.reservation_detail.back_to_map',
    saveAndLeave: 'management.bookings.reservation_detail.save_and_back_to_map',
  },
};

/** The prices are asked when the changes stop for this long. */
export const QUOTE_DEBOUNCE = 400;
/**
 * The quote refuses a discount code used up, also by this very booking, which Salva would accept; and
 * who saves a booking may not be allowed to read the price list.
 */
const NO_ESTIMATE_CODES: readonly string[] = [
  ApiErrorCode.PricingDiscountNotValid,
  ApiErrorCode.AuthForbidden,
];

/** The errors of the customer come named as in the request (`customer.email`). */
const CUSTOMER_FIELD = /^customer\./;

/** Who opened the page, from the state of the navigation (kept by the browser on reload); the list by default. */
function originOf(state: unknown): ReservationDetailOrigin {
  const origin = (state as Record<string, unknown> | null)?.[RESERVATION_ORIGIN_STATE];
  return (
    Object.values(ReservationDetailOrigin).find((value) => value === origin) ??
    ReservationDetailOrigin.Reservations
  );
}

/** The booking whose customer a new one starts with; none when the page is opened by its address. */
function sourceOf(state: unknown): string | null {
  const source = (state as Record<string, unknown> | null)?.[RESERVATION_SOURCE_STATE];
  return typeof source === 'string' ? source : null;
}

const RENEW_FAILURE_TEXTS = 'management.bookings.reservations.renew_failure';
const BOOKING_LABEL_TEXT = 'management.bookings.reservations.cancel.booking';
/** Unicode first-strong isolate and its end: a name or a date keeps its order inside an Arabic line. */
const ISOLATE_START = '\u2068';
const ISOLATE_END = '\u2069';
type RenewReason =
  | 'not_found'
  | 'cancelled'
  | 'already_renewed'
  | 'outside_next_season'
  | 'period_missing'
  | 'package_missing'
  | 'spot_unavailable'
  | 'area_full';
/** The short reason of a booking the backend did not renew; any other code shows its own message. */
const RENEW_REASONS: Readonly<Partial<Record<string, RenewReason>>> = {
  [ApiErrorCode.BookingReservationNotFound]: 'not_found',
  [ApiErrorCode.BookingReservationCancelled]: 'cancelled',
  [ApiErrorCode.BookingAlreadyRenewed]: 'already_renewed',
  [ApiErrorCode.BookingRenewalOutsideNextSeason]: 'outside_next_season',
  [ApiErrorCode.BookingRenewalPeriodMissing]: 'period_missing',
  [ApiErrorCode.BookingRenewalPackageMissing]: 'package_missing',
  [ApiErrorCode.BookingSpotUnavailable]: 'spot_unavailable',
  [ApiErrorCode.BookingAreaFull]: 'area_full',
};

function isolated(text: string): string {
  return `${ISOLATE_START}${text}${ISOLATE_END}`;
}

/**
 * The page of a booking, opened from the list of the bookings or from Mappa: what the booking is
 * (customer, spots, services, note) and what it costs (summary, payments, receipts, entrances). It
 * opens ready to be changed; Salva sends the whole booking as read, with the changes. With
 * `NEW_RESERVATION` in place of the id it is the page of a booking not saved yet.
 */
@Component({
  selector: 'app-reservation-detail',
  imports: [
    AlertPopup,
    Button,
    ButtonMenu,
    CenteredMessagePopup,
    ConfirmPopup,
    FailurePopup,
    FilledSelect,
    FilledTextarea,
    FormField,
    MapSpotsPopup,
    MessagePopup,
    PageSpinner,
    ReadErrorPopup,
    ReadonlyCheckbox,
    ReservationAbsencesPopup,
    ReservationCancelPopup,
    ReservationCustomerBox,
    ReservationCodePopup,
    ReservationDiscountCodePopup,
    ReservationEntrancesPopup,
    ReservationManualDiscountPopup,
    ReservationSplitPopup,
    ReservationSurchargePopup,
    ReservationPaymentLinkPopup,
    ReservationPayments,
    ReservationPrintPopup,
    ReservationSendSummaryPopup,
    ReservationSpotBox,
    ReservationSummary,
    RouterLink,
    RowOrStack,
    SectionTitle,
    SpotHistoryPopup,
    TranslatePipe,
    VersionConflictPopup,
  ],
  templateUrl: './reservation-detail.html',
  styleUrl: './reservation-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationDetail implements UnsavedChanges, OnDestroy {
  private readonly auth = inject(AuthBehaviour);
  private readonly router = inject(Router);
  private readonly reservations = inject(ReservationsService);
  private readonly catalog = inject(CatalogService);
  private readonly priceLists = inject(PriceListService);
  private readonly fileDownload = inject(FileDownloadBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly permissions = inject(PermissionBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly backIcon = '/assets/images/GeneralIcon_Previous.svg';
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly spotsIcon = ['/assets/images/Beachmap_Package.svg'] as const;
  protected readonly servicesIcon = ['/assets/images/Beachmap_Services.svg'] as const;
  protected readonly attachIcon = ['/assets/images/UserManagement_ActionAttachment.svg'] as const;
  /** One per item of "Cosa vuoi fare?", in their order. */
  protected readonly actionIcons = ACTIONS.map((action) => ACTION_ICONS[action]);

  private readonly location = inject(Location);
  private readonly origin = originOf(this.location.getState());
  protected readonly backUrl = BACK_URLS[this.origin];
  protected readonly leaveTexts = LEAVE_TEXTS[this.origin];
  private readonly idParam = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get(RESERVATION_ID_PARAM))),
    { initialValue: null },
  );
  protected readonly isNew = computed(() => this.idParam() === NEW_RESERVATION);
  private readonly idReservation = computed(() => (this.isNew() ? null : this.idParam()));
  private readonly idProperty = computed(() => this.auth.user()?.propertyId ?? null);
  private readonly isAmountsDenied = this.permissions.isDenied(Permission.BookingsAmounts);
  private readonly isWriteDenied = this.permissions.isDenied(Permission.BookingsWrite);
  private readonly isPricingDenied = this.permissions.isDenied(Permission.BookingsPricing);
  private readonly isCheckInDenied = this.permissions.isDenied(Permission.BookingsCheckIn);
  private readonly isMoveDenied = this.permissions.isDenied(Permission.BookingsMove);
  private readonly isDeleteDenied = this.permissions.isDenied(Permission.BookingsDelete);
  private readonly isListDenied = this.permissions.isDenied(Permission.BookingsList);
  private readonly isLinksDenied = this.permissions.isDenied(Permission.PaymentsLinks);
  private readonly reloads = signal(0);
  protected readonly reservation = signal<Reservation | null>(null);
  protected readonly entries = signal<readonly LedgerEntry[]>([]);
  protected readonly isLoading = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  /** A booking that is gone (404) or that the user may not read (403) is not read again. */
  protected readonly isRetryUseless = computed(() => {
    const status = this.error()?.status;
    return status === HttpStatusCode.NotFound || status === HttpStatusCode.Forbidden;
  });
  protected readonly isEntrancesOpen = signal(false);
  protected readonly agreementPartners = new DropdownList(
    () => this.reservations.agreementPartnerCombobox(),
    this.errorText,
  );
  protected readonly agreementOptions = computed<readonly SelectOption[]>(() =>
    this.agreementPartners.items().map((partner) => ({ value: partner.id, label: partner.value })),
  );
  protected readonly packages = new DropdownList(
    () => this.priceLists.packageCombobox(),
    this.errorText,
  );
  protected readonly packageOptions = computed<readonly SelectOption[]>(() =>
    this.packages.items().map((item) => ({ value: item.id, label: item.value })),
  );

  /** Check-in or check-out on its way: the spinner on "Cosa vuoi fare?", the form and Salva wait. */
  protected readonly isActing = signal(false);
  private acting?: Subscription;
  private readonly actionError = signal<ApiProblem | null>(null);
  protected readonly actionErrorMessage = this.errorText.message(this.actionError);
  protected readonly isActionErrorShown = signal(false);
  /** The check-out cannot be undone in the app: it asks first, and its errors stay in the question. */
  protected readonly isCheckOutAsked = signal(false);
  private readonly checkOutError = signal<ApiProblem | null>(null);
  protected readonly checkOutErrorMessage = this.errorText.message(this.checkOutError);
  private readonly actionTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.actions_menu',
    ) as Observable<ActionTexts>,
  );
  /** "Stampa": the summary is of the booking as saved, so with changes not saved it asks first. */
  protected readonly isSummaryAsked = signal(false);
  protected readonly isSummaryLoading = signal(false);
  /** "Stampa preconto" and "Stampa scontrino", with the data of the property. */
  protected readonly canPrint = computed(() => {
    const reservation = this.reservation();
    return (
      !!reservation?.amounts &&
      reservation.isTrashed !== true &&
      reservation.status !== ReservationStatus.Cancelled
    );
  });
  protected readonly print = signal(ReservationPrint.Bill);
  protected readonly isPrintShown = signal(false);
  protected readonly bathhouse = signal<BathhouseGeneralInformation | null>(null);
  protected readonly loadingPrint = signal<ReservationPrint | null>(null);
  protected readonly printProblem = signal<ApiProblem | null>(null);
  private printing?: Subscription;
  /** "Invia riepilogo prenotazione": the message for the customer, with the data of the property. */
  protected readonly isSendSummaryShown = signal(false);
  protected readonly isSendSummaryLoading = signal(false);
  protected readonly sendSummaryProblem = signal<ApiProblem | null>(null);
  private sendingSummary?: Subscription;
  /** "Storico": the bookings of the spots of this one, one spot at a time. */
  protected readonly isHistoryShown = signal(false);
  protected readonly historySpots = computed<readonly SelectOption[]>(() => {
    const spots = new Map<string, string>();
    for (const line of this.reservation()?.lines ?? []) {
      if (line.spotId && !spots.has(line.spotId)) {
        spots.set(line.spotId, spotLabelOf(line));
      }
    }
    return [...spots].map(([value, label]) => ({ value, label }));
  });
  /**
   * All on: "Invia riepilogo prenotazione" and "Stampa" not for a booking cancelled or in the trash;
   * check-in only until it is done; check-in and check-out with `bookings.checkin`; the renewal with
   * `bookings.move`, not for a booking cancelled or in the trash; "Dividi conto", one booking for
   * each spot, with `bookings.write` and at least two spots; "Storico" with `bookings.list` and a spot;
   * "Invia pagamento" with `payments.links` and something left to pay; "Cancella prenotazione" with
   * `bookings.delete`, not for a booking already in the trash.
   */
  protected readonly actionItems = computed<readonly ButtonMenuItem[]>(() => {
    const reservation = this.reservation();
    const texts = this.actionTexts();
    const isGone =
      !reservation ||
      reservation.isTrashed === true ||
      reservation.status === ReservationStatus.Cancelled;
    const isClosed = isGone || this.isCheckInDenied();
    const canReportEntrance = this.entranceLines().length > 0;
    const isEntranceDone = this.todayLines().length > 0 && !canReportEntrance;
    const spotQuantity = this.historySpots().length;
    const hasBalance = (reservation?.amounts?.balanceDue ?? 0) > 0;
    return ACTIONS.map((action) => ({
      value: action,
      label:
        action === ReservationDetailAction.ReportEntrance && isEntranceDone
          ? (texts?.entrance_done ?? '')
          : (texts?.[action] ?? ''),
      disabled:
        action === ReservationDetailAction.CheckIn
          ? isClosed || !!reservation.checkedInAt
          : action === ReservationDetailAction.ReportEntrance
            ? isClosed || !canReportEntrance
            : action === ReservationDetailAction.ApplyDiscount ||
                action === ReservationDetailAction.AddSurcharge
              ? !this.canChangePrices()
              : action === ReservationDetailAction.Print ||
                  action === ReservationDetailAction.SendSummary
                ? isGone
                : action === ReservationDetailAction.ApplyDiscountCode
                  ? !this.isEditable()
                  : action === ReservationDetailAction.SendPayment
                    ? isGone || this.isLinksDenied() || !hasBalance
                    : action === ReservationDetailAction.SplitBill
                      ? isGone || this.isWriteDenied() || spotQuantity < MIN_SPLIT_SPOT_QUANTITY
                      : action === ReservationDetailAction.History
                        ? this.isListDenied() || !spotQuantity
                        : action === ReservationDetailAction.Renew
                          ? isGone || this.isMoveDenied()
                          : action === ReservationDetailAction.Cancel
                            ? !reservation ||
                              reservation.isTrashed === true ||
                              this.isDeleteDenied()
                            : action === ReservationDetailAction.CheckOut && isClosed,
    }));
  });
  /**
   * The spots of the booking whose days include today. None: "Segnala ingresso" is off; all of them
   * entered today: it reads "Ingresso segnalato" and is off.
   */
  private readonly todayLines = computed(() => {
    const today = utcDayStart(this.dateAdapter.today());
    return (this.reservation()?.lines ?? []).filter(
      ({ id, from, to }) =>
        id !== null && from !== null && to !== null && from <= today && today <= to,
    );
  });
  /** The spots of today whose entrance of today is not reported yet: the choices of "Segnala ingresso". */
  private readonly entranceLines = computed(() =>
    this.todayLines().filter(({ enteredToday }) => !enteredToday),
  );
  /** "Segnala ingresso" asks on which spot: "Tutte" first, chosen when the question opens. */
  protected readonly isEntranceAsked = signal(false);
  protected readonly idEntranceChoice = signal<string | null>(ALL_SPOTS);
  private readonly entranceTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.entrance_popup',
    ) as Observable<EntranceTexts>,
  );
  protected readonly entranceOptions = computed<readonly SelectOption[]>(() => [
    { value: ALL_SPOTS, label: this.entranceTexts()?.all ?? '' },
    ...this.entranceLines().map(({ id, spotLabel, sectorName }) => ({
      value: id ?? '',
      label: this.translateService.instant(SPOT_TITLE, {
        label: [spotLabel, sectorName].filter(Boolean).join(' - '),
      }) as string,
    })),
  ]);
  private readonly entranceError = signal<ApiProblem | null>(null);
  protected readonly entranceErrorMessage = this.errorText.message(this.entranceError);
  /** "Applica sconto manuale": saved at once, as the booking was read with the new manual discount. */
  protected readonly isDiscountAsked = signal(false);
  private readonly discountError = signal<ApiProblem | null>(null);
  protected readonly discountErrorMessage = this.errorText.message(this.discountError);
  /** "Aggiungi incremento": saved at once, as the booking was read with the new surcharge. */
  protected readonly isSurchargeAsked = signal(false);
  private readonly surchargeError = signal<ApiProblem | null>(null);
  protected readonly surchargeErrorMessage = this.errorText.message(this.surchargeError);
  /**
   * "Aggiungi assenze programmate" of a spot: saved at once, on its days from today; never on an area,
   * whose seats are not given away. The days of a new booking are only in the form.
   */
  private readonly absenceLines = computed(() => {
    const lines = this.reservation()?.lines ?? [];
    const { spots } = this.draft();
    return this.isNew()
      ? lines.map((line, index) => ({ ...line, from: spots[index].from, to: spots[index].to }))
      : lines;
  });
  protected readonly canAddAbsences = computed(() => {
    const today = utcDayStart(this.dateAdapter.today());
    return this.absenceLines().map(
      ({ spotId, isArea, to }) => spotId !== null && !isArea && to !== null && to >= today,
    );
  });
  protected readonly isAbsencesAsked = signal(false);
  private readonly idAbsencesLine = signal<string | null>(null);
  protected readonly absencesLine = computed(
    () => this.absenceLines().find(({ id }) => id === this.idAbsencesLine()) ?? null,
  );
  private readonly absencesError = signal<ApiProblem | null>(null);
  /** A new booking has no id to add the absences to. */
  protected readonly isSaveFirstShown = signal(false);
  protected readonly absencesErrorMessage = this.errorText.message(this.absencesError);
  /** The bin on a day already given away: it asks first. */
  protected readonly isWithdrawAsked = signal(false);
  protected readonly dayToWithdraw = signal<ReleasedDay | null>(null);
  protected readonly dayToWithdrawText = computed(() =>
    reservationFormatsOf(this.dateLanguage.locale()).day(this.dayToWithdraw()?.date ?? null),
  );
  private readonly withdrawError = signal<ApiProblem | null>(null);
  protected readonly withdrawErrorMessage = this.errorText.message(this.withdrawError);
  /** "Rinnova prenotazione": asks, then says how it went; the booking itself does not change. */
  protected readonly isRenewAsked = signal(false);
  protected readonly isRenewing = signal(false);
  protected readonly isRenewedShown = signal(false);
  protected readonly isRenewFailureShown = signal(false);
  /** The booking with the reason, when the backend did not renew it; none when the call failed. */
  protected readonly renewFailureLines = signal<readonly string[]>([]);
  private readonly renewProblem = signal<ApiProblem | null>(null);
  protected readonly renewProblemMessage = this.errorText.message(this.renewProblem);
  /** [no X, red cross]. */
  protected readonly failureIcons = ['', '/assets/images/GeneralIcon_CloseRed.svg'] as const;
  /** "Cancella prenotazione": the popup and the API of the table of the bookings, with this booking alone. */
  protected readonly isCancelAsked = signal(false);
  /** The popup speaks of one booking with a name: «—» when the customer cannot be read. */
  protected readonly noValue = NO_VALUE;
  protected readonly idBookingsToCancel = computed(() => {
    const idReservation = this.idReservation();
    return idReservation === null ? [] : [idReservation];
  });
  /** With something paid the popup offers the refund or a voucher. */
  protected readonly idPaidBookingsToCancel = computed(() => {
    const paymentStatus = this.reservation()?.paymentStatus;
    return paymentStatus && paymentStatus !== PaymentStatus.Unpaid ? this.idBookingsToCancel() : [];
  });
  /** [X, warning]. */
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  protected readonly isBookingCodeShown = signal(false);
  protected readonly isSplitAsked = signal(false);
  protected readonly splitReservations = signal<readonly Reservation[]>([]);
  private readonly splitError = signal<ApiProblem | null>(null);
  protected readonly splitErrorMessage = this.errorText.message(this.splitError);
  /** "Invia pagamento": the link goes to the customer, the booking itself does not change. */
  protected readonly isPaymentLinkAsked = signal(false);
  protected readonly isPaymentLinkSent = signal(false);
  protected readonly isPaymentEmailNotSent = signal(false);
  private readonly paymentLinkError = signal<ApiProblem | null>(null);
  protected readonly paymentLinkErrorMessage = this.errorText.message(this.paymentLinkError);
  /** "Applica codice sconto": saved at once, as the booking was read with the new discount code. */
  protected readonly isCodeAsked = signal(false);
  private readonly codeError = signal<ApiProblem | null>(null);
  protected readonly codeErrorMessage = this.errorText.message(this.codeError);

  private readonly draft = signal(new ReservationDetailDraft());
  private savedDraft = new ReservationDetailDraft();
  private isConflictPending = false;
  protected readonly isSaving = signal(false);
  protected readonly leavesAfterSave = signal(false);
  protected readonly saved = signal(false);
  protected readonly isConflictShown = signal(false);
  private readonly saveError = signal<ApiProblem | null>(null);
  protected readonly saveErrorMessage = this.errorText.message(this.saveError);
  /**
   * Only a booking read whole can be saved: in the trash, cancelled or without its amounts (manual
   * prices and price applied come only with `bookings.amounts`) the backend would refuse it or lose
   * what the page could not read.
   */
  private readonly isEditable = computed(() => {
    const reservation = this.reservation();
    return (
      !!reservation &&
      !this.isLoading() &&
      !this.isWriteDenied() &&
      reservation.isTrashed !== true &&
      reservation.status !== ReservationStatus.Cancelled &&
      reservation.amounts !== null
    );
  });
  /** The manual discount and the surcharge are prices: they need what Salva needs and `bookings.pricing`. */
  protected readonly canChangePrices = computed(() => this.isEditable() && !this.isPricingDenied());
  /** A new contact without a name is refused by the backend; the same contact goes by its id. */
  private readonly isNewCustomer = computed(() => {
    const draft = this.draft();
    return !draft.isGeneric && !this.isSameContact(draft);
  });
  protected readonly detailForm = form(this.draft, (path) => {
    disabled(path, () => !this.isEditable() || this.isSaving() || this.isActing());
    for (const contact of [path.fullName, path.phoneCountryCode, path.phone, path.email]) {
      disabled(contact, ({ valueOf }) => valueOf(path.isGeneric));
    }
    applyWhen(
      path,
      () => this.isNewCustomer(),
      (customer) => requiredText(customer.fullName),
    );
    metadata(path.fullName, MAX_LENGTH, () => CUSTOMER_NAME_MAX_LENGTH);
    phoneNumber(path.phone, PHONE_MAX_LENGTH);
    emailAddress(path.email);
    metadata(path.email, MAX_LENGTH, () => MAX_EMAIL_LENGTH);
    applyEach(path.spots, (spot) => {
      hidden(spot, { when: ({ value }) => value().isRemoved });
      required(spot.from);
      required(spot.to);
      applyEach(spot.additionalQuantities, (quantity) => {
        disabled(quantity, ({ pathKeys }) => this.isUnlistedAdditional(pathKeys()));
        required(quantity);
        min(quantity, MIN_ADDITIONAL_QUANTITY);
        max(quantity, MAX_ADDITIONAL_QUANTITY);
      });
    });
    disabled(path.priceOverride, () => this.isPricingDenied());
    min(path.priceOverride, 0);
    max(path.priceOverride, MAX_RESERVATION_PRICE);
    metadata(path.note, MAX_LENGTH, () => NOTE_MAX_LENGTH);
  });
  protected readonly noteError = this.validationText.message(this.detailForm.note);
  protected readonly canSave = computed(
    () =>
      this.isEditable() &&
      !this.isNew() &&
      !this.isSaving() &&
      !this.isActing() &&
      this.detailForm().valid(),
  );

  /** "Nuova prenotazione": another booking for the customer of this one. */
  protected readonly canCreate = computed(
    () =>
      !!this.reservation() &&
      !this.isNew() &&
      !this.isWriteDenied() &&
      !this.isLoading() &&
      !this.isSaving() &&
      !this.isActing(),
  );
  /** The last spot stays: without it the booking is to cancel. */
  protected readonly canRemoveSpots = computed(
    () => this.draft().spots.filter(({ isRemoved }) => !isRemoved).length > 1,
  );
  /** The spot of a new booking is chosen on the map, among those free in its days. */
  protected readonly isSpotChoiceOpen = signal(false);
  protected readonly newSpotIds = computed(() =>
    this.draft().spots.flatMap(({ spotId }) => spotId ?? []),
  );
  protected readonly newStay = computed<SpotStay | null>(() => {
    const { spots, dayPart } = this.draft();
    const { from, to } = spots.at(0) ?? {};
    return this.isNew() && from && to ? { from, to, dayPart: dayPart ?? DayPart.FullDay } : null;
  });
  private readonly priceChange = computed(() => {
    const reservation = this.reservation();
    const draft = this.draft();
    return (
      reservation &&
      priceChangeOf(
        reservation,
        this.requestOf(reservation, draftOf(reservation)),
        this.requestOf(reservation, draft),
        draft.spots.map(({ isRemoved }) => isRemoved),
      )
    );
  });
  /** Only what changes the price asks for it again. */
  private readonly quoteRequests = computed<readonly QuoteRequest[]>(
    () =>
      (!this.isAmountsDenied() &&
        this.detailForm.spots().valid() &&
        this.priceChange()?.requests) ||
      [],
    { equal: (one, other) => comparableJson(one) === comparableJson(other) },
  );
  private readonly quotesRead = toSignal(
    toObservable(this.quoteRequests).pipe(
      switchMap((requests) =>
        requests.length
          ? timer(QUOTE_DEBOUNCE).pipe(
              switchMap(() => this.quotesOf(requests)),
              map((quotes) => ({ requests, quotes, problem: null })),
              catchError((error: unknown) =>
                of({ requests, quotes: null, problem: toApiProblem(error) }),
              ),
            )
          : of(null),
      ),
    ),
    { initialValue: null },
  );
  /** The answer to what the form asks now; `null` while it is on its way. */
  private readonly quoteAnswer = computed(() => {
    const read = this.quotesRead();
    return read?.requests === this.quoteRequests() ? read : null;
  });
  /** The booking with the changes of the form and what they would cost, before Salva. */
  protected readonly summary = computed(() => {
    const reservation = this.reservation();
    const priceChange = this.priceChange();
    return (
      reservation &&
      priceChange &&
      estimatedReservationOf(
        reservation,
        { ...priceChange, requests: this.quoteRequests() },
        this.quoteAnswer()?.quotes ?? null,
        this.packageOptions(),
      )
    );
  });
  protected readonly estimate = computed<EstimateState | null>(() => {
    if (!this.quoteRequests().length) {
      const priceChange = this.priceChange();
      return !this.isAmountsDenied() &&
        priceChange?.isUncertain &&
        !priceChange.repriced.includes(true)
        ? EstimateState.Unavailable
        : null;
    }
    const answer = this.quoteAnswer();
    return !answer
      ? EstimateState.Pending
      : answer.quotes
        ? EstimateState.Ready
        : EstimateState.Unavailable;
  });
  protected readonly estimateErrorMessage = this.errorText.message(
    computed(() => {
      const problem = this.quoteAnswer()?.problem ?? null;
      return problem && this.isKnownAfterSave(problem) ? null : problem;
    }),
  );

  /** The moves of the booking under the spot they brought the days to. */
  protected readonly movesByLine = computed(() => {
    const moves = new Map<string, ReservationMove[]>();
    const reservation = this.reservation();
    for (const move of reservation?.moves ?? []) {
      const line = reservation?.lines.find(
        ({ spotId, from, to }) =>
          spotId === move.toSpotId &&
          !!from &&
          !!to &&
          !!move.from &&
          from <= move.from &&
          move.from <= to,
      );
      if (line?.id) {
        moves.set(line.id, [...(moves.get(line.id) ?? []), move]);
      }
    }
    return moves;
  });
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly lastEntrance = computed(() => {
    const enteredAt = this.reservation()?.entrances.at(0)?.enteredAt ?? null;
    return (
      enteredAt && {
        date: this.formats().localDay(enteredAt),
        time: this.formats().time(enteredAt),
      }
    );
  });
  protected readonly updated = computed(() => {
    const reservation = this.reservation();
    return reservation?.updatedAt
      ? {
          date: this.formats().localDay(reservation.updatedAt),
          time: this.formats().time(reservation.updatedAt),
          user: reservation.updatedByName,
        }
      : null;
  });

  constructor() {
    this.unsaved.watch(this);
    effect((onCleanup) => {
      this.reloads();
      this.dataReload?.();
      const isNew = this.isNew();
      const idReservation = this.idReservation();
      const isAmountsDenied = this.isAmountsDenied();
      if (this.idProperty() === null || (!isNew && idReservation === null)) {
        return;
      }
      const subscription = untracked(() =>
        idReservation === null ? this.start() : this.load(idReservation, isAmountsDenied),
      );
      onCleanup(() => subscription.unsubscribe());
    });
    effect(() => {
      if (this.idProperty() !== null) {
        untracked(() => {
          this.agreementPartners.load();
          this.packages.load();
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.acting?.unsubscribe();
    this.printing?.unsubscribe();
    this.sendingSummary?.unsubscribe();
    this.unsaved.unwatch(this);
    this.agreementPartners.destroy();
    this.packages.destroy();
  }

  hasUnsavedChanges(): boolean {
    return comparableJson(this.draft()) !== comparableJson(this.savedDraft);
  }

  protected reload(): void {
    this.reloads.update((reloads) => reloads + 1);
  }

  protected leave(): void {
    void this.router.navigateByUrl(this.backUrl);
  }

  protected save(andLeave: boolean): void {
    const reservation = this.reservation();
    const idReservation = this.idReservation();
    if (!this.canSave() || !reservation || idReservation === null) {
      return;
    }
    void submit(this.detailForm, async (): Promise<TreeValidationResult> => {
      this.isSaving.set(true);
      this.leavesAfterSave.set(andLeave);
      this.saveError.set(null);
      try {
        const saved = await firstValueFrom(
          this.reservations.saveReservation(
            idReservation,
            this.requestOf(reservation, this.draft()),
            reservation.version,
          ),
        );
        this.show(saved);
        if (andLeave) {
          this.leave();
        } else {
          this.saved.set(true);
        }
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (problem.code === ApiErrorCode.BookingVersionConflict) {
          this.isConflictPending = true;
          this.draft.set(this.savedDraft);
          this.detailForm().reset();
          this.reload();
          return undefined;
        }
        if (problem.code === ApiErrorCode.BookingCustomerNameRequired) {
          return apiFieldError(this.detailForm.fullName, problem.code);
        }
        return apiFieldErrorsOrGeneral(
          {
            ...problem,
            errors: problem.errors?.map((fieldError) => ({
              ...fieldError,
              field: fieldError.field.replace(CUSTOMER_FIELD, ''),
            })),
          },
          this.detailForm,
          (general) => this.saveError.set(general),
        );
      } finally {
        this.isSaving.set(false);
      }
    });
  }

  /**
   * Check-in or check-out with its own API, apart from Salva. The answer keeps what the user changed
   * and has not saved yet; a booking gone (404) or cancelled meanwhile (409) is read again.
   */
  protected act(action: string): void {
    if (action === ReservationDetailAction.CheckIn) {
      this.run(this.reservations.checkIn, (problem) => {
        this.actionError.set(problem);
        this.isActionErrorShown.set(true);
      });
    } else if (action === ReservationDetailAction.CheckOut) {
      this.checkOutError.set(null);
      this.isCheckOutAsked.set(true);
    } else if (action === ReservationDetailAction.ReportEntrance) {
      this.entranceError.set(null);
      this.idEntranceChoice.set(ALL_SPOTS);
      this.isEntranceAsked.set(true);
    } else if (action === ReservationDetailAction.ShowCode) {
      this.isBookingCodeShown.set(true);
    } else if (action === ReservationDetailAction.SendSummary) {
      this.openSendSummary();
    } else if (action === ReservationDetailAction.SendPayment) {
      this.paymentLinkError.set(null);
      this.isPaymentEmailNotSent.set(false);
      this.isPaymentLinkAsked.set(true);
    } else if (action === ReservationDetailAction.SplitBill) {
      this.splitError.set(null);
      this.splitReservations.set([]);
      this.isSplitAsked.set(true);
    } else if (action === ReservationDetailAction.ApplyDiscount) {
      this.discountError.set(null);
      this.isDiscountAsked.set(true);
    } else if (action === ReservationDetailAction.ApplyDiscountCode) {
      this.codeError.set(null);
      this.isCodeAsked.set(true);
    } else if (action === ReservationDetailAction.AddSurcharge) {
      this.surchargeError.set(null);
      this.isSurchargeAsked.set(true);
    } else if (action === ReservationDetailAction.Print) {
      if (this.hasUnsavedChanges()) {
        this.isSummaryAsked.set(true);
      } else {
        void this.printSummary();
      }
    } else if (action === ReservationDetailAction.History) {
      this.isHistoryShown.set(true);
    } else if (action === ReservationDetailAction.Renew) {
      this.isRenewAsked.set(true);
    } else if (action === ReservationDetailAction.Cancel) {
      this.isCancelAsked.set(true);
    }
  }

  /**
   * The link of the booking as saved. Left without its email, it can be sent again: the new link takes
   * its place. When what is left to pay is no longer the one shown, the booking is read again.
   */
  protected sendPaymentLink(request: CreatePaymentLinkRequest): void {
    const idReservation = this.idReservation();
    if (idReservation === null || this.isActing() || this.isSaving()) {
      return;
    }
    this.paymentLinkError.set(null);
    this.isPaymentEmailNotSent.set(false);
    this.isActing.set(true);
    this.acting?.unsubscribe();
    this.acting = this.reservations.createPaymentLink(idReservation, request).subscribe({
      next: (isEmailSent) => {
        this.isActing.set(false);
        this.isPaymentEmailNotSent.set(!isEmailSent);
        this.isPaymentLinkAsked.set(!isEmailSent);
        this.isPaymentLinkSent.set(isEmailSent);
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        const [fieldError] = problem.errors ?? [];
        this.isActing.set(false);
        this.paymentLinkError.set(
          fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
        );
        if (
          problem.status === HttpStatusCode.NotFound ||
          problem.status === HttpStatusCode.Conflict ||
          problem.code === ApiErrorCode.PaymentLinkOverBalance
        ) {
          this.reload();
        }
      },
    });
  }

  /** The PDF in a new tab, as "Stampa" of the table of the bookings; saved when the tab is blocked. */
  protected async printSummary(): Promise<void> {
    const idReservation = this.idReservation();
    if (idReservation === null || this.isSummaryLoading()) {
      return;
    }
    const tab = this.fileDownload.openTab();
    this.isSummaryAsked.set(false);
    this.isSummaryLoading.set(true);
    try {
      const file = await firstValueFrom(this.reservations.reservationPdf(idReservation));
      if (tab) {
        this.fileDownload.show(file, tab);
      } else {
        this.fileDownload.save(file, PDF_FALLBACK_NAME);
      }
    } catch (error: unknown) {
      const problem = toApiProblem(error);
      tab?.close();
      this.actionError.set(problem);
      this.isActionErrorShown.set(true);
      // Not on any 404: reading the booking again loses the changes not saved.
      if (problem.code === ApiErrorCode.BookingReservationNotFound) {
        this.reload();
      }
    } finally {
      this.isSummaryLoading.set(false);
    }
  }

  protected openPrint(print: ReservationPrint): void {
    if (this.loadingPrint() !== null) {
      return;
    }
    this.print.set(print);
    this.loadingPrint.set(print);
    this.printing = this.readBathhouse().subscribe({
      next: () => {
        this.loadingPrint.set(null);
        this.isPrintShown.set(true);
      },
      error: (error: unknown) => {
        this.loadingPrint.set(null);
        this.printProblem.set(toApiProblem(error));
      },
    });
  }

  protected openSendSummary(): void {
    if (this.isSendSummaryLoading()) {
      return;
    }
    this.isSendSummaryLoading.set(true);
    this.sendingSummary = this.readBathhouse().subscribe({
      next: () => {
        this.isSendSummaryLoading.set(false);
        this.isSendSummaryShown.set(true);
      },
      error: (error: unknown) => {
        this.isSendSummaryLoading.set(false);
        this.sendSummaryProblem.set(toApiProblem(error));
      },
    });
  }

  /** The data of the property, read with the first popup that shows them. */
  private readBathhouse(): Observable<BathhouseGeneralInformation> {
    const bathhouse = this.bathhouse();
    return bathhouse
      ? of(bathhouse)
      : this.catalog.bathhouseConfigurationGeneral().pipe(tap((read) => this.bathhouse.set(read)));
  }

  /** An empty booking takes the place of this one, with its customer as saved. */
  protected createReservation(): void {
    void this.router.navigate(reservationDetailUrl(NEW_RESERVATION), {
      state: {
        [RESERVATION_ORIGIN_STATE]: this.origin,
        [RESERVATION_SOURCE_STATE]: this.idReservation(),
      },
    });
  }

  protected chooseSpot([spot]: readonly ChosenMapSpot[]): void {
    const { id: spotId, label: spotLabel, spotType, sectorId, sectorName, isArea } = spot;
    this.reservation.update(
      (reservation) =>
        reservation && {
          ...reservation,
          lines: reservation.lines.map((line) => ({
            ...line,
            spotId,
            spotLabel,
            spotType,
            sectorId,
            sectorName,
            isArea,
          })),
        },
    );
    this.draft.update((draft) => ({
      ...draft,
      spots: draft.spots.map((spotDraft) => ({ ...spotDraft, spotId })),
    }));
  }

  /** Only Salva takes the spot away from the booking. */
  protected removeSpot(removed: number): void {
    this.draft.update((draft) => ({
      ...draft,
      spots: draft.spots.map((spot, index) =>
        index === removed ? { ...spot, isRemoved: true } : spot,
      ),
    }));
  }

  /** Another booking takes the place of this one, which asks first about the changes not saved. */
  protected openReservation(idReservation: string): void {
    this.isHistoryShown.set(false);
    void this.router.navigate(reservationDetailUrl(idReservation), {
      state: { [RESERVATION_ORIGIN_STATE]: this.origin },
    });
  }

  /** The new manual discount (`null` removes it), saved at once. */
  protected applyDiscount(discount: ReservationAdjustment | null): void {
    if (this.canChangePrices()) {
      this.saveAsRead(
        { manualDiscount: discount },
        (problem) => this.discountError.set(problem),
        () => this.isDiscountAsked.set(false),
      );
    }
  }

  /** The new surcharge (`null` removes it), saved at once. */
  protected addSurcharge(surcharge: ReservationAdjustment | null): void {
    if (this.canChangePrices()) {
      this.saveAsRead(
        { surcharge },
        (problem) => this.surchargeError.set(problem),
        () => this.isSurchargeAsked.set(false),
      );
    }
  }

  /** Name and dates as the page shows them. */
  protected readonly bookingLabel = (): string => {
    const reservation = this.reservation();
    return this.translateService.instant(BOOKING_LABEL_TEXT, {
      name: isolated(reservation?.customer?.fullName ?? NO_VALUE),
      from: isolated(this.formats().day(reservation?.from ?? null) ?? NO_VALUE),
      to: isolated(this.formats().day(reservation?.to ?? null) ?? NO_VALUE),
    }) as string;
  };

  /**
   * In the trash: back where the page was opened from, the changes not saved go with it. Left without
   * the email of the voucher, the booking is still there and so is the page.
   */
  protected afterCancel({ succeeded, failed: [failure] }: BulkResult): void {
    if (failure) {
      this.actionError.set({ status: 0, code: failure.code });
      this.isActionErrorShown.set(true);
      this.reload();
    } else if (succeeded.length) {
      this.unsaved.unwatch(this);
      this.leave();
    }
  }

  /** The popup shows the error; the booking is read again, as it is now. */
  protected afterCancelError(): void {
    this.reload();
  }

  /** The same API as the table of the bookings, with this booking alone. */
  protected async renew(): Promise<void> {
    const reservation = this.reservation();
    const idReservation = this.idReservation();
    if (!reservation || idReservation === null || this.isRenewing() || this.isActing()) {
      return;
    }
    this.isRenewAsked.set(false);
    this.isRenewing.set(true);
    try {
      const {
        failed: [failure],
      } = await firstValueFrom(this.reservations.renewReservations([idReservation]));
      this.renewProblem.set(null);
      this.renewFailureLines.set(failure ? [this.renewFailureLine(reservation, failure.code)] : []);
      if (
        failure?.code === ApiErrorCode.BookingReservationNotFound ||
        failure?.code === ApiErrorCode.BookingReservationCancelled
      ) {
        this.reload();
      }
    } catch (error: unknown) {
      const problem = toApiProblem(error);
      const [fieldError] = problem.errors ?? [];
      this.renewProblem.set(
        fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
      );
      this.renewFailureLines.set([]);
    } finally {
      this.isRenewing.set(false);
    }
    const isFailed = this.renewProblem() !== null || this.renewFailureLines().length > 0;
    this.isRenewFailureShown.set(isFailed);
    this.isRenewedShown.set(!isFailed);
  }

  /** Name and dates as the page shows them, then the reason, as in the table of the bookings. */
  private renewFailureLine(reservation: Reservation, code: string): string {
    const reason = RENEW_REASONS[code];
    return this.translateService.instant(`${RENEW_FAILURE_TEXTS}.line`, {
      name: isolated(reservation.customer?.fullName ?? NO_VALUE),
      from: isolated(this.formats().day(reservation.from) ?? NO_VALUE),
      to: isolated(this.formats().day(reservation.to) ?? NO_VALUE),
      reason: reason
        ? (this.translateService.instant(`${RENEW_FAILURE_TEXTS}.reasons.${reason}`) as string)
        : this.errorText.instant(code),
    }) as string;
  }

  /**
   * A booking for each spot, this one left with the first: the changes not saved are lost, as the popup
   * says. The payments follow the spots, so they are read again; so is the booking whose amounts are
   * no longer the ones divided.
   */
  protected split(request: SplitReservationRequest): void {
    this.run(
      (idReservation) =>
        this.reservations.splitReservation(idReservation, request).pipe(
          tap((reservations) => {
            this.splitReservations.set(reservations);
            this.draft.set(this.savedDraft);
          }),
          map(([reservation]) => reservation),
        ),
      (problem) => {
        this.splitError.set(problem);
        if (
          problem.code === ApiErrorCode.BookingSplitSharesInvalid ||
          problem.code === ApiErrorCode.BookingSplitNeedsTwoSpots
        ) {
          this.reload();
        }
      },
      () => this.reload(),
    );
  }

  /** The new discount code (`null` removes it), saved at once. */
  protected applyDiscountCode(discountCode: string | null): void {
    this.saveAsRead(
      { discountCode },
      (problem) => this.codeError.set(problem),
      () => this.isCodeAsked.set(false),
    );
  }

  /**
   * The booking as read, with only `change`: what the user changed and has not saved stays in the
   * form, for Salva. A change made meanwhile by someone else reads the booking again, as Salva does.
   */
  private saveAsRead(
    change: Partial<SaveReservationRequest>,
    showError: (problem: ApiProblem) => void,
    close: () => void,
  ): void {
    const reservation = this.reservation();
    if (!reservation || !this.isEditable()) {
      return;
    }
    const request = { ...this.requestOf(reservation, this.savedDraft), ...change };
    this.run(
      (idReservation) =>
        this.reservations.saveReservation(idReservation, request, reservation.version),
      (problem) => {
        if (problem.code === ApiErrorCode.BookingVersionConflict) {
          this.isConflictPending = true;
          close();
          this.reload();
          return;
        }
        const [fieldError] = problem.errors ?? [];
        showError(
          fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
        );
      },
      close,
    );
  }

  /** The entrance of today on the spot chosen, or on each spot still to enter: one call per spot. */
  protected reportEntrance(): void {
    const choice = this.idEntranceChoice();
    const idLines =
      choice === ALL_SPOTS
        ? this.entranceLines().flatMap(({ id }) => (id === null ? [] : [id]))
        : choice === null
          ? []
          : [choice];
    if (!idLines.length) {
      return;
    }
    this.run(
      (idReservation) =>
        from(idLines).pipe(
          concatMap((idLine) => this.reservations.reportEntrance(idReservation, idLine)),
          last(),
        ),
      (problem) => this.entranceError.set(problem),
      () => this.isEntranceAsked.set(false),
    );
  }

  protected openAbsences(line: ReservationDetailLine): void {
    this.absencesError.set(null);
    this.isSaveFirstShown.set(false);
    this.idAbsencesLine.set(line.id);
    this.isAbsencesAsked.set(true);
  }

  protected addAbsences(absences: ScheduledAbsences): void {
    const lineId = this.idAbsencesLine();
    this.isSaveFirstShown.set(this.isNew());
    this.absencesError.set(null);
    this.run(
      (idReservation) =>
        this.reservations.releaseDays(idReservation, {
          kind: ReleaseKind.Absence,
          lineId,
          ...absences,
        }),
      (problem) => this.absencesError.set(problem),
      () => this.isAbsencesAsked.set(false),
    );
  }

  protected askWithdraw(day: ReleasedDay): void {
    this.absencesError.set(null);
    this.withdrawError.set(null);
    this.dayToWithdraw.set(day);
    this.isWithdrawAsked.set(true);
  }

  protected withdrawDay(): void {
    const idOffer = this.dayToWithdraw()?.offerId;
    if (!idOffer) {
      return;
    }
    this.run(
      (idReservation) => this.reservations.withdrawReleasedDays(idReservation, [idOffer]),
      (problem) => this.withdrawError.set(problem),
      () => this.isWithdrawAsked.set(false),
    );
  }

  protected checkOut(): void {
    this.run(
      this.reservations.checkOut,
      (problem) => this.checkOutError.set(problem),
      () => this.isCheckOutAsked.set(false),
    );
  }

  private run(
    call: (idReservation: string) => Observable<Reservation>,
    showError: (problem: ApiProblem) => void,
    done?: () => void,
  ): void {
    const idReservation = this.idReservation();
    if (idReservation === null || this.isActing() || this.isSaving()) {
      return;
    }
    this.isActing.set(true);
    this.acting?.unsubscribe();
    this.acting = call(idReservation).subscribe({
      next: (reservation) => {
        this.showAction(reservation);
        this.isActing.set(false);
        done?.();
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        this.isActing.set(false);
        showError(problem);
        if (
          problem.status === HttpStatusCode.NotFound ||
          problem.status === HttpStatusCode.Conflict
        ) {
          this.reload();
        }
      },
    });
  }

  /** The booking after check-in or check-out, with the changes not saved yet still in the form. */
  private showAction(reservation: Reservation): void {
    const draft = this.hasUnsavedChanges() ? this.draft() : null;
    this.show(reservation);
    if (draft) {
      this.draft.set(draft);
    }
  }

  private load(idReservation: string, isAmountsDenied: boolean): Subscription {
    this.error.set(null);
    this.saveError.set(null);
    this.isLoading.set(true);
    return forkJoin({
      reservation: this.reservations.reservation(idReservation),
      entries: isAmountsDenied ? of([]) : this.reservations.paymentEntries(idReservation),
    }).subscribe({
      next: ({ reservation, entries }) => {
        this.show(reservation);
        this.entries.set(entries);
        this.isLoading.set(false);
        if (this.isConflictPending) {
          this.isConflictPending = false;
          this.isConflictShown.set(true);
        }
      },
      error: (error: unknown) => this.showReadError(error),
    });
  }

  private showReadError(error: unknown): void {
    this.reservation.set(null);
    this.draft.set(this.savedDraft);
    this.entries.set([]);
    this.error.set(toApiProblem(error));
    this.isLoading.set(false);
  }

  /**
   * A new booking for today, with the customer of the booking it was opened from: the one still on
   * the page, or read again when the page is reloaded.
   */
  private start(): Subscription {
    const idSource = sourceOf(this.location.getState());
    const shown = this.reservation();
    const source: Observable<Reservation | null> =
      idSource === null || shown?.id === idSource
        ? of(idSource === null ? null : shown)
        : this.reservations.reservation(idSource);
    this.error.set(null);
    this.saveError.set(null);
    this.isLoading.set(true);
    return source.subscribe({
      next: (read) => {
        const reservation = newReservationOf(read, utcDayStart(this.dateAdapter.today()));
        this.show(reservation, {
          ...draftOf(reservation),
          isGeneric: read !== null && read.customer === null,
          isDaily: false,
        });
        this.entries.set([]);
        this.isLoading.set(false);
      },
      error: (error: unknown) => this.showReadError(error),
    });
  }

  /** The form starts again from the booking read or saved. */
  private show(reservation: Reservation, draft = draftOf(reservation)): void {
    this.savedDraft = draft;
    this.draft.set(this.savedDraft);
    this.detailForm().reset();
    this.reservation.set(reservation);
  }

  /** The answers to `requests`, also for their errors; none when only Salva knows the price. */
  private quotesOf(requests: readonly QuoteRequest[]): Observable<Quote[] | null> {
    const { repeatedPackages: packages = [], isUncertain = false } = this.priceChange() ?? {};
    return forkJoin([
      forkJoin(requests.map((request) => this.priceLists.quote(request))),
      packages.length
        ? forkJoin(packages.map((id) => this.priceLists.selectedPackage(id)))
        : of([]),
    ]).pipe(
      map(([quotes, read]) =>
        isUncertain || read.some(({ isCumulative }) => isCumulative) ? null : quotes,
      ),
    );
  }

  /** Salva also accepts the online only packages and additionals the booking already has. */
  private isKnownAfterSave({ code, args }: ApiProblem): boolean {
    if (code !== ApiErrorCode.PricingPackageOnlineOnly) {
      return NO_ESTIMATE_CODES.includes(code);
    }
    const kept = this.reservation()?.lines.map(({ priceListId }) => priceListId) ?? [];
    const chosen = this.priceChange()?.after.spots.filter(
      ({ priceListId }) => !kept.includes(priceListId),
    );
    const refused = String(args?.['priceListName'] ?? '');
    return !chosen?.some(({ priceListId }) =>
      sameText(this.packageOptions().find(({ value }) => value === priceListId)?.label, refused),
    );
  }

  /**
   * The whole booking as read, with the changes of the form. Check-in, check-out, Pagato, payment
   * method, marketing consent and Giornaliero are not in this request; services and tables are left
   * out, which for the backend means unchanged.
   */
  private requestOf(
    reservation: Reservation,
    draft: ReservationDetailDraft,
  ): SaveReservationRequest {
    const spots = reservation.lines.flatMap((line, index) =>
      draft.spots[index].isRemoved ? [] : spotInputOf(line, draft.spots[index]),
    );
    const days = spots
      .flatMap(({ from, to }) => [from, to])
      .filter((day): day is string => day !== null)
      .sort();
    const amounts = reservation.amounts;
    return {
      customer: this.customerInputOf(reservation, draft),
      from: days.at(0) ?? reservation.from,
      to: days.at(-1) ?? reservation.to,
      dayPart: draft.dayPart,
      seasonal: draft.seasonal,
      spots,
      discountCode: amounts?.discountCode ?? null,
      manualDiscount: amounts?.manualDiscount ?? null,
      surcharge: amounts?.surcharge ?? null,
      priceOverride: draft.priceOverride,
      note: trimmedText(draft.note),
      customerTags: [...draft.customerTags],
      guests: draft.guests.map((guest) => onlyFieldsOf(ReservationGuest, guest)),
      confirmBlacklisted: false,
      confirmCapacity: false,
    };
  }

  /** The same contact by its id while its details are the ones read; otherwise found or made from them. */
  private customerInputOf(
    reservation: Reservation,
    draft: ReservationDetailDraft,
  ): ReservationCustomerInput {
    const customer = reservation.customer;
    return {
      customerId: customer && !draft.isGeneric && this.isSameContact(draft) ? customer.id : null,
      ...this.contactOf(draft),
      isGeneric: draft.isGeneric,
    };
  }

  /** Where the quantity is: `spots`, the spot, `additionalQuantities`, the additional. */
  private isUnlistedAdditional([, spot, , additional]: readonly string[]): boolean {
    const line = this.reservation()?.lines[Number(spot)];
    return line?.additionals[Number(additional)]?.priceListId === null;
  }

  private isSameContact(draft: ReservationDetailDraft): boolean {
    const customer = this.reservation()?.customer ?? null;
    return (
      customer !== null &&
      comparableJson(this.contactOf(draft)) === comparableJson(this.contactOf(customer))
    );
  }

  /** As the backend takes a contact: no empty texts, the prefix only with a number. */
  private contactOf({
    fullName,
    email,
    phoneCountryCode,
    phone,
  }: Pick<ReservationDetailDraft, 'fullName' | 'email' | 'phoneCountryCode' | 'phone'>) {
    return {
      fullName: trimmedText(fullName),
      email: trimmedText(email),
      phoneCountryCode: this.phonePrefix.prefixFor(phone, phoneCountryCode),
      phone: trimmedText(phone),
    };
  }
}

/** A booking not saved yet: one day, the whole of it, on a spot still to choose. */
function newReservationOf(source: Reservation | null, day: string): Reservation {
  return {
    ...new Reservation(),
    from: day,
    to: day,
    customer: source?.customer ?? null,
    amounts: { ...new ReservationDetailAmounts(), total: 0, deposit: 0, balanceDue: 0 },
    lines: [{ ...new ReservationDetailLine(), from: day, to: day, dayPart: DayPart.FullDay }],
  };
}

function draftOf(reservation: Reservation): ReservationDetailDraft {
  const customer = reservation.customer;
  const amounts = reservation.amounts;
  const spotDays = new Set(reservation.lines.flatMap(({ from, to }) => [from, to]));
  return {
    hasMarketingConsent: customer?.marketingConsent === MarketingConsent.Granted,
    isGeneric: customer === null,
    fullName: customer?.fullName ?? null,
    phoneCountryCode: customer?.phoneCountryCode ?? null,
    phone: customer?.phone ?? null,
    email: customer?.email ?? null,
    guests: reservation.guests.map((guest) => ({ ...guest })),
    isDaily: !reservation.isSeasonal && spotDays.size === 1 && !spotDays.has(null),
    seasonal: reservation.isSeasonal === true,
    dayPart: reservation.lines.at(0)?.dayPart ?? null,
    spots: reservation.lines.map((line): ReservationSpotDraft => ({
      spotId: line.spotId,
      from: line.from,
      to: line.to,
      priceListId: line.priceListId,
      agreementPartnerId: line.agreementPartnerId ?? NO_AGREEMENT,
      hasVoucher: line.voucherPriceListId !== null,
      additionalQuantities: line.additionals.map(({ quantity }) => quantity),
      isRemoved: false,
    })),
    customerTags: [...reservation.customerTags],
    priceOverride: amounts?.priceOverride ?? null,
    isMarkedPaid: amounts?.isMarkedPaid === true,
    paymentMode: amounts?.prevalentPaymentMode ?? null,
    note: reservation.note,
  };
}

/**
 * A spot as the backend saves it: the package only without the agreement's price list, which (with
 * the voucher) stays only with the same partner; manual price, seats and additionals as read.
 */
function spotInputOf(
  line: ReservationDetailLine,
  spot: ReservationSpotDraft,
): ReservationSpotInput {
  const agreementPartnerId = spot.agreementPartnerId || null;
  const isSamePartner = agreementPartnerId === line.agreementPartnerId;
  const agreementPriceListId = agreementPriceListOf(line, agreementPartnerId);
  return {
    spotId: line.spotId,
    from: spot.from,
    to: spot.to,
    priceListId: agreementPriceListId ? null : spot.priceListId,
    agreementPartnerId,
    agreementPriceListId,
    voucherPriceListId: isSamePartner && spot.hasVoucher ? line.voucherPriceListId : null,
    manualPrice: line.manualPrice,
    seats: line.isArea ? line.seats : null,
    additionals: line.additionals
      .map((additional, index) => ({
        priceListId: additional.priceListId,
        quantity: spot.additionalQuantities[index] ?? additional.quantity,
        dates: [...additional.dates],
      }))
      .filter(({ priceListId }) => priceListId !== null),
  };
}
