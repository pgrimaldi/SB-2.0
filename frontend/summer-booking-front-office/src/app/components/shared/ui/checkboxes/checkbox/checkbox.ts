import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';

@Component({
  selector: 'app-checkbox',
  imports: [MatCheckboxModule],
  templateUrl: './checkbox.html',
  styleUrl: './checkbox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkbox {
  readonly name = input<string>();
  readonly checked = model(false);
  readonly hasLabelBefore = input(false);
  /** The label under the box, in its middle, instead of beside it. */
  readonly hasLabelBelow = input(false);
  readonly disabled = input(false);
  readonly error = input<string | null>();
}
