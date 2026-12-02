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
import { resolveIcons } from '../../icons/icons';
import { DropdownMenuItem } from '../dropdown-menu/dropdown-menu';

/** A menu of actions: a click on what it holds opens it, an item says which action was chosen. */
@Component({
  selector: 'app-action-menu',
  imports: [MatIconModule, MatMenuModule],
  templateUrl: './action-menu.html',
  styleUrl: './action-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The menu panel is rendered in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ActionMenu {
  readonly items = input.required<readonly DropdownMenuItem[]>();
  /** Icons as Material icon names (Material Symbols font): one per item, in the order of `items`. */
  readonly matIcon = input<readonly string[] | null>();
  /** Icons as image paths, used when `matIcon` is not given: one per item, in the order of `items`. */
  readonly pathIcon = input<readonly string[] | null>();
  /** The `value` of the item chosen, at every click. */
  readonly chosen = output<string>();

  protected readonly icons = computed(() => resolveIcons(this.matIcon(), this.pathIcon()));
}
