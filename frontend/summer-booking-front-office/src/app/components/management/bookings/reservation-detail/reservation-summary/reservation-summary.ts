import { HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, catchError, forkJoin, map, of, switchMap, timer } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { otherPaymentsOf } from '../../../../../behaviours/bookings/other-payments';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { isFormService } from '../../../../../behaviours/bookings/reservation-draft';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Quote } from '../../../../../entities/bookings/quote';
import { QuoteRequest } from '../../../../../entities/bookings/quote-request';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { MAX_SERVICE_QUANTITY } from '../../../../../entities/bookings/save-reservation-request';
import { CustomerTag } from '../../../../../entities/enums/customer-tag';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { comparableJson, sameText } from '../../../../shared/forms/text-comparison';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { QuantityStepper } from '../../../../shared/ui/inputs/quantity-stepper/quantity-stepper';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { CUSTOMER_TAG_ICONS } from '../../../beachmap/booking-panel/booking-panel';
import { ReservationCardServiceDeletePopup } from '../reservation-card-service-delete-popup/reservation-card-service-delete-popup';
import { ReservationPaidToggle } from '../reservation-paid-toggle/reservation-paid-toggle';
import {
  EstimateState,
  estimatedReservationOf,
  isTotalKnown,
  priceChangeOf,
} from '../reservation-estimate';
import { daysOf, reservationFormatsOf } from '../reservation-formats';

/** A row of a box: what, its price and, for the services, the day. */
interface SummaryRow {
  label: string;
  amount: string;
  date: string | null;
}

/** A service of the booking; `change` when the form changes it, with its place there. */
interface ServiceRow extends SummaryRow {
  time: string | null;
  /** Paid with the prepaid card: it only goes away. */
  paidWithCard: ReservationDetailService | null;
  change: {
    index: number;
    quantity: number;
    /** The hours of an hourly service are those of its day: it stays. */
    isDayFixed: boolean;
    minQuantity: number;
    minDate: string | null;
    maxDate: string | null;
  } | null;
}

function hasVoucher({ voucherPriceListId, voucherAdditionals }: ReservationDetailLine): boolean {
  return voucherPriceListId !== null || voucherAdditionals.length > 0;
}

/** Of the property or of the hotel; one from the old management system may have only its name. */
function hasPackage(line: ReservationDetailLine): boolean {
  return (
    line.priceListId !== null ||
    line.agreementPriceListId !== null ||
    (line.voucherPriceListId === null && (line.id !== null || line.packageName !== null))
  );
}

/** The price of the package before the voucher. */
function fullPriceOf({ amount, voucherAmount }: ReservationDetailLine): number | null {
  return amount === null ? null : amount + (voucherAmount ?? 0);
}

/** What the voucher takes off, with its articles; `null` when it is not known. */
function coveredBy({ voucherAmount, voucherAdditionals }: ReservationDetailLine): number | null {
  const amounts = [voucherAmount, ...voucherAdditionals.map(({ amount }) => amount)];
  return amounts.includes(null)
    ? null
    : -amounts.reduce<number>((sum, item) => sum + (item ?? 0), 0);
}

/** The services of the booking by kind, each kind in its box, in this order. */
const SERVICE_BOXES: readonly { title: string; kinds: readonly ReservationServiceKind[] }[] = [
  { title: 'bar_services', kinds: [ReservationServiceKind.Bar] },
  {
    title: 'services',
    kinds: [ReservationServiceKind.Normal, ReservationServiceKind.AutomaticPrice],
  },
  { title: 'hourly_services', kinds: [ReservationServiceKind.Hourly] },
];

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

/**
 * What the booking costs: each spot, the services, the information icons, the price and the totals;
 * icons and price applied in the form of the page. With changes not saved yet it asks what they
 * would cost and shows it, or why it is not known.
 */
