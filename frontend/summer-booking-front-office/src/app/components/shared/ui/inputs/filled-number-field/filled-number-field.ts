import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
import { NUMBER_LOCALE } from '../../data/number-locale';
import { resolveIcons } from '../../icons/icons';

let nextId = 0;

const CURRENCY_DECIMALS = 2;

/**
 * Only digits 0-9 can be typed (no exponent); with `isDecimal` also one separator, comma or dot, and
 * with `isSigned` a minus at the start.
 */
@Component({
  selector: 'app-filled-number-field',
  imports: [MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './filled-number-field.html',
  styleUrl: './filled-number-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilledNumberField {
  readonly label = input<string>();
  /** Grey text shown while the field is empty. */
  readonly placeholder = input<string>();
  /** Asterisk after the label. */
  readonly isMandatory = input(false);
  /** Shown but not editable; a Signal Forms `[formField]` sets it from the `readonly` rule. */
  readonly readonly = input(false);
  readonly disabled = input(false);
  readonly value = model<number | null>(null);
  readonly name = input<string>();
  /** Browser autofill hint; `off` when not given. */
  readonly autocomplete = input<string>();
  readonly isDecimal = input(false);
  readonly isCurrency = input(false);
  /** Decimals that can be typed with `isDecimal`: 2 for a currency and any number of them otherwise. */
  readonly maxDecimals = input<number>();
  /** Negative numbers too: a minus at the start, kept on the left also in Arabic. */
  readonly isSigned = input(false);
  /** The digits are dots, as in a password field, with the eye after them to show them. */
  readonly isMasked = input(false);
  /**
   * Icons as Material icon names (Material Symbols font): [currency, content shown, content hidden,
   * before the number].
   */
  readonly matIcon = input<readonly string[] | null>();
  /**
   * Icons as image paths, used when `matIcon` is not given: [currency, content shown, content hidden,
   * before the number].
   */
  readonly pathIcon = input<readonly string[] | null>();
  readonly error = input<string | null>();
  /** The field was left: a Signal Forms `[formField]` marks it as touched. */
  readonly touch = output<void>();

  /**
   * Material colours the field as wrong from its error state, which it updates only with a classic
   * form control: it follows our `error` instead.
   */
  protected readonly errorMatcher: ErrorStateMatcher = { isErrorState: () => !!this.error() };
  protected readonly id = `filled-number-field-${nextId++}`;
  private readonly matInput = viewChild.required(MatInput);
  private readonly numberLocale = inject(NUMBER_LOCALE, { optional: true });
  protected readonly icons = computed(() => resolveIcons(this.matIcon(), this.pathIcon()));
  protected readonly visible = signal(false);
  protected readonly inputType = computed(() =>
    this.isMasked() && !this.visible() ? 'password' : 'text',
  );
  /** Number pads have no minus: a signed field opens the full keyboard. */
  protected readonly inputMode = computed(() =>
    this.isSigned() ? null : this.isDecimal() ? 'decimal' : 'numeric',
  );
  protected readonly decimals = computed(() =>
    this.isDecimal()
      ? (this.maxDecimals() ?? (this.isCurrency() ? CURRENCY_DECIMALS : Infinity))
      : 0,
  );
  /**
   * Text in the field. It stays as typed while it means the same number (e.g. "3," while typing
   * "3,5"); a number given from outside is written again, with the separator of `NUMBER_LOCALE`.
   */
  protected readonly text = linkedSignal<number | null, string>({
    source: this.value,
    computation: (value, previous) =>
      previous && toNumber(previous.value) === value
        ? previous.value
        : toText(value, this.numberLocale?.()),
  });

  /** Drops what is not allowed without moving the cursor. */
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

  protected changeValue(field: HTMLInputElement): void {
    const decimals = this.decimals();
    const isSigned = this.isSigned();
    const kept = keepNumber(field.value, decimals, isSigned);
    const sign = kept.startsWith('-') ? 1 : 0;
    const zeros = leadingZeros(kept.slice(sign));
    const text = kept.slice(0, sign) + kept.slice(sign + zeros);
    if (text !== field.value) {
      const before = field.value.slice(0, field.selectionStart ?? 0);
      const cursor = keepNumber(before, decimals, isSigned).length;
      const position = Math.max(Math.min(cursor, sign), cursor - zeros);
      field.value = text;
      field.setSelectionRange(position, position);
    }
    this.text.set(text);
    this.value.set(toNumber(text));
  }

  protected toggleVisible(): void {
    this.visible.update((visible) => !visible);
  }
}

function keepNumber(text: string, decimals: number, isSigned: boolean): string {
  let kept = '';
  let separator = false;
  let fraction = 0;
  for (const char of text) {
    if (char >= '0' && char <= '9') {
      if (separator && fraction++ >= decimals) {
        continue;
      }
      kept += char;
    } else if ((char === ',' || char === '.') && decimals > 0 && !separator) {
      separator = true;
      kept += char;
    } else if (char === '-' && isSigned && kept === '') {
      kept += char;
    }
  }
  return kept;
}

/** Zeros before another digit: "007" has 2, while "0" and "0,5" keep their zero. */
function leadingZeros(text: string): number {
  let zeros = 0;
  while (text[zeros] === '0' && /[0-9]/.test(text[zeros + 1] ?? '')) {
    zeros++;
  }
  return zeros;
}

function toText(value: number | null, locale: string | undefined): string {
  const text = value?.toString() ?? '';
  return locale ? text.replace('.', decimalSeparator(locale)) : text;
}

function decimalSeparator(locale: string): string {
  const parts = new Intl.NumberFormat(locale).formatToParts(0.5);
  return parts.find(({ type }) => type === 'decimal')?.value ?? '.';
}

/** Empty text, a lone separator or a lone minus is `null`. */
function toNumber(text: string): number | null {
  const number = text === '' ? NaN : Number(text.replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}
