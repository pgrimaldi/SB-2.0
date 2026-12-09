import { ReservationServiceKind } from '../enums/reservation-service-kind';

/** A service bought with the booking: bar, normal, hourly (with its time slot) or automatic price. */
export class ReservationService {
  id: string | null = null;
  kind: ReservationServiceKind | null = null;
  name: string | null = null;
  quantity: number | null = null;
  /** The day, at UTC midnight. */
  date: string | null = null;
  /** Start and end of the slot of an hourly service, as `14:00`. */
  slotStart: string | null = null;
  slotEnd: string | null = null;
  /** Only for users who can see the amounts. */
  amount: number | null = null;
}
