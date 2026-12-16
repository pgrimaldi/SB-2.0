import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../../../entities/configuration/beach-element-spot-type';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { BeachElementNames, beachElementIconOf, beachElementNameOf } from '../beach-element-icon';

@Component({
  selector: 'app-configuration-beach-element-tab',
  templateUrl: './configuration-beach-element-tab.html',
  styleUrl: './configuration-beach-element-tab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationBeachElementTab {
  readonly form = input.required<FieldTree<FillMapCellsRequest>>();
  readonly elements = input.required<readonly MapBeachElement[]>();
  readonly chosen = output<void>();

  private readonly translateService = inject(TranslateService);
  private readonly origin = inject(DOCUMENT).location.origin;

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
  /** An element without a picture is not shown. */
  protected readonly tiles = computed(() =>
    this.elements().flatMap((element) => {
      const icon = beachElementIconOf(element, this.origin);
      return icon
        ? [{ id: element.id, name: beachElementNameOf(element, this.names()), icon }]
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
    this.form().beachElementId().markAsDirty();
    this.form().areaSeatCount().value.set(null);
    if (isChosen) {
      this.form().firstLabel().value.set(null);
      this.form().sectorId().value.set(null);
    }
    this.chosen.emit();
  }
}
