import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { IconButton } from '../../buttons/icon-button/icon-button';

export interface QuantityStepperTexts {
  less?: string;
  more?: string;
}

/** A quantity changed one at a time, between `min` and `max`. */
@Component({
  selector: 'app-quantity-stepper',
  imports: [IconButton],
  templateUrl: './quantity-stepper.html',
  styleUrl: './quantity-stepper.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuantityStepper {
  readonly value = model(0);
  readonly min = input(0);
  readonly max = input(Number.MAX_SAFE_INTEGER);
  readonly disabled = input(false);
  /** The names of the two buttons. */
  readonly texts = input<QuantityStepperTexts | null>();
  /** Icons as Material icon names (Material Symbols font): [less, more]. */
  readonly matIcon = input<readonly string[] | null>();
  /** Icons as image paths, used when `matIcon` is not given: [less, more]. */
  readonly pathIcon = input<readonly string[] | null>();

  protected readonly lessIcon = computed(() => this.iconsAt(0));
  protected readonly moreIcon = computed(() => this.iconsAt(1));

  protected change(by: number): void {
    this.value.update((value) => Math.min(this.max(), Math.max(this.min(), value + by)));
  }

  private iconsAt(position: number) {
    return {
      mat: this.matIcon()?.slice(position, position + 1),
      path: this.pathIcon()?.slice(position, position + 1),
    };
  }
}
