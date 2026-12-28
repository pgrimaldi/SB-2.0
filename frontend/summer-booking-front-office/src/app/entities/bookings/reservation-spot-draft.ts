export class ReservationSpotDraft {
  spotId: string | null = null;
  from: string | null = null;
  to: string | null = null;
  priceListId: string | null = null;
  agreementPartnerId: string | null = null;
  hasVoucher = false;
  additionalQuantities: (number | null)[] = [];
  /** Taken away with the bin: still in its place, as the lines of the booking, until Salva. */
  isRemoved = false;
}
