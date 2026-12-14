/**
 * Into the trash from the Prenotazioni page. A refund voids the receipts too; the voucher, in place of
 * the refund, is a percentage of the price of each paid booking.
 */
export class DeleteReservationsRequest {
  ids: string[] = [];
  refund = false;
  voidReceipts = false;
  voucherPercentage: number | null = null;
}
