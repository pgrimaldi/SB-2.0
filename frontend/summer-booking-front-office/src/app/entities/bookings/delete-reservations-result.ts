import { BulkResult } from '../shared/bulk-result';
import { CancellationVoucher } from './cancellation-voucher';

/** Which bookings went to the trash, why not the others, and the vouchers given. */
export interface DeleteReservationsResult extends BulkResult {
  vouchers: CancellationVoucher[];
}
