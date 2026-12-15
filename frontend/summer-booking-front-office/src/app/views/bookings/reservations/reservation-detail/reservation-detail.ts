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
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormField,
  MAX_LENGTH,
  TreeValidationResult,
  applyEach,
  applyWhen,
  disabled,
  form,
  max,
  metadata,
  min,
  required,
  submit,
} from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { HttpStatusCode } from '@angular/common/http';
import { Subscription, firstValueFrom, forkJoin, map, of } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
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
import { ReservationCustomerBox } from '../../../../components/management/bookings/reservation-detail/reservation-customer-box/reservation-customer-box';
import { ReservationEntrancesPopup } from '../../../../components/management/bookings/reservation-detail/reservation-entrances-popup/reservation-entrances-popup';
import { reservationFormatsOf } from '../../../../components/management/bookings/reservation-detail/reservation-formats';
import { ReservationPayments } from '../../../../components/management/bookings/reservation-detail/reservation-payments/reservation-payments';
import {
  NO_AGREEMENT,
  ReservationSpotBox,
} from '../../../../components/management/bookings/reservation-detail/reservation-spot-box/reservation-spot-box';
import { ReservationSummary } from '../../../../components/management/bookings/reservation-detail/reservation-summary/reservation-summary';
import { VersionConflictPopup } from '../../../../components/management/version-conflict-popup/version-conflict-popup';
import { comparableJson, trimmedText } from '../../../../components/shared/forms/text-comparison';
import {
  emailAddress,
  phoneNumber,
  requiredText,
} from '../../../../components/shared/forms/validators';
import {
  Button,
  ButtonAppearance,
  ButtonSize,
} from '../../../../components/shared/ui/buttons/button/button';
import { Checkbox } from '../../../../components/shared/ui/checkboxes/checkbox/checkbox';
import { DATA_RELOAD } from '../../../../components/shared/ui/data/data-reload';
import { MessagePopup } from '../../../../components/shared/ui/dialogs/message-popup/message-popup';
import { FilledTextarea } from '../../../../components/shared/ui/inputs/filled-textarea/filled-textarea';
import { SelectOption } from '../../../../components/shared/ui/selects/select/select';
import { PageSpinner } from '../../../../components/shared/ui/spinners/page-spinner/page-spinner';
import { SectionTitle } from '../../../../components/shared/ui/titles/section-title/section-title';
import { Permission } from '../../../../entities/auth/permission';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationCustomerInput } from '../../../../entities/bookings/reservation-customer-input';
import { ReservationDetailDraft } from '../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ReservationMove } from '../../../../entities/bookings/reservation-move';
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
import { MarketingConsent } from '../../../../entities/enums/marketing-consent';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { ReservationStatus } from '../../../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { LedgerEntry } from '../../../../entities/payment/ledger-entry';
import { PHONE_MAX_LENGTH } from '../../../../entities/settings/user-management/create-user-request';
import { MAX_EMAIL_LENGTH } from '../../../../entities/shared/email-address';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import {
  RESERVATIONS_URL,
  RESERVATION_ID_PARAM,
  RESERVATION_ORIGIN_STATE,
} from '../../bookings-pages';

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

/**
 * The page of a booking, opened from the list of the bookings or from Mappa: what the booking is
 * (customer, spots, services, note) and what it costs (summary, payments, receipts, entrances). It
 * opens ready to be changed; Salva sends the whole booking as read, with the changes.
 */
