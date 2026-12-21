import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { Button } from '../../buttons/button/button';
import { BasePopup } from '../base-popup/base-popup';

export interface CenteredMessagePopupTexts {
  close?: string;
}

/** The message after an action that went well, like `app-message-popup` but with text and button centred. */
@Component({
  selector: 'app-centered-message-popup',
  imports: [Button],
  templateUrl: './centered-message-popup.html',
  styleUrl: './centered-message-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class CenteredMessagePopup extends BasePopup {
  readonly title = input<string>();
  readonly text = input<string>();
  readonly texts = input<CenteredMessagePopupTexts | null>();

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'centered__message__popup__panel',
    };
  }
}
