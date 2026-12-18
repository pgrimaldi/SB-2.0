import { BulkFailure } from '../shared/bulk-result';
import { RenewedReservation } from './renewed-reservation';

/** What the renewal did: the bookings renewed, and why not the others. */
export class RenewResult {
  succeeded: RenewedReservation[] = [];
  failed: BulkFailure[] = [];
}
