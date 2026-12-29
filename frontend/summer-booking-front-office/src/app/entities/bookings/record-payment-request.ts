import { PaymentMode } from '../enums/payment-mode';

/** The limits of the backend on a payment of a booking. */
export const PAYMENT_NOTE_MAX_LENGTH = 500;
export const PAYMENT_MAX_AMOUNT = 1_000_000;

/** A payment of a booking taken by hand; the mode may be missing. */
export class RecordPaymentRequest {
  amount: number | null = null;
  mode: PaymentMode | null = null;
  isDeposit = false;
  /** The user agrees to an amount over what is left to pay. */
  confirmOverBalance = false;
  date: string | null = null;
  note: string | null = null;
}
