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
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, forkJoin } from 'rxjs';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { SpotStay } from '../../../../../entities/beachmap/spot-stay';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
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
import { ChosenMapSpot } from '../../../map-spots-popup/map-spots-popup';
import { spotNameOf } from '../chosen-spot';
import { DayPeriod } from '../reservation-formats';
import { ReservationSeasonChoice } from '../reservation-season-choice/reservation-season-choice';
import { busyDaysOf, freePeriodsOf } from '../reservation-seasonal-popup/season-periods';

/** Beside the spot, from its top down or from its foot up; else under or over it. */
const CHOICE_POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top' },
  { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom' },
  { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom' },
  { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top' },
  { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom' },
];

export interface SeasonMapChoice {
  spot: ChosenMapSpot;
  /** The days asked on which the spot is taken. */
  busyDays: ReadonlySet<string>;
}

interface SeasonMapSpot extends SeasonMapChoice {
  /** The days in a row on which it is free. */
  periods: readonly DayPeriod[];
}

/**
 * The map of "Impostazioni stagionale", as that of "Sposta prenotazione": the spots free or held in at
 * least one day of `stay`, and beside the one clicked `ReservationSeasonChoice`, to confirm it. The spot
 * that the customer leaves is marked and cannot be chosen.
 */
@Component({
  selector: 'app-reservation-season-map',
  imports: [
    Button,
    CdkConnectedOverlay,
    CdkScrollable,
    ConfigurationGrid,
    ReservationSeasonChoice,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './reservation-season-map.html',
  styleUrl: '../reservation-move-popup/reservation-move-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationSeasonMap extends BasePopup implements OnDestroy {
  readonly stay = input.required<SpotStay | null>();
  readonly leftSpotId = input.required<string | null>();
  readonly leftSpotName = input.required<string>();
  /** The other spots of the form. */
  readonly ownSpots = input.required<readonly ReservationSpotDraft[]>();
  /** The spot already chosen, with its seats when it is an area. */
  readonly spotId = input<string | null>(null);
  readonly seats = input<number | null>(null);
  readonly chosen = output<SeasonMapChoice>();

  private readonly mapService = inject(MapService);
  private readonly bookingMapService = inject(BookingMapService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly injector = inject(Injector);
  private readonly origin = inject(DOCUMENT).location.origin;
  private readonly map = viewChild<ElementRef<HTMLElement>>('map');
  private readonly choice = viewChild(ReservationSeasonChoice);
  private readonly choiceOverlay = viewChild(CdkConnectedOverlay);

  protected readonly ButtonSize = ButtonSize;
  protected readonly choicePositions = CHOICE_POSITIONS;
  protected readonly layout = signal<MapLayout | null>(null);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isRetryUseless = computed(
    () => this.error()?.status === HttpStatusCode.Forbidden,
  );
  protected readonly backgroundImage = computed(() =>
    mapBackgroundImageOf(this.layout()?.settings.background, this.origin),
  );
  /** The bookable spots by the index of their cell, with the days on which they are taken and free. */
  private readonly spotsByCell = signal<ReadonlyMap<number, SeasonMapSpot>>(new Map());
  protected readonly occupiedSpotIds = computed(() =>
    this.spotIdsWith(({ periods }) => !periods.length),
  );
  protected readonly partlyFreeSpotIds = computed(() =>
    this.spotIdsWith(({ periods, busyDays }) => periods.length > 0 && busyDays.size > 0),
  );
  protected readonly selectedCells = signal<readonly number[]>([]);
  protected readonly selected = computed(() => {
    const cell = this.selectedCells().at(0);
    const mapSpot = cell === undefined ? undefined : this.spotsByCell().get(cell);
    const element = cell === undefined ? null : this.cellElement(cell);
    if (!mapSpot || !element) {
      return null;
    }
    const { spot } = mapSpot;
    return {
      ...mapSpot,
      element,
      name: spotNameOf(spot.label, spot.sectorName),
      seats: spot.id === this.spotId() ? this.seats() : null,
    };
  });
  private reading?: Subscription;

  constructor() {
    super();
    // The map as it is now: read again at every opening.
    effect(() => {
      const isOpen = this.open();
      untracked(() => (isOpen ? this.read() : this.selectedCells.set([])));
    });
    // The box is taller for an area.
    afterRenderEffect(() => {
      this.selected();
      this.choiceOverlay()?.overlayRef.updatePosition();
    });
  }

  protected read(): void {
    this.reading?.unsubscribe();
    this.layout.set(null);
    this.error.set(null);
    this.selectedCells.set([]);
    const stay = this.stay();
    if (!stay) {
      return;
    }
    this.reading = forkJoin({
      layout: this.mapService.layout(),
      availabilities: this.bookingMapService.availability(stay),
    }).subscribe({
      next: ({ layout, availabilities }) => {
        const answers = new Map(availabilities.map((answer) => [answer.spotId, answer]));
        const columns = layout.settings.columns ?? 0;
        this.spotsByCell.set(
          new Map(
            layout.spots.flatMap((spot) => {
              const { id, row, column, beachElementId, sectorId } = spot;
              if (id === null || row === null || column === null || beachElementId !== null) {
                return [];
              }
              const busyDays = busyDaysOf(id, stay, answers.get(id), this.ownSpots());
              const sectorName = layout.sectors.find((sector) => sector.id === sectorId)?.name;
              return [
                [
                  (row - 1) * columns + column - 1,
                  {
                    spot: { ...spot, sectorName: sectorName ?? null, seats: null },
                    busyDays,
                    periods: freePeriodsOf(stay, busyDays),
                  },
                ] as const,
              ];
            }),
          ),
        );
        this.layout.set(layout);
        afterNextRender(() => this.showSpot(), { injector: this.injector });
      },
      error: (error: unknown) => this.error.set(toApiProblem(error)),
    });
  }

  /** Only one spot; without it the seats written are lost, so it asks first. */
  protected async select(cells: readonly number[]): Promise<void> {
    const chosen = cells.slice(-1);
    const isAllowed = chosen.length > 0 || (await this.confirmDiscard());
    this.selectedCells.update((current) => (isAllowed ? chosen : [...current]));
  }

  protected choose({ spot, busyDays }: SeasonMapSpot, seats: number | null): void {
    this.chosen.emit({ spot: { ...spot, seats }, busyDays });
    this.close();
  }

  protected async leave(): Promise<void> {
    if (await this.confirmDiscard()) {
      this.close();
    }
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected choiceKeyPressed({ key }: KeyboardEvent): void {
    if (key === 'Escape') {
      void this.select([]);
    }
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

  private async confirmDiscard(): Promise<boolean> {
    const choice = this.choice();
    return !choice || (await this.unsaved.confirmDiscard(choice));
  }

  private spotIdsWith(isRight: (spot: SeasonMapSpot) => boolean): ReadonlySet<string> {
    return new Set(
      [...this.spotsByCell().values()].flatMap((mapSpot) =>
        mapSpot.spot.id !== null && isRight(mapSpot) ? [mapSpot.spot.id] : [],
      ),
    );
  }

  private cellElement(cell: number): Element | null {
    return (
      this.map()?.nativeElement.querySelectorAll('.configuration__grid__cell').item(cell) ?? null
    );
  }

  /** The map opens on the spot already chosen, else on the one the customer leaves. */
  private showSpot(): void {
    const idSpot = this.spotId();
    const [cell] =
      [...this.spotsByCell()].find(
        ([, { spot, periods }]) => idSpot !== null && spot.id === idSpot && periods.length > 0,
      ) ?? [];
    const map = this.map()?.nativeElement;
    const shown =
      cell === undefined
        ? map?.querySelector('.configuration__grid__spot__current')
        : this.cellElement(cell);
    if (map && shown) {
      const view = map.getBoundingClientRect();
      const box = shown.getBoundingClientRect();
      map.scrollLeft += box.left + box.width / 2 - (view.left + view.width / 2);
      map.scrollTop += box.top + box.height / 2 - (view.top + view.height / 2);
    }
    this.selectedCells.set(cell === undefined ? [] : [cell]);
  }

  override ngOnDestroy(): void {
    this.reading?.unsubscribe();
    super.ngOnDestroy();
  }
}
