import { PaymentStatus } from '../enums/payment-status';
import { ReservationAmounts } from './reservation-amounts';
import { ReservationCustomer } from './reservation-customer';
import { ReservationGroup } from './reservation-group';
import { ReservationLine } from './reservation-line';
import { ReservationService } from './reservation-service';

/** A booking on the map of a day, with what its panel shows: the `reservations` of `GET /api/booking/map`. */
export class MapReservation {
  id: string | null = null;
  customer: ReservationCustomer | null = null;
  paymentStatus: PaymentStatus | null = null;
  /** Missing for users who cannot see the amounts. */
  amounts: ReservationAmounts | null = null;
  note: string | null = null;
  /** The last change of the note and the name of who made it. */
  noteUpdatedAt: string | null = null;
  noteUpdatedByName: string | null = null;
  customerTags: string[] = [];
  /** Every spot of the booking, also on other days. */
  lines: ReservationLine[] = [];
  services: ReservationService[] = [];
  /** Only when the booking is in a group. */
  group: ReservationGroup | null = null;
}
