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
import { FormField, disabled, form, required } from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { SpotAvailability } from '../../../../../entities/beachmap/spot-availability';
import { SpotStay } from '../../../../../entities/beachmap/spot-stay';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
import { MAX_RESERVATION_SPOTS } from '../../../../../entities/bookings/save-reservation-request';
import { SpotPeriod } from '../../../../../entities/bookings/spot-period';
import { DayPart } from '../../../../../entities/enums/day-part';
import { SpotAvailabilityStatus } from '../../../../../entities/enums/spot-availability-status';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { BookingMapService } from '../../../../../services/api/booking/booking-map.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { lineSpotOf, spotNameOf } from '../chosen-spot';
import { dayAway, reservationFormatsOf } from '../reservation-formats';
import {
  ReservationSeasonMap,
  SeasonMapChoice,
} from '../reservation-season-map/reservation-season-map';
import {
  busyDaysOf,
  freePeriodsOf,
  overlaps,
  periodOf,
  seasonOf,
  spotIdOf,
  withChange,
  withoutChange,
} from './season-periods';

/**
 * "Impostazioni stagionale": the spots to which the customer of a seasonal spot moves on some of its
 * days, each chosen on the map; one free only on some of them is taken for those alone. The spot leaves
 * the days of a change, and they go back to it when the change is removed. All goes at once in the form of the page, and only Salva books it.
 */
