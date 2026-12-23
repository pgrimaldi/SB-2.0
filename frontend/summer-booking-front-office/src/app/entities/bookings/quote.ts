import { QuoteLine } from './quote-line';

export class Quote {
  lines: QuoteLine[] = [];
  subtotal: number | null = null;
  discountAmount: number | null = null;
}
