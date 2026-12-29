export enum QuoteLineKind {
  Package = 'package',
  Additional = 'additional',
  Voucher = 'voucher',
  /** One for each service asked, in the same order. */
  Service = 'service',
  AutomaticPrice = 'automatic_price',
}
