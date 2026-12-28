import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, concatMap, from, last } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { entranceLinesOf } from './entrance-lines';

const SPOT_TITLE = 'management.bookings.reservation_detail.spot.title';
/** "Tutte", the first choice: every spot still to enter today. */
const ALL_SPOTS = 'all';

/** "Segnala ingresso": the entrance of today on the spot chosen, or on each one still to enter. */
@Component({
  selector: 'app-reservation-report-entrance-popup',
  imports: [ConfirmPopup, FilledSelect, TranslatePipe],
  templateUrl: './reservation-report-entrance-popup.html',
  styleUrl: './reservation-report-entrance-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationReportEntrancePopup {
  readonly open = model(false);
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);

  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly idChoice = signal<string | null>(ALL_SPOTS);
  private readonly allText = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.entrance_popup.all',
    ) as Observable<string>,
    { initialValue: '' },
  );
  private readonly lines = computed(() =>
    entranceLinesOf(this.booking.reservation(), utcDayStart(this.dateAdapter.today())),
  );
  protected readonly options = computed<readonly SelectOption[]>(() => [
    { value: ALL_SPOTS, label: this.allText() },
    ...this.lines().map(({ id, spotLabel, sectorName }) => ({
      value: id ?? '',
      label: this.translateService.instant(SPOT_TITLE, {
        label: [spotLabel, sectorName].filter(Boolean).join(' - '),
      }) as string,
    })),
  ]);

  constructor() {
    effect(() => {
      if (this.open()) {
        this.error.set(null);
        this.idChoice.set(ALL_SPOTS);
      }
    });
  }

  /** One call per spot. */
  protected report(): void {
    const choice = this.idChoice();
    const idLines =
      choice === ALL_SPOTS
        ? this.lines().flatMap(({ id }) => id ?? [])
        : choice === null
          ? []
          : [choice];
    if (!idLines.length) {
      return;
    }
    this.booking.run(
      (idReservation) =>
        from(idLines).pipe(
          concatMap((idLine) => this.reservations.reportEntrance(idReservation, idLine)),
          last(),
        ),
      () => this.open.set(false),
      (problem) => this.error.set(problem),
    );
  }
}
