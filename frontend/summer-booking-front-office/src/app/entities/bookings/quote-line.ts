import { QuoteLineKind } from '../enums/quote-line-kind';

export class QuoteLine {
  kind: QuoteLineKind | null = null;
  /** The price list of the package, of the additional or of the voucher. */
  refId: string | null = null;
  spotId: string | null = null;
  amount: number | null = null;
}
