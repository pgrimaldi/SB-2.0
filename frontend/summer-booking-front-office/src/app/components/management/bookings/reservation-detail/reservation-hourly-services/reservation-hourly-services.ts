import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ReservationHourlyServiceItem } from '../../../../../entities/bookings/reservation-hourly-service-item';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { DATA_RELOAD } from '../../../../shared/ui/data/data-reload';
import { ReservationHourlyPopup } from '../reservation-hourly-popup/reservation-hourly-popup';
import { ReservationServiceCard } from '../reservation-service-card/reservation-service-card';
import { ReservationServiceList } from '../reservation-service-list/reservation-service-list';

/** The hourly services; each asks the day, how long and when. */
@Component({
  selector: 'app-reservation-hourly-services',
  imports: [ReservationHourlyPopup, ReservationServiceCard, ReservationServiceList, TranslatePipe],
  templateUrl: './reservation-hourly-services.html',
  styleUrl: './reservation-hourly-services.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationHourlyServices implements OnDestroy {
  readonly day = input.required<string>();
  readonly addedIds = input.required<ReadonlySet<string | null>>();
  readonly disabled = input(false);
  readonly isPayDisabled = input(false);
  readonly added = output<ReservationDetailService[]>();
  /** To pay with the prepaid card. */
  readonly paid = output<ReservationDetailService[]>();

  private readonly catalog = inject(CatalogService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly iconPath = '/assets/images/Services_Standard';
  protected readonly services = new DropdownList(
    () => this.catalog.reservationHourlyServiceList(this.day()),
    this.errorText,
  );
  protected readonly cards = computed(() =>
    this.services.items().map((service) => ({
      service,
      serviceName: service.serviceName,
      description: service.description,
      icon: service.icon,
      imageUrl: service.imageUrl,
      price: lowestPriceOf(service),
    })),
  );
  protected readonly chosenService = signal<ReservationHourlyServiceItem | null>(null);
  protected readonly isPopupOpen = signal(false);
  /** The times asked are to pay, not to add. */
  private isPaying = false;

  constructor() {
    effect(() => {
      this.day();
      this.dataReload?.();
      untracked(() => this.services.load());
    });
  }

  protected choose(service: ReservationHourlyServiceItem, isPaying: boolean): void {
    this.isPaying = isPaying;
    this.chosenService.set(service);
    this.isPopupOpen.set(true);
  }

  protected confirm(services: ReservationDetailService[]): void {
    (this.isPaying ? this.paid : this.added).emit(services);
  }

  ngOnDestroy(): void {
    this.services.destroy();
  }
}

/** `null` when the service cannot be booked on the day. */
function lowestPriceOf({ availabilities }: ReservationHourlyServiceItem): number | null {
  const prices = availabilities.flatMap(({ timeSlots }) =>
    timeSlots.map(({ price }) => price).filter((price) => price !== null),
  );
  return prices.length ? Math.min(...prices) : null;
}
