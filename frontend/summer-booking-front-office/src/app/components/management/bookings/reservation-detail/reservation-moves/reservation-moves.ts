import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import {
  ReservationDetailBehaviour,
  isReservationGone,
} from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationMove } from '../../../../../entities/bookings/reservation-move';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { spotNameOf } from '../chosen-spot';
import { busySpotsOf, periodText, reservationFormatsOf } from '../reservation-formats';

/** The booking on the page is not the one of the backend. */
function isStale(problem: ApiProblem): boolean {
  return (
    isReservationGone(problem) ||
    problem.code === ApiErrorCode.BookingMoveNotFound ||
    problem.code === ApiErrorCode.BookingMoveNotReversible
  );
}

/**
 * "Spostamenti effettuati": the moves that brought to a spot the days it has in the form. The bin of one
 * takes its days back where they were, at once and apart from Salva, or says why it cannot.
 */
@Component({
  selector: 'app-reservation-moves',
  imports: [CenteredMessagePopup, ConfirmPopup, IconButton, TranslatePipe],
  templateUrl: './reservation-moves.html',
  styleUrl: './reservation-moves.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationMoves {
  readonly spotId = input.required<string | null>();
  readonly from = input.required<string | null>();
  readonly to = input.required<string | null>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly isMoveDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsMove);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;

  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly rows = computed(() => {
    const from = this.from();
    const to = this.to();
    const { day } = this.formats();
    return (this.booking.reservation()?.moves ?? [])
      .filter(
        (move) =>
          move.toSpotId === this.spotId() &&
          !!from &&
          !!to &&
          !!move.from &&
          from <= move.from &&
          move.from <= to,
      )
      .map((move) => ({ move, from: day(move.from), to: day(move.to) }));
  });

  protected readonly isActing = this.booking.isActing;
  protected readonly canUndo = computed(
    () =>
      !this.isMoveDenied() &&
      !this.booking.isGone() &&
      !this.isActing() &&
      !this.booking.isSaving(),
  );
  /** The changes of the page not saved yet do not fit the spots as they are after it. */
  protected readonly losesChanges = this.booking.hasUnsavedChanges;
  /** The move to confirm. */
  protected readonly asked = signal<ReservationMove | null>(null);
  protected readonly askedTexts = computed(() => {
    const move = this.asked();
    return {
      days:
        move?.from && move.to
          ? periodText({ from: move.from, to: move.to }, this.formats().day)
          : '',
      name: spotNameOf(move?.fromSpotLabel ?? null, move?.fromSectorName ?? null),
    };
  });
  private readonly problem = signal<ApiProblem | null>(null);
  protected readonly errorMessage = computed(() => {
    const problem = this.problem();
    return (
      problem &&
      [
        this.errorText.instant(problem.code, problem.args),
        ...busySpotsOf(problem.conflicts ?? [], this.formats()).map(
          ({ label, days }) => `${label}: ${days}`,
        ),
      ].join(' ')
    );
  });
  /** The booking after it, shown when its message is closed: the spot of this list may be gone. */
  protected readonly undone = signal<Reservation | null>(null);

  protected ask(move: ReservationMove): void {
    this.problem.set(null);
    this.asked.set(move);
  }

  protected undo(): void {
    const idMove = this.asked()?.id ?? null;
    if (idMove === null) {
      return;
    }
    this.problem.set(null);
    this.booking.send(
      (idReservation) => this.reservations.deleteMove(idReservation, idMove),
      (reservation) => {
        this.asked.set(null);
        this.undone.set(reservation);
      },
      (problem) => this.problem.set(problem),
      () => false,
    );
  }

  /** After an error that says the booking has changed it is read again, once the error has been read. */
  protected closeAsked(): void {
    const problem = this.problem();
    this.asked.set(null);
    this.problem.set(null);
    if (problem && isStale(problem)) {
      this.booking.reload();
    }
  }

  protected closeUndone(): void {
    const reservation = this.undone();
    this.undone.set(null);
    if (reservation) {
      this.booking.show(reservation);
    }
  }
}
