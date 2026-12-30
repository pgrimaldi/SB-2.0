import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
  output,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { Button, ButtonAppearance } from '../../buttons/button/button';
import { FileDropZone } from '../../uploads/file-drop-zone/file-drop-zone';
import { BasePopup } from '../base-popup/base-popup';

export interface FileUploadPopupTexts {
  /** In the box. */
  drop?: string;
  cancel?: string;
  confirm?: string;
}

/**
 * One file, dropped in the box or chosen from the device, to upload. What is written inside it (e.g.
 * the files already uploaded) goes above the box. The caller checks the type and the weight of the
 * file chosen (`fileSelected`) and gives back its name (`fileName`), or an `error`.
 * It never closes by itself: X, Annulla, Esc and a click outside send `closeRequest`, and the caller
 * closes it (e.g. after asking about unsaved changes, or once the file is uploaded).
 */
@Component({
  selector: 'app-file-upload-popup',
  imports: [Button, FileDropZone],
  templateUrl: './file-upload-popup.html',
  styleUrl: './file-upload-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
  host: {
    '(document:dragover)': 'keepPage($event)',
    '(document:drop)': 'keepPage($event)',
  },
})
export class FileUploadPopup extends BasePopup {
  readonly title = input<string>();
  /** Under the box, e.g. the types and the weight allowed. */
  readonly note = input<string>();
  readonly texts = input<FileUploadPopupTexts | null>();
  /** Types offered by the file window, as in `<input accept>`. */
  readonly accept = input<string>();
  /** The file to upload: without one the confirm button is off. */
  readonly fileName = input<string | null>();
  /** Nothing can be uploaded now (e.g. no room for more): box and confirm button are off. */
  readonly disabled = input(false);
  readonly isLoading = input(false);
  readonly error = input<string | null>();
  readonly fileSelected = output<File>();
  readonly confirmed = output<void>();
  readonly closeRequest = output<void>();

  protected readonly ButtonAppearance = ButtonAppearance;
  /** The icon of the box, after the X. */
  protected readonly matBoxIcon = computed(() => this.matIcon()?.slice(1));
  protected readonly pathBoxIcon = computed(() => this.pathIcon()?.slice(1));

  protected choose([file]: File[]): void {
    this.fileSelected.emit(file);
  }

  protected requestClose(): void {
    if (!this.isLoading()) {
      this.closeRequest.emit();
    }
  }

  /** Without it the browser opens a file dropped outside the box, leaving the app. */
  protected keepPage(event: DragEvent): void {
    if (!this.open() || event.defaultPrevented) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'none';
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
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'file__upload__popup__panel',
      disableClose: true,
      // The box can be off when it opens: otherwise "Annulla" would look pressed.
      autoFocus: 'dialog',
    };
  }
}
