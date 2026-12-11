import { PaymentStatus } from '../enums/payment-status';

export class ReservationItem {
  idBooking: string | null = null;
  customerName: string | null = null;
  dateFrom: string | null = null;
  dateTo: string | null = null;
  paymentStatus: PaymentStatus | null = null;
  /** The spots of the booking, in the order of their days. */
  spotLabels: string[] | null = null;
  /** Only for users who can see the amounts. */
  total: number | null = null;
  balanceDue: number | null = null;
}
