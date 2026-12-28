import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, catchError, forkJoin, map, of, switchMap, timer } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { draftOf } from '../../../../../behaviours/bookings/reservation-draft';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Quote } from '../../../../../entities/bookings/quote';
import { QuoteRequest } from '../../../../../entities/bookings/quote-request';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { CustomerTag } from '../../../../../entities/enums/customer-tag';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { comparableJson, sameText } from '../../../../shared/forms/text-comparison';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { CUSTOMER_TAG_ICONS } from '../../../beachmap/booking-panel/booking-panel';
import { EstimateState, estimatedReservationOf, priceChangeOf } from '../reservation-estimate';
import { daysOf, reservationFormatsOf } from '../reservation-formats';

/** A row of a box: what, its price and, for the services, the day. */
interface SummaryRow {
  label: string;
  amount: string;
  date: string | null;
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
 * icons, price applied, Pagato and payment method in the form of the page. With changes not saved
 * yet it asks what they would cost and shows it, or why it is not known.
 */
@Component({
  selector: 'app-reservation-summary',
  imports: [
    FilledNumberField,
    FilledSelect,
    FormField,
    IconButton,
    SectionTitle,
    Spinner,
    Toggle,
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
  private readonly translateService = inject(TranslateService);
  protected readonly validationText = inject(ValidationTextBehaviour);
  private readonly isAmountsDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsAmounts,
  );

  protected readonly EstimateState = EstimateState;

  protected readonly summaryIcon = ['/assets/images/Beachmap_Note.svg'] as const;
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  private readonly paymentModeTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.payment_modes',
    ) as Observable<Record<PaymentMode, string>>,
  );

  private readonly priceChange = computed(() => {
    const reservation = this.booking.reservation();
    const draft = this.booking.draft();
    return (
      reservation &&
      priceChangeOf(
        reservation,
        this.booking.requestOf(reservation, draftOf(reservation)),
        this.booking.requestOf(reservation, draft),
        draft.spots.map(({ isRemoved }) => isRemoved),
      )
    );
  });
  /** Only what changes the price asks for it again. */
  private readonly quoteRequests = computed<readonly QuoteRequest[]>(
    () =>
      (!this.isAmountsDenied() && this.form().spots().valid() && this.priceChange()?.requests) ||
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
        this.booking.packageOptions(),
      )
    );
  });

  protected readonly totalDays = computed(() =>
    daysOf(this.reservation()?.from ?? null, this.reservation()?.to ?? null),
  );
  protected readonly lines = computed(() => {
    const { day, amount } = this.formats();
    const amountOf = (value: number | null) => amount(value) ?? NO_VALUE;
    return (this.reservation()?.lines ?? []).map((line) => ({
      id: line.id,
      label: [line.spotLabel, line.sectorName].filter(Boolean).join(' - ') || NO_VALUE,
      from: day(line.from),
      to: day(line.to),
      days: daysOf(line.from, line.to),
      agreement: line.agreementPartnerId && {
        name:
          this.booking.agreementOptions().find(({ value }) => value === line.agreementPartnerId)
            ?.label ?? NO_VALUE,
        amount: line.agreementDiscount === null ? null : amountOf(line.agreementDiscount),
      },
      package:
        line.id === null && line.packageName === null
          ? null
          : { label: line.packageName ?? NO_VALUE, amount: amountOf(line.amount) },
      additionals: line.additionals.map((additional): SummaryRow => ({
        label: `+ ${additional.quantity ?? 1} ${additional.name ?? ''}`,
        amount: amountOf(additional.amount),
        date: null,
      })),
    }));
  });
  protected readonly serviceBoxes = computed(() => {
    const { day, amount } = this.formats();
    const rowOf = (service: ReservationDetailService): SummaryRow => ({
      label:
        service.kind === ReservationServiceKind.Hourly
          ? [service.name, service.slotStart && `${service.slotStart} - ${service.slotEnd}`]
              .filter(Boolean)
              .join(' ')
          : `${service.quantity ?? 1} ${service.name ?? ''}`,
      amount: amount(service.amount) ?? NO_VALUE,
      date: day(service.date),
    });
    return SERVICE_BOXES.map(({ title, kinds }) => ({
      title,
      rows: (this.reservation()?.services ?? [])
        .filter(({ kind }) => kind !== null && kinds.includes(kind))
        .map(rowOf),
    })).filter(({ rows }) => rows.length);
  });
  protected readonly tags = computed(() =>
    Object.values(CustomerTag).map((tag) => ({
      tag,
      icon: [CUSTOMER_TAG_ICONS[tag]],
      isOn: this.form().customerTags().value().includes(tag),
    })),
  );
  /** Those chosen by hand, and the one of the booking when the backend has written it. */
  protected readonly paymentModeOptions = computed<readonly SelectOption<PaymentMode>[]>(() => {
    const read = this.reservation()?.amounts?.prevalentPaymentMode;
    const modes =
      read && !MANUAL_PAYMENT_MODES.includes(read)
        ? [...MANUAL_PAYMENT_MODES, read]
        : MANUAL_PAYMENT_MODES;
    return modes.map((mode) => ({ value: mode, label: this.paymentModeTexts()?.[mode] ?? '' }));
  });
  protected readonly totals = computed(() => {
    const amounts = this.reservation()?.amounts;
    const amountOf = (value: number | null | undefined) =>
      this.formats().amount(value ?? null) ?? NO_VALUE;
    return {
      total: amountOf(amounts?.total),
      deposit: amountOf(amounts?.deposit),
      balanceDue: amountOf(amounts?.balanceDue),
    };
  });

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
