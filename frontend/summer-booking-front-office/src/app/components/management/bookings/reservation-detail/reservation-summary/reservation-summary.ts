import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { CustomerTag } from '../../../../../entities/enums/customer-tag';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { CUSTOMER_TAG_ICONS } from '../../../beachmap/booking-panel/booking-panel';
import { EstimateState } from '../reservation-estimate';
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

/**
 * What the booking costs: each spot, the services, the information icons, the price and the totals;
 * icons, price applied, Pagato and payment method in the form of the page.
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
  readonly reservation = input.required<Reservation>();
  readonly form = input.required<FieldTree<ReservationDetailDraft>>();
  /** The agreement partners of the property, for the names of the agreements of the spots. */
  readonly agreementOptions = input<readonly SelectOption[]>([]);
  /** The prices are those of the changes not saved yet, or why there are none. */
  readonly estimate = input<EstimateState | null>(null);
  readonly estimateError = input<string | null>(null);

  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly EstimateState = EstimateState;

  protected readonly summaryIcon = ['/assets/images/Beachmap_Note.svg'] as const;
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  private readonly paymentModeTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.payment_modes',
    ) as Observable<Record<PaymentMode, string>>,
  );

  protected readonly totalDays = computed(() =>
    daysOf(this.reservation().from, this.reservation().to),
  );
  protected readonly lines = computed(() => {
    const { day, amount } = this.formats();
    const amountOf = (value: number | null) => amount(value) ?? NO_VALUE;
    return this.reservation().lines.map((line) => ({
      id: line.id,
      label: [line.spotLabel, line.sectorName].filter(Boolean).join(' - ') || NO_VALUE,
      from: day(line.from),
      to: day(line.to),
      days: daysOf(line.from, line.to),
      agreement: line.agreementPartnerId && {
        name:
          this.agreementOptions().find(({ value }) => value === line.agreementPartnerId)?.label ??
          NO_VALUE,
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
      rows: this.reservation()
        .services.filter(({ kind }) => kind !== null && kinds.includes(kind))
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
    const read = this.reservation().amounts?.prevalentPaymentMode;
    const modes =
      read && !MANUAL_PAYMENT_MODES.includes(read)
        ? [...MANUAL_PAYMENT_MODES, read]
        : MANUAL_PAYMENT_MODES;
    return modes.map((mode) => ({ value: mode, label: this.paymentModeTexts()?.[mode] ?? '' }));
  });
  protected readonly totals = computed(() => {
    const amounts = this.reservation().amounts;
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
}
