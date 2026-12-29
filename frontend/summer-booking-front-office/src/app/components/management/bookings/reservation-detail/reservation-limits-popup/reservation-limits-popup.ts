import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ApiServiceLimit } from '../../../../../entities/errors/api-problem';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { reservationFormatsOf } from '../reservation-formats';

/** The limits the booking goes past: who saves may save it all the same. */
@Component({
  selector: 'app-reservation-limits-popup',
  imports: [ConfirmPopup, TranslatePipe],
  templateUrl: './reservation-limits-popup.html',
  styleUrl: './reservation-limits-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationLimitsPopup {
  readonly limits = input<readonly ApiServiceLimit[]>([]);
  readonly open = model(false);
  readonly confirmed = output<void>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly rows = computed(() => {
    const { day } = reservationFormatsOf(this.dateLanguage.locale());
    return this.limits().map((limit) => ({ ...limit, day: day(limit.day) }));
  });

  protected confirm(): void {
    this.open.set(false);
    this.confirmed.emit();
  }
}
