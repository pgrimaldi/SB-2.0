/** Into the trash from the Prenotazioni page: never with refunds or voided receipts. */
export class DeleteReservationsRequest {
  ids: string[] = [];
  refund = false;
  voidReceipts = false;
}
