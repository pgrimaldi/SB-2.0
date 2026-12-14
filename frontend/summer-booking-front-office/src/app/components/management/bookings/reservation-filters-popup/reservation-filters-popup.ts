import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import {
  FilterOptionTexts,
  filterOptionsOf,
} from '../../../../behaviours/database/existing-booking-filter-options';
import { PaymentStatusFilter } from '../../../../entities/database/existing-booking-filters';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledMultiSelect } from '../../../shared/ui/selects/filled-multi-select/filled-multi-select';

@Component({
  selector: 'app-reservation-filters-popup',
  imports: [Button, FilledMultiSelect, TranslatePipe],
  templateUrl: './reservation-filters-popup.html',
  styleUrl: './reservation-filters-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationFiltersPopup extends BasePopup {
  private readonly translateService = inject(TranslateService);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  private readonly paymentStatusTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.payment_status',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly paymentStatusOptions = computed(() =>
    filterOptionsOf(Object.values(PaymentStatusFilter), this.paymentStatusTexts()),
  );

  protected apply(): void {
    this.close();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(32rem, 90vw)',
      maxWidth: 'none',
      position: { top: '6.875rem' },
      panelClass: 'reservation__filters__popup__panel',
      autoFocus: false,
    };
  }
}
