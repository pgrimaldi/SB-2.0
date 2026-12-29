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
import { toSignal } from '@angular/core/rxjs-interop';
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
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { apiFieldErrorsOrGeneral } from '../../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationExtra } from '../../../../../entities/bookings/reservation-extra';
import {
  EXTRA_DESCRIPTION_MAX_LENGTH,
  EXTRA_MAX_AMOUNT,
  EXTRA_NOTE_MAX_LENGTH,
  EXTRA_VAT_RATES,
  UpdateExtraRequest,
} from '../../../../../entities/bookings/update-extra-request';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { comparableJson, trimmedText } from '../../../../shared/forms/text-comparison';
import { requiredText } from '../../../../shared/forms/validators';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledTextarea } from '../../../../shared/ui/inputs/filled-textarea/filled-textarea';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';

/** With the names of the request, for the errors of the backend on its fields. */
interface ExtraDraft {
  description: string | null;
  amount: number | null;
  /** The value of the dropdown. */
  vatRate: string | null;
  date: string | null;
  paid: boolean;
  mode: PaymentMode | null;
  note: string | null;
}

const EMPTY_DRAFT: ExtraDraft = {
  description: null,
  amount: null,
  vatRate: null,
  date: null,
  paid: false,
  mode: null,
  note: null,
};

const MIN_AMOUNT = 0.01;
const EXEMPT_RATE = 0;

/**
 * "Aggiungi extra" and, with an extra, "Modifica extra": an expense on top of the price of the
 * booking, saved at once. A new one can be paid at the same time; its payment does not change with it.
 */
@Component({
  selector: 'app-reservation-extra-popup',
  imports: [
    Button,
    FilledDateField,
    FilledNumberField,
    FilledSelect,
    FilledTextField,
    FilledTextarea,
    FormField,
    Toggle,
    TranslatePipe,
  ],
  templateUrl: './reservation-extra-popup.html',
  styleUrl: './reservation-extra-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationExtraPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  /** The extra to change; `null` for a new one. */
  readonly extra = input<ReservationExtra | null>(null);

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly translateService = inject(TranslateService);
  private readonly isRecordDenied = inject(PermissionBehaviour).isDenied(Permission.PaymentsRecord);

  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  private readonly exemptText = toSignal(
    this.translateService.stream('management.settings.vat_exempt') as Observable<string>,
    { initialValue: '' },
  );
  protected readonly vatRateOptions = computed<readonly SelectOption[]>(() => {
    const percentage = new Intl.NumberFormat(this.dateLanguage.locale(), {
      style: 'percent',
      maximumFractionDigits: 2,
    });
    return EXTRA_VAT_RATES.map((rate) => ({
      value: String(rate),
      label: rate === EXEMPT_RATE ? this.exemptText() : percentage.format(rate / 100),
    }));
  });
  private readonly paymentModeTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.payment_modes',
    ) as Observable<Record<PaymentMode, string>>,
  );
  protected readonly paymentModeOptions = computed<readonly SelectOption<PaymentMode>[]>(() =>
    MANUAL_PAYMENT_MODES.map((mode) => ({
      value: mode,
      label: this.paymentModeTexts()?.[mode] ?? '',
    })),
  );

  protected readonly draft = signal(EMPTY_DRAFT);
  protected readonly extraForm = form(this.draft, (path) => {
    disabled(path, () => this.isLoading());
    requiredText(path.description);
    metadata(path.description, MAX_LENGTH, () => EXTRA_DESCRIPTION_MAX_LENGTH);
    required(path.amount);
    min(path.amount, MIN_AMOUNT);
    max(path.amount, EXTRA_MAX_AMOUNT);
    required(path.vatRate);
    required(path.date);
    disabled(path.paid, () => this.isRecordDenied());
    metadata(path.note, MAX_LENGTH, () => EXTRA_NOTE_MAX_LENGTH);
  });
  protected readonly descriptionError = this.validationText.message(this.extraForm.description);
  protected readonly amountError = this.validationText.message(this.extraForm.amount);
  protected readonly vatRateError = this.validationText.message(this.extraForm.vatRate);
  protected readonly dateError = this.validationText.message(this.extraForm.date);
  protected readonly modeError = this.validationText.message(this.extraForm.mode);
  protected readonly noteError = this.validationText.message(this.extraForm.note);
  protected readonly isSaveDisabled = computed(() => this.extraForm().invalid());
  private pristine = '';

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

  protected save(): void {
    if (this.isSaveDisabled() || this.isLoading() || !this.booking.isEditable()) {
      return;
    }
    this.error.set(null);
    void submit(
      this.extraForm,
      () => new Promise<TreeValidationResult>((resolve) => this.send(resolve)),
    );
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
      width: 'min(32rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__extra__popup__panel',
      disableClose: true,
    };
  }

  private start(): void {
    const extra = this.extra();
    this.error.set(null);
    this.draft.set(
      extra
        ? {
            ...EMPTY_DRAFT,
            description: extra.description,
            amount: extra.amount,
            vatRate: extra.vatRate === null ? null : String(extra.vatRate),
            date: extra.date,
            note: extra.note,
          }
        : {
            ...EMPTY_DRAFT,
            vatRate: String(EXTRA_VAT_RATES[0]),
            date: utcDayStart(this.dateAdapter.today()),
          },
    );
    this.pristine = comparableJson(this.draft());
    this.extraForm().reset();
  }

  private send(done: (errors: TreeValidationResult) => void): void {
    const { description, amount, vatRate, date, note, paid, mode } = this.draft();
    const idExtra = this.extra()?.id ?? null;
    const request: UpdateExtraRequest = {
      description: trimmedText(description),
      amount,
      vatRate: vatRate === null ? null : Number(vatRate),
      date,
      note: trimmedText(note),
    };
    const call = (idReservation: string): Observable<Reservation> =>
      idExtra === null
        ? this.reservations.addExtra(idReservation, { ...request, paid, mode: paid ? mode : null })
        : this.reservations.updateExtra(idReservation, idExtra, request);
    const saved = () => {
      this.close();
      done(undefined);
    };
    const failed = (problem: ApiProblem) =>
      done(apiFieldErrorsOrGeneral(problem, this.extraForm, (general) => this.error.set(general)));
    if (idExtra === null && paid) {
      this.booking.runPayment(call, saved, failed);
    } else {
      this.booking.run(call, saved, failed);
    }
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
