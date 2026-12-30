import { ReservationAdditionalInput } from './reservation-additional-input';

export class QuoteSpotRequest {
  spotId: string | null = null;
  priceListId: string | null = null;
  agreementPriceListId: string | null = null;
  voucherPriceListId: string | null = null;
  absences: string[] = [];
  /** With no package it is the whole price of the spot. */
  manualPrice: number | null = null;
  additionals: ReservationAdditionalInput[] = [];
  voucherAdditionals: ReservationAdditionalInput[] = [];
}