@Component({
  selector: 'app-reservation-seasonal-popup',
  imports: [Button, FilledDateField, FormField, IconButton, ReservationSeasonMap, TranslatePipe],
  templateUrl: './reservation-seasonal-popup.html',
  styleUrl: './reservation-seasonal-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationSeasonalPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  /** The spot of the form from which it is opened. */
  readonly spot = input.required<ReservationSpotDraft | null>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly bookingMap = inject(BookingMapService);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly mapIcon = ['/assets/images/Beachmap_Package.svg'] as const;
  protected readonly addIcon = ['/assets/images/Configuration_ArrowRight.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;
  protected readonly maxSpots = MAX_RESERVATION_SPOTS;

  /** The spots of the season as they are in the form, from the first day to the last. */
  private readonly season = signal<readonly SpotPeriod[]>([]);
  private readonly changes = computed(() =>
    this.season().filter((period) => spotIdOf(period) !== this.spot()?.spotId),
  );
  /** The change opened with its pencil. */
  protected readonly edited = signal<SpotPeriod | null>(null);
  protected readonly rows = computed(() => {
    const { day } = reservationFormatsOf(this.dateLanguage.locale());
    return this.changes().map((change) => {
      const { spotLabel, sectorName, isArea, seats } = this.booking.lines()[change.source.line];
      return {
        change,
        from: day(change.from),
        to: day(change.to),
        name: spotNameOf(spotLabel, sectorName),
        seats: isArea ? seats : null,
      };
    });
  });

  protected readonly isChecking = signal(false);
  protected readonly days = signal<{ from: string | null; to: string | null }>({
    from: null,
    to: null,
  });
  protected readonly daysForm = form(this.days, (path) => {
    disabled(path, () => this.isChecking());
    required(path.from);
    required(path.to);
  });
  protected readonly fromError = this.validationText.message(this.daysForm.from);
  protected readonly toError = this.validationText.message(this.daysForm.to);

  private readonly otherChanges = computed(() =>
    this.changes().filter((change) => change !== this.edited()),
  );
  protected readonly takenPeriods = computed(() =>
    this.otherChanges().map(({ from, to }) => ({ startsOn: from, endsOn: to })),
  );
  /** From today, or from the first day of a change already begun. */
  protected readonly firstDay = computed(() => {
    const today = utcDayStart(this.dateAdapter.today());
    const seasonStart = this.season().at(0)?.from ?? today;
    const begun = this.edited()?.from ?? today;
    const first = begun < today ? begun : today;
    return seasonStart > first ? seasonStart : first;
  });
  protected readonly seasonEnd = computed(() => this.season().at(-1)?.to ?? null);
  /** The last of the season, or the one before the next change. */
  protected readonly lastDay = computed(() => {
    const { from } = this.days();
    const next = this.otherChanges().find((change) => from !== null && change.from > from);
    return next ? dayAway(next.from, -1) : this.seasonEnd();
  });
  protected readonly stay = computed<SpotStay | null>(() => {
    const { from, to } = this.days();
    return from && to
      ? {
          from,
          to,
          dayPart: this.booking.draft().dayPart ?? DayPart.FullDay,
          excludeReservationId: this.booking.idReservation(),
        }
      : null;
  });

  /** The name of the spot that the customer leaves. */
  protected readonly leftSpotName = computed(() => {
    const spot = this.spot();
    const line = spot && this.booking.lines()[spot.line];
    return spotNameOf(line?.spotLabel ?? null, line?.sectorName ?? null);
  });
  protected readonly ownSpots = computed(() =>
    this.booking.spotsLeft().filter(({ line }) => line !== this.edited()?.source.line),
  );
  protected readonly chosen = signal<Partial<ReservationDetailLine> | null>(null);
  /** The days of the fields on which the spot chosen is taken. */
  private readonly busyDays = signal<ReadonlySet<string>>(new Set());
  private readonly freePeriods = computed(() => {
    const stay = this.stay();
    return stay && this.chosen() ? freePeriodsOf(stay, this.busyDays()) : [];
  });
  /** The days of a spot free only on some of them. */
  protected readonly partlyFreeDays = computed(() => {
    const { day } = reservationFormatsOf(this.dateLanguage.locale());
    return this.busyDays().size
      ? this.freePeriods().map(({ from, to }) => ({ from: day(from), to: day(to) }))
      : [];
  });
  protected readonly spotName = computed(() => {
    const spot = this.chosen();
    return spot && spotNameOf(spot.spotLabel ?? null, spot.sectorName ?? null);
  });
  /** Only those of an area. */
  protected readonly seats = computed(() => {
    const spot = this.chosen();
    return spot?.isArea ? (spot.seats ?? null) : null;
  });
  protected readonly isMapOpen = signal(false);
  /** The spot emptied because it is not free on any of the days chosen after it. */
  protected readonly takenSpotName = signal<string | null>(null);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  /** The season with the change of the fields; none while something is missing. */
  private readonly nextSeason = computed<readonly SpotPeriod[] | null>(() => {
    const spot = this.chosen();
    const periods = this.freePeriods();
    if (!spot || !periods.length) {
      return null;
    }
    const edited = this.edited();
    return periods.reduce<readonly SpotPeriod[]>(
      (season, days) => {
        const source = (edited ?? season.find((period) => overlaps(period, days)))?.source;
        return source ? withChange(season, { ...days, source, spot }) : season;
      },
      edited ? this.seasonWithout(edited) : this.season(),
    );
  });
  /** How many spots the booking would have. */
  protected readonly spotCount = computed(
    () =>
      this.booking.spotsLeft().length -
      this.season().length +
      (this.nextSeason() ?? this.season()).length,
  );
  protected readonly isAddDisabled = computed(
    () => this.isChecking() || !this.nextSeason() || this.spotCount() > MAX_RESERVATION_SPOTS,
  );
  private checking?: Subscription;

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => this.start());
      }
    });
    effect(() => {
      const stay = this.stay();
      untracked(() => {
        const spot = this.chosen();
        if (stay && spot) {
          this.check(spot, stay);
        }
      });
    });
  }

  hasUnsavedChanges(): boolean {
    const { from, to } = this.days();
    const edited = this.edited();
    const line = edited && this.booking.lines()[edited.source.line];
    const spot = this.chosen();
    return (
      this.open() &&
      (from !== (edited?.from ?? null) ||
        to !== (edited?.to ?? null) ||
        (spot?.spotId ?? null) !== (line?.spotId ?? null) ||
        (spot?.seats ?? null) !== (line?.seats ?? null))
    );
  }

  protected choose({ spot, busyDays }: SeasonMapChoice): void {
    this.chosen.set(lineSpotOf(spot));
    this.busyDays.set(busyDays);
    this.clearMessages();
  }

  protected add(): void {
    const season = this.nextSeason();
    if (season && !this.isAddDisabled()) {
      this.arrange(season);
      this.edit(null);
    }
  }

  /** The change goes in the fields; without one they are emptied. */
  protected edit(change: SpotPeriod | null): void {
    this.edited.set(change);
    this.chosen.set(change && this.booking.lines()[change.source.line]);
    this.busyDays.set(new Set());
    this.days.set({ from: change?.from ?? null, to: change?.to ?? null });
    this.daysForm().reset();
    this.clearMessages();
  }

  protected remove(change: SpotPeriod): void {
    if (this.edited() === change) {
      this.edit(null);
    }
    this.arrange(this.seasonWithout(change));
  }

  protected override closeRequested(): void {
    if (!this.isChecking()) {
      void this.leave();
    }
  }

  protected override isCloseDisabled(): boolean {
    return this.isChecking();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(52rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__seasonal__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }

  private start(): void {
    const spot = this.spot();
    this.season.set(spot ? seasonOf(spot, this.booking.spotsLeft()) : []);
    this.edit(null);
  }

  private seasonWithout(change: SpotPeriod): SpotPeriod[] {
    const spot = this.spot();
    return spot ? withoutChange(this.season(), change, spot, this.booking.lines()) : [];
  }

  private arrange(season: readonly SpotPeriod[]): void {
    const spots = this.booking.arrangeSpots(
      this.season().map(({ source }) => source),
      season,
    );
    const edited = this.edited();
    this.season.set(spots.flatMap((spot) => periodOf(spot) ?? []));
    this.edited.set(this.season().find(({ source }) => source === edited?.source) ?? null);
  }

  private clearMessages(): void {
    this.takenSpotName.set(null);
    this.error.set(null);
  }

  /** When it is not known whether the spot is free, it is chosen again on the map too. */
  private check(spot: Partial<ReservationDetailLine>, stay: SpotStay): void {
    const spotId = spot.spotId ?? '';
    const { from, to } = stay;
    this.clearMessages();
    this.checking?.unsubscribe();
    if (!this.booking.stayToCheck({ ...new ReservationSpotDraft(), spotId, from, to })) {
      this.place(stay, { spotId, status: SpotAvailabilityStatus.Free, busyDays: [] });
      return;
    }
    this.isChecking.set(true);
    this.checking = this.bookingMap.availability(stay).subscribe({
      next: (availabilities) => {
        this.isChecking.set(false);
        this.place(
          stay,
          availabilities.find((answer) => answer.spotId === spotId),
        );
      },
      error: (error: unknown) => {
        this.isChecking.set(false);
        this.error.set(toApiProblem(error));
        this.chosen.set(null);
      },
    });
  }

  /** The spot chosen stays for the days on which it is free; when there are none it is emptied. */
  private place(stay: SpotStay, answer: SpotAvailability | undefined): void {
    const busyDays = busyDaysOf(this.chosen()?.spotId ?? '', stay, answer, this.ownSpots());
    this.busyDays.set(busyDays);
    if (!freePeriodsOf(stay, busyDays).length) {
      this.takenSpotName.set(this.spotName());
      this.chosen.set(null);
    }
  }

  private async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.checking?.unsubscribe();
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
