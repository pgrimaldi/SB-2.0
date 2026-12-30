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
import { ReservationBarServiceItem } from '../../../../../entities/bookings/reservation-bar-service-item';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { BarServiceCategory } from '../../../../../entities/enums/bar-service-category';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { DATA_RELOAD } from '../../../../shared/ui/data/data-reload';
import { ReservationServiceCard } from '../reservation-service-card/reservation-service-card';
import { ReservationServiceList } from '../reservation-service-list/reservation-service-list';
import {
  ChosenVariants,
  ReservationVariantsPopup,
} from '../reservation-variants-popup/reservation-variants-popup';

/** The bar services by category; one with variants asks which. */
@Component({
  selector: 'app-reservation-bar-services',
  imports: [
    ReservationServiceCard,
    ReservationServiceList,
    ReservationVariantsPopup,
    TranslatePipe,
  ],
  templateUrl: './reservation-bar-services.html',
  styleUrl: './reservation-bar-services.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationBarServices implements OnDestroy {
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
  protected readonly iconPath = '/assets/images/Services_Bar';
  protected readonly services = new DropdownList(
    () => this.catalog.reservationBarServiceList(this.day()),
    this.errorText,
  );
  protected readonly categories = computed(() =>
    [...Object.values(BarServiceCategory), null]
      .map((category) => ({
        category,
        services: this.services.items().filter((service) => service.category === category),
      }))
      .filter(({ services }) => services.length),
  );
  protected readonly variantsService = signal<ReservationBarServiceItem | null>(null);
  protected readonly areVariantsOpen = signal(false);
  /** The variants asked are to pay, not to add. */
  private isPaying = false;

  constructor() {
    effect(() => {
      this.day();
      this.dataReload?.();
      untracked(() => this.services.load());
    });
  }

  protected choose(service: ReservationBarServiceItem, isPaying: boolean): void {
    this.isPaying = isPaying;
    if (service.variants.length) {
      this.variantsService.set(service);
      this.areVariantsOpen.set(true);
    } else {
      this.confirm(service, { variants: [null], quantity: 1 });
    }
  }

  protected confirm(
    { idBarService, serviceName, price, variants: allVariants }: ReservationBarServiceItem,
    { variants, quantity }: ChosenVariants,
  ): void {
    const services = variants.map((variant): ReservationDetailService => {
      const surcharge = allVariants.find(({ variantName }) => variantName === variant)?.price ?? 0;
      return {
        ...new ReservationDetailService(),
        serviceId: idBarService,
        kind: ReservationServiceKind.Bar,
        name: variant === null ? serviceName : `${serviceName} (${variant})`,
        variant,
        quantity,
        date: this.day(),
        amount: price === null ? null : (price + surcharge) * quantity,
      };
    });
    (this.isPaying ? this.paid : this.added).emit(services);
  }

  ngOnDestroy(): void {
    this.services.destroy();
  }
}
