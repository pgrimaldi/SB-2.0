import { ChangeDetectionStrategy, Component, ViewEncapsulation, input, model } from '@angular/core';
import { MatSelectModule } from '@angular/material/select';

export interface SelectOption<K extends string = string> {
  value: K;
  label: string;
  /** Image path shown before the name, in `app-filled-select` and `app-filled-multi-select`. */
  icon?: string;
  /** Shown but not to be chosen, in `app-filled-select`. */
  isDisabled?: boolean;
}

@Component({
  selector: 'app-select',
  imports: [MatSelectModule],
  templateUrl: './select.html',
  styleUrl: './select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'select' },
  // The options open in an overlay outside the component: their styles must be global.
  encapsulation: ViewEncapsulation.None,
})
export class Select<K extends string = string> {
  readonly options = input.required<readonly SelectOption<K>[]>();
  readonly selected = model.required<K>();
}
