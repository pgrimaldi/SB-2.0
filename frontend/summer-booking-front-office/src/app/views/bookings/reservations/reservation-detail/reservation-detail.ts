import { Location } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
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
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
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
  validate,
  validateAsync,
} from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, Subscription, firstValueFrom, forkJoin, map, of } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import {
  ReservationDetailBehaviour,
  isVersionConflict,
} from '../../../../behaviours/bookings/reservation-detail.behaviour';
import { draftOf, newReservationOf } from '../../../../behaviours/bookings/reservation-draft';
import { isSameContact } from '../../../../behaviours/bookings/reservation-request';
import { utcDayStart } from '../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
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
import { ReservationAddSpotPopup } from '../../../../components/management/bookings/reservation-detail/reservation-add-spot-popup/reservation-add-spot-popup';
import { ReservationActions } from '../../../../components/management/bookings/reservation-detail/reservation-actions/reservation-actions';
import { ReservationAttachments } from '../../../../components/management/bookings/reservation-detail/reservation-attachments/reservation-attachments';
import { ReservationCustomerBox } from '../../../../components/management/bookings/reservation-detail/reservation-customer-box/reservation-customer-box';
import {
  busySpotsOf,
  daysOf,
  reservationFormatsOf,
} from '../../../../components/management/bookings/reservation-detail/reservation-formats';
import {
  maxQuantityOf,
  missingVoucherDaysOf,
  spotMenuOf,
  voucherMenuOf,
} from '../../../../components/management/bookings/reservation-detail/spot-menus';
import { ReservationPaymentLinkPopup } from '../../../../components/management/bookings/reservation-detail/reservation-payment-link-popup/reservation-payment-link-popup';
import { ReservationLastEntrance } from '../../../../components/management/bookings/reservation-detail/reservation-last-entrance/reservation-last-entrance';
import { ReservationLimitsPopup } from '../../../../components/management/bookings/reservation-detail/reservation-limits-popup/reservation-limits-popup';
import { ReservationPayments } from '../../../../components/management/bookings/reservation-detail/reservation-payments/reservation-payments';
import { ReservationPrepaidCard } from '../../../../components/management/bookings/reservation-detail/reservation-prepaid-card/reservation-prepaid-card';
import { ReservationSeasonalPopup } from '../../../../components/management/bookings/reservation-detail/reservation-seasonal-popup/reservation-seasonal-popup';
import { ReservationServices } from '../../../../components/management/bookings/reservation-detail/reservation-services/reservation-services';
import { ReservationSpotBox } from '../../../../components/management/bookings/reservation-detail/reservation-spot-box/reservation-spot-box';
import { ReservationSummary } from '../../../../components/management/bookings/reservation-detail/reservation-summary/reservation-summary';
import { VersionConflictPopup } from '../../../../components/management/version-conflict-popup/version-conflict-popup';
import { comparableJson, trimmedText } from '../../../../components/shared/forms/text-comparison';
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
import { DATA_RELOAD } from '../../../../components/shared/ui/data/data-reload';
import { ConfirmPopup } from '../../../../components/shared/ui/dialogs/confirm-popup/confirm-popup';
import { MessagePopup } from '../../../../components/shared/ui/dialogs/message-popup/message-popup';
import { FilledTextarea } from '../../../../components/shared/ui/inputs/filled-textarea/filled-textarea';
import { PageSpinner } from '../../../../components/shared/ui/spinners/page-spinner/page-spinner';
import { SectionTitle } from '../../../../components/shared/ui/titles/section-title/section-title';
import { Permission } from '../../../../entities/auth/permission';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationDetailDraft } from '../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { DayPart } from '../../../../entities/enums/day-part';
import { ReservationAdditionalInput } from '../../../../entities/bookings/reservation-additional-input';
import { ReservationSpotDraft } from '../../../../entities/bookings/reservation-spot-draft';
import {
  CUSTOMER_NAME_MAX_LENGTH,
  MAX_RESERVATION_DAYS,
  MAX_RESERVATION_PRICE,
  MAX_RESERVATION_SPOTS,
  MIN_ADDITIONAL_QUANTITY,
  NOTE_MAX_LENGTH,
  SaveReservationRequest,
} from '../../../../entities/bookings/save-reservation-request';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { ReservationServiceKind } from '../../../../entities/enums/reservation-service-kind';
import { SpotAvailabilityStatus } from '../../../../entities/enums/spot-availability-status';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem, ApiServiceLimit } from '../../../../entities/errors/api-problem';
import { PHONE_MAX_LENGTH } from '../../../../entities/settings/user-management/create-user-request';
import { MAX_EMAIL_LENGTH } from '../../../../entities/shared/email-address';
import { BookingMapService } from '../../../../services/api/booking/booking-map.service';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import {
  NEW_RESERVATION,
  RESERVATIONS_URL,
  RESERVATION_ID_PARAM,
  RESERVATION_ORIGIN_STATE,
  RESERVATION_SOURCE_STATE,
  RESERVATION_SPOT_STATE,
  reservationDetailUrl,
} from '../../bookings-pages';

