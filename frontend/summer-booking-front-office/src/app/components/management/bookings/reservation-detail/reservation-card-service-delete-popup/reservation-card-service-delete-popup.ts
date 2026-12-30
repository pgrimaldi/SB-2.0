import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  model,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  ReservationDetailBehaviour,
  isReservationGone,
} from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { reservationFormatsOf } from '../reservation-formats';

/** Keeps a Latin name in its own order inside an Arabic sentence. */
const isolated = (text: string) => `\u2068${text}\u2069`;

/** Takes a service paid with the prepaid card out of the booking: what it cost goes back on the card. */
@Component({
  selector: 'app-reservation-card-service-delete-popup',
  imports: [CenteredMessagePopup, ConfirmPopup, TranslatePipe],
  templateUrl: './reservation-card-service-delete-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationCardServiceDeletePopup {
  /** The service to take away; none when the popup is closed. */
  readonly service = model<ReservationDetailService | null>(null);

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly isDeleting = this.booking.isActing;
  protected readonly textParams = computed(() => {
    const service = this.service();
    return {
      name: isolated(`${service?.quantity ?? 1} ${service?.name ?? ''}`),
      amount: reservationFormatsOf(this.dateLanguage.locale()).amount(service?.amount ?? null),
    };
  });
  private readonly problem = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.problem);
  /** "Operazione completata". */
  protected readonly isDone = signal(false);

  constructor() {
    effect(() => {
      this.service();
      this.problem.set(null);
    });
  }

  protected delete(): void {
    const idService = this.service()?.id ?? null;
    if (idService === null) {
      return;
    }
    this.problem.set(null);
    this.booking.runPayment(
      (idReservation) => this.reservations.deleteCardService(idReservation, idService),
      () => {
        this.service.set(null);
        this.isDone.set(true);
      },
      (problem) => this.problem.set(problem),
      (problem) =>
        isReservationGone(problem) || problem.code === ApiErrorCode.BookingCardServiceNotFound,
    );
  }
}
