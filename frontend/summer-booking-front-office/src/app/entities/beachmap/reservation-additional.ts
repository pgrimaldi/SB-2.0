/** An article added to the package of a spot (e.g. one more deckchair). */
export class ReservationAdditional {
  name: string | null = null;
  quantity: number | null = null;
  /** Only for users who can see the amounts. */
  amount: number | null = null;
}
