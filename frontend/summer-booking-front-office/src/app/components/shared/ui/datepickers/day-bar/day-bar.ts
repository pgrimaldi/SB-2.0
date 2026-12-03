import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { scan } from 'rxjs';
import { resolveIcons } from '../../icons/icons';

/**
 * The days of a month in a row, with the month (and its arrows) at the start and "today" at the
 * end: a click on a day chooses it. Names of months and days follow the locale of the date adapter.
 */
@Component({
  selector: 'app-day-bar',
  imports: [MatIconModule],
  templateUrl: './day-bar.html',
  styleUrl: './day-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DayBar {
  /** The chosen day. */
  readonly day = model.required<Date>();
  /** A day of the month shown: the arrows move it by a month. */
  readonly month = model.required<Date>();
  /** The first and the last month the arrows reach (any day of them); none: no limit. */
  readonly minMonth = input<Date | null>(null);
  readonly maxMonth = input<Date | null>(null);
  /** The days cannot be chosen (e.g. while the page reads the chosen one). */
  readonly disabled = input(false);
  readonly todayLabel = input<string>();
  /** Icons as Material icon names (Material Symbols font): [calendar, previous month, next month]. */
  readonly matIcon = input<readonly string[] | null>();
  /** Icons as image paths, used when `matIcon` is not given: same order. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly calendarClick = output<void>();
  readonly todayClick = output<void>();

  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly localeVersion = toSignal(
    this.dateAdapter.localeChanges.pipe(scan((version) => version + 1, 0)),
    { initialValue: 0 },
  );

  protected readonly icons = computed(() => resolveIcons(this.matIcon(), this.pathIcon()));
  protected readonly monthName = computed(() => {
    this.localeVersion();
    return this.dateAdapter.getMonthNames('long')[this.dateAdapter.getMonth(this.month())];
  });
  protected readonly days = computed(() => {
    this.localeVersion();
    const adapter = this.dateAdapter;
    const month = this.month();
    const chosen = this.day();
    const short = adapter.getDayOfWeekNames('short');
    const long = adapter.getDayOfWeekNames('long');
    // Languages without abbreviations (e.g. Arabic) get the narrow names, as Material's calendar.
    const weekdays = short.every((name, index) => name === long[index])
      ? adapter.getDayOfWeekNames('narrow')
      : short;
    const names = adapter.getDateNames();
    return Array.from({ length: adapter.getNumDaysInMonth(month) }, (_, index) => {
      const date = adapter.createDate(adapter.getYear(month), adapter.getMonth(month), index + 1);
      return {
        date,
        number: index + 1,
        name: names[index],
        weekday: weekdays[adapter.getDayOfWeek(date)],
        isChosen: adapter.sameDate(date, chosen),
      };
    });
  });
  protected readonly canGoBack = computed(() => this.isBefore(this.minMonth(), this.month()));
  protected readonly canGoForward = computed(() => this.isBefore(this.month(), this.maxMonth()));

  protected moveMonth(step: number): void {
    const adapter = this.dateAdapter;
    const month = this.month();
    const first = adapter.createDate(adapter.getYear(month), adapter.getMonth(month), 1);
    this.month.set(adapter.addCalendarMonths(first, step));
  }

  protected choose(day: Date): void {
    if (!this.disabled()) {
      this.day.set(day);
    }
  }

  /** Whether the month of `first` comes before that of `second`; a missing limit is never reached. */
  private isBefore(first: Date | null, second: Date | null): boolean {
    if (!first || !second) {
      return true;
    }
    const index = (date: Date) =>
      this.dateAdapter.getYear(date) * 12 + this.dateAdapter.getMonth(date);
    return index(first) < index(second);
  }
}
