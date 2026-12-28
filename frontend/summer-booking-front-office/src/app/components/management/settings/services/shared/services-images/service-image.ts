import { BarServiceIcon } from '../../../../../../entities/enums/bar-service-icon';
import { StandardServiceIcon } from '../../../../../../entities/enums/standard-service-icon';

export type ServiceIcon = BarServiceIcon | StandardServiceIcon;

/** Whose image it is: each has its own API. */
export enum ServiceImageOwner {
  Service = 'Service',
  AutomaticPrice = 'AutomaticPrice',
}

/** The image of a service. The panel keeps it: it outlives the tab, and goes after the service. */
export interface ServiceImage {
  /** Chosen from the computer, not uploaded yet. */
  file: File | null;
  savedUrl: string | null;
  /** As read, also when it is not one of the icons of the grid. */
  savedIcon: string | null;
}

export function noServiceImage(): ServiceImage {
  return { file: null, savedUrl: null, savedIcon: null };
}
