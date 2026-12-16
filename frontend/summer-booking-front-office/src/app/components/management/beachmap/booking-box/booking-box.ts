import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DayPart } from '../../../../entities/enums/day-part';
import { PaymentStatus } from '../../../../entities/enums/payment-status';

/** Day and month of the box, as `06/12` in Italian. */
export const BOOKING_BOX_DAY: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
};

/** Translation group `management.beachmap.day_part`: the letter of a half-day booking. */
export type DayPartTexts = Readonly<Record<DayPart.Morning | DayPart.Afternoon, string>>;

/** What the box of a booking shows, with its texts ready to show. */
export interface BookingBoxContent {
  /** On the left of the number, the note icon. */
  hasNote: boolean;
  /** On the right of the number, for a half-day booking: M or P in Italian. */
  dayPartLetter: string | null;
  customerName: string | null;
  /** First and last day of the spot, as the language chosen writes them: `06/12` in Italian. */
  startDate: string | null;
  endDate: string | null;
  /** The booking arrives on the day shown: its first day in a thin frame. */
  isArrival: boolean;
  /** The booking leaves on the day shown: its last day in a thin frame. */
  isDeparture: boolean;
  /** It leaves without having paid everything: that last day red and blinking. */
  isUnpaidDeparture: boolean;
  /** At the bottom on the left, for a booking made with an agreement: Hotel in Italian. */
  agreementBadge: string | null;
  /** Its first day without check-in: a red dot at the bottom on the right. */
  awaitsCheckIn: boolean;
  /** The bar on top of the box: green paid, yellow paid in part, red to pay. */
  paymentStatus: PaymentStatus | null;
  /**
   * The bar on the left: light blue for a booking of one day only, purple seasonal, none for the
   * others; online its lower half orange.
   */
  isDaily: boolean;
  isSeasonal: boolean;
  isOnline: boolean;
}

/**
 * A booking as Mappa shows it: the number of the spot, customer and dates, with the signs of payment,
 * kind, half day, note, agreement, check-in, arrival and departure.
 */
@Component({
  selector: 'app-booking-box',
  templateUrl: './booking-box.html',
  styleUrl: './booking-box.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingBox {
  readonly booking = input.required<BookingBoxContent>();
  readonly label = input.required<string | null>();

  protected readonly PaymentStatus = PaymentStatus;
}
