import { DayPart } from '../enums/day-part';
import { QuoteSpotRequest } from './quote-spot-request';

export class QuoteRequest {
  from: string | null = null;
  to: string | null = null;
  dayPart: DayPart | null = null;
  seasonal = false;
  spots: QuoteSpotRequest[] = [];
  discountCode: string | null = null;
}
