import { ReservationAdditionalInput } from './reservation-additional-input';

export class ReservationSpotInput {
  spotId: string | null = null;
  from: string | null = null;
  to: string | null = null;
  priceListId: string | null = null;
  agreementPartnerId: string | null = null;
  agreementPriceListId: string | null = null;
  voucherPriceListId: string | null = null;
  manualPrice: number | null = null;
  seats: number | null = null;
  additionals: ReservationAdditionalInput[] = [];
  voucherAdditionals: ReservationAdditionalInput[] = [];
}
