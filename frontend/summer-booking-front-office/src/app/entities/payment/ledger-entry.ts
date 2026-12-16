import { LedgerEntryType } from '../enums/ledger-entry-type';
import { LedgerSource } from '../enums/ledger-source';
import { PaymentMode } from '../enums/payment-mode';

export class LedgerEntry {
  id: string | null = null;
  reservationId: string | null = null;
  type: LedgerEntryType | null = null;
  mode: PaymentMode | null = null;
  source: LedgerSource | null = null;
  amount: number | null = null;
  occurredAt: string | null = null;
  recordedByUserId: string | null = null;
  reversesEntryId: string | null = null;
  reversedByEntryId: string | null = null;
}
