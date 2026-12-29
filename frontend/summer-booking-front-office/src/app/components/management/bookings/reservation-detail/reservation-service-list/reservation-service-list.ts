import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';

/** Around the cards of the services: what there is in their place until they are read, or without any. */
@Component({
  selector: 'app-reservation-service-list',
  imports: [Button, Spinner, TranslatePipe],
  templateUrl: './reservation-service-list.html',
  styleUrl: './reservation-service-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationServiceList {
  readonly list = input.required<DropdownList<unknown>>();
  readonly emptyText = input.required<string>();

  protected readonly ButtonSize = ButtonSize;
}
