import { PaymentStatus } from '../enums/payment-status';
import { ReservationStatus } from '../enums/reservation-status';

export class ReservationItem {
  idBooking: string | null = null;
  customerName: string | null = null;
  dateFrom: string | null = null;
  dateTo: string | null = null;
  paymentStatus: PaymentStatus | null = null;
  reservationStatus: ReservationStatus | null = null;
  /** The spots of the booking, in the order of their days. */
  spotLabels: string[] | null = null;
  /** Only for users who can see the amounts. */
  total: number | null = null;
  /** Null also for a cancelled booking: nothing is due. */
  balanceDue: number | null = null;
}
