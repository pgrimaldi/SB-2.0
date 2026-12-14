import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EMPTY, Observable } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import {
  FilterOptionTexts,
  filterOptionsOf,
} from '../../../../behaviours/database/existing-booking-filter-options';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import {
  AgreementBookingFilter,
  PaymentStatusFilter,
} from '../../../../entities/database/existing-booking-filters';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledMultiSelect } from '../../../shared/ui/selects/filled-multi-select/filled-multi-select';
import { SelectOption } from '../../../shared/ui/selects/select/select';

@Component({
  selector: 'app-reservation-filters-popup',
  imports: [Button, FilledMultiSelect, TranslatePipe],
  templateUrl: './reservation-filters-popup.html',
  styleUrl: './reservation-filters-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationFiltersPopup extends BasePopup implements OnDestroy {
  private readonly translateService = inject(TranslateService);
  private readonly reservations = inject(ReservationsService);
  private readonly auth = inject(AuthBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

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
  private readonly yesNoTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.filters.yes_no',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly yesNoOptions = computed(() =>
    filterOptionsOf(Object.values(AgreementBookingFilter), this.yesNoTexts()),
  );
  protected readonly agreementPartners = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.reservations.agreementPartnerCombobox() : EMPTY),
    this.errorText,
  );
  protected readonly agreementPartnerOptions = computed<readonly SelectOption[]>(() =>
    this.agreementPartners.items().map((partner) => ({ value: partner.id, label: partner.value })),
  );

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.agreementPartners.clear();
          this.agreementPartners.load();
        });
      }
    });
  }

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

  override ngOnDestroy(): void {
    this.agreementPartners.destroy();
    super.ngOnDestroy();
  }
}
