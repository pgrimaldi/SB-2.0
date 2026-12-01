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
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { fileLinkOf } from '../../behaviours/files/file-link';
import { ConfigurationGrid } from '../../components/management/configuration/configuration-grid/configuration-grid';
import {
  ConfigurationPanel,
  PANEL_MIN_WIDTH_REM,
  PANEL_WIDTH_PERCENT,
} from '../../components/management/configuration/configuration-panel/configuration-panel';
import { ReadErrorPopup } from '../../components/management/read-error-popup/read-error-popup';
import { DATA_RELOAD } from '../../components/shared/ui/data/data-reload';
import { Spinner } from '../../components/shared/ui/spinners/spinner/spinner';
import { MapBeachElement } from '../../entities/configuration/map-beach-element';
import { MapCell } from '../../entities/configuration/map-cell';
import { MapSpot } from '../../entities/configuration/map-spot';
import { MapBackgroundImage } from '../../entities/enums/map-background-image';
import { ApiProblem } from '../../entities/errors/api-problem';
import { MapSettings } from '../../entities/settings/map-configuration/map-settings';
import { MapService } from '../../services/api/catalog/map.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';

const BACKGROUND_NAMES: readonly string[] = Object.values(MapBackgroundImage);

@Component({
  selector: 'app-configuration',
  imports: [ConfigurationGrid, ConfigurationPanel, ReadErrorPopup, Spinner],
  templateUrl: './configuration.html',
  styleUrl: './configuration.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Configuration {
  private readonly auth = inject(AuthBehaviour);
  private readonly mapService = inject(MapService);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });
  private readonly origin = inject(DOCUMENT).location.origin;

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  /** null until the answer. */
  protected readonly settings = signal<MapSettings | null>(null);
  protected readonly spots = signal<readonly MapSpot[]>([]);
  protected readonly beachElements = signal<readonly MapBeachElement[]>([]);
  protected readonly isReading = signal(false);
  protected readonly readError = signal<ApiProblem | null>(null);
  private readonly readAttempt = signal(0);
  /** The cells clicked on the grid: they stay highlighted while their panel is open. */
  protected readonly selectedCells = signal<readonly number[]>([]);
  protected readonly isPanelOpen = computed(() => this.selectedCells().length > 0);
  /** The room of the open panel on the side of the page, where the map does not go. */
  protected readonly panelWidth = `max(${PANEL_WIDTH_PERCENT}vw, ${PANEL_MIN_WIDTH_REM}rem)`;
  /** The same cells as row and column from 1, as the backend wants them. */
  protected readonly selectedMapCells = computed<readonly MapCell[]>(() => {
    const columns = this.settings()?.columns;
    return columns
      ? this.selectedCells().map((cell) => ({
          row: Math.floor(cell / columns) + 1,
          column: (cell % columns) + 1,
        }))
      : [];
  });
  /** The spot whose top left cell is the one chosen, if any. */
  protected readonly selectedSpot = computed(() => {
    const cells = this.selectedMapCells();
    const [cell] = cells;
    return (
      (cells.length === 1 &&
        this.spots().find(({ row, column }) => row === cell.row && column === cell.column)) ||
      null
    );
  });

  /** One of the frontend's backgrounds; null for the uploaded one or a name this page does not know. */
  private readonly backgroundName = computed(() => {
    const background = this.settings()?.background;
    return background && !background.isCustom && background.name
      ? (BACKGROUND_NAMES.find((name) => name === background.name) ?? null)
      : null;
  });

  /** The frontend's backgrounds have the sea at the top: the grid never goes over it. */
  protected readonly hasSea = computed(() => this.backgroundName() !== null);

  /** The background chosen in Configura mappa: one of the frontend's by name, or the uploaded one. */
  protected readonly backgroundImage = computed(() => {
    const background = this.settings()?.background;
    const name = this.backgroundName();
    const link = name
      ? `/assets/images/MapConfiguration_${name}.png`
      : background?.isCustom
        ? fileLinkOf(background.url, this.origin)
        : null;
    return link && `url("${link}")`;
  });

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
        return this.mapService.layout().subscribe({
          next: ({ settings, spots, beachElements }) => {
            this.settings.set(settings);
            this.spots.set(spots);
            this.beachElements.set(beachElements);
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

  protected panelOpenChanged(isOpen: boolean): void {
    if (!isOpen) {
      this.selectedCells.set([]);
    }
  }

  /** Riprova of the read error, and after a save: the map has changed. */
  protected readAgain(): void {
    this.readAttempt.update((attempt) => attempt + 1);
  }
}
