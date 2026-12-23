import { VoucherEmail } from './voucher-email';

/**
 * Into the trash from the Prenotazioni page. "Annulla le transazioni" sends `refund`, which gives the
 * payments back, and `voidReceipts`, which voids the receipts: the backend refunds only with the
 * receipts voided. The voucher (`isVoucher`), in place of them, is a percentage of the price of each
 * paid booking or an existing discount, exactly one of the two.
 */
export class DeleteReservationsRequest {
  ids: string[] = [];
  refund = false;
  voidReceipts = false;
  isVoucher = false;
  voucherPercentageValue: number | null = null;
  idVoucher: string | null = null;
  /** Which of `ids` get the existing discount; null = those with something paid. */
  voucherReservationIds: string[] | null = null;
  /** For the customers without an email. */
  voucherEmails: VoucherEmail[] | null = null;
}
