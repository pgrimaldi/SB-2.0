import { PaymentMode } from '../enums/payment-mode';
import { UpdateExtraRequest } from './update-extra-request';

/** A new extra of a booking: with `paid` its payment is recorded too, with its `mode` when chosen. */
export class CreateExtraRequest extends UpdateExtraRequest {
  paid = false;
  mode: PaymentMode | null = null;
}
