import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  MAT_CHECKBOX_DEFAULT_OPTIONS,
  MatCheckboxDefaultOptions,
  MatCheckboxModule,
} from '@angular/material/checkbox';

const READ_ONLY: MatCheckboxDefaultOptions = { clickAction: 'noop' };

/** A checkbox that looks active but the user cannot change: its value changes elsewhere. */
@Component({
  selector: 'app-readonly-checkbox',
  imports: [MatCheckboxModule],
  providers: [{ provide: MAT_CHECKBOX_DEFAULT_OPTIONS, useValue: READ_ONLY }],
  templateUrl: './readonly-checkbox.html',
  styleUrl: './readonly-checkbox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReadonlyCheckbox {
  readonly checked = input(false);
  readonly hasLabelBefore = input(false);
}
