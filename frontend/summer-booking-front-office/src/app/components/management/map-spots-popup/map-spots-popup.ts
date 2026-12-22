import { DOCUMENT } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, forkJoin, of } from 'rxjs';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../behaviours/forms/unsaved-changes.behaviour';
import { MapSpot } from '../../../entities/configuration/map-spot';
import { SpotStay } from '../../../entities/beachmap/spot-stay';
import { SpotAvailabilityStatus } from '../../../entities/enums/spot-availability-status';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { MapLayout } from '../../../entities/settings/map-configuration/map-layout';
import { BookingMapService } from '../../../services/api/booking/booking-map.service';
import { MapService } from '../../../services/api/catalog/map.service';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { Button, ButtonSize } from '../../shared/ui/buttons/button/button';
import { BasePopup } from '../../shared/ui/dialogs/base-popup/base-popup';
import { Spinner } from '../../shared/ui/spinners/spinner/spinner';
import { ConfigurationGrid } from '../configuration/configuration-grid/configuration-grid';
import { mapBackgroundImageOf } from '../configuration/map-background';

/** A spot chosen on the map, with the name of its sector. */
export interface ChosenMapSpot extends MapSpot {
  sectorName: string | null;
}

/**
 * The map of the property, where spots are chosen: more together, or one alone (`isSingleChoice`).
 * With `stay` it shows which spots are free in those days and only they can be chosen.
 */
@Component({
  selector: 'app-map-spots-popup',
  imports: [Button, ConfigurationGrid, Spinner, TranslatePipe],
  templateUrl: './map-spots-popup.html',
  styleUrl: './map-spots-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class MapSpotsPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  readonly spotIds = input<readonly string[]>([]);
  readonly readonly = input(false);
  /** One spot alone: choosing another takes its place, and Scegli waits for one. */
  readonly isSingleChoice = input(false);
  /** The days, and the part of the day, in which the spots must be free. */
  readonly stay = input<SpotStay | null>(null);
  readonly chosen = output<ChosenMapSpot[]>();

  private readonly mapService = inject(MapService);
  private readonly bookingMapService = inject(BookingMapService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly ButtonSize = ButtonSize;
  protected readonly layout = signal<MapLayout | null>(null);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isRetryUseless = computed(
    () => this.error()?.status === HttpStatusCode.Forbidden,
  );
  protected readonly backgroundImage = computed(() =>
    mapBackgroundImageOf(this.layout()?.settings.background, this.origin),
  );
  protected readonly occupiedSpotIds = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedCells = signal<readonly number[]>([]);
  /** The bookable spots by the index of their cell, row by row from the top left. */
  private readonly spotsByCell = computed(() => {
    const layout = this.layout();
    const columns = layout?.settings.columns ?? 0;
    return new Map(
      (layout?.spots ?? []).flatMap((spot) =>
        spot.id !== null &&
        spot.row !== null &&
        spot.column !== null &&
        spot.beachElementId === null
          ? [[(spot.row - 1) * columns + spot.column - 1, spot] as const]
          : [],
      ),
    );
  });
  private readonly selectedSpots = computed(() =>
    this.selectedCells().flatMap((cell) => this.spotsByCell().get(cell) ?? []),
  );
  protected readonly canChoose = computed(
    () =>
      !this.readonly() &&
      this.layout() !== null &&
      (!this.isSingleChoice() || this.selectedCells().length > 0),
  );
  private pristine = '';
  private reading?: Subscription;

  constructor() {
    super();
    this.unsaved.watch(this);
    // The map as it is now: read again at every opening.
    effect(() => {
      if (this.open()) {
        untracked(() => this.read());
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && !this.readonly() && keyOf(this.selectedSpots()) !== this.pristine;
  }

  protected read(): void {
    this.reading?.unsubscribe();
    this.layout.set(null);
    this.error.set(null);
    this.selectedCells.set([]);
    this.pristine = '';
    const stay = this.stay();
    this.reading = forkJoin({
      layout: this.mapService.layout(),
      availabilities: stay ? this.bookingMapService.availability(stay) : of(null),
    }).subscribe({
      next: ({ layout, availabilities }) => {
        const free =
          availabilities &&
          new Set(
            availabilities
              .filter(({ status }) => status !== SpotAvailabilityStatus.Occupied)
              .map(({ spotId }) => spotId),
          );
        this.occupiedSpotIds.set(
          new Set(free ? layout.spots.flatMap(({ id }) => (id && !free.has(id) ? [id] : [])) : []),
        );
        this.layout.set(layout);
        const chosen = new Set(this.spotIds());
        this.selectedCells.set(
          [...this.spotsByCell()].flatMap(([cell, { id }]) =>
            id && chosen.has(id) && !this.occupiedSpotIds().has(id) ? [cell] : [],
          ),
        );
        this.pristine = keyOf(this.selectedSpots());
      },
      error: (error: unknown) => this.error.set(toApiProblem(error)),
    });
  }

  protected select(cells: readonly number[]): void {
    this.selectedCells.set(this.isSingleChoice() ? cells.slice(-1) : cells);
  }

  protected choose(): void {
    const sectors = this.layout()?.sectors ?? [];
    this.chosen.emit(
      this.selectedSpots().map((spot) => ({
        ...spot,
        sectorName: sectors.find(({ id }) => id === spot.sectorId)?.name ?? null,
      })),
    );
    this.close();
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(70rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'map__spots__popup__panel',
      disableClose: true,
      autoFocus: false,
    };
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.reading?.unsubscribe();
    super.ngOnDestroy();
  }
}

/** The order of the chosen spots means nothing. */
function keyOf(spots: readonly MapSpot[]): string {
  return spots
    .map(({ id }) => id)
    .sort()
    .join();
}
