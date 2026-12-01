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
import { ConfigurationPanel } from '../../components/management/configuration/configuration-panel/configuration-panel';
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
  /** The cell clicked on the grid: it stays highlighted while its panel is open. */
  protected readonly selectedCell = signal<number | null>(null);
  protected readonly isPanelOpen = computed(() => this.selectedCell() !== null);
  /** The spot whose top left cell is the chosen one, if any. */
  protected readonly selectedSpot = computed(() => {
    const cell = this.selectedMapCell();
    return (
      (cell &&
        this.spots().find(({ row, column }) => row === cell.row && column === cell.column)) ??
      null
    );
  });
  /** The same cell as row and column from 1, as the backend wants it. */
  protected readonly selectedMapCell = computed<MapCell | null>(() => {
    const cell = this.selectedCell();
    const columns = this.settings()?.columns;
    return cell === null || !columns
      ? null
      : { row: Math.floor(cell / columns) + 1, column: (cell % columns) + 1 };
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
      this.selectedCell.set(null);
    }
  }

  /** Riprova of the read error, and after a save: the map has changed. */
  protected readAgain(): void {
    this.readAttempt.update((attempt) => attempt + 1);
  }
}
