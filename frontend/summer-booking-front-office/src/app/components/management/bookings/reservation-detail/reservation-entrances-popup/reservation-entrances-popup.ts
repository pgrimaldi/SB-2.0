import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
} from '@angular/core';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationEntrance } from '../../../../../entities/bookings/reservation-entrance';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { reservationFormatsOf } from '../reservation-formats';

/** Every entrance of the booking, the latest first: only to read. */
@Component({
  selector: 'app-reservation-entrances-popup',
  imports: [Button, TranslatePipe],
  templateUrl: './reservation-entrances-popup.html',
  styleUrl: './reservation-entrances-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class ReservationEntrancesPopup extends BasePopup {
  readonly entrances = input<readonly ReservationEntrance[]>([]);

  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonSize = ButtonSize;
  protected readonly entrancesShown = computed(() => {
    const formats = reservationFormatsOf(this.dateLanguage.locale());
    return this.entrances().map((entrance) => ({
      day: formats.localDay(entrance.enteredAt),
      time: formats.time(entrance.enteredAt),
      spot: [entrance.spotLabel, entrance.sectorName].filter(Boolean).join(' - '),
    }));
  });

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__entrances__popup__panel',
      autoFocus: false,
    };
  }
}
