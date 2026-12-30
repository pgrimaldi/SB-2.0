import { QuoteServiceRequest } from './quote-service-request';

/** A service to add to the booking and pay with the prepaid card, at the price of its quote. */
export class CardServiceInput extends QuoteServiceRequest {
  startTime: string | null = null;
}
