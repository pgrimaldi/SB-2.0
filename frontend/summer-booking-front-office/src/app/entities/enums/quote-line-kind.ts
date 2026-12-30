export enum QuoteLineKind {
  Package = 'package',
  Additional = 'additional',
  /** What the voucher covers, taken off: the package and all of `VoucherAdditional`. */
  Voucher = 'voucher',
  VoucherAdditional = 'voucher_additional',
  /** One for each service asked, in the same order. */
  Service = 'service',
  AutomaticPrice = 'automatic_price',
}
