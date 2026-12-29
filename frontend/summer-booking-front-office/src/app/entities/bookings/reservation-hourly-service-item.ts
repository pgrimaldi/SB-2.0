import { StandardServiceIcon } from '../enums/standard-service-icon';
import { ReservationHourlyAvailability } from './reservation-hourly-availability';

/** An hourly service as the page of a booking offers it. */
export class ReservationHourlyServiceItem {
  idHourlyService: string | null = null;
  serviceName: string | null = null;
  description: string | null = null;
  icon: StandardServiceIcon | null = null;
  /** The image uploaded, in place of the icon. */
  imageUrl: string | null = null;
  /** On the day asked; none when it cannot be booked on it. */
  availabilities: ReservationHourlyAvailability[] = [];
}
