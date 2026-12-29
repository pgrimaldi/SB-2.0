import { ReservationHourlyTimeSlot } from './reservation-hourly-time-slot';

/** The hours of a day in which an hourly service can be booked, and for how long. */
export class ReservationHourlyAvailability {
  startTime: string | null = null;
  endTime: string | null = null;
  timeSlots: ReservationHourlyTimeSlot[] = [];
}
