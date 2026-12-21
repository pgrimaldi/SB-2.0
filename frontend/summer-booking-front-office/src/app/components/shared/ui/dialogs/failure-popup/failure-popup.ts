import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Button, ButtonAppearance } from '../../buttons/button/button';
import { BasePopup } from '../base-popup/base-popup';

export interface FailurePopupTexts {
  close?: string;
}

/**
 * An action that did not go through: the icon, what failed, the reason and the elements left out, one
 * per line. Without an X the popup closes with its button, Esc or a click outside.
 */
@Component({
  selector: 'app-failure-popup',
  imports: [Button, MatIconModule],
  templateUrl: './failure-popup.html',
  styleUrl: './failure-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class FailurePopup extends BasePopup {
  readonly title = input<string>();
  readonly text = input<string | null>();
  readonly lines = input<readonly string[]>([]);
  readonly texts = input<FailurePopupTexts | null>();
  protected readonly ButtonAppearance = ButtonAppearance;

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'failure__popup__panel',
    };
  }
}
