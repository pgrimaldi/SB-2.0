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
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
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
 * of it. It goes to the customer by email and the booking does not change; WhatsApp is off, nobody
 * sends it yet. Left without its email, it can be sent again: the new link takes its place.
 */
@Component({
  selector: 'app-reservation-payment-link-popup',
  imports: [
    Button,
    CenteredMessagePopup,
    FilledDateField,
    FilledNumberField,
    FormField,
    Toggle,
    TranslatePipe,
  ],
  templateUrl: './reservation-payment-link-popup.html',
  styleUrl: './reservation-payment-link-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationPaymentLinkPopup extends BasePopup {
  /** For a booking just created, which says so and is told to the backend. */
  readonly isAtCreation = input(false);
  /** Sent, once the message that says it is closed. */
  readonly sent = output<void>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly ButtonSize = ButtonSize;
  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  /** The link was made but its email did not leave. */
  protected readonly isEmailNotSent = signal(false);
  protected readonly isSent = signal(false);
  private readonly reservation = this.booking.reservation;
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
          this.error.set(null);
          this.isEmailNotSent.set(false);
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
    this.error.set(null);
    this.isEmailNotSent.set(false);
    this.booking.send(
      (idReservation) =>
        this.reservations.createPaymentLink(idReservation, {
          amount,
          expiresAt: endOfDay(validUntil),
          cancelReservationOnExpiry: isCancelledOnExpiry,
          sendEmail: true,
          atBookingCreation: this.isAtCreation(),
        }),
      (isEmailSent) => {
        this.isEmailNotSent.set(!isEmailSent);
        if (isEmailSent) {
          this.close();
          this.isSent.set(true);
        }
      },
      (problem) => {
        this.error.set(problem);
        if (problem.code === ApiErrorCode.PaymentLinkOverBalance) {
          this.booking.reload();
        }
      },
    );
  }

  protected showSent(isSent: boolean): void {
    this.isSent.set(isSent);
    if (!isSent) {
      this.sent.emit();
    }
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
