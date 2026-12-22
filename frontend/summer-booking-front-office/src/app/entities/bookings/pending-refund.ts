/** What is left to give back by hand of a cancelled booking. */
export class PendingRefund {
  reservationId: string | null = null;
  amount: number | null = null;
}
