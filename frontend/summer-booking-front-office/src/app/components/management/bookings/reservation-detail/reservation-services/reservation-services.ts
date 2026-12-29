import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { ReservationBarServiceItem } from '../../../../../entities/bookings/reservation-bar-service-item';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import {
  MAX_RESERVATION_SERVICES,
  MAX_SERVICE_QUANTITY,
} from '../../../../../entities/bookings/save-reservation-request';
import { BarServiceCategory } from '../../../../../entities/enums/bar-service-category';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { sameText } from '../../../../shared/forms/text-comparison';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { DATA_RELOAD } from '../../../../shared/ui/data/data-reload';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { ReservationServiceCard } from '../reservation-service-card/reservation-service-card';
import {
  ChosenVariants,
  ReservationVariantsPopup,
} from '../reservation-variants-popup/reservation-variants-popup';

const KINDS: readonly { kind: ReservationServiceKind; text: string; isReady: boolean }[] = [
  { kind: ReservationServiceKind.Bar, text: 'bar_services', isReady: true },
  { kind: ReservationServiceKind.Normal, text: 'services', isReady: false },
  { kind: ReservationServiceKind.Hourly, text: 'hourly_services', isReady: false },
];

/**
 * "Aggiungi": the services of the kind chosen, to add to the booking for today or, when it is not one
 * of its days, for the first. The summary changes their quantity and day, Salva saves them.
 */
@Component({
  selector: 'app-reservation-services',
  imports: [
    Button,
    ReservationServiceCard,
    ReservationVariantsPopup,
    SectionTitle,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-services.html',
  styleUrl: './reservation-services.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationServices implements OnDestroy {
  readonly form = input.required<FieldTree<ReservationDetailDraft>>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly catalog = inject(CatalogService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly ReservationServiceKind = ReservationServiceKind;
  protected readonly kinds = KINDS;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly servicesIcon = ['/assets/images/Beachmap_Services.svg'] as const;

  protected readonly chosen = signal<ReservationServiceKind | null>(null);
  private readonly isBarNeeded = signal(false);
  private readonly day = computed(() => {
    const today = utcDayStart(this.dateAdapter.today());
    const { from, to } = this.booking.stay();
    return from && to && (today < from || today > to) ? from : today;
  });
  protected readonly barServices = new DropdownList(
    () => this.catalog.reservationBarServiceList(this.day()),
    this.errorText,
  );
  protected readonly categories = computed(() =>
    [...Object.values(BarServiceCategory), null]
      .map((category) => ({
        category,
        services: this.barServices.items().filter((service) => service.category === category),
      }))
      .filter(({ services }) => services.length),
  );
  protected readonly areServicesFixed = this.booking.areServicesFixed;
  protected readonly addedIds = computed(
    () => new Set(this.booking.draft().services.map(({ serviceId }) => serviceId)),
  );
  protected readonly canAdd = computed(
    () =>
      !this.form().services().disabled() &&
      this.booking.draft().services.length < MAX_RESERVATION_SERVICES,
  );
  protected readonly variantsService = signal<ReservationBarServiceItem | null>(null);
  protected readonly areVariantsOpen = signal(false);

  constructor() {
    effect(() => {
      this.day();
      this.dataReload?.();
      if (this.isBarNeeded()) {
        untracked(() => this.barServices.load());
      }
    });
  }

  protected toggle(kind: ReservationServiceKind): void {
    this.chosen.update((chosen) => (chosen === kind ? null : kind));
    this.isBarNeeded.set(true);
  }

  protected add(service: ReservationBarServiceItem): void {
    if (service.variants.length) {
      this.variantsService.set(service);
      this.areVariantsOpen.set(true);
    } else {
      this.addToBooking(service, { variants: [null], quantity: 1 });
    }
  }

  protected addToBooking(
    { idBarService, serviceName }: ReservationBarServiceItem,
    { variants, quantity }: ChosenVariants,
  ): void {
    const added = variants.map((variant): ReservationDetailService => ({
      ...new ReservationDetailService(),
      serviceId: idBarService,
      kind: ReservationServiceKind.Bar,
      name: variant === null ? serviceName : `${serviceName} (${variant})`,
      variant,
      quantity,
      date: this.day(),
    }));
    const services = this.form().services();
    services.value.update((booked) => added.reduce(withService, booked));
    services.markAsDirty();
  }

  ngOnDestroy(): void {
    this.barServices.destroy();
  }
}

/** The same service on the same day is there once, in a larger quantity. */
function withService(
  services: ReservationDetailService[],
  added: ReservationDetailService,
): ReservationDetailService[] {
  const same = services.find(
    ({ serviceId, variant, date }) =>
      serviceId === added.serviceId && date === added.date && sameText(variant, added.variant),
  );
  if (!same) {
    return [...services, added];
  }
  const quantity = Math.min(MAX_SERVICE_QUANTITY, (same.quantity ?? 0) + (added.quantity ?? 0));
  return services.map((service) => (service === same ? { ...same, quantity } : service));
}
