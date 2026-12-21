import { VoucherEmail } from './voucher-email';

/**
 * Into the trash from the Prenotazioni page. "Annulla le transazioni" sends `refund`, which gives the
 * payments back, and `voidReceipts`, which voids the receipts: the backend refunds only with the
 * receipts voided. The voucher, in place of them, is a percentage of the price of each paid booking or
 * an existing voucher, never both; both `null` without a voucher.
 */
export class DeleteReservationsRequest {
  ids: string[] = [];
  refund = false;
  voidReceipts = false;
  voucherPercentage: number | null = null;
  /** Only with `voucherPercentage`, for the customers without an email. */
  voucherEmails: VoucherEmail[] | null = null;
  idVoucher: string | null = null;
}
