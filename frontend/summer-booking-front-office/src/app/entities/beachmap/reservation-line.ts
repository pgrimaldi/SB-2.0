import { ReservationAdditional } from './reservation-additional';

/** A spot of the booking for a stretch of days. */
export class ReservationLine {
  id: string | null = null;
  spotId: string | null = null;
  spotLabel: string | null = null;
  sectorName: string | null = null;
  /** First and last day, at UTC midnight. */
  from: string | null = null;
  to: string | null = null;
  packageName: string | null = null;
  /** The price of the package, without the additionals; only for users who can see the amounts. */
  amount: number | null = null;
  agreementPartnerId: string | null = null;
  /** The name of the agreement partner, `null` without agreement. */
  agreementPartnerName: string | null = null;
  additionals: ReservationAdditional[] = [];
}
