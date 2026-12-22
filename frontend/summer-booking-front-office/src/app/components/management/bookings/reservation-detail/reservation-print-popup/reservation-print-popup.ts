import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationPrint } from '../../../../../entities/enums/reservation-print';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { BathhouseGeneralInformation } from '../../../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';
import { PrintRow, printContentOf, printPaymentsOf } from './print-content';

const SECTIONS = ['packages', 'services', 'extras'] as const;
const CHANGES = ['discount', 'surcharge', 'adjustment'] as const;

/**
 * "Stampa preconto" and "Stampa scontrino": the bill of the booking as saved, with the data of the
 * property. Only the bill is printed, from the browser: a receipt is a fiscal document, which the
 * backend cannot make yet, and neither is sent by email or WhatsApp.
 */
@Component({
  selector: 'app-reservation-print-popup',
  imports: [Button, TranslatePipe],
  templateUrl: './reservation-print-popup.html',
  styleUrl: './reservation-print-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationPrintPopup extends BasePopup {
  readonly kind = input<ReservationPrint>(ReservationPrint.Bill);
  readonly reservation = input<Reservation | null>(null);
  readonly entries = input<readonly LedgerEntry[]>([]);
  readonly bathhouse = input<BathhouseGeneralInformation | null>(null);
  /** The page has changes not saved yet, which are not printed. */
  readonly hasUnsavedChanges = input(false);

  private readonly window = inject(DOCUMENT).defaultView;
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  private readonly amountFormat = computed(
    () =>
      new Intl.NumberFormat(this.dateLanguage.locale(), {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
  );

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly noValue = NO_VALUE;
  protected readonly isReceipt = computed(() => this.kind() === ReservationPrint.Receipt);
  protected readonly place = computed(() => {
    const { postalCode, city, province } = this.bathhouse() ?? new BathhouseGeneralInformation();
    const town = [city, province && `(${province})`].filter(Boolean).join(' ');
    return [postalCode, town].filter(Boolean).join(' - ');
  });
  protected readonly shown = computed(() => {
    const reservation = this.reservation();
    if (!reservation) {
      return null;
    }
    const content = printContentOf(reservation);
    const rowOf = ({ label, amount }: PrintRow) => ({ label, amount: this.amountOf(amount) });
    return {
      sections: SECTIONS.map((name) => ({ name, rows: content[name].map(rowOf) })).filter(
        ({ rows }) => rows.length,
      ),
      changes: CHANGES.filter((name) => content[name]).map((name) => ({
        name,
        amount: this.amountOf(content[name]),
      })),
      total: this.amountOf(content.total),
    };
  });
  protected readonly payments = computed(() =>
    printPaymentsOf(this.entries()).map(({ mode, amount }) => ({
      mode,
      amount: this.amountOf(amount),
    })),
  );
  private readonly openedAt = signal<string | null>(null);
  protected readonly date = computed(() => this.formats().localDay(this.openedAt()));
  protected readonly time = computed(() => this.formats().time(this.openedAt()));

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        this.openedAt.set(new Date().toISOString());
      }
    });
  }

  protected print(): void {
    this.window?.print();
  }

  private amountOf(amount: number): string {
    return this.amountFormat().format(amount);
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(30rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__print__popup__panel',
      autoFocus: 'dialog',
    };
  }
}
