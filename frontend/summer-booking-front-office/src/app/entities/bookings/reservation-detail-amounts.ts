import { PaymentMode } from '../enums/payment-mode';
import { ReservationAdjustment } from './reservation-adjustment';

export class ReservationDetailAmounts {
  subtotal: number | null = null;
  codeDiscount: number | null = null;
  discountCode: string | null = null;
  manualDiscount: ReservationAdjustment | null = null;
  manualDiscountAmount: number | null = null;
  surcharge: ReservationAdjustment | null = null;
  surchargeAmount: number | null = null;
  priceOverride: number | null = null;
  total: number | null = null;
  deposit: number | null = null;
  paid: number | null = null;
  balanceDue: number | null = null;
  creditAmount: number | null = null;
  prevalentPaymentMode: PaymentMode | null = null;
  isMarkedPaid: boolean | null = null;
}
