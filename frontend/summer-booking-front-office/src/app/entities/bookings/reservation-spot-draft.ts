import { ReservationAdditionalInput } from './reservation-additional-input';

export class ReservationSpotDraft {
  /** The place of its line among those of the page (`ReservationDetailBehaviour.lines`). */
  line = 0;
  spotId: string | null = null;
  from: string | null = null;
  to: string | null = null;
  /** The package of the property. */
  priceListId: string | null = null;
  agreementPartnerId: string | null = null;
  /** The package of the hotel, in place of that of the property. */
  agreementPriceListId: string | null = null;
  hasVoucher = false;
  voucherPriceListId: string | null = null;
  /** Of the price list of the package; those out of any price list stay in its line. */
  additionals: ReservationAdditionalInput[] = [];
  voucherAdditionals: ReservationAdditionalInput[] = [];
  /** Taken away with the bin: still in its place, as the lines of the booking, until Salva. */
  isRemoved = false;
}
