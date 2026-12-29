import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { reservationFormatsOf } from '../reservation-formats';

/**
 * "Pagato": on, what the saved booking has left to pay is recorded as a payment; off, that payment is
 * voided. Each asks first and is done at once, apart from Salva.
 */
@Component({
  selector: 'app-reservation-paid-toggle',
  imports: [ConfirmPopup, FilledSelect, Toggle, TranslatePipe],
  templateUrl: './reservation-paid-toggle.html',
  styleUrl: './reservation-paid-toggle.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPaidToggle {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly isRecordDenied = inject(PermissionBehaviour).isDenied(Permission.PaymentsRecord);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly isLoading = this.booking.isActing;
  private readonly amounts = computed(() => this.booking.reservation()?.amounts ?? null);
  private readonly isMarkedPaid = computed(() => this.amounts()?.isMarkedPaid === true);
  /** What the user asked for, until the popup closes. */
  protected readonly asked = signal<boolean | null>(null);
  protected readonly isOn = computed(() => this.asked() ?? this.isMarkedPaid());
  protected readonly isDisabled = computed(
    () =>
      this.booking.isNew() ||
      this.booking.isGone() ||
      this.booking.isLoading() ||
      this.booking.isSaving() ||
      this.isLoading() ||
      this.isRecordDenied() ||
      (!this.isMarkedPaid() && (this.amounts()?.balanceDue ?? 0) <= 0),
  );

  /** What was left to pay when the popup opened. */
  protected readonly balanceDue = signal(NO_VALUE);
  protected readonly paymentMode = signal<PaymentMode | null>(null);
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
  /** The receipt is not voided with the payment. */
  protected readonly hasReceipt = computed(() =>
    (this.booking.reservation()?.receipts ?? []).some(({ isCancelled }) => isCancelled !== true),
  );
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  protected ask(isPaid: boolean): void {
    const { amount } = reservationFormatsOf(this.dateLanguage.locale());
    this.error.set(null);
    this.paymentMode.set(null);
    this.balanceDue.set(amount(this.amounts()?.balanceDue ?? null) ?? NO_VALUE);
    this.asked.set(isPaid);
  }

  protected confirm(): void {
    const isPaid = this.asked();
    if (isPaid === null) {
      return;
    }
    this.error.set(null);
    this.booking.runPayment(
      (idReservation) =>
        isPaid
          ? this.reservations.markPaid(idReservation, this.paymentMode())
          : this.reservations.unmarkPaid(idReservation),
      () => this.asked.set(null),
      (problem) => this.error.set(problem),
    );
  }
}
