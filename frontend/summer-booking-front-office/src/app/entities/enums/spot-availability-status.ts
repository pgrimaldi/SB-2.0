export enum SpotAvailabilityStatus {
  Free = 'free',
  /** Set aside without a customer (Riserva): it can still be booked. */
  Held = 'held',
  Occupied = 'occupied',
}
