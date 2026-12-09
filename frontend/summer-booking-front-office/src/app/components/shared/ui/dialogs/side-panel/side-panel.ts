import { Directionality } from '@angular/cdk/bidi';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  contentChild,
  inject,
  input,
  output,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { Button, ButtonAppearance, ButtonSize } from '../../buttons/button/button';
import { BasePopup } from '../base-popup/base-popup';
import { sidePanelConfig } from '../side-panel-config';
import { SidePanelButtons } from './side-panel-buttons';

export interface SidePanelTexts {
  cancel?: string;
  save?: string;
}

/**
 * Panel sliding in from the side of the page, for forms with many fields; on small screens a popup in
 * the middle. It never closes by itself: X, Annulla, Esc and a click outside send `closeRequest`, and
 * the caller closes it (e.g. after asking about unsaved changes). What is put inside scrolls between
 * the title and the buttons. An element marked `appSidePanelButtons` takes the place of Annulla and
 * Salva, laid out the same way (two columns).
 */
@Component({
  selector: 'app-side-panel',
  imports: [Button],
  templateUrl: './side-panel.html',
  styleUrl: './side-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The panel is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class SidePanel extends BasePopup {
  readonly title = input<string>();
  readonly texts = input<SidePanelTexts | null>();
  readonly isLoading = input(false);
  readonly isSaveDisabled = input(false);
  /** Width of the panel, as a percentage of the page; on small screens it is a popup instead. */
  readonly widthPercent = input(60);
  /** The panel never gets narrower than this, in rem (e.g. so that its tabs fit); none by default. */
  readonly minWidthRem = input<number | null>(null);
  /**
   * The page behind the side panel is veiled and a click on it asks to close the panel. false leaves
   * the page usable while the panel is open (e.g. to keep choosing on it); the popup of the
   * small screens always has the veil.
   */
  readonly hasBackdrop = input(true);
  readonly closeRequest = output<void>();
  readonly save = output<void>();

  private readonly document = inject(DOCUMENT);
  private readonly directionality = inject(Directionality);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly ownButtons = contentChild(SidePanelButtons);

  protected requestClose(): void {
    if (!this.isLoading()) {
      this.closeRequest.emit();
    }
  }

  protected override closeRequested(): void {
    this.requestClose();
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      ...sidePanelConfig({
        view: this.document.defaultView,
        isRtl: this.directionality.value === 'rtl',
        widthPercent: this.widthPercent(),
        minWidthRem: this.minWidthRem(),
        hasBackdrop: this.hasBackdrop(),
        block: 'side__panel',
      }),
      disableClose: true,
    };
  }
}
