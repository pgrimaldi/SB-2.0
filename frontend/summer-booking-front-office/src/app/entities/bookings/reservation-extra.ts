/** An extra expense of the booking, on top of its price and part of its total. */
export class ReservationExtra {
  id: string | null = null;
  description: string | null = null;
  amount: number | null = null;
  /** A percentage; 0 when exempt. */
  vatRate: number | null = null;
  date: string | null = null;
  note: string | null = null;
  /** Its payment was recorded together with it. */
  isPaid = false;
}
