/** Where to send the voucher of a booking whose customer has no email. */
export class VoucherEmail {
  reservationId: string | null = null;
  email: string | null = null;
}
