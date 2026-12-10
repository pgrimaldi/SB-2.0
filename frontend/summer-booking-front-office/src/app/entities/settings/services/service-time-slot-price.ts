export class ServiceTimeSlotPrice {
  /** A `ServiceTimeSlot`, or a duration the form does not show. */
  timeSlot: string | null = null;
  isEnabled = false;
  price: number | null = null;
  /** Of the time slot saved: its bookings stay with it. Null for a new one. */
  idTimeSlot: string | null = null;
}
