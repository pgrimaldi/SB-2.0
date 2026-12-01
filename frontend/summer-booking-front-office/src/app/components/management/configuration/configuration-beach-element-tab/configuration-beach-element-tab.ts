import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../../../entities/configuration/beach-element-spot-type';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { beachElementIconOf } from '../beach-element-icon';

/** Translation group `management.configuration.panel.beach_elements`: the names by code of the backend. */
interface BeachElementNames {
  readonly [code: string]: string;
}

/**
 * Tab "Seleziona elemento spiaggia": the elements of the catalogue as tiles, picture and name, one
 * at a time (a click on the chosen one takes it away). An element takes the place of the article: it
 * has no number or row.
 */
@Component({
  selector: 'app-configuration-beach-element-tab',
  templateUrl: './configuration-beach-element-tab.html',
  styleUrl: './configuration-beach-element-tab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationBeachElementTab {
  /** The form of the panel, which validates and keeps it. */
  readonly form = input.required<FieldTree<FillMapCellsRequest>>();
  /** The elements of the catalogue (`GET /api/catalog/map/beach-elements`), in its order. */
  readonly elements = input.required<readonly MapBeachElement[]>();
  /** An element was chosen or taken away. */
  readonly chosen = output<void>();

  private readonly translateService = inject(TranslateService);
  private readonly origin = inject(DOCUMENT).location.origin;

  /** Only to look at: the tiles cannot be chosen. */
  protected readonly isReadonly = computed(() => this.form()().readonly());
  protected readonly chosenId = computed(() =>
    this.form().spotType().value() === BEACH_ELEMENT_SPOT_TYPE
      ? this.form().beachElementId().value()
      : null,
  );
  private readonly names = toSignal<BeachElementNames, BeachElementNames>(
    this.translateService.stream(
      'management.configuration.panel.beach_elements',
    ) as Observable<BeachElementNames>,
    { initialValue: {} },
  );
  /**
   * Only the elements with a picture (e.g. not Bar, Ingresso and Torretta for now); the name of the
   * frontend for a known code, otherwise the one of the catalogue.
   */
  protected readonly tiles = computed(() =>
    this.elements().flatMap((element) => {
      const icon = beachElementIconOf(element, this.origin);
      return icon
        ? [
            {
              id: element.id,
              name: (element.code && this.names()[element.code]) || element.name,
              icon,
            },
          ]
        : [];
    }),
  );

  protected choose(id: string | null): void {
    const isChosen = id !== null && id !== this.chosenId();
    this.form()
      .spotType()
      .value.set(isChosen ? BEACH_ELEMENT_SPOT_TYPE : null);
    this.form()
      .beachElementId()
      .value.set(isChosen ? id : null);
    this.form().areaSeatCount().value.set(null);
    // An element has no number or row: what was written goes away.
    if (isChosen) {
      this.form().firstLabel().value.set(null);
      this.form().sectorId().value.set(null);
    }
    this.chosen.emit();
  }
}
