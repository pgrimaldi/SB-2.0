import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { FormField, form, hidden, max, min, required } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { MAX_SEATS, MIN_SEATS } from '../../../../../entities/bookings/save-reservation-request';
import { MapSpot } from '../../../../../entities/configuration/map-spot';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { DayPeriod, reservationFormatsOf } from '../reservation-formats';

/**
 * The spot clicked on the map of "Impostazioni stagionale", with the days on which the customer goes
 * there; an area asks how many of its seats to book. It looks as the box of "Sposta prenotazione".
 */
@Component({
  selector: 'app-reservation-season-choice',
  imports: [Button, FilledNumberField, FormField, IconButton, TranslatePipe],
  templateUrl: './reservation-season-choice.html',
  styleUrl: '../reservation-move-days/reservation-move-days.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationSeasonChoice implements UnsavedChanges, OnDestroy {
  readonly spot = input<MapSpot | null>(null);
  readonly name = input.required<string>();
  /** Those on which the spot is free. */
  readonly periods = input.required<readonly DayPeriod[]>();
  /** The spot on which the customer stays in the other days; `null` when there are none. */
  readonly otherDaysSpotName = input<string | null>(null);
  /** The seats already chosen of this area. */
  readonly seats = input<number | null>(null);
  readonly closeRequest = output<void>();
  /** The seats of an area; `null` for the other spots. */
  readonly chosen = output<number | null>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly periodDays = computed(() => {
    const { day } = reservationFormatsOf(this.dateLanguage.locale());
    return this.periods().map(({ from, to }) => ({ from: day(from), to: day(to) }));
  });
  private readonly isArea = computed(() => this.spot()?.isArea === true);
  private readonly draft = linkedSignal<{ seats: number | null }>(() => {
    this.spot();
    return { seats: this.seats() };
  });
  protected readonly seatsForm = form(this.draft, ({ seats }) => {
    hidden(seats, { when: () => !this.isArea() });
    required(seats);
    min(seats, MIN_SEATS);
    max(seats, () => Math.min(this.spot()?.areaSeatCount ?? MAX_SEATS, MAX_SEATS));
  });
  protected readonly seatsError = this.validationText.message(this.seatsForm.seats);

  constructor() {
    this.unsaved.watch(this);
  }

  hasUnsavedChanges(): boolean {
    return this.isArea() && this.draft().seats !== this.seats();
  }

  protected choose(): void {
    if (this.seatsForm().valid()) {
      this.chosen.emit(this.isArea() ? this.draft().seats : null);
    }
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
  }
}
