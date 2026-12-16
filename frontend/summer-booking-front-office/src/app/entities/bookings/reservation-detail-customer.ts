import { MarketingConsent } from '../enums/marketing-consent';

export class ReservationDetailCustomer {
  id: string | null = null;
  fullName: string | null = null;
  email: string | null = null;
  phoneCountryCode: string | null = null;
  phone: string | null = null;
  isBlacklisted: boolean | null = null;
  marketingConsent: MarketingConsent | null = null;
}
