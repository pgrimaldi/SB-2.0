import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { PrepaidCardMovementSource } from '../../../../../entities/enums/prepaid-card-movement-source';
import { PrepaidCardMovement } from '../../../../../entities/payment/prepaid-card-movement';
import { reservationFormatsOf } from '../reservation-formats';

interface MovementRow {
  /** What was bought, as `2 croissant`; null for the other movements, called by their `source`. */
  readonly item: string | null;
  readonly source: PrepaidCardMovementSource | null;
  readonly amount: string;
  readonly day: string | null;
}

/** "Movimenti" of the popup of the prepaid card, one row for each thing bought. */
@Component({
  selector: 'app-reservation-prepaid-card-movements',
  imports: [TranslatePipe],
  templateUrl: './reservation-prepaid-card-movements.html',
  styleUrl: './reservation-prepaid-card-movements.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPrepaidCardMovements {
  readonly movements = input.required<readonly PrepaidCardMovement[]>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly rows = computed<readonly MovementRow[]>(() => {
    const { signedAmount, localDay } = reservationFormatsOf(this.dateLanguage.locale());
    return this.movements().flatMap<MovementRow>(({ source, amount, occurredAt, items }) => {
      const total = amount ?? 0;
      const day = localDay(occurredAt);
      return items.length
        ? items.map(({ description, quantity, lineTotal }) => ({
            item: `${quantity ?? 1} ${description ?? ''}`,
            source,
            amount: signedAmount(Math.sign(total) * (lineTotal ?? 0)),
            day,
          }))
        : [{ item: null, source, amount: signedAmount(total), day }];
    });
  });
}
