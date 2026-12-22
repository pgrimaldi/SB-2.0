/** The voucher given in place of the refund: a discount code, used once. */
export class CancellationVoucher {
  reservationId: string | null = null;
  bookingNumber: string | null = null;
  code: string | null = null;
  amount: number | null = null;
  /** The last day it is valid. */
  validUntil: string | null = null;
  email: string | null = null;
  /** False when the email did not leave: the code is to be told to the customer. */
  emailSent = false;
}
