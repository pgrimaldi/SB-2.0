import { BookingChannel } from '../enums/booking-channel';
import { DayPart } from '../enums/day-part';
import { MapOccupantKind } from '../enums/map-occupant-kind';
import { PaymentStatus } from '../enums/payment-status';

/** A spot taken on the day of the map: by a booking, or by a hold without customer. */
export class MapOccupant {
  spotId: string | null = null;
  dayPart: DayPart | null = null;
  /** First and last day of the spot in the booking or hold, at UTC midnight. */
  from: string | null = null;
  to: string | null = null;
  kind: MapOccupantKind | null = null;
  reservationId: string | null = null;
  lineId: string | null = null;
  holdId: string | null = null;
  bookingNumber: string | null = null;
  customerName: string | null = null;
  paymentStatus: PaymentStatus | null = null;
  /** Only for users who can see the amounts. */
  balanceDue: number | null = null;
  isSeasonal = false;
  /** Online or made in the management app; `null` for holds. */
  channel: BookingChannel | null = null;
  isFirstDay = false;
  isLastDay = false;
  isCheckedIn = false;
  isCheckedOut = false;
  enteredToday = false;
  seats: number | null = null;
  hasNote = false;
}
