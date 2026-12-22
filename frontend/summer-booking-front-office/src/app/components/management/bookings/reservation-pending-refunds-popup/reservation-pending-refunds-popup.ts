import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../behaviours/i18n/date-language.behaviour';
import { PendingRefund } from '../../../../entities/bookings/pending-refund';
import { Button } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { TextPart, boldParts } from '../../../shared/ui/texts/bold-text';
import { NO_VALUE } from '../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-detail/reservation-formats';

/**
 * What the refund of the cancelled bookings leaves to give back by hand: of the only booking, or of each
 * one; the whole amount when the backend does not say how much of each.
 */
@Component({
  selector: 'app-reservation-pending-refunds-popup',
  imports: [Button, TranslatePipe],
  templateUrl: './reservation-pending-refunds-popup.html',
  styleUrl: './reservation-pending-refunds-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationPendingRefundsPopup extends BasePopup {
  readonly amount = input(0);
  readonly refunds = input<readonly PendingRefund[]>([]);
  /** Only one booking was cancelled: the amount is all of its customer. */
  readonly isSingle = input(false);
  /** The booking as the page shows it. */
  readonly bookingLabel = input.required<(idBooking: string) => string>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly total = computed(() => this.formats().amount(this.amount()) ?? NO_VALUE);
  protected readonly rows = computed(() =>
    this.isSingle()
      ? []
      : this.refunds().map(({ reservationId, amount }) => ({
          idBooking: reservationId,
          label: reservationId ? this.bookingLabel()(reservationId) : NO_VALUE,
          amount: this.formats().amount(amount) ?? NO_VALUE,
        })),
  );

  protected partsOf(text: string): TextPart[] {
    return boldParts(text);
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__pending__refunds__popup__panel',
    };
  }
}
