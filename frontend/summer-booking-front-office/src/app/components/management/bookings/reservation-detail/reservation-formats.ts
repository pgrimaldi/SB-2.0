import { DATE_FORMATS } from '../../../../behaviours/i18n/date-language.behaviour';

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
}

export function reservationFormatsOf(locale: string): ReservationFormats {
  const day = new Intl.DateTimeFormat(locale, {
    ...DATE_FORMATS.display.dateInput,
    timeZone: 'UTC',
  });
  const localDay = new Intl.DateTimeFormat(locale, DATE_FORMATS.display.dateInput);
  const time = new Intl.DateTimeFormat(locale, DATE_FORMATS.display.timeInput);
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  return {
    day: (date) => (date ? day.format(new Date(date)) : null),
    localDay: (instant) => (instant ? localDay.format(new Date(instant)) : null),
    time: (instant) => (instant ? time.format(new Date(instant)) : null),
    amount: (amount) => (amount === null ? null : price.format(amount)),
  };
}

/** Days from the first to the last, both counted; `null` without both. */
export function daysOf(from: string | null, to: string | null): number | null {
  return from && to ? Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1 : null;
}
