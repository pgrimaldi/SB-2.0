import { PaymentMode } from '../enums/payment-mode';

/** Credit added to a prepaid card: the backend records it as a payment of today. */
export class TopUpPrepaidCardRequest {
  amount: number | null = null;
  mode: PaymentMode | null = null;
}
