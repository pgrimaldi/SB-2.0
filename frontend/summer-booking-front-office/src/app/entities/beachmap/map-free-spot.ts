/** A spot free on the day shown, with the first later day a booking takes it. */
export class MapFreeSpot {
  spotId: string | null = null;
  /** UTC midnight of the day, as the app keeps days; null when no booking takes it later. */
  nextOccupiedDate: string | null = null;
}
