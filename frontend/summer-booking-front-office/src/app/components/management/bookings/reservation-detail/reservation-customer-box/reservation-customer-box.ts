import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailCustomer } from '../../../../../entities/bookings/reservation-detail-customer';
import { MarketingConsent } from '../../../../../entities/enums/marketing-consent';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';

/** Without a customer the booking is of a generic user. */
@Component({
  selector: 'app-reservation-customer-box',
  imports: [Button, Checkbox, FilledTextField, IconButton, SectionTitle, Toggle, TranslatePipe],
  templateUrl: './reservation-customer-box.html',
  styleUrl: './reservation-customer-box.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationCustomerBox {
  readonly customer = input<ReservationDetailCustomer | null>(null);
  readonly isDaily = input(false);
  readonly isSeasonal = input(false);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly customerIcon = ['/assets/images/Beachmap_Customer.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;

  protected readonly phone = computed(() => {
    const customer = this.customer();
    return [customer?.phoneCountryCode, customer?.phone].filter(Boolean).join(' ');
  });
  protected readonly hasMarketingConsent = computed(
    () => this.customer()?.marketingConsent === MarketingConsent.Granted,
  );
}
