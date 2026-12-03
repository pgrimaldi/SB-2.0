import { PaymentStatus } from '../enums/payment-status';
import { ReservationAmounts } from './reservation-amounts';
import { ReservationCustomer } from './reservation-customer';
import { ReservationGroup } from './reservation-group';
import { ReservationLine } from './reservation-line';
import { ReservationService } from './reservation-service';

/** A booking as `GET /api/booking/reservations/{id}` gives it, with the fields the app shows. */
export class Reservation {
  id: string | null = null;
  bookingNumber: string | null = null;
  customer: ReservationCustomer | null = null;
  paymentStatus: PaymentStatus | null = null;
  /** Missing for users who cannot see the amounts. */
  amounts: ReservationAmounts | null = null;
  note: string | null = null;
  /** The last change of the note and the name of who made it. */
  noteUpdatedAt: string | null = null;
  noteUpdatedByName: string | null = null;
  customerTags: string[] = [];
  lines: ReservationLine[] = [];
  services: ReservationService[] = [];
  /** Only when the booking is in a group. */
  group: ReservationGroup | null = null;
  version: number | null = null;
}
