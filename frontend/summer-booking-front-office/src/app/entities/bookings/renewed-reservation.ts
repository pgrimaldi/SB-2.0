/** A booking renewed for the next season: the new one beside the one it comes from. */
export class RenewedReservation {
  sourceId: string | null = null;
  reservationId: string | null = null;
  bookingNumber: string | null = null;
  /** Only for users who can see the amounts. */
  total: number | null = null;
}