const BACK_URLS: Readonly<Record<ReservationDetailOrigin, string>> = {
  [ReservationDetailOrigin.Reservations]: RESERVATIONS_URL,
  [ReservationDetailOrigin.Beachmap]: '/beachmap',
};

/** Two periods of the same spot with a day in common: the backend refuses them. */
const SPOT_OVERLAP_KIND = 'bookings.spots.overlap';
const MAX_DAYS_KIND = 'bookings.spots.max_days';
const SPOT_MISSING_KIND = 'bookings.spots.missing';
const ADDITIONAL_DAYS_KIND = 'bookings.spots.additional_days';
const VOUCHER_MIN_DAYS_KIND = 'bookings.spots.voucher_min_days';
const SPOT_OCCUPIED_KIND = 'bookings.spots.occupied';
const SERVICE_DAY_KIND = 'bookings.services.outside_stay';
const HOURLY_SERVICE_DAY_KIND = 'bookings.services.hourly_outside_stay';

/** The errors come named as in the request: `customer.email`, `reservation.customer.email` for a new booking. */
const FORM_FIELD_PREFIX = /^(?:reservation\.)?(?:customer\.)?/;

/** What goes past a check of the backend, once who saves confirms it. */
type SaveConfirmation = Partial<
  Pick<SaveReservationRequest, 'confirmBlacklisted' | 'confirmCapacity'>
>;

/** What comes once the booking is saved. */
enum AfterSave {
  Stay = 'stay',
  Leave = 'leave',
  SendLink = 'send_link',
}

const SAVED_TEXT = 'management.bookings.reservation_detail.saved.text';
const CREATED_TEXT = 'management.bookings.reservation_detail.saved.created';
/** Created with "Salva e invia link di pagamento", but it costs nothing. */
const NOTHING_DUE_TEXT = 'management.bookings.reservation_detail.saved.created_nothing_due';

/** Fields with no place for their error under them: it goes to the general message. */
const HIDDEN_FIELDS: readonly (keyof ReservationDetailDraft)[] = [
  'spots',
  'services',
  'dayPart',
  'seasonal',
  'customerTags',
  'phoneCountryCode',
];
/** As well, when the customer cannot be changed: a field that is off does not show its error. */
const FIXED_CUSTOMER_FIELDS: readonly (keyof ReservationDetailDraft)[] = [
  ...HIDDEN_FIELDS,
  'fullName',
  'phone',
  'email',
];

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

/** The spot clicked on Mappa, with its days; none when the new booking starts elsewhere. */
function spotOf(state: unknown): Partial<ReservationDetailLine> | null {
  const spot = (state as Record<string, Partial<ReservationDetailLine>> | null)?.[
    RESERVATION_SPOT_STATE
  ];
  return typeof spot?.spotId === 'string' ? spot : null;
}

/**
 * The page of a booking, opened from the list of the bookings or from Mappa: what the booking is
 * (customer, spots, services, note) and what it costs (summary, payments, receipts, entrances). It
 * opens ready to be changed; Salva sends the whole booking as read, with the changes. With
 * `NEW_RESERVATION` in place of the id it is the page of a booking not saved yet.
 *
 * The page reads the booking and saves its form; each part of it has its own logic and finds the
 * booking open in `ReservationDetailBehaviour`.
 */
