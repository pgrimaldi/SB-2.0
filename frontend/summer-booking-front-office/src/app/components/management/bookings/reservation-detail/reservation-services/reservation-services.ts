import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { cardServicesOf } from '../../../../../behaviours/bookings/reservation-draft';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import {
  MAX_RESERVATION_SERVICES,
  MAX_SERVICE_QUANTITY,
} from '../../../../../entities/bookings/save-reservation-request';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { sameText } from '../../../../shared/forms/text-comparison';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { ReservationBarServices } from '../reservation-bar-services/reservation-bar-services';
import { ReservationCardPaymentPopup } from '../reservation-card-payment-popup/reservation-card-payment-popup';
import { ReservationHourlyServices } from '../reservation-hourly-services/reservation-hourly-services';
import { ReservationStandardServices } from '../reservation-standard-services/reservation-standard-services';

const KINDS: readonly { kind: ReservationServiceKind; text: string }[] = [
  { kind: ReservationServiceKind.Bar, text: 'bar_services' },
  { kind: ReservationServiceKind.Normal, text: 'services' },
  { kind: ReservationServiceKind.Hourly, text: 'hourly_services' },
];

/**
 * "Aggiungi": the services of the kind chosen, to add to the booking for today or, when it is not one
 * of its days, for the first; an hourly one also asks its day. The summary changes their quantity and,
 * except for the hourly ones, their day; Salva saves them. With "Paga con tessera" they join the booking
 * at once, already paid.
 */
@Component({
  selector: 'app-reservation-services',
  imports: [
    Button,
    ReservationBarServices,
    ReservationCardPaymentPopup,
    ReservationHourlyServices,
    ReservationStandardServices,
    SectionTitle,
    TranslatePipe,
  ],
  templateUrl: './reservation-services.html',
  styleUrl: './reservation-services.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationServices {
  readonly form = input.required<FieldTree<ReservationDetailDraft>>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly ReservationServiceKind = ReservationServiceKind;
  protected readonly kinds = KINDS;
  protected readonly servicesIcon = ['/assets/images/Beachmap_Services.svg'] as const;

  protected readonly chosen = signal<ReservationServiceKind | null>(null);
  /** Their lists stay in the page, hidden, not to be read again. */
  protected readonly opened = signal<readonly ReservationServiceKind[]>([]);
  protected readonly day = computed(() => {
    const today = utcDayStart(this.dateAdapter.today());
    const { from, to } = this.booking.stay();
    return from && to && (today < from || today > to) ? from : today;
  });
  protected readonly areServicesFixed = this.booking.areServicesFixed;
  protected readonly addedIds = computed(
    () =>
      new Set(
        [
          ...this.booking.draft().services,
          ...cardServicesOf(this.booking.reservation() ?? { services: [] }),
        ].map(({ serviceId }) => serviceId),
      ),
  );
  protected readonly canAdd = computed(
    () =>
      !this.form().services().disabled() &&
      this.booking.draft().services.length < MAX_RESERVATION_SERVICES,
  );

  protected readonly canPayWithCard = this.booking.canPayWithCard;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly servicesToPay = signal<readonly ReservationDetailService[]>([]);
  protected readonly isPaymentOpen = signal(false);

  protected toggle(kind: ReservationServiceKind): void {
    this.chosen.update((chosen) => (chosen === kind ? null : kind));
    this.opened.update((opened) => (opened.includes(kind) ? opened : [...opened, kind]));
  }

  protected add(added: ReservationDetailService[]): void {
    const services = this.form().services();
    services.value.update((booked) => added.reduce(withService, booked));
    services.markAsDirty();
  }

  protected askPayment(services: ReservationDetailService[]): void {
    this.servicesToPay.set(services);
    this.isPaymentOpen.set(true);
  }
}

/** The same service on the same day, at the same time, is there once, in a larger quantity. */
function withService(
  services: ReservationDetailService[],
  added: ReservationDetailService,
): ReservationDetailService[] {
  const same = services.find(
    ({ serviceId, variant, date, timeSlotId, slotStart }) =>
      serviceId === added.serviceId &&
      date === added.date &&
      timeSlotId === added.timeSlotId &&
      slotStart === added.slotStart &&
      sameText(variant, added.variant),
  );
  if (!same) {
    return [...services, added];
  }
  const quantity = Math.min(MAX_SERVICE_QUANTITY, (same.quantity ?? 0) + (added.quantity ?? 0));
  return services.map((service) => (service === same ? { ...same, quantity } : service));
}
