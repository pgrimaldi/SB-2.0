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
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import {
  ReservationDetailBehaviour,
  isReservationGone,
} from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { CardServiceInput } from '../../../../../entities/bookings/card-service-input';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { MAX_SERVICE_QUANTITY } from '../../../../../entities/bookings/save-reservation-request';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem, ApiServiceLimit } from '../../../../../entities/errors/api-problem';
import { PrepaidCard } from '../../../../../entities/payment/prepaid-card';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { onlyFieldsOf } from '../../../../../services/api/only-fields-of';
import { PaymentService } from '../../../../../services/api/payment/payment.service';
import { Button, ButtonAppearance } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { QuantityStepper } from '../../../../shared/ui/inputs/quantity-stepper/quantity-stepper';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationLimitsPopup } from '../reservation-limits-popup/reservation-limits-popup';
import { cents } from '../reservation-split-popup/split-parts';

/**
 * "Paga con tessera": asks before the services given join the booking, paid at once with the credit of
 * its customer's card. A service alone also asks how many. The changes of the page not saved stay.
 */
@Component({
  selector: 'app-reservation-card-payment-popup',
  imports: [
    Button,
    CenteredMessagePopup,
    QuantityStepper,
    ReservationLimitsPopup,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-card-payment-popup.html',
  styleUrl: './reservation-card-payment-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationCardPaymentPopup extends BasePopup implements OnDestroy {
  /** Each with what it costs in its quantity. */
  readonly services = input.required<readonly ReservationDetailService[]>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly payments = inject(PaymentService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly maxQuantity = MAX_SERVICE_QUANTITY;
  protected readonly quantityIcons = [
    '/assets/images/GeneralIcon_RemoveBlue.svg',
    '/assets/images/GeneralIcon_AddBlue.svg',
  ] as const;

  /** Null when the customer has none, or until it is read. */
  protected readonly card = signal<PrepaidCard | null>(null);
  protected readonly isReading = signal(false);
  private reading?: Subscription;
  private readonly readProblem = signal<ApiProblem | null>(null);
  protected readonly readErrorMessage = this.errorText.message(this.readProblem);

  protected readonly quantity = signal(1);
  private readonly chosen = computed<readonly ReservationDetailService[]>(() => {
    const services = this.services();
    return services.length === 1
      ? services.map((service) => withQuantity(service, this.quantity()))
      : services;
  });
  private readonly total = computed(() =>
    this.chosen().reduce((sum, { amount }) => sum + cents(amount), 0),
  );
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly rows = computed(() => {
    const { amount, day } = this.formats();
    return this.chosen().map((service) => ({
      name: service.name,
      quantity: service.quantity,
      time: service.slotStart && `${service.slotStart} - ${service.slotEnd}`,
      day: day(service.date),
      amount: amount(service.amount) ?? NO_VALUE,
    }));
  });
  protected readonly totalText = computed(() => this.formats().amount(this.total() / 100));
  protected readonly balance = computed(() => this.formats().amount(this.card()?.balance ?? 0));
  protected readonly isCreditLow = computed(() => cents(this.card()?.balance) < this.total());
  /** A day that the booking has only in the changes not saved: the backend refuses it. */
  protected readonly unsavedDay = computed(() => {
    const { from = null, to = null } = this.booking.reservation() ?? {};
    const service = this.services().find(
      ({ date }) => date !== null && ((from !== null && date < from) || (to !== null && date > to)),
    );
    return service ? this.formats().day(service.date) : null;
  });

  protected readonly isPaying = this.booking.isActing;
  private readonly problem = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.problem);
  protected readonly limits = signal<readonly ApiServiceLimit[]>([]);
  protected readonly areLimitsShown = signal(false);
  /** "Operazione completata". */
  protected readonly isDone = signal(false);

  constructor() {
    super();
    effect(() => this.setClosable(!this.isPaying()));
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.quantity.set(this.services().at(0)?.quantity ?? 1);
          this.read();
        });
      }
    });
  }

  protected read(): void {
    const idCustomer = this.booking.reservation()?.customer?.id;
    if (!idCustomer) {
      return;
    }
    this.card.set(null);
    this.readProblem.set(null);
    this.problem.set(null);
    this.isReading.set(true);
    this.reading?.unsubscribe();
    this.reading = this.payments.prepaidCardOf(idCustomer).subscribe({
      next: (card) => {
        this.isReading.set(false);
        this.card.set(card);
      },
      error: (error: unknown) => {
        this.isReading.set(false);
        this.readProblem.set(toApiProblem(error));
      },
    });
  }

  /** `confirmCapacity`: also past the limits of the services. */
  protected pay(confirmCapacity = false): void {
    const services = this.chosen().map((service) => ({
      ...onlyFieldsOf(CardServiceInput, { ...new CardServiceInput(), ...service }),
      startTime: service.timeSlotId && service.slotStart,
    }));
    this.problem.set(null);
    this.booking.runPayment(
      (idReservation) =>
        this.reservations.payServicesWithCard(idReservation, { services, confirmCapacity }),
      () => {
        this.close();
        this.isDone.set(true);
      },
      (problem) => this.failed(problem),
      isReservationGone,
    );
  }

  protected override isCloseDisabled(): boolean {
    return this.isPaying();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__card__payment__popup__panel',
      autoFocus: 'dialog',
    };
  }

  /** The card can be used or deleted by others after it was read: the popup shows it as it is now. */
  private failed(problem: ApiProblem): void {
    if (problem.code === ApiErrorCode.BookingServiceCapacityExceeded && problem.limits) {
      this.limits.set(problem.limits);
      this.areLimitsShown.set(true);
    } else if (problem.code === ApiErrorCode.PaymentPrepaidCardNotFound) {
      this.card.set(null);
    } else if (problem.code === ApiErrorCode.PaymentPrepaidCardInsufficientCredit) {
      const balance = Number(problem.args?.['balance'] ?? 0);
      this.card.update((card) => card && { ...card, balance });
    } else {
      this.problem.set(problem);
    }
  }

  override ngOnDestroy(): void {
    this.reading?.unsubscribe();
    super.ngOnDestroy();
  }
}

function withQuantity(
  service: ReservationDetailService,
  quantity: number,
): ReservationDetailService {
  const amount =
    service.amount === null
      ? null
      : Math.round((cents(service.amount) / (service.quantity ?? 1)) * quantity) / 100;
  return { ...service, quantity, amount };
}
