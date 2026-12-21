import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationReceipt } from '../../../../../entities/bookings/reservation-receipt';
import { ReservationPrint } from '../../../../../entities/enums/reservation-print';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';

/** The payments of the booking and its receipts, each with its buttons. */
@Component({
  selector: 'app-reservation-payments',
  imports: [Button, IconButton, TranslatePipe],
  templateUrl: './reservation-payments.html',
  styleUrl: './reservation-payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPayments {
  readonly entries = input<readonly LedgerEntry[]>([]);
  readonly receipts = input<readonly ReservationReceipt[]>([]);
  readonly canPrint = input(false);
  /** The one asked while the page reads what it needs. */
  readonly loadingPrint = input<ReservationPrint | null>(null);
  readonly printRequested = output<ReservationPrint>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly prints = Object.values(ReservationPrint);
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
    this.receipts().map((receipt) => ({
      id: receipt.id,
      date: this.formats().localDay(receipt.issuedAt),
      time: this.formats().time(receipt.issuedAt),
      amount: this.formats().amount(receipt.amount) ?? NO_VALUE,
      isCancelled: receipt.isCancelled === true,
    })),
  );
}
