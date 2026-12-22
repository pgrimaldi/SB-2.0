import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
import { resolveIcons } from '../../icons/icons';

let nextId = 0;

@Component({
  selector: 'app-filled-text-field',
  imports: [MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './filled-text-field.html',
  styleUrl: './filled-text-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilledTextField {
  readonly label = input<string>();
  /** Asterisk after the label. */
  readonly isMandatory = input(false);
  /** Shown but not editable; a Signal Forms `[formField]` sets it from the `readonly` rule. */
  readonly readonly = input(false);
  readonly disabled = input(false);
  readonly value = model<string | null>(null);
  readonly maxLength = input<number>();
  /** Content hidden as a password, with the eye to show it. */
  readonly isPasswordField = input(false);
  /** Telephone keyboard and left-to-right content, on the same side as the other fields in Arabic. */
  readonly isPhoneField = input(false);
  /** Left-to-right content, e.g. a code, on the same side as the other fields also in Arabic. */
  readonly isCodeField = input(false);
  /** Digits only, e.g. a code sent by email: numeric keypad on phones and left-to-right content. */
  readonly isDigitsField = input(false);
  /** The direction is the one of what is written, and not the one of the page. */
  readonly isAutoDirection = input(false);
  readonly name = input<string>();
  readonly placeholder = input<string>();
  /** Browser autofill hint, e.g. `given-name`, `email`, `tel`. */
  readonly autocomplete = input<string>();
  readonly error = input<string | null>();
  /**
   * [content shown, content hidden, icon before the text]: the eye after the text only with
   * `isPasswordField`; a position not used is ''.
   */
  readonly matIcon = input<readonly string[] | null>();
  /** Image paths, used when `matIcon` is not given: same order. */
  readonly pathIcon = input<readonly string[] | null>();
  /** The field was left: a Signal Forms `[formField]` marks it as touched. */
  readonly touch = output<void>();

  /**
   * Material colours the field as wrong from its error state, which it updates only with a classic
   * form control: it follows our `error` instead.
   */
  protected readonly errorMatcher: ErrorStateMatcher = { isErrorState: () => !!this.error() };
  protected readonly id = `filled-text-field-${nextId++}`;
  protected readonly icons = computed(() => resolveIcons(this.matIcon(), this.pathIcon()));
  protected readonly visible = signal(false);
  protected readonly inputType = computed(() =>
    this.isPasswordField() && !this.visible() ? 'password' : this.isPhoneField() ? 'tel' : 'text',
  );
  private readonly matInput = viewChild.required(MatInput);

  constructor() {
    effect(() => {
      this.error();
      this.matInput().updateErrorState();
    });
    // What is written once the field opens again is not shown.
    effect(() => {
      if (this.readonly() || this.disabled()) {
        this.visible.set(false);
      }
    });
  }

  protected toggleVisible(): void {
    this.visible.update((visible) => !visible);
  }
}
