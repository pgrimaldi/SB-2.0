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
import { FormField, disabled, form, max, min, required } from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { CreatePaymentLinkRequest } from '../../../../../entities/payment/create-payment-link-request';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { reservationFormatsOf } from '../reservation-formats';

interface PaymentLinkDraft {
  amount: number | null;
  /** The last day the link can be paid, at midnight UTC. */
  validUntil: string | null;
  isCancelledOnExpiry: boolean;
}

const MIN_AMOUNT = 0.01;
/** The backend takes at most 60 days from now: the end of the sixtieth day would be over them. */
const MAX_LINK_DAYS = 59;
/** One day, as the backend when no date is given. */
const DEFAULT_LINK_DAYS = 1;

/**
 * "Invia pagamento": the link the customer pays with, for the whole amount left to pay or for a part
 * of it. The page makes it and sends it by email; WhatsApp is off, nobody sends it yet.
 */
@Component({
  selector: 'app-reservation-payment-link-popup',
  imports: [Button, FilledDateField, FilledNumberField, FormField, Toggle, TranslatePipe],
  templateUrl: './reservation-payment-link-popup.html',
  styleUrl: './reservation-payment-link-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationPaymentLinkPopup extends BasePopup {
  readonly reservation = input<Reservation | null>(null);
  readonly isLoading = input(false);
  readonly error = input<string | null>();
  /** The link was made but its email did not leave. */
  readonly isEmailNotSent = input(false);
  readonly emailRequested = output<CreatePaymentLinkRequest>();

  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly total = computed(
    () => this.formats().amount(this.reservation()?.amounts?.total ?? null) ?? NO_VALUE,
  );
  private readonly balance = computed(() => this.reservation()?.amounts?.balanceDue ?? 0);
  protected readonly balanceDue = computed(() => this.formats().amount(this.balance()));
  protected readonly hasEmail = computed(() => !!this.reservation()?.customer?.email);
  protected readonly firstDay = signal<string | null>(null);
  protected readonly lastDay = signal<string | null>(null);
  private readonly draft = signal<PaymentLinkDraft>({
    amount: null,
    validUntil: null,
    isCancelledOnExpiry: false,
  });
  protected readonly linkForm = form(this.draft, (path) => {
    disabled(path, () => this.isLoading());
    required(path.amount);
    min(path.amount, MIN_AMOUNT);
    max(path.amount, () => this.balance());
    required(path.validUntil);
  });
  protected readonly amountError = this.validationText.message(this.linkForm.amount);
  protected readonly validUntilError = this.validationText.message(this.linkForm.validUntil);
  protected readonly isEmailDisabled = computed(
    () => !this.hasEmail() || this.linkForm().invalid() || this.isLoading(),
  );

  constructor() {
    super();
    effect(() => this.setClosable(!this.isLoading()));
    effect(() => {
      if (this.open()) {
        untracked(() => {
          const dayAfter = (days: number) =>
            utcDayStart(this.dateAdapter.addCalendarDays(this.dateAdapter.today(), days));
          this.firstDay.set(dayAfter(0));
          this.lastDay.set(dayAfter(MAX_LINK_DAYS));
          this.draft.set({
            amount: null,
            validUntil: dayAfter(DEFAULT_LINK_DAYS),
            isCancelledOnExpiry: false,
          });
          this.linkForm().reset();
        });
      }
    });
  }

  protected sendEmail(): void {
    const { amount, validUntil, isCancelledOnExpiry } = this.draft();
    if (this.isEmailDisabled() || amount === null || validUntil === null) {
      return;
    }
    this.emailRequested.emit({
      amount,
      expiresAt: endOfDay(validUntil),
      cancelReservationOnExpiry: isCancelledOnExpiry,
      sendEmail: true,
    });
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(26rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__payment__link__popup__panel',
      autoFocus: 'dialog',
    };
  }
}

/** The last minute of a day kept at midnight UTC, in the time of the user, as the backend wants it (UTC). */
function endOfDay(validUntil: string): string {
  const day = new Date(validUntil);
  return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 23, 59).toISOString();
}
