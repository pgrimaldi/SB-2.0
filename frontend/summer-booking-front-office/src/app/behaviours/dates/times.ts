/** Minutes from midnight to a time (`14:30`). */
export function minutesOf(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

/** The time some minutes after another, or before when negative, on the same day. */
export function timeAfter(time: string, minutes: number): string {
  const total = minutesOf(time) + minutes;
  return [Math.floor(total / 60), total % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

/** As `1h` or `1h 30min`, in the language given. */
export function durationText(minutes: number, locale: string): string {
  const unit = (value: number, name: string) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'narrow' }).format(
      value,
    );
  return [
    minutes >= 60 ? unit(Math.floor(minutes / 60), 'hour') : null,
    minutes % 60 ? unit(minutes % 60, 'minute') : null,
  ]
    .filter(Boolean)
    .join(' ');
}
