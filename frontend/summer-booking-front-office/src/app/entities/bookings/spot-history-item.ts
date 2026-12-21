import { ReservationStatus } from '../enums/reservation-status';

/** A booking of a spot, in "Storico": its days and its spots are those of the whole booking. */
export class SpotHistoryItem {
  id: string | null = null;
  status: ReservationStatus | null = null;
  customerName: string | null = null;
  from: string | null = null;
  to: string | null = null;
  spotLabels: string[] = [];
  /** Only for users who can see the amounts. */
  total: number | null = null;
  balanceDue: number | null = null;
}
