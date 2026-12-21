import { DayPart } from '../enums/day-part';
import { PaymentMode } from '../enums/payment-mode';
import { ReservationSpotDraft } from './reservation-spot-draft';

export class ReservationDetailDraft {
  hasMarketingConsent = false;
  isGeneric = false;
  fullName: string | null = null;
  phoneCountryCode: string | null = null;
  phone: string | null = null;
  email: string | null = null;
  isDaily = false;
  seasonal = false;
  dayPart: DayPart | null = null;
  spots: ReservationSpotDraft[] = [];
  customerTags: string[] = [];
  priceOverride: number | null = null;
  isMarkedPaid = false;
  paymentMode: PaymentMode | null = null;
  note: string | null = null;
}
