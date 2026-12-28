import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';

/** The check-out cannot be undone in the app: it asks first, and its errors stay in the question. */
@Component({
  selector: 'app-reservation-check-out-popup',
  imports: [ConfirmPopup, TranslatePipe],
  templateUrl: './reservation-check-out-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationCheckOutPopup {
  readonly open = model(false);
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  constructor() {
    effect(() => {
      if (this.open()) {
        this.error.set(null);
      }
    });
  }

  protected checkOut(): void {
    this.booking.run(
      this.reservations.checkOut,
      () => this.open.set(false),
      (problem) => this.error.set(problem),
    );
  }
}
