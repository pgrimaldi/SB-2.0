/** A link the customer pays online with, sent by email to the customer of the booking. */
export interface CreatePaymentLinkRequest {
  /** At most what is left to pay; less than that is a deposit. */
  amount: number;
  /** Until when the link can be paid (UTC). */
  expiresAt: string;
  /** Not paid in time, the backend cancels the booking. */
  cancelReservationOnExpiry: boolean;
  sendEmail: boolean;
  /** Asked while the booking is made: the list of the bookings finds it as one with a payment link. */
  atBookingCreation: boolean;
}
