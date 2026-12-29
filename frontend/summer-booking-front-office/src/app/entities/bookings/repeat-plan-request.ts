import { DayPart } from '../enums/day-part';

/** The days of the week (1 is Monday, 7 Sunday) to book a spot again on, from a day to another. */
export class RepeatPlanRequest {
  spotId: string | null = null;
  from: string | null = null;
  to: string | null = null;
  weekdays: number[] = [];
  dayPart: DayPart | null = null;
  /** The booking open: its own days do not count as occupied. */
  excludeReservationId: string | null = null;
}