@Component({
  selector: 'app-reservation-detail',
  imports: [
    Button,
    ConfirmPopup,
    FilledTextarea,
    FormField,
    MessagePopup,
    PageSpinner,
    ReadonlyCheckbox,
    ReservationActions,
    ReservationAttachments,
    ReservationAddSpotPopup,
    ReservationCustomerBox,
    ReservationLastEntrance,
    ReservationLimitsPopup,
    ReservationPaymentLinkPopup,
    ReservationPayments,
    ReservationPrepaidCard,
    ReservationSeasonalPopup,
    ReservationServices,
    ReservationSpotBox,
    ReservationSummary,
    RouterLink,
    RowOrStack,
    SectionTitle,
    TranslatePipe,
    VersionConflictPopup,
  ],
  providers: [ReservationDetailBehaviour],
  templateUrl: './reservation-detail.html',
  styleUrl: './reservation-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationDetail implements UnsavedChanges, OnDestroy {
  private readonly auth = inject(AuthBehaviour);
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly reservations = inject(ReservationsService);
  private readonly bookingMap = inject(BookingMapService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly permissions = inject(PermissionBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly backIcon = '/assets/images/GeneralIcon_Previous.svg';
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly spotsIcon = ['/assets/images/Beachmap_Package.svg'] as const;

  private readonly origin = originOf(this.location.getState());
  protected readonly backUrl = BACK_URLS[this.origin];
  /** The id in the address, or `NEW_RESERVATION`. */
  private readonly idParam = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get(RESERVATION_ID_PARAM))),
    { initialValue: null },
  );
  private readonly idProperty = computed(() => this.auth.user()?.propertyId ?? null);
  private readonly isAmountsDenied = this.permissions.isDenied(Permission.BookingsAmounts);
  private readonly isWriteDenied = this.permissions.isDenied(Permission.BookingsWrite);
  private readonly isPricingDenied = this.permissions.isDenied(Permission.BookingsPricing);
  private readonly isLinksDenied = this.permissions.isDenied(Permission.PaymentsLinks);

  protected readonly reservation = this.booking.reservation;
  protected readonly isNew = this.booking.isNew;
  protected readonly lines = this.booking.lines;
  protected readonly spots = computed(() => this.booking.draft().spots);
  protected readonly isLoading = this.booking.isLoading;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  /** A booking that is gone (404) or that the user may not read (403) is not read again. */
  protected readonly isRetryUseless = computed(() => {
    const status = this.error()?.status;
    return status === HttpStatusCode.NotFound || status === HttpStatusCode.Forbidden;
  });

  protected readonly isSaving = this.booking.isSaving;
  protected readonly AfterSave = AfterSave;
  protected readonly afterSave = signal(AfterSave.Stay);
  protected readonly saved = signal(false);
  protected readonly savedText = signal(SAVED_TEXT);
  /** The payment link of the booking just created. */
  protected readonly isLinkOpen = signal(false);
  /** Just created on this page: at its own address it is not read again. */
  private idCreated: string | null = null;
  protected readonly isConflictShown = signal(false);
  /** The limits that Salva goes past, to confirm. */
  protected readonly limits = signal<readonly ApiServiceLimit[]>([]);
  protected readonly areLimitsShown = signal(false);
  protected readonly isBlacklistShown = signal(false);
  private confirmation: SaveConfirmation = {};
  private readonly saveError = signal<ApiProblem | null>(null);
  protected readonly saveErrorMessage = this.errorText.message(this.saveError);
  protected readonly busySpots = computed(() =>
    busySpotsOf(
      this.saveError()?.conflicts ?? [],
      reservationFormatsOf(this.dateLanguage.locale()),
    ),
  );
  /** A new contact without a name is refused by the backend; the same contact goes by its id. */
  private readonly isNewCustomer = computed(() => {
    const draft = this.booking.draft();
    const customer = this.reservation()?.customer ?? null;
    return !draft.isGeneric && !isSameContact(customer, draft, this.phonePrefix);
  });
  protected readonly detailForm = form(this.booking.draft, (path) => {
    disabled(path, () => !this.booking.isEditable() || this.isSaving() || this.booking.isActing());
    for (const contact of [path.fullName, path.phoneCountryCode, path.phone, path.email]) {
      disabled(contact, ({ valueOf }) => this.booking.isCustomerFixed() || valueOf(path.isGeneric));
    }
    disabled(path.isGeneric, () => this.booking.isCustomerFixed());
    applyWhen(
      path,
      () => this.isNewCustomer(),
      (customer) => requiredText(customer.fullName),
    );
    metadata(path.fullName, MAX_LENGTH, () => CUSTOMER_NAME_MAX_LENGTH);
    phoneNumber(path.phone, PHONE_MAX_LENGTH);
    emailAddress(path.email);
    metadata(path.email, MAX_LENGTH, () => MAX_EMAIL_LENGTH);
    validate(path.spots, () =>
      this.booking.isSpotMissing() ? { kind: SPOT_MISSING_KIND } : undefined,
    );
    applyEach(path.spots, (spot) => {
      hidden(spot, { when: ({ value }) => value().isRemoved });
      required(spot.spotId, { when: () => this.isNew() });
      validateAsync(spot.spotId, {
        params: ({ valueOf }) => this.booking.stayToCheck(valueOf(spot)),
        factory: (params) =>
          rxResource({
            params: computed(params, {
              equal: (one, other) => comparableJson(one) === comparableJson(other),
            }),
            stream: ({ params: stay }) => this.bookingMap.availability(stay),
          }),
        onSuccess: (availabilities, { value }) =>
          availabilities?.some(
            ({ spotId, status }) =>
              spotId === value() && status === SpotAvailabilityStatus.Occupied,
          )
            ? { kind: SPOT_OCCUPIED_KIND }
            : undefined,
        // Salva says whether it is free.
        onError: () => undefined,
      });
      required(spot.priceListId, {
        when: ({ valueOf }) =>
          this.booking.needsPackage(valueOf(spot)) &&
          !this.booking.usesAgreementPriceList(valueOf(spot)),
      });
      required(spot.agreementPriceListId, {
        when: ({ valueOf }) =>
          this.booking.needsPackage(valueOf(spot)) &&
          this.booking.usesAgreementPriceList(valueOf(spot)),
      });
      // Its articles alone are enough next to a package that the customer pays.
      required(spot.voucherPriceListId, {
        when: ({ valueOf }) => {
          const { hasVoucher, priceListId, agreementPriceListId, voucherAdditionals } =
            valueOf(spot);
          return (
            hasVoucher &&
            !(voucherAdditionals.length && (priceListId !== null || agreementPriceListId !== null))
          );
        },
      });
      validate(spot.voucherPriceListId, ({ value, valueOf }) =>
        this.voucherDaysError(valueOf(spot), value()),
      );
      for (const day of [spot.from, spot.to]) {
        required(day);
        validate(day, ({ valueOf }) =>
          this.overlapsOtherSpot(valueOf(spot)) ? { kind: SPOT_OVERLAP_KIND } : undefined,
        );
        validate(day, ({ value }) =>
          this.isTooFar(value()) ? { kind: MAX_DAYS_KIND, max: MAX_RESERVATION_DAYS } : undefined,
        );
      }
      for (const [additionals, menuOf] of [
        [spot.additionals, spotMenuOf],
        [spot.voucherAdditionals, voucherMenuOf],
      ] as const) {
        applyEach(additionals, (additional) => {
          required(additional.quantity);
          min(additional.quantity, MIN_ADDITIONAL_QUANTITY);
          max(additional.quantity, ({ valueOf }) =>
            maxQuantityOf(valueOf(additional.priceListId), menuOf(this.booking, valueOf(spot))),
          );
          validate(additional.dates, ({ valueOf }) =>
            this.isOutsideSpot(valueOf(additional), valueOf(spot))
              ? { kind: ADDITIONAL_DAYS_KIND }
              : undefined,
          );
        });
      }
      applyEach(spot.voucherAdditionals, (additional) => {
        validate(additional.quantity, ({ valueOf }) =>
          this.voucherDaysError(valueOf(spot), valueOf(additional.priceListId)),
        );
      });
    });
    disabled(path.services, () => this.booking.areServicesFixed());
    applyEach(path.services, (service) => {
      validate(service.date, ({ valueOf }) =>
        this.booking.isServiceOutsideStay(valueOf(service))
          ? {
              kind:
                valueOf(service).kind === ReservationServiceKind.Hourly
                  ? HOURLY_SERVICE_DAY_KIND
                  : SERVICE_DAY_KIND,
            }
          : undefined,
      );
    });
    disabled(path.priceOverride, () => this.isPricingDenied());
    min(path.priceOverride, 0);
    max(path.priceOverride, MAX_RESERVATION_PRICE);
    metadata(path.note, MAX_LENGTH, () => NOTE_MAX_LENGTH);
  });
  protected readonly noteError = this.validationText.message(this.detailForm.note);
  protected readonly spotsError = this.validationText.message(this.detailForm.spots);
  protected readonly canSave = computed(
    () =>
      this.booking.isEditable() &&
      !this.isSaving() &&
      !this.booking.isActing() &&
      !this.booking.isPriceRefused() &&
      this.detailForm().valid(),
  );
  /** The payment link of a new booking goes to its customer by email. */
  protected readonly isLinkEmailMissing = computed(() => {
    const { isGeneric, email } = this.booking.draft();
    return this.isNew() && !this.isLinksDenied() && (isGeneric || !trimmedText(email));
  });
  protected readonly canSendLink = computed(
    () => this.canSave() && !this.isLinksDenied() && !this.isLinkEmailMissing(),
  );

  protected readonly isAddSpotOpen = signal(false);
  protected readonly canAddSpot = computed(
    () =>
      !this.detailForm.spots().disabled() &&
      this.booking.spotsLeft().length < MAX_RESERVATION_SPOTS,
  );
  protected readonly isSeasonOpen = signal(false);
  protected readonly seasonalSpot = signal<ReservationSpotDraft | null>(null);

  /** "Nuova prenotazione": another booking for the customer of this one. */
  protected readonly canCreate = computed(
    () =>
      !!this.reservation() &&
      !this.isNew() &&
      !this.isWriteDenied() &&
      !this.isLoading() &&
      !this.isSaving() &&
      !this.booking.isActing(),
  );
  protected readonly updated = computed(() => {
    const reservation = this.reservation();
    const formats = reservationFormatsOf(this.dateLanguage.locale());
    return reservation?.updatedAt
      ? {
          date: formats.localDay(reservation.updatedAt),
          time: formats.time(reservation.updatedAt),
          user: reservation.updatedByName,
        }
      : null;
  });

  constructor() {
    this.unsaved.watch(this);
    effect((onCleanup) => {
      this.booking.reloads();
      this.dataReload?.();
      const idParam = this.idParam();
      const isAmountsDenied = this.isAmountsDenied();
      if (this.idProperty() === null || idParam === null) {
        return;
      }
      if (idParam === this.idCreated) {
        this.idCreated = null;
        return;
      }
      const subscription = untracked(() =>
        idParam === NEW_RESERVATION ? this.start() : this.load(idParam, isAmountsDenied),
      );
      onCleanup(() => subscription.unsubscribe());
    });
    effect(() => {
      this.booking.savedDraft();
      untracked(() => {
        this.detailForm().reset();
        this.showErrorsAsRead();
      });
    });
  }

  hasUnsavedChanges(): boolean {
    return this.booking.hasUnsavedChanges();
  }

  protected reload(): void {
    this.booking.reload();
  }

  protected leave(): void {
    void this.router.navigateByUrl(this.backUrl);
  }

  /** In the trash: the changes not saved go with it. */
  protected leaveCancelled(): void {
    this.unsaved.unwatch(this);
    this.leave();
  }

  /** The same Salva again, with what is confirmed now and before. */
  protected saveConfirmed(confirmation: SaveConfirmation): void {
    this.save(this.afterSave(), { ...this.confirmation, ...confirmation });
  }

  protected save(afterSave: AfterSave, confirmation: SaveConfirmation = {}): void {
    const reservation = this.reservation();
    if (!this.canSave() || !reservation) {
      return;
    }
    const idReservation = reservation.id;
    this.confirmation = confirmation;
    void submit(this.detailForm, async (): Promise<TreeValidationResult> => {
      this.isSaving.set(true);
      this.afterSave.set(afterSave);
      this.saveError.set(null);
      try {
        const request = {
          ...this.booking.requestOf(reservation, this.booking.draft()),
          ...confirmation,
        };
        const saved = await firstValueFrom(
          idReservation === null
            ? this.reservations.createReservation(request)
            : this.reservations.saveReservation(idReservation, request, reservation.version),
        );
        this.booking.show(saved);
        if (afterSave === AfterSave.Leave) {
          this.leave();
          return undefined;
        }
        this.showSaved(afterSave, idReservation === null, saved);
        if (idReservation === null && saved.id !== null) {
          this.idCreated = saved.id;
          this.openReservation(saved.id, true);
        }
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (isVersionConflict(problem)) {
          this.booking.discardChanges();
          this.booking.reloadAfterConflict();
          return undefined;
        }
        if (problem.code === ApiErrorCode.BookingServiceCapacityExceeded && problem.limits) {
          this.limits.set(problem.limits);
          this.areLimitsShown.set(true);
          return undefined;
        }
        if (problem.code === ApiErrorCode.BookingCustomerBlacklisted) {
          this.isBlacklistShown.set(true);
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
              field: fieldError.field.replace(FORM_FIELD_PREFIX, ''),
            })),
          },
          this.detailForm,
          (general) => this.saveError.set(general),
          this.booking.isCustomerFixed() ? FIXED_CUSTOMER_FIELDS : HIDDEN_FIELDS,
        );
      } finally {
        this.isSaving.set(false);
      }
    });
  }

  /** "Configura postazioni diverse per periodo stagionale" of a spot. */
  protected configureSeason(spot: ReservationSpotDraft): void {
    this.seasonalSpot.set(spot);
    this.isSeasonOpen.set(true);
  }

  /** An empty booking takes the place of this one, with its customer as saved. */
  protected createReservation(): void {
    void this.router.navigate(reservationDetailUrl(NEW_RESERVATION), {
      state: {
        [RESERVATION_ORIGIN_STATE]: this.origin,
        [RESERVATION_SOURCE_STATE]: this.booking.idReservation(),
      },
    });
  }

  /** Another booking takes the place of this one, which asks first about the changes not saved. */
  protected openReservation(idReservation: string, replaceUrl = false): void {
    void this.router.navigate(reservationDetailUrl(idReservation), {
      replaceUrl,
      state: { [RESERVATION_ORIGIN_STATE]: this.origin },
    });
  }

  private showSaved(afterSave: AfterSave, isCreated: boolean, { amounts }: Reservation): void {
    const sendsLink = afterSave === AfterSave.SendLink;
    if (sendsLink && (amounts?.balanceDue ?? 0) > 0) {
      this.isLinkOpen.set(true);
      return;
    }
    this.savedText.set(sendsLink ? NOTHING_DUE_TEXT : isCreated ? CREATED_TEXT : SAVED_TEXT);
    this.saved.set(true);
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
        this.booking.show(reservation);
        this.booking.showEntries(entries);
        this.isLoading.set(false);
        if (this.booking.takeConflict()) {
          this.isConflictShown.set(true);
        }
      },
      error: (error: unknown) => this.showReadError(error),
    });
  }

  private showReadError(error: unknown): void {
    this.booking.clear();
    this.error.set(toApiProblem(error));
    this.isLoading.set(false);
  }

  /**
   * A new booking for today, with the customer of the booking it was opened from: the one still on
   * the page, or read again when the page is reloaded. From Mappa it has the spot clicked, in the day
   * shown there; of an area the seats are still to say, and until then it is not chosen.
   */
  private start(): Subscription {
    const state = this.location.getState();
    const idSource = sourceOf(state);
    const spot = spotOf(state);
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
        const today = utcDayStart(this.dateAdapter.today());
        const reservation = newReservationOf(read, {
          from: today,
          to: today,
          dayPart: DayPart.FullDay,
          ...spot,
        });
        const draft = draftOf(reservation);
        this.booking.show(reservation, {
          ...draft,
          isGeneric: read !== null && read.customer === null,
          spots: spot?.isArea
            ? draft.spots.map((area) => ({ ...area, spotId: null }))
            : draft.spots,
        });
        this.booking.showEntries([]);
        this.isLoading.set(false);
      },
      error: (error: unknown) => this.showReadError(error),
    });
  }

  /** Some of the days chosen for an article are no longer of its spot. */
  private isOutsideSpot(
    { dates }: ReservationAdditionalInput,
    { from, to }: ReservationSpotDraft,
  ): boolean {
    return dates.some((date) => !from || !to || date < from || date > to);
  }

  /** From another day of the booking. */
  private isTooFar(day: string | null): boolean {
    return this.spots().some(
      ({ isRemoved, from, to }) =>
        !isRemoved &&
        ((daysOf(from, day) ?? 0) > MAX_RESERVATION_DAYS ||
          (daysOf(day, to) ?? 0) > MAX_RESERVATION_DAYS),
    );
  }

  /** Errors that keep Salva off since the reading, with no field changed yet. */
  private showErrorsAsRead(): void {
    const spots = this.detailForm.spots();
    if (spots.errors().length) {
      spots.markAsTouched({ skipDescendants: true });
    }
    for (const { to } of this.detailForm.spots) {
      if (to().errors().length) {
        to().markAsTouched();
      }
    }
  }

  /** The booking is shorter than the voucher asks. */
  private voucherDaysError(spot: ReservationSpotDraft, priceListId: string | null) {
    const count = missingVoucherDaysOf(this.booking, spot, priceListId);
    return count === null ? undefined : { kind: VOUCHER_MIN_DAYS_KIND, count };
  }

  private overlapsOtherSpot({ line, spotId, from, to }: ReservationSpotDraft): boolean {
    return spotId !== null && this.booking.spotIdsTakenOn(from, to, line).has(spotId);
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
  }
}
