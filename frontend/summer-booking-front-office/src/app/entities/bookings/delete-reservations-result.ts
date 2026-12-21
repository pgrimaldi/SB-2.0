import { BulkFailure, BulkResult } from '../shared/bulk-result';
import { CancellationVoucher } from './cancellation-voucher';
import { PendingRefund } from './pending-refund';

/** Which bookings went to the trash, why not the others, the vouchers given and what is left to refund. */
export class DeleteReservationsResult implements BulkResult {
  succeeded: string[] = [];
  failed: BulkFailure[] = [];
  vouchers: CancellationVoucher[] = [];
  /** Taken online, which Stripe cannot give back. */
  refundPendingOnline = 0;
  /** Recorded without a payment method. */
  refundPendingManual = 0;
  /** The two amounts above by booking: asked to the backend, empty until it sends them. */
  pendingRefunds: PendingRefund[] = [];
}