@Component({
  selector: 'app-reservation-detail',
  imports: [
    Button,
    Checkbox,
    FilledTextarea,
    FormField,
    MessagePopup,
    PageSpinner,
    ReservationCustomerBox,
    ReservationEntrancesPopup,
    ReservationPayments,
    ReservationSpotBox,
    ReservationSummary,
    RouterLink,
    SectionTitle,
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
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly permissions = inject(PermissionBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly backIcon = '/assets/images/GeneralIcon_Previous.svg';
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly servicesIcon = ['/assets/images/Beachmap_Services.svg'] as const;
  protected readonly attachIcon = ['/assets/images/UserManagement_ActionAttachment.svg'] as const;

  private readonly origin = originOf(inject(Location).getState());
  protected readonly backUrl = BACK_URLS[this.origin];
  protected readonly leaveTexts = LEAVE_TEXTS[this.origin];
  private readonly idReservation = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get(RESERVATION_ID_PARAM))),
    { initialValue: null },
  );
  private readonly idProperty = computed(() => this.auth.user()?.propertyId ?? null);
  private readonly isAmountsDenied = this.permissions.isDenied(Permission.BookingsAmounts);
  private readonly isWriteDenied = this.permissions.isDenied(Permission.BookingsWrite);
  private readonly isPricingDenied = this.permissions.isDenied(Permission.BookingsPricing);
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
  /** A new contact without a name is refused by the backend; the same contact goes by its id. */
  private readonly isNewCustomer = computed(() => {
    const draft = this.draft();
    return !draft.isGeneric && !this.isSameContact(draft);
  });
  protected readonly detailForm = form(this.draft, (path) => {
    disabled(path, () => !this.isEditable() || this.isSaving());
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
      required(spot.from);
      required(spot.to);
      applyEach(spot.additionalQuantities, (quantity) => {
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
    () => this.isEditable() && !this.isSaving() && this.detailForm().valid(),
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
      const idReservation = this.idReservation();
      const isAmountsDenied = this.isAmountsDenied();
      if (this.idProperty() === null || idReservation === null) {
        return;
      }
      const subscription = untracked(() => this.load(idReservation, isAmountsDenied));
      onCleanup(() => subscription.unsubscribe());
    });
    effect(() => {
      if (this.idProperty() !== null) {
        untracked(() => this.agreementPartners.load());
      }
    });
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.agreementPartners.destroy();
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
      error: (error: unknown) => {
        this.reservation.set(null);
        this.entries.set([]);
        this.error.set(toApiProblem(error));
        this.isLoading.set(false);
      },
    });
  }

  /** The form starts again from the booking read or saved. */
  private show(reservation: Reservation): void {
    this.savedDraft = draftOf(reservation);
    this.draft.set(this.savedDraft);
    this.detailForm().reset();
    this.reservation.set(reservation);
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
    const spots = reservation.lines.map((line, index) => spotInputOf(line, draft.spots[index]));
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
      guests: [...reservation.guests],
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

function draftOf(reservation: Reservation): ReservationDetailDraft {
  const customer = reservation.customer;
  const amounts = reservation.amounts;
  const spotDays = new Set(reservation.lines.flatMap(({ from, to }) => [from, to]));
  return {
    isCheckedIn: !!reservation.checkedInAt,
    isCheckedOut: !!reservation.checkedOutAt,
    hasMarketingConsent: customer?.marketingConsent === MarketingConsent.Granted,
    isGeneric: customer === null,
    fullName: customer?.fullName ?? null,
    phoneCountryCode: customer?.phoneCountryCode ?? null,
    phone: customer?.phone ?? null,
    email: customer?.email ?? null,
    isDaily: !reservation.isSeasonal && spotDays.size === 1 && !spotDays.has(null),
    seasonal: reservation.isSeasonal === true,
    dayPart: reservation.lines.at(0)?.dayPart ?? null,
    spots: reservation.lines.map((line): ReservationSpotDraft => ({
      from: line.from,
      to: line.to,
      priceListId: line.priceListId,
      agreementPartnerId: line.agreementPartnerId ?? NO_AGREEMENT,
      hasVoucher: line.voucherPriceListId !== null,
      additionalQuantities: line.additionals.map(({ quantity }) => quantity),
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
  const agreementPriceListId = isSamePartner ? line.agreementPriceListId : null;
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
