import { PrepaidCardMovement } from './prepaid-card-movement';

/** The prepaid card of a customer: one for each property. */
export class PrepaidCard {
  id: string | null = null;
  cardNumber: string | null = null;
  /** The email of its customer, where the card is sent. */
  email: string | null = null;
  balance: number | null = null;
  /** The last 200, from the newest. */
  movements: PrepaidCardMovement[] = [];
}