@Component({
  selector: 'app-reservation-summary',
  imports: [
    FilledDateField,
    FilledNumberField,
    FilledTextField,
    FormField,
    IconButton,
    QuantityStepper,
    ReservationCardServiceDeletePopup,
    ReservationPaidToggle,
    SectionTitle,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-summary.html',
  styleUrl: './reservation-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationSummary {
  readonly form = input.required<FieldTree<ReservationDetailDraft>>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly priceLists = inject(PriceListService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  protected readonly validationText = inject(ValidationTextBehaviour);
  private readonly isAmountsDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsAmounts,
  );

  protected readonly EstimateState = EstimateState;
  protected readonly maxQuantity = MAX_SERVICE_QUANTITY;

  protected readonly summaryIcon = ['/assets/images/Beachmap_Note.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;
  protected readonly quantityIcons = [
    '/assets/images/GeneralIcon_RemoveBlue.svg',
    '/assets/images/GeneralIcon_AddBlue.svg',
  ] as const;
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  private readonly priceChange = computed(() => {
    const reservation = this.booking.reservation();
    const draft = this.booking.draft();
    return (
      reservation &&
      priceChangeOf(
        reservation,
        this.booking.requestOf(reservation, this.booking.savedDraft()),
        this.booking.requestOf(reservation, draft),
        draft.spots
          .filter(({ isRemoved }) => !isRemoved)
          .map(({ line }) => this.booking.lines()[line]),
        draft.services,
      )
    );
  });
  /** Only what changes the price asks for it again. */
  private readonly quoteRequests = computed<readonly QuoteRequest[]>(
    () =>
      (!this.isAmountsDenied() &&
        !this.form().spots().invalid() &&
        !this.form().services().invalid() &&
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
              map((answer) => ({ requests, ...answer, problem: null })),
              catchError((error: unknown) =>
                of({
                  requests,
                  quotes: null,
                  hasCumulative: false,
                  problem: toApiProblem(error),
                }),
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
  /** Whether the answer tells the total: not when only Salva knows what the spots will cost. */
  private readonly isKnown = computed(() => {
    const priceChange = this.priceChange();
    const answer = this.quoteAnswer();
    return (
      priceChange !== null &&
      answer?.hasCumulative !== true &&
      isTotalKnown(priceChange, answer?.quotes ?? null)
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
      : answer.quotes && this.isKnown()
        ? EstimateState.Ready
        : EstimateState.Unavailable;
  });
  private readonly estimateProblem = computed(() => {
    const problem = this.quoteAnswer()?.problem ?? null;
    return problem && this.isKnownAfterSave(problem) ? null : problem;
  });
  protected readonly estimateErrorMessage = this.errorText.message(this.estimateProblem);
  /** The booking with the changes of the form and what they would cost, before Salva. */
  private readonly reservation = computed(() => {
    const reservation = this.booking.reservation();
    const priceChange = this.priceChange();
    return (
      reservation &&
      priceChange &&
      estimatedReservationOf(
        reservation,
        { ...priceChange, requests: this.quoteRequests() },
        this.quoteAnswer()?.quotes ?? null,
        this.booking.priceListNames(),
        this.isKnown(),
      )
    );
  });

  protected readonly totalDays = computed(() =>
    daysOf(this.reservation()?.from ?? null, this.reservation()?.to ?? null),
  );
  protected readonly lines = computed(() => {
    const { day, amount } = this.formats();
    const amountOf = (value: number | null) => amount(value) ?? NO_VALUE;
    const rowOf = (additional: ReservationDetailAdditional): SummaryRow => ({
      label: `+ ${additional.quantity ?? 1} ${additional.name ?? ''}`,
      amount: amountOf(additional.amount),
      date: null,
    });
    return (this.reservation()?.lines ?? []).map((line) => ({
      label: [line.spotLabel, line.sectorName].filter(Boolean).join(' - ') || NO_VALUE,
      from: day(line.from),
      to: day(line.to),
      days: daysOf(line.from, line.to),
      agreement: line.agreementPartnerId && {
        name:
          this.booking.agreementOptions().find(({ value }) => value === line.agreementPartnerId)
            ?.label ?? NO_VALUE,
        amount: hasVoucher(line) ? amountOf(coveredBy(line)) : null,
      },
      voucher: hasVoucher(line) && {
        label: line.voucherName,
        amount: hasPackage(line) ? null : amountOf(fullPriceOf(line)),
        additionals: line.voucherAdditionals.map(rowOf),
      },
      package: hasPackage(line)
        ? { label: line.packageName ?? NO_VALUE, amount: amountOf(fullPriceOf(line)) }
        : null,
      additionals: line.additionals.map(rowOf),
    }));
  });
  protected readonly serviceBoxes = computed(() => {
    const { day, amount } = this.formats();
    const services = this.reservation()?.services ?? [];
    const inForm = services.filter(isFormService);
    const canChange = this.booking.isEditable() && !this.booking.areServicesFixed();
    const rowOf = (service: ReservationDetailService): ServiceRow => {
      const change =
        canChange && isFormService(service)
          ? this.changeOf(service, inForm.indexOf(service))
          : null;
      const quantity = change ? '' : `${service.quantity ?? 1} `;
      return {
        label: `${quantity}${service.name ?? ''}`,
        time: service.slotStart && `${service.slotStart} - ${service.slotEnd}`,
        amount: amount(service.amount) ?? NO_VALUE,
        date: day(service.date),
        paidWithCard: service.isPaidWithCard ? service : null,
        change,
      };
    };
    return SERVICE_BOXES.map(({ title, kinds }) => ({
      title,
      rows: services.filter(({ kind }) => kind !== null && kinds.includes(kind)).map(rowOf),
    })).filter(({ rows }) => rows.length);
  });
  protected readonly canPayWithCard = this.booking.canPayWithCard;
  protected readonly serviceToDelete = signal<ReservationDetailService | null>(null);

  protected readonly tags = computed(() =>
    Object.values(CustomerTag).map((tag) => ({
      tag,
      icon: [CUSTOMER_TAG_ICONS[tag]],
      isOn: this.form().customerTags().value().includes(tag),
    })),
  );
  /** From the payments: the one that paid the most. */
  protected readonly paymentMode = computed(
    () => this.reservation()?.amounts?.prevalentPaymentMode ?? null,
  );
  protected readonly totals = computed(() => {
    const amounts = this.reservation()?.amounts;
    const amountOf = (value: number | null | undefined) =>
      this.formats().amount(value ?? null) ?? NO_VALUE;
    const payments = otherPaymentsOf(amounts?.paid ?? null, amounts?.deposit ?? null);
    return {
      total: amountOf(amounts?.total),
      deposit: amountOf(amounts?.deposit),
      payments: payments === 0 ? null : amountOf(payments),
      areRefunds: payments < 0,
      balanceDue: amountOf(amounts?.balanceDue),
    };
  });

  constructor() {
    // The day of a service can become wrong when the ones of the booking change, with no one on it.
    effect(() => {
      for (const { date } of this.form().services) {
        if (date().errors().length) {
          untracked(() => date().markAsTouched());
        }
      }
    });
    // A spot that does not change may keep the price agreed before, which only Salva knows.
    effect(() => {
      const status = this.estimateProblem()?.status;
      this.booking.isPriceRefused.set(
        this.priceChange()?.isUncertain === false &&
          (status === HttpStatusCode.NotFound || status === HttpStatusCode.UnprocessableEntity),
      );
    });
  }

  /** At zero the service goes away. The booking changes with Salva. */
  protected changeQuantity(index: number, quantity: number): void {
    const services = this.form().services();
    services.value.update((booked) =>
      quantity
        ? booked.map((service, other) => (other === index ? { ...service, quantity } : service))
        : booked.filter((_, other) => other !== index),
    );
    services.markAsDirty();
  }

  protected toggleTag(tag: CustomerTag): void {
    const tags = this.form().customerTags();
    if (tags.disabled()) {
      return;
    }
    tags.value.update((chosen) =>
      chosen.includes(tag) ? chosen.filter((item) => item !== tag) : [...chosen, tag],
    );
    tags.markAsDirty();
  }

  /** The backend takes no booking without spots nor services: the last one stays. */
  private changeOf({ kind, quantity, date }: ReservationDetailService, index: number) {
    const { from, to } = this.booking.stay();
    const isLast = !this.booking.spotsLeft().length && this.booking.draft().services.length === 1;
    return {
      index,
      quantity: quantity ?? 1,
      minQuantity: isLast ? 1 : 0,
      isDayFixed: kind === ReservationServiceKind.Hourly,
      // The field empties a day out of its limits: one already there stays, with its error.
      minDate: from && date && date < from ? date : from,
      maxDate: to && date && date > to ? date : to,
    };
  }

  /** The answers to `requests`, and whether a package booked again after some days is cumulative. */
  private quotesOf(
    requests: readonly QuoteRequest[],
  ): Observable<{ quotes: Quote[]; hasCumulative: boolean }> {
    const packages = this.priceChange()?.repeatedPackages ?? [];
    return forkJoin([
      forkJoin(requests.map((request) => this.priceLists.quote(request))),
      packages.length
        ? forkJoin(packages.map((id) => this.priceLists.selectedPackage(id)))
        : of([]),
    ]).pipe(
      map(([quotes, read]) => ({
        quotes,
        hasCumulative: read.some(({ isCumulative }) => isCumulative === true),
      })),
    );
  }

  /** Salva also accepts the online only packages and additionals the booking already has. */
  private isKnownAfterSave({ code, args }: ApiProblem): boolean {
    if (code !== ApiErrorCode.PricingPackageOnlineOnly) {
      return NO_ESTIMATE_CODES.includes(code);
    }
    const kept = this.booking.reservation()?.lines.map(({ priceListId }) => priceListId) ?? [];
    const chosen = this.priceChange()?.after.spots.filter(
      ({ priceListId }) => !kept.includes(priceListId),
    );
    const refused = String(args?.['priceListName'] ?? '');
    return !chosen?.some(({ priceListId }) =>
      sameText(
        this.booking.packageOptions().find(({ value }) => value === priceListId)?.label,
        refused,
      ),
    );
  }
}
