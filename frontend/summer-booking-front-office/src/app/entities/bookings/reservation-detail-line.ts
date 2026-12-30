import { DayPart } from '../enums/day-part';
import { ReleasedDay } from './released-day';
import { ReservationDetailAdditional } from './reservation-detail-additional';

export class ReservationDetailLine {
  id: string | null = null;
  lineNumber: string | null = null;
  spotId: string | null = null;
  spotLabel: string | null = null;
  spotType: string | null = null;
  sectorId: string | null = null;
  sectorName: string | null = null;
  from: string | null = null;
  to: string | null = null;
  dayPart: DayPart | null = null;
  seats: number | null = null;
  isArea: boolean | null = null;
  priceListId: string | null = null;
  packageName: string | null = null;
  manualPrice: number | null = null;
  /** What the package costs the customer, without the additionals and without what the voucher covers. */
  amount: number | null = null;
  agreementPartnerId: string | null = null;
  agreementPriceListId: string | null = null;
  voucherPriceListId: string | null = null;
  voucherName: string | null = null;
  /** How much of the package the voucher covers. */
  voucherAmount: number | null = null;
  additionals: ReservationDetailAdditional[] = [];
  /** Covered by the voucher: the customer does not pay them. */
  voucherAdditionals: ReservationDetailAdditional[] = [];
  enteredToday: boolean | null = null;
  releasedDays: ReleasedDay[] = [];
  /** The days from today that the check-out has freed, without the released ones. */
  freedDates: string[] = [];
}
