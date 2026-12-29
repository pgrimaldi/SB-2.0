import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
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
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { SpotStay } from '../../../../../entities/beachmap/spot-stay';
import { MAX_RESERVATION_DAYS } from '../../../../../entities/bookings/save-reservation-request';
import { DayPart } from '../../../../../entities/enums/day-part';
import { SpotAvailabilityStatus } from '../../../../../entities/enums/spot-availability-status';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { BookingMapService } from '../../../../../services/api/booking/booking-map.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { ChosenMapSpot, MapSpotsPopup } from '../../../map-spots-popup/map-spots-popup';
import { lineSpotOf, spotNameOf } from '../chosen-spot';
import { dayAway } from '../reservation-formats';

/**
 * "Aggiungi postazione": the days, from today on, then the spot chosen on the map among those free in
 * them and not already in the booking on one of them. It goes in the form of the page, and only Salva
 * books it. With other days a spot no longer free is to choose again.
 */
@Component({
  selector: 'app-reservation-add-spot-popup',
  imports: [Button, FilledDateField, FormField, MapSpotsPopup, TranslatePipe],
  templateUrl: './reservation-add-spot-popup.html',
  styleUrl: './reservation-add-spot-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationAddSpotPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly bookingMap = inject(BookingMapService);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly mapIcon = ['/assets/images/Beachmap_Package.svg'] as const;
  protected readonly addIcon = ['/assets/images/Configuration_ArrowRight.svg'] as const;

  protected readonly isChecking = signal(false);
  private readonly days = signal<{ from: string | null; to: string | null }>({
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

  /** From today, and never so far from the other spots that the booking lasts too long. */
  protected readonly firstDay = computed(() => {
    const today = utcDayStart(this.dateAdapter.today());
    const first = this.booking
      .spotsLeft()
      .flatMap(({ to }) => (to ? [dayAway(to, 1 - MAX_RESERVATION_DAYS)] : []))
      .sort()
      .at(-1);
    return first && first > today ? first : today;
  });
  protected readonly lastDay = computed(() => {
    const first = this.booking
      .spotsLeft()
      .flatMap(({ from }) => from ?? [])
      .concat(this.days().from ?? [])
      .sort()
      .at(0);
    return first ? dayAway(first, MAX_RESERVATION_DAYS - 1) : null;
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

  protected readonly takenSpotIds = computed(() => {
    const { from, to } = this.days();
    return this.booking.spotIdsTakenOn(from, to);
  });

  private readonly spot = signal<ChosenMapSpot | null>(null);
  protected readonly spotIds = computed(() => {
    const id = this.spot()?.id;
    return id ? [id] : [];
  });
  protected readonly spotName = computed(() => {
    const spot = this.spot();
    return spot && spotNameOf(spot.label, spot.sectorName);
  });
  protected readonly seats = computed(() => this.spot()?.seats ?? null);
  protected readonly isMapOpen = signal(false);
  /** The spot emptied because it is not free in the days chosen after it. */
  protected readonly takenSpotName = signal<string | null>(null);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isAddDisabled = computed(
    () => this.isChecking() || !this.spot() || !this.stay(),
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
        const spot = this.spot();
        if (stay && spot) {
          this.check(spot, stay);
        }
      });
    });
  }

  hasUnsavedChanges(): boolean {
    const { from, to } = this.days();
    return this.open() && (from !== null || to !== null || this.spot() !== null);
  }

  protected choose([spot]: readonly ChosenMapSpot[]): void {
    this.spot.set(spot);
    this.clearMessages();
  }

  protected add(): void {
    const spot = this.spot();
    const { from, to } = this.days();
    if (!spot || this.isAddDisabled()) {
      return;
    }
    this.close();
    this.booking.addSpot({ ...lineSpotOf(spot), from, to });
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
      width: 'min(46rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__add__spot__popup__panel',
      disableClose: true,
      autoFocus: 'dialog',
    };
  }

  private start(): void {
    this.spot.set(null);
    this.days.set({ from: null, to: null });
    this.daysForm().reset();
    this.clearMessages();
  }

  private clearMessages(): void {
    this.takenSpotName.set(null);
    this.error.set(null);
  }

  /** When it is not known whether the spot is free, it is chosen again on the map too. */
  private check(spot: ChosenMapSpot, stay: SpotStay): void {
    this.clearMessages();
    this.checking?.unsubscribe();
    if (this.takenSpotIds().has(spot.id ?? '')) {
      this.emptyTakenSpot();
      return;
    }
    this.isChecking.set(true);
    this.checking = this.bookingMap.availability(stay).subscribe({
      next: (availabilities) => {
        this.isChecking.set(false);
        const status = availabilities.find(({ spotId }) => spotId === spot.id)?.status;
        if (!status || status === SpotAvailabilityStatus.Occupied) {
          this.emptyTakenSpot();
        }
      },
      error: (error: unknown) => {
        this.isChecking.set(false);
        this.error.set(toApiProblem(error));
        this.spot.set(null);
      },
    });
  }

  private emptyTakenSpot(): void {
    this.takenSpotName.set(this.spotName());
    this.spot.set(null);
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
