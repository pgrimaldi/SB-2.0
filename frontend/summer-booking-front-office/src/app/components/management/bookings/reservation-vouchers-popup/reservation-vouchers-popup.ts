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
import { DiscountType } from '../../../../entities/enums/discount-type';
import { Button } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { TextPart, boldParts } from '../../../shared/ui/texts/bold-text';
import { NO_VALUE } from '../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-detail/reservation-formats';

/** The keys of the texts: with the last day of the voucher, and without for one that has no end. */
const SENT_TEXTS = ['sent', 'sent_no_end'] as const;
const NOT_SENT_TEXTS = ['not_sent', 'not_sent_no_end'] as const;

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
    const locale = this.dateLanguage.locale();
    const formats = reservationFormatsOf(locale);
    const percentage = new Intl.NumberFormat(locale, {
      style: 'percent',
      maximumFractionDigits: 2,
    });
    return this.vouchers().map((voucher) => {
      const { reservationId, code, amount, validUntil, email } = voucher;
      const value =
        amount !== null && voucher.discountType === DiscountType.Percentage
          ? percentage.format(amount / 100)
          : formats.amount(amount);
      return {
        reservationId,
        label: reservationId ? this.bookingLabel()(reservationId) : NO_VALUE,
        text: (voucher.emailSent ? SENT_TEXTS : NOT_SENT_TEXTS)[validUntil ? 0 : 1],
        params: {
          code: code ?? NO_VALUE,
          amount: value ?? NO_VALUE,
          date: formats.day(validUntil) ?? NO_VALUE,
          email: email ?? NO_VALUE,
        },
      };
    });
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
