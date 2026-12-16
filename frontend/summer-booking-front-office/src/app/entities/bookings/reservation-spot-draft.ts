export class ReservationSpotDraft {
  from: string | null = null;
  to: string | null = null;
  priceListId: string | null = null;
  agreementPartnerId: string | null = null;
  hasVoucher = false;
  additionalQuantities: (number | null)[] = [];
}
