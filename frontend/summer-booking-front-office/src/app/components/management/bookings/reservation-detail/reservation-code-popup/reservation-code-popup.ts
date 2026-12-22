import { Clipboard } from '@angular/cdk/clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { Button } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';

/** "Vedi codice prenotazione": the code of the booking, made by the backend, to read or to copy. */
@Component({
  selector: 'app-reservation-code-popup',
  imports: [Button, TranslatePipe],
  templateUrl: './reservation-code-popup.html',
  styleUrl: './reservation-code-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationCodePopup extends BasePopup {
  readonly code = input<string | null>(null);

  private readonly clipboard = inject(Clipboard);

  /** `null` until the button is pressed. */
  protected readonly isCopied = signal<boolean | null>(null);

  constructor() {
    super();
    effect(() => {
      if (this.open()) {
        this.isCopied.set(null);
      }
    });
  }

  protected copy(): void {
    const code = this.code();
    if (code) {
      this.isCopied.set(this.clipboard.copy(code));
    }
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(22rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__code__popup__panel',
    };
  }
}
