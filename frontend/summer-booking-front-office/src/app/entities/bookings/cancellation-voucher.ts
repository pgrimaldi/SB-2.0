import { DiscountType } from '../enums/discount-type';

/** The discount code given in place of the refund: made for the booking and used once, or an existing one. */
export class CancellationVoucher {
  reservationId: string | null = null;
  bookingNumber: string | null = null;
  code: string | null = null;
  discountType: DiscountType = DiscountType.Fixed;
  /** Euros or percentage, as `discountType` says. */
  amount: number | null = null;
  /** The last day it is valid; `null` for an existing discount without an end. */
  validUntil: string | null = null;
  email: string | null = null;
  /** False when the email did not leave: the code is to be told to the customer. */
  emailSent = false;
}
