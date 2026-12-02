import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { forkJoin } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { utcDayStart } from '../../behaviours/dates/date-periods';
import { ConfigurationGrid } from '../../components/management/configuration/configuration-grid/configuration-grid';
import {
  mapBackgroundImageOf,
  mapBackgroundNameOf,
} from '../../components/management/configuration/map-background';
import { ReadErrorPopup } from '../../components/management/read-error-popup/read-error-popup';
import { DATA_RELOAD } from '../../components/shared/ui/data/data-reload';
import { Spinner } from '../../components/shared/ui/spinners/spinner/spinner';
import { MapDay } from '../../entities/beachmap/map-day';
import { MapOccupantKind } from '../../entities/enums/map-occupant-kind';
import { MapBeachElement } from '../../entities/configuration/map-beach-element';
import { MapSpot } from '../../entities/configuration/map-spot';
import { ApiProblem } from '../../entities/errors/api-problem';
import { MapSettings } from '../../entities/settings/map-configuration/map-settings';
import { BookingMapService } from '../../services/api/booking/booking-map.service';
import { MapService } from '../../services/api/catalog/map.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';

@Component({
  selector: 'app-beachmap',
  imports: [ConfigurationGrid, ReadErrorPopup, Spinner],
  templateUrl: './beachmap.html',
  styleUrl: './beachmap.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Beachmap {
  private readonly auth = inject(AuthBehaviour);
  private readonly mapService = inject(MapService);
  private readonly bookingMapService = inject(BookingMapService);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly settings = signal<MapSettings | null>(null);
  protected readonly spots = signal<readonly MapSpot[]>([]);
  protected readonly beachElements = signal<readonly MapBeachElement[]>([]);
  /** The bookings and holds of the day shown, read together with the map. */
  protected readonly day = signal<MapDay | null>(null);
  /** For now a spot is occupied when it has a booking that day, also for half a day. */
  protected readonly occupiedSpotIds = computed(() =>
    (this.day()?.occupants ?? [])
      .filter(({ kind }) => kind === MapOccupantKind.Reservation)
      .map(({ spotId }) => spotId)
      .filter((spotId) => spotId !== null),
  );
  protected readonly isReading = signal(false);
  protected readonly readError = signal<ApiProblem | null>(null);
  private readonly readAttempt = signal(0);

  /** The frontend's backgrounds have the sea at the top: the grid never goes over it. */
  protected readonly hasSea = computed(
    () => mapBackgroundNameOf(this.settings()?.background) !== null,
  );

  protected readonly backgroundImage = computed(() =>
    mapBackgroundImageOf(this.settings()?.background, this.origin),
  );

  constructor() {
    effect((onCleanup) => {
      this.dataReload?.();
      this.readAttempt();
      if (!this.auth.user()) {
        return;
      }
      const subscription = untracked(() => {
        this.isReading.set(true);
        this.readError.set(null);
        return forkJoin([
          this.mapService.layout(),
          this.bookingMapService.day(utcDayStart(new Date())),
        ]).subscribe({
          next: ([{ settings, spots, beachElements }, day]) => {
            this.settings.set(settings);
            this.spots.set(spots);
            this.beachElements.set(beachElements);
            this.day.set(day);
            this.isReading.set(false);
          },
          error: (error: unknown) => {
            this.readError.set(toApiProblem(error));
            this.isReading.set(false);
          },
        });
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected readAgain(): void {
    this.readAttempt.update((attempt) => attempt + 1);
  }
}
