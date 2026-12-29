import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  FormField,
  MAX_LENGTH,
  TreeValidationResult,
  disabled,
  form,
  max,
  metadata,
  min,
  required,
  submit,
} from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import {
  ReservationDetailBehaviour,
  isNotFoundOrConflict,
} from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { apiFieldErrorsOrGeneral } from '../../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import {
  PAYMENT_MAX_AMOUNT,
  PAYMENT_NOTE_MAX_LENGTH,
} from '../../../../../entities/bookings/record-payment-request';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { comparableJson, trimmedText } from '../../../../shared/forms/text-comparison';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledTextarea } from '../../../../shared/ui/inputs/filled-textarea/filled-textarea';
import { reservationFormatsOf } from '../reservation-formats';

/** With the names of the requests, for the errors of the backend on its fields. */
interface PaymentDraft {
  amount: number | null;
  date: string | null;
  mode: PaymentMode | null;
  note: string | null;
}

const EMPTY_DRAFT: PaymentDraft = { amount: null, date: null, mode: null, note: null };

const MIN_AMOUNT = 0.01;

/**
 * "Aggiungi acconto", and a payment changed from its pencil: on the saved booking, at once, apart from
 * Salva.
 */
@Component({
  selector: 'app-reservation-payment-popup',
  imports: [
    Button,
    Checkbox,
    ConfirmPopup,
    FilledDateField,
    FilledNumberField,
    FilledTextarea,
    FormField,
    TranslatePipe,
  ],
  templateUrl: './reservation-payment-popup.html',
  styleUrl: './reservation-payment-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationPaymentPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  /** The payment to change; `null` for a new deposit. */
  readonly entry = input<LedgerEntry | null>(null);

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly ButtonSize = ButtonSize;
  protected readonly paymentModes = MANUAL_PAYMENT_MODES;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  protected readonly draft = signal(EMPTY_DRAFT);
  protected readonly paymentForm = form(this.draft, (path) => {
    disabled(path, () => this.isLoading());
    required(path.amount);
    min(path.amount, MIN_AMOUNT);
    max(path.amount, PAYMENT_MAX_AMOUNT);
    required(path.date);
    metadata(path.note, MAX_LENGTH, () => PAYMENT_NOTE_MAX_LENGTH);
  });
  protected readonly amountError = this.validationText.message(this.paymentForm.amount);
  protected readonly dateError = this.validationText.message(this.paymentForm.date);
  protected readonly modeError = this.validationText.message(this.paymentForm.mode);
  protected readonly noteError = this.validationText.message(this.paymentForm.note);
  protected readonly isSaveDisabled = computed(() => this.paymentForm().invalid());
  private pristine = '';

  /**
   * What is left to pay without this payment, when its amount goes over it and the user must confirm;
   * `null`: no question.
   */
  protected readonly exceededBalance = signal<number | null>(null);
  protected readonly exceededText = computed(() => {
    const balance = this.exceededBalance() ?? 0;
    return {
      amount: reservationFormatsOf(this.dateLanguage.locale()).amount(
        this.entry() ? (this.draft().amount ?? 0) - balance : Math.max(0, balance),
      ),
    };
  });

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => this.start());
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && comparableJson(this.draft()) !== this.pristine;
  }

  /** One method at most, or none. */
  protected chooseMode(mode: PaymentMode, isChosen: boolean): void {
    this.draft.update((draft) => ({ ...draft, mode: isChosen ? mode : null }));
  }

  protected save(): void {
    if (this.isSaveDisabled() || this.isLoading()) {
      return;
    }
    const recorded = this.entry()?.amount ?? 0;
    const balanceDue = this.booking.reservation()?.amounts?.balanceDue ?? 0;
    const balance = Math.round((balanceDue + recorded) * 100) / 100;
    if ((this.draft().amount ?? 0) > Math.max(recorded, balance)) {
      this.exceededBalance.set(balance);
      return;
    }
    this.send(false);
  }

  protected saveOverBalance(): void {
    this.exceededBalance.set(null);
    this.send(true);
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected override closeRequested(): void {
    if (!this.isLoading()) {
      void this.leave();
    }
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(38rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__payment__popup__panel',
      disableClose: true,
    };
  }

  private start(): void {
    const entry = this.entry();
    this.error.set(null);
    this.exceededBalance.set(null);
    this.draft.set(
      entry
        ? {
            amount: entry.amount,
            date: entry.occurredAt && utcDayStart(new Date(entry.occurredAt)),
            mode: entry.mode,
            note: entry.note,
          }
        : { ...EMPTY_DRAFT, date: utcDayStart(this.dateAdapter.today()) },
    );
    this.pristine = comparableJson(this.draft());
    this.paymentForm().reset();
  }

  private send(confirmOverBalance: boolean): void {
    this.error.set(null);
    void submit(
      this.paymentForm,
      () =>
        new Promise<TreeValidationResult>((resolve) => {
          const idEntry = this.entry()?.id ?? null;
          if (idEntry === null) {
            this.record(confirmOverBalance, resolve);
          } else {
            this.change(idEntry, confirmOverBalance, resolve);
          }
        }),
    );
  }

  private change(
    idEntry: string,
    confirmOverBalance: boolean,
    done: (errors: TreeValidationResult) => void,
  ): void {
    const { amount, date, mode, note } = this.draft();
    this.booking.runEntry(
      this.reservations.updatePaymentEntry(idEntry, {
        amount,
        // The mode of an online payment stays as it is, and is not one of those accepted here.
        mode: this.entry()?.online ? null : mode,
        confirmOverBalance,
        date,
        note: trimmedText(note),
      }),
      () => {
        this.close();
        done(undefined);
      },
      (problem) => done(this.errorsOf(problem)),
      isPageReadAgain,
    );
  }

  private record(confirmOverBalance: boolean, done: (errors: TreeValidationResult) => void): void {
    const { amount, date, mode, note } = this.draft();
    this.booking.runPayment(
      (idReservation) =>
        this.reservations.recordPayment(idReservation, {
          amount,
          mode,
          isDeposit: true,
          confirmOverBalance,
          date,
          note: trimmedText(note),
        }),
      () => {
        this.close();
        done(undefined);
      },
      (problem) => done(this.errorsOf(problem)),
      isPageReadAgain,
    );
  }

  private errorsOf(problem: ApiProblem): TreeValidationResult {
    if (isOverBalance(problem)) {
      this.exceededBalance.set(Number(problem.args?.['balanceDue'] ?? 0));
      return undefined;
    }
    return apiFieldErrorsOrGeneral(problem, this.paymentForm, (general) => this.error.set(general));
  }

  private async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}

/** Someone else took a payment in the meantime: the user is asked with the balance of the backend. */
function isOverBalance({ code }: ApiProblem): boolean {
  return code === ApiErrorCode.BookingPaymentExceedsBalance;
}

function isPageReadAgain(problem: ApiProblem): boolean {
  return isNotFoundOrConflict(problem) && !isOverBalance(problem);
}
