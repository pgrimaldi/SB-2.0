import { PaymentMode } from '../enums/payment-mode';

/** A payment of a booking, changed; the backend keeps the mode of an online one. */
export class UpdateEntryRequest {
  amount: number | null = null;
  mode: PaymentMode | null = null;
  /** The user agrees to an amount over what is left to pay. */
  confirmOverBalance = false;
  date: string | null = null;
  note: string | null = null;
}
