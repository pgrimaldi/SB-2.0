import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ReservationStandardServiceItem } from '../../../../../entities/bookings/reservation-standard-service-item';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { DATA_RELOAD } from '../../../../shared/ui/data/data-reload';
import { ReservationServiceCard } from '../reservation-service-card/reservation-service-card';
import { ReservationServiceList } from '../reservation-service-list/reservation-service-list';

/** The services that are neither bar nor hourly. */
@Component({
  selector: 'app-reservation-standard-services',
  imports: [ReservationServiceCard, ReservationServiceList, TranslatePipe],
  templateUrl: './reservation-standard-services.html',
  styleUrl: './reservation-standard-services.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationStandardServices implements OnDestroy {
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

  protected readonly iconPath = '/assets/images/Services_Standard';
  protected readonly services = new DropdownList(
    () => this.catalog.reservationStandardServiceList(this.day()),
    this.errorText,
  );

  constructor() {
    effect(() => {
      this.day();
      this.dataReload?.();
      untracked(() => this.services.load());
    });
  }

  protected bookedOf({
    idStandardService,
    serviceName,
    price,
  }: ReservationStandardServiceItem): ReservationDetailService {
    return {
      ...new ReservationDetailService(),
      serviceId: idStandardService,
      kind: ReservationServiceKind.Normal,
      name: serviceName,
      quantity: 1,
      date: this.day(),
      amount: price,
    };
  }

  ngOnDestroy(): void {
    this.services.destroy();
  }
}
