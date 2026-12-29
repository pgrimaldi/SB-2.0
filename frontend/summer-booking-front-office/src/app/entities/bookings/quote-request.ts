import { DayPart } from '../enums/day-part';
import { QuoteServiceRequest } from './quote-service-request';
import { QuoteSpotRequest } from './quote-spot-request';

export class QuoteRequest {
  from: string | null = null;
  to: string | null = null;
  dayPart: DayPart | null = null;
  seasonal = false;
  spots: QuoteSpotRequest[] = [];
  services: QuoteServiceRequest[] = [];
  discountCode: string | null = null;
}
