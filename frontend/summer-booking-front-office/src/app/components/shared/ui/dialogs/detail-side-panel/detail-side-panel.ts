import { Directionality } from '@angular/cdk/bidi';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  inject,
  input,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { BasePopup } from '../base-popup/base-popup';
import { sidePanelConfig } from '../side-panel-config';

/**
 * Panel sliding in from the side of the page that shows the details of an element, without the
 * Annulla and Salva of `app-side-panel`; on small screens a popup in the middle. X and Esc close it,
 * and so does a click on the veiled page. An element marked `appDetailSidePanelHeader` stays at the
 * top; the rest scrolls below it.
 */
@Component({
  selector: 'app-detail-side-panel',
  templateUrl: './detail-side-panel.html',
  styleUrl: './detail-side-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The panel is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class DetailSidePanel extends BasePopup {
  /** Width of the panel, as a percentage of the page; on small screens it is a popup instead. */
  readonly widthPercent = input(60);
  /** The panel never gets narrower than this, in rem; none by default. */
  readonly minWidthRem = input<number | null>(null);
  /**
   * The page behind the panel is veiled and a click on it closes the panel. false leaves the page
   * usable while the panel is open; the popup of the small screens always has the veil.
   */
  readonly hasBackdrop = input(true);

  private readonly document = inject(DOCUMENT);
  private readonly directionality = inject(Directionality);

  protected dialogConfig(): MatDialogConfig {
    return sidePanelConfig({
      view: this.document.defaultView,
      isRtl: this.directionality.value === 'rtl',
      widthPercent: this.widthPercent(),
      minWidthRem: this.minWidthRem(),
      hasBackdrop: this.hasBackdrop(),
      block: 'detail__side__panel',
    });
  }
}
