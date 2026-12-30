import { CardServiceInput } from './card-service-input';

export class PayServicesWithCardRequest {
  services: CardServiceInput[] = [];
  confirmCapacity = false;
}
