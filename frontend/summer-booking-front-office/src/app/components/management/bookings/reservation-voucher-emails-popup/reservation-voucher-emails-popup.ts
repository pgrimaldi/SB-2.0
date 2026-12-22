import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormField, MAX_LENGTH, applyEach, form, metadata } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import { VoucherEmail } from '../../../../entities/bookings/voucher-email';
import { MAX_EMAIL_LENGTH } from '../../../../entities/shared/email-address';
import { trimmedText } from '../../../shared/forms/text-comparison';
import { emailAddress } from '../../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledTextField } from '../../../shared/ui/inputs/filled-text-field/filled-text-field';

/** A booking whose customer has no email, as the page shows it. */
export interface BookingWithoutEmail {
  idBooking: string;
  label: string;
}

interface VoucherEmailDraft extends BookingWithoutEmail {
  email: string | null;
}

/**
 * Asks where to send the voucher of the customers without an email. One address is enough to go on: a
 * booking left without one is not cancelled.
 */
@Component({
  selector: 'app-reservation-voucher-emails-popup',
  imports: [Button, FilledTextField, FormField, TranslatePipe],
  templateUrl: './reservation-voucher-emails-popup.html',
  styleUrl: './reservation-voucher-emails-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationVoucherEmailsPopup extends BasePopup {
  readonly bookings = input<readonly BookingWithoutEmail[]>([]);
  /** Only the bookings with an address. */
  readonly confirmed = output<VoucherEmail[]>();

  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  private readonly draft = signal<{ emails: VoucherEmailDraft[] }>({ emails: [] });
  protected readonly emailsForm = form(this.draft, (path) => {
    applyEach(path.emails, (booking) => {
      emailAddress(booking.email);
      metadata(booking.email, MAX_LENGTH, () => MAX_EMAIL_LENGTH);
    });
  });
  private readonly voucherEmails = computed<VoucherEmail[]>(() =>
    this.draft()
      .emails.map(({ idBooking, email }) => ({
        reservationId: idBooking,
        email: trimmedText(email),
      }))
      .filter(({ email }) => email !== null),
  );
  protected readonly isConfirmDisabled = computed(
    () => this.emailsForm().invalid() || !this.voucherEmails().length,
  );

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.draft.set({
            emails: this.bookings().map((booking) => ({ ...booking, email: null })),
          });
          this.emailsForm().reset();
        });
      }
    });
  }

  protected confirm(): void {
    if (!this.isConfirmDisabled()) {
      this.confirmed.emit(this.voucherEmails());
    }
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__voucher__emails__popup__panel',
    };
  }
}
