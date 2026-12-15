/**
 * Into the trash from the Prenotazioni page. `voidReceipts` refunds the payments and voids the receipts;
 * the voucher, in place of it, is a percentage of the price of each paid booking or an existing
 * voucher, never both.
 */
export class DeleteReservationsRequest {
  ids: string[] = [];
  voidReceipts = false;
  isVoucher = false;
  voucherPercentageValue: number | null = null;
  idVoucher: string | null = null;
}
