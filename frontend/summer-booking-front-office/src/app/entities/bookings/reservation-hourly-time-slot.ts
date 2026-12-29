export class ReservationHourlyTimeSlot {
  idTimeSlot: string | null = null;
  durationMinutes: number | null = null;
  /** On the day asked. */
  price: number | null = null;
  /** When it can start (`09:00`); `null` when at any time of its availability. */
  startTimes: string[] | null = null;
}
