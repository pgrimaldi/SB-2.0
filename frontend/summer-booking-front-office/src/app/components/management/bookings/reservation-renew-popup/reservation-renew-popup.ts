import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { firstFieldProblemOf } from '../../../../behaviours/validation/api-field-errors';
import { RenewResult } from '../../../../entities/bookings/renew-result';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { BulkFailure } from '../../../../entities/shared/bulk-result';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { CenteredMessagePopup } from '../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FailurePopup } from '../../../shared/ui/dialogs/failure-popup/failure-popup';
import { PageSpinner } from '../../../shared/ui/spinners/page-spinner/page-spinner';
import { BookingLabel, bookingLabelParams } from '../booking-label';

const FAILURE_TEXTS = 'management.bookings.reservations.renew_failure';
type RenewReason =
  | 'not_found'
  | 'cancelled'
  | 'already_renewed'
  | 'outside_next_season'
  | 'period_missing'
  | 'package_missing'
  | 'spot_unavailable'
  | 'area_full';
/** The short reason of the bookings the backend did not renew; any other code shows its own message. */
const REASONS: Readonly<Partial<Record<string, RenewReason>>> = {
  [ApiErrorCode.BookingReservationNotFound]: 'not_found',
  [ApiErrorCode.BookingReservationCancelled]: 'cancelled',
  [ApiErrorCode.BookingAlreadyRenewed]: 'already_renewed',
  [ApiErrorCode.BookingRenewalOutsideNextSeason]: 'outside_next_season',
  [ApiErrorCode.BookingRenewalPeriodMissing]: 'period_missing',
  [ApiErrorCode.BookingRenewalPackageMissing]: 'package_missing',
  [ApiErrorCode.BookingSpotUnavailable]: 'spot_unavailable',
  [ApiErrorCode.BookingAreaFull]: 'area_full',
};

/** The renewal of one or more bookings: it asks, then says how it went and why some were not renewed. */
@Component({
  selector: 'app-reservation-renew-popup',
  imports: [CenteredMessagePopup, ConfirmPopup, FailurePopup, PageSpinner, TranslatePipe],
  templateUrl: './reservation-renew-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationRenewPopup {
  readonly open = model(false);
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly idBookings = input<readonly string[]>([]);
  /** `null` for a booking the page has not read: its reason alone. */
  readonly labelOf = input.required<(idBooking: string) => BookingLabel | null>();
  /** Renewed or not; nothing in it when the whole call failed. */
  readonly finished = output<RenewResult>();

  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly translateService = inject(TranslateService);
  private readonly errorText = inject(ErrorTextBehaviour);

  /** [no X, red cross]. */
  protected readonly failureIcons = ['', '/assets/images/GeneralIcon_CloseRed.svg'] as const;
  protected readonly isRenewing = signal(false);
  private readonly result = signal(new RenewResult());
  protected readonly renewedCount = computed(() => this.result().succeeded.length);
  protected readonly isRenewedShown = signal(false);
  protected readonly isFailureShown = signal(false);
  /** One line for each booking not renewed, with its reason; none when the whole call failed. */
  protected readonly failureLines = signal<readonly string[]>([]);
  /** How many were renewed out of the chosen ones, when some were and some were not. */
  protected readonly countText = signal<string | null>(null);
  private readonly problem = signal<ApiProblem | null>(null);
  protected readonly problemMessage = this.errorText.message(this.problem);

  protected renew(): void {
    const idBookings = this.idBookings();
    if (this.isRenewing() || !this.auth.user()?.propertyId || !idBookings.length) {
      return;
    }
    this.open.set(false);
    this.isRenewing.set(true);
    this.reservations.renewReservations(idBookings).subscribe({
      next: (result) => this.finish(result, null),
      error: (error: unknown) =>
        this.finish(new RenewResult(), firstFieldProblemOf(toApiProblem(error))),
    });
  }

  private finish(result: RenewResult, problem: ApiProblem | null): void {
    const { succeeded, failed } = result;
    const isFailed = problem !== null || failed.length > 0;
    this.isRenewing.set(false);
    this.result.set(result);
    this.problem.set(problem);
    this.failureLines.set(failed.map((failure) => this.failureLine(failure)));
    this.countText.set(
      succeeded.length && failed.length
        ? (this.translateService.instant(`${FAILURE_TEXTS}.count`, {
            renewed: succeeded.length,
            total: succeeded.length + failed.length,
          }) as string)
        : null,
    );
    this.isFailureShown.set(isFailed);
    this.isRenewedShown.set(!isFailed && succeeded.length > 0);
    this.finished.emit(result);
  }

  private failureLine({ id, code }: BulkFailure): string {
    const reasonKey = REASONS[code];
    const reason = reasonKey
      ? (this.translateService.instant(`${FAILURE_TEXTS}.reasons.${reasonKey}`) as string)
      : this.errorText.instant(code);
    const label = this.labelOf()(id);
    return label
      ? (this.translateService.instant(`${FAILURE_TEXTS}.line`, {
          ...bookingLabelParams(label),
          reason,
        }) as string)
      : reason;
  }
}
