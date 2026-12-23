import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../shared/ui/checkboxes/checkbox/checkbox';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';

/** A booking whose customer can receive the discount, chosen at the start if something was paid. */
export interface VoucherRecipient {
  idBooking: string;
  label: string;
  isChosen: boolean;
}

/** Asks which of the cancelled bookings get the existing discount: at least one. */
@Component({
  selector: 'app-reservation-voucher-recipients-popup',
  imports: [Button, Checkbox, FormField, TranslatePipe],
  templateUrl: './reservation-voucher-recipients-popup.html',
  styleUrl: './reservation-voucher-recipients-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationVoucherRecipientsPopup extends BasePopup {
  readonly recipients = input<readonly VoucherRecipient[]>([]);
  /** Of the discount, null without a limit: with more customers than these the popup only warns. */
  readonly remainingUses = input<number | null>(null);
  /** The ids of the chosen bookings. */
  readonly confirmed = output<string[]>();

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  private readonly draft = signal<{ recipients: VoucherRecipient[] }>({ recipients: [] });
  protected readonly recipientsForm = form(this.draft);
  private readonly idChosen = computed(() =>
    this.draft()
      .recipients.filter(({ isChosen }) => isChosen)
      .map(({ idBooking }) => idBooking),
  );
  protected readonly isConfirmDisabled = computed(() => !this.idChosen().length);
  /** Null while the uses left are enough. */
  protected readonly usesWarning = computed(() => {
    const uses = this.remainingUses();
    const customers = this.idChosen().length;
    return uses !== null && customers > uses ? { uses, customers } : null;
  });

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.draft.set({ recipients: this.recipients().map((recipient) => ({ ...recipient })) });
          this.recipientsForm().reset();
        });
      }
    });
  }

  protected confirm(): void {
    if (!this.isConfirmDisabled()) {
      this.confirmed.emit(this.idChosen());
    }
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__voucher__recipients__popup__panel',
    };
  }
}
