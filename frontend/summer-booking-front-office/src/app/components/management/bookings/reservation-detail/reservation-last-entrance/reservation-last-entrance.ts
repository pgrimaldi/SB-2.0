import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { ReservationEntrancesPopup } from '../reservation-entrances-popup/reservation-entrances-popup';
import { reservationFormatsOf } from '../reservation-formats';

/** The last entrance of the booking, with all of them in a popup. */
@Component({
  selector: 'app-reservation-last-entrance',
  imports: [Button, ReservationEntrancesPopup, TranslatePipe],
  templateUrl: './reservation-last-entrance.html',
  styleUrl: './reservation-last-entrance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationLastEntrance {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly isAllShown = signal(false);
  protected readonly entrances = computed(() => this.booking.reservation()?.entrances ?? []);
  protected readonly lastEntrance = computed(() => {
    const enteredAt = this.entrances().at(0)?.enteredAt ?? null;
    const formats = reservationFormatsOf(this.dateLanguage.locale());
    return enteredAt && { date: formats.localDay(enteredAt), time: formats.time(enteredAt) };
  });
}
