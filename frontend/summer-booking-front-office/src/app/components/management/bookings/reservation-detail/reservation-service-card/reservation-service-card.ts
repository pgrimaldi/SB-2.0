import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationBarServiceItem } from '../../../../../entities/bookings/reservation-bar-service-item';
import { ReservationStandardServiceItem } from '../../../../../entities/bookings/reservation-standard-service-item';
import { RowOrStack } from '../../../../shared/layout/row-or-stack/row-or-stack';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';

/** What the card shows of a service of any kind. */
export type ServiceCardItem = Pick<
  ReservationBarServiceItem | ReservationStandardServiceItem,
  'serviceName' | 'description' | 'price' | 'icon' | 'imageUrl'
>;

/** A service that can be added to the booking; one already there has a blue side. */
@Component({
  selector: 'app-reservation-service-card',
  imports: [Button, RowOrStack, TranslatePipe],
  templateUrl: './reservation-service-card.html',
  styleUrl: './reservation-service-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.reservation__service__card__added]': 'isAdded()' },
})
export class ReservationServiceCard {
  readonly service = input.required<ServiceCardItem>();
  /** What comes before the name of the icon in the path of its file. */
  readonly iconPath = input.required<string>();
  readonly isStartingPrice = input(false);
  readonly isAdded = input(false);
  readonly disabled = input(false);
  readonly isPayDisabled = input(false);
  readonly added = output<void>();
  /** "Paga con tessera". */
  readonly paid = output<void>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly image = computed(() => {
    const { imageUrl, icon } = this.service();
    return (
      imageUrl ?? (icon ? `${this.iconPath()}${icon}.png` : '/assets/images/GeneralIcon_Images.svg')
    );
  });
  protected readonly price = computed(
    () => reservationFormatsOf(this.dateLanguage.locale()).amount(this.service().price) ?? NO_VALUE,
  );
}
