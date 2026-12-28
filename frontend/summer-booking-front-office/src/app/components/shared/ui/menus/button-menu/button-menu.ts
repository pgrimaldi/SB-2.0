import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
  output,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Button, ButtonAppearance, ButtonSize } from '../../buttons/button/button';
import { resolveIcons } from '../../icons/icons';

/** An action of the menu; a disabled one is shown but cannot be chosen. */
export interface ButtonMenuItem {
  value: string;
  label: string;
  disabled?: boolean;
}

/** A button of the app that opens under it a menu of actions; an item says which action was chosen. */
@Component({
  selector: 'app-button-menu',
  imports: [Button, MatIconModule, MatMenuModule],
  templateUrl: './button-menu.html',
  styleUrl: './button-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The menu panel is rendered in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ButtonMenu {
  readonly items = input.required<readonly ButtonMenuItem[]>();
  readonly appearance = input(ButtonAppearance.Primary);
  readonly size = input(ButtonSize.Medium);
  readonly isFullWidth = input(false);
  readonly disabled = input(false);
  /** The spinner in the button while the chosen action runs: the menu does not open meanwhile. */
  readonly isLoading = input(false);
  /** Icons as Material icon names (Material Symbols font): one per item, in the order of `items`. */
  readonly matIcon = input<readonly string[] | null>();
  /** Icons as image paths, used when `matIcon` is not given: one per item, in the order of `items`. */
  readonly pathIcon = input<readonly string[] | null>();
  /** The `value` of the item chosen, at every click. */
  readonly chosen = output<string>();

  protected readonly icons = computed(() => resolveIcons(this.matIcon(), this.pathIcon()));
}
