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
import { Subscription } from 'rxjs';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { MapLayout } from '../../../../../entities/settings/map-configuration/map-layout';
import { MapService } from '../../../../../services/api/catalog/map.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { ConfigurationGrid } from '../../../configuration/configuration-grid/configuration-grid';
import { mapBackgroundImageOf } from '../../../configuration/map-background';

@Component({
  selector: 'app-online-booking-spots-popup',
  imports: [Button, ConfigurationGrid, Spinner, TranslatePipe],
  templateUrl: './online-booking-spots-popup.html',
  styleUrl: './online-booking-spots-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class OnlineBookingSpotsPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  readonly spotIds = input<readonly string[]>([]);
  readonly readonly = input(false);
  readonly chosen = output<string[]>();

  private readonly mapService = inject(MapService);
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
  protected readonly selectedCells = signal<readonly number[]>([]);
  /** The bookable spots by the index of their cell, row by row from the top left. */
  private readonly spotIdsByCell = computed(() => {
    const layout = this.layout();
    const columns = layout?.settings.columns ?? 0;
    return new Map(
      (layout?.spots ?? []).flatMap(({ id, row, column, beachElementId }) =>
        id !== null && row !== null && column !== null && beachElementId === null
          ? [[(row - 1) * columns + column - 1, id] as const]
          : [],
      ),
    );
  });
  private readonly selectedSpotIds = computed(() =>
    this.selectedCells().flatMap((cell) => this.spotIdsByCell().get(cell) ?? []),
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
    return this.open() && !this.readonly() && keyOf(this.selectedSpotIds()) !== this.pristine;
  }

  protected read(): void {
    this.reading?.unsubscribe();
    this.layout.set(null);
    this.error.set(null);
    this.selectedCells.set([]);
    this.pristine = '';
    this.reading = this.mapService.layout().subscribe({
      next: (layout) => {
        this.layout.set(layout);
        const chosen = new Set(this.spotIds());
        this.selectedCells.set(
          [...this.spotIdsByCell()].flatMap(([cell, id]) => (chosen.has(id) ? [cell] : [])),
        );
        this.pristine = keyOf(this.selectedSpotIds());
      },
      error: (error: unknown) => this.error.set(toApiProblem(error)),
    });
  }

  protected choose(): void {
    this.chosen.emit([...this.selectedSpotIds()]);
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
      panelClass: 'online__booking__spots__popup__panel',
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
function keyOf(ids: readonly string[]): string {
  return [...ids].sort().join();
}
