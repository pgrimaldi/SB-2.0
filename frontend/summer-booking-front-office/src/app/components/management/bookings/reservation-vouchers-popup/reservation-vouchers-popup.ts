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
import { CancellationVoucher } from '../../../../entities/bookings/cancellation-voucher';
import { Button } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { TextPart, boldParts } from '../../../shared/ui/texts/bold-text';
import { NO_VALUE } from '../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-detail/reservation-formats';

/** The vouchers given in place of the refund, with the code to tell the customer when the email did not leave. */
@Component({
  selector: 'app-reservation-vouchers-popup',
  imports: [Button, TranslatePipe],
  templateUrl: './reservation-vouchers-popup.html',
  styleUrl: './reservation-vouchers-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationVouchersPopup extends BasePopup {
  readonly vouchers = input<readonly CancellationVoucher[]>([]);
  /** The booking as the page shows it. */
  readonly bookingLabel = input.required<(idBooking: string) => string>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly rows = computed(() => {
    const formats = reservationFormatsOf(this.dateLanguage.locale());
    return this.vouchers().map(({ reservationId, code, amount, validUntil, email, emailSent }) => ({
      code,
      label: reservationId ? this.bookingLabel()(reservationId) : NO_VALUE,
      emailSent,
      params: {
        code: code ?? NO_VALUE,
        amount: formats.amount(amount) ?? NO_VALUE,
        date: formats.day(validUntil) ?? NO_VALUE,
        email: email ?? NO_VALUE,
      },
    }));
  });

  protected partsOf(text: string): TextPart[] {
    return boldParts(text);
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__vouchers__popup__panel',
    };
  }
}
