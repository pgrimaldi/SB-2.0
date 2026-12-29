import { StandardServiceIcon } from '../enums/standard-service-icon';

/** A service, neither bar nor hourly, as the page of a booking offers it. */
export class ReservationStandardServiceItem {
  idStandardService: string | null = null;
  serviceName: string | null = null;
  description: string | null = null;
  /** On the day asked. */
  price: number | null = null;
  icon: StandardServiceIcon | null = null;
  /** The image uploaded, in place of the icon. */
  imageUrl: string | null = null;
}
