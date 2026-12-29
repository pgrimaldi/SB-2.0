import { SpotAvailabilityStatus } from '../enums/spot-availability-status';

export class SpotAvailability {
  spotId: string | null = null;
  status: SpotAvailabilityStatus | null = null;
  /** The days asked on which it is taken, those of a hold too, at UTC midnight. */
  busyDays: string[] = [];
}
