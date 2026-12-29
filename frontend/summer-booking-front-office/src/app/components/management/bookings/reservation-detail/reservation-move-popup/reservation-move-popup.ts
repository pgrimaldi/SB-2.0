import { CdkConnectedOverlay, ConnectedPosition } from '@angular/cdk/overlay';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { DOCUMENT } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  ViewEncapsulation,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, forkJoin } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { SpotAvailability } from '../../../../../entities/beachmap/spot-availability';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { DayPart } from '../../../../../entities/enums/day-part';
import { SpotAvailabilityStatus } from '../../../../../entities/enums/spot-availability-status';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { MapLayout } from '../../../../../entities/settings/map-configuration/map-layout';
import { BookingMapService } from '../../../../../services/api/booking/booking-map.service';
import { MapService } from '../../../../../services/api/catalog/map.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { ConfigurationGrid } from '../../../configuration/configuration-grid/configuration-grid';
import { mapBackgroundImageOf } from '../../../configuration/map-background';
import { eachDayOf } from '../reservation-formats';
import { ReservationMoveDays } from '../reservation-move-days/reservation-move-days';

/** Beside the spot, from its top down or from its foot up; else under or over it. */
const DAYS_POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top' },
  { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom' },
  { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom' },
  { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top' },
  { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom' },
];

/**
 * "Sposta prenotazione": the map where the new place of a spot of the booking is chosen, among those
 * free or held in at least one of its days as saved; beside it `ReservationMoveDays` asks which days
 * go there. The spot it has now is marked and cannot be chosen.
 */
@Component({
  selector: 'app-reservation-move-popup',
  imports: [
    Button,
    CdkConnectedOverlay,
    CdkScrollable,
    ConfigurationGrid,
    ReservationMoveDays,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-move-popup.html',
  styleUrl: './reservation-move-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationMovePopup extends BasePopup implements OnDestroy {
  readonly line = input.required<ReservationDetailLine>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly mapService = inject(MapService);
  private readonly bookingMapService = inject(BookingMapService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly injector = inject(Injector);
  private readonly origin = inject(DOCUMENT).location.origin;
  private readonly map = viewChild<ElementRef<HTMLElement>>('map');
  private readonly days = viewChild(ReservationMoveDays);
  private readonly daysOverlay = viewChild(CdkConnectedOverlay);

  protected readonly ButtonSize = ButtonSize;
  /** The place and a day of what a move has left where it was, until the map closes. */
  private readonly leftDay = signal<{ spotId: string | null; day: string } | null>(null);
  /** A move splits the line: the map goes on with the part still on its spot. */
  protected readonly lineToMove = computed(() => {
    const left = this.leftDay();
    const lines = left ? (this.booking.reservation()?.lines ?? []) : [];
    return (
      lines.find(
        ({ spotId, from, to }) =>
          spotId === left?.spotId && !!from && !!to && from <= left.day && left.day <= to,
      ) ?? this.line()
    );
  });
  protected readonly layout = signal<MapLayout | null>(null);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isRetryUseless = computed(
    () => this.error()?.status === HttpStatusCode.Forbidden,
  );
  protected readonly backgroundImage = computed(() =>
    mapBackgroundImageOf(this.layout()?.settings.background, this.origin),
  );
  protected readonly isMoving = this.booking.isActing;
  protected readonly daysPositions = DAYS_POSITIONS;
  /** For each spot of the map, the days of the line on which it is taken. */
  private readonly busyDays = signal<ReadonlyMap<string, ReadonlySet<string>>>(new Map());
  private readonly stayLength = computed(() => {
    const { from, to } = this.lineToMove();
    return from && to ? eachDayOf(from, to).length : 0;
  });
  protected readonly occupiedSpotIds = computed(() =>
    this.spotIdsWith((quantity) => quantity === this.stayLength()),
  );
  protected readonly partlyFreeSpotIds = computed(() =>
    this.spotIdsWith((quantity) => quantity > 0 && quantity < this.stayLength()),
  );
  protected readonly selectedCells = signal<readonly number[]>([]);
  protected readonly selected = computed(() => {
    const cell = this.selectedCells().at(0);
    const layout = this.layout();
    const columns = layout?.settings.columns ?? 0;
    const spotId = layout?.spots.find(
      ({ row, column }) =>
        row !== null && column !== null && (row - 1) * columns + column - 1 === cell,
    )?.id;
    const element =
      cell === undefined
        ? null
        : this.map()?.nativeElement.querySelectorAll('.configuration__grid__cell').item(cell);
    return spotId && element
      ? { spotId, element, busyDays: this.busyDays().get(spotId) ?? new Set<string>() }
      : null;
  });
  private reading?: Subscription;

  constructor() {
    super();
    // The map as it is now: read again at every opening, and when the booking is read again.
    effect(() => {
      const isOpen = this.open();
      this.lineToMove();
      untracked(() => (isOpen ? this.read() : this.reset()));
    });
    // The calendar is taller than the choices.
    afterRenderEffect(() => {
      this.days()?.isCustom();
      this.daysOverlay()?.overlayRef.updatePosition();
    });
  }

  private reset(): void {
    this.selectedCells.set([]);
    this.leftDay.set(null);
  }

  protected read(): void {
    this.reading?.unsubscribe();
    this.layout.set(null);
    this.error.set(null);
    this.selectedCells.set([]);
    const { from, to, dayPart } = this.lineToMove();
    if (!from || !to) {
      return;
    }
    this.reading = forkJoin({
      layout: this.mapService.layout(),
      availabilities: this.bookingMapService.availability({
        from,
        to,
        dayPart: dayPart ?? DayPart.FullDay,
      }),
    }).subscribe({
      next: ({ layout, availabilities }) => {
        this.busyDays.set(this.busyDaysOf(layout, availabilities, eachDayOf(from, to)));
        this.layout.set(layout);
        afterNextRender({ read: () => this.showCurrentSpot() }, { injector: this.injector });
      },
      error: (error: unknown) => this.error.set(toApiProblem(error)),
    });
  }

  /**
   * All the days for the spots without an answer, none for those only held. The booking cannot have a
   * spot twice on the same day, not even an area with seats left.
   */
  private busyDaysOf(
    layout: MapLayout,
    availabilities: readonly SpotAvailability[],
    stay: readonly string[],
  ): ReadonlyMap<string, ReadonlySet<string>> {
    const answers = new Map(availabilities.map((answer) => [answer.spotId, answer]));
    const lines = this.booking.reservation()?.lines ?? [];
    return new Map(
      layout.spots.flatMap(({ id }) => {
        if (id === null) {
          return [];
        }
        const { status, busyDays } = answers.get(id) ?? { status: null, busyDays: stay };
        const isTakeable =
          status === SpotAvailabilityStatus.Free || status === SpotAvailabilityStatus.Held;
        const taken = new Set(isTakeable ? [] : busyDays);
        const own = lines.filter(({ spotId }) => spotId === id);
        const busy = stay.filter(
          (day) =>
            taken.has(day) ||
            own.some(({ from, to }) => from !== null && to !== null && from <= day && day <= to),
        );
        return [[id, new Set(busy)] as const];
      }),
    );
  }

  private spotIdsWith(isRight: (busyDayQuantity: number) => boolean): ReadonlySet<string> {
    return new Set([...this.busyDays()].flatMap(([id, days]) => (isRight(days.size) ? [id] : [])));
  }

  /** Only one spot; without it the days chosen for it are lost, so it asks first. */
  protected async select(cells: readonly number[]): Promise<void> {
    const chosen = cells.slice(-1);
    const isAllowed = chosen.length > 0 || (await this.confirmDiscard());
    this.selectedCells.update((current) => (isAllowed ? chosen : [...current]));
  }

  protected stayOn(day: string): void {
    this.leftDay.set({ spotId: this.lineToMove().spotId, day });
  }

  protected async leave(): Promise<void> {
    if (await this.confirmDiscard()) {
      this.close();
    }
  }

  private async confirmDiscard(): Promise<boolean> {
    const days = this.days();
    return !days || (await this.unsaved.confirmDiscard(days));
  }

  protected override closeRequested(): void {
    if (!this.isMoving()) {
      void this.leave();
    }
  }

  protected override isCloseDisabled(): boolean {
    return this.isMoving();
  }

  protected daysKeyPressed({ key }: KeyboardEvent): void {
    if (key === 'Escape' && !this.isMoving()) {
      void this.select([]);
    }
  }

  /** A map bigger than the popup opens on the spot the booking has now. */
  private showCurrentSpot(): void {
    const map = this.map()?.nativeElement;
    const spot = map?.querySelector('.configuration__grid__spot__current');
    if (!map || !spot) {
      return;
    }
    const view = map.getBoundingClientRect();
    const box = spot.getBoundingClientRect();
    map.scrollLeft += box.left + box.width / 2 - (view.left + view.width / 2);
    map.scrollTop += box.top + box.height / 2 - (view.top + view.height / 2);
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(70rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__move__popup__panel',
      disableClose: true,
      autoFocus: false,
    };
  }

  override ngOnDestroy(): void {
    this.reading?.unsubscribe();
    super.ngOnDestroy();
  }
}
