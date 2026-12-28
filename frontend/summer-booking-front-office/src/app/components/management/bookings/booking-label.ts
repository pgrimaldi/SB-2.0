import { NO_VALUE } from '../../shared/ui/texts/no-value';

/** Unicode first-strong isolate and its end: a name or a date keeps its order inside an Arabic line. */
const ISOLATE_START = '\u2068';
const ISOLATE_END = '\u2069';

/** A booking as the page shows it: name and dates already written in the language of the app. */
export interface BookingLabel {
  customerName: string;
  dateFrom: string | null;
  dateTo: string | null;
}

/** The booking for the placeholders of a translation. */
export function bookingLabelParams({ customerName, dateFrom, dateTo }: BookingLabel) {
  return {
    name: isolated(customerName),
    from: isolated(dateFrom ?? NO_VALUE),
    to: isolated(dateTo ?? NO_VALUE),
  };
}

function isolated(text: string): string {
  return `${ISOLATE_START}${text}${ISOLATE_END}`;
}
