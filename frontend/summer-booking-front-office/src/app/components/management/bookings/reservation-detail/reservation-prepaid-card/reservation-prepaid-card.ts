import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { ReservationPrepaidCardPopup } from '../reservation-prepaid-card-popup/reservation-prepaid-card-popup';

/** "Tessera": the prepaid card of the customer of a saved booking, in its popup. */
@Component({
  selector: 'app-reservation-prepaid-card',
  imports: [Button, ReservationPrepaidCardPopup, TranslatePipe],
  templateUrl: './reservation-prepaid-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPrepaidCard {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly isUseDenied = inject(PermissionBehaviour).isDenied(Permission.WalletUse);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly isOpen = signal(false);
  protected readonly canOpen = computed(
    () =>
      !this.booking.isNew() &&
      !!this.booking.reservation()?.customer?.id &&
      !this.booking.isActing() &&
      !this.booking.isSaving() &&
      !this.isUseDenied(),
  );
}
