import { DATE_FORMATS } from '../../../../behaviours/i18n/date-language.behaviour';
import { ApiSpotConflict, MAX_SPOT_CONFLICTS } from '../../../../entities/errors/api-problem';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How the page of a booking writes days, times and amounts in the language of the app. */
export interface ReservationFormats {
  /** A day kept at UTC midnight, as `01/06/2026` in Italian. */
  day: (date: string | null) => string | null;
  /** The local day of an instant. */
  localDay: (instant: string | null) => string | null;
  /** The local time of an instant, as `13:12`. */
  time: (instant: string | null) => string | null;
  amount: (amount: number | null) => string | null;
  /** As `+0,20 €`. */
  signedAmount: (amount: number) => string;
}

export function reservationFormatsOf(locale: string): ReservationFormats {
  const day = new Intl.DateTimeFormat(locale, {
    ...DATE_FORMATS.display.dateInput,
    timeZone: 'UTC',
  });
  const localDay = new Intl.DateTimeFormat(locale, DATE_FORMATS.display.dateInput);
  const time = new Intl.DateTimeFormat(locale, DATE_FORMATS.display.timeInput);
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  const signedPrice = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    signDisplay: 'exceptZero',
  });
  return {
    day: (date) => (date ? day.format(new Date(date)) : null),
    localDay: (instant) => (instant ? localDay.format(new Date(instant)) : null),
    time: (instant) => (instant ? time.format(new Date(instant)) : null),
    amount: (amount) => (amount === null ? null : price.format(amount)),
    signedAmount: (amount) => signedPrice.format(amount),
  };
}

/** The day some days after, or before when negative, at UTC midnight. */
export function dayAway(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString();
}

/** Every day from the first to the last, at UTC midnight. */
export function eachDayOf(from: string, to: string): string[] {
  return Array.from({ length: Math.max(0, daysOf(from, to) ?? 0) }, (_, index) =>
    dayAway(from, index),
  );
}

/** From the first day to the last. */
export interface DayPeriod {
  from: string;
  to: string;
}

/** The days in a row as one period. */
export function periodsOf(days: readonly string[]): DayPeriod[] {
  const periods: DayPeriod[] = [];
  for (const day of [...days].sort()) {
    const last = periods.at(-1);
    if (last && daysOf(last.to, day) === 2) {
      last.to = day;
    } else {
      periods.push({ from: day, to: day });
    }
  }
  return periods;
}

/** `01/06/2026 – 03/06/2026`, or the day alone. */
export function periodText({ from, to }: DayPeriod, dayText: ReservationFormats['day']): string {
  return from === to ? `${dayText(from)}` : `${dayText(from)} – ${dayText(to)}`;
}

export interface BusySpot {
  readonly label: string;
  readonly days: string;
}

/** Each spot with the days on which it is taken, those in a row as one period. */
export function busySpotsOf(
  conflicts: readonly ApiSpotConflict[],
  { day: dayText }: ReservationFormats,
): BusySpot[] {
  const spots = new Map<string, { label: string; days: Set<string> }>();
  for (const { spotId, label, day } of conflicts) {
    const spot = spots.get(spotId) ?? { label, days: new Set() };
    spots.set(spotId, { ...spot, days: spot.days.add(day) });
  }
  const isCut = conflicts.length === MAX_SPOT_CONFLICTS;
  return [...spots.values()].map(({ label, days }, index) => {
    const texts = periodsOf([...days]).map((period) => periodText(period, dayText));
    return {
      label,
      days: [...texts, ...(isCut && index === spots.size - 1 ? ['…'] : [])].join(', '),
    };
  });
}

/** Days from the first to the last, both counted; `null` without both. */
export function daysOf(from: string | null, to: string | null): number | null {
  return from && to ? Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1 : null;
}
