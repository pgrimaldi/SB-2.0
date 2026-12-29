import { BarServiceCategory } from '../enums/bar-service-category';
import { BarServiceIcon } from '../enums/bar-service-icon';
import { ServiceVariant } from '../settings/services/service-variant';

/** A bar service as the page of a booking offers it. */
export class ReservationBarServiceItem {
  idBarService: string | null = null;
  serviceName: string | null = null;
  description: string | null = null;
  category: BarServiceCategory | null = null;
  /** On the day asked, without a variant. */
  price: number | null = null;
  icon: BarServiceIcon | null = null;
  /** The image uploaded, in place of the icon. */
  imageUrl: string | null = null;
  variants: ServiceVariant[] = [];
}
