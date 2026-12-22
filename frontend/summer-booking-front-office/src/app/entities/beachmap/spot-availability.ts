import { SpotAvailabilityStatus } from '../enums/spot-availability-status';

export class SpotAvailability {
  spotId: string | null = null;
  status: SpotAvailabilityStatus | null = null;
}
