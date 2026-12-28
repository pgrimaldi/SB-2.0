import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationPrint } from '../../../../../entities/enums/reservation-print';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationPrintPopup } from '../reservation-print-popup/reservation-print-popup';

/** The payments of the booking and its receipts, each with its buttons. */
@Component({
  selector: 'app-reservation-payments',
  imports: [Button, IconButton, ReservationPrintPopup, TranslatePipe],
  templateUrl: './reservation-payments.html',
  styleUrl: './reservation-payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPayments {
  readonly entries = input<readonly LedgerEntry[]>([]);

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly prints = Object.values(ReservationPrint);
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly cancelIcon = ['/assets/images/GeneralIcon_CloseRed.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;

  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly entriesShown = computed(() =>
    this.entries().map((entry) => ({
      id: entry.id,
      amount: this.formats().amount(entry.amount) ?? NO_VALUE,
      type: entry.type,
      mode: entry.mode,
    })),
  );
  protected readonly receiptsShown = computed(() =>
    (this.booking.reservation()?.receipts ?? []).map((receipt) => ({
      id: receipt.id,
      date: this.formats().localDay(receipt.issuedAt),
      time: this.formats().time(receipt.issuedAt),
      amount: this.formats().amount(receipt.amount) ?? NO_VALUE,
      isCancelled: receipt.isCancelled === true,
    })),
  );
  protected readonly canPrint = computed(
    () => !this.booking.isGone() && !!this.booking.reservation()?.amounts,
  );
}
