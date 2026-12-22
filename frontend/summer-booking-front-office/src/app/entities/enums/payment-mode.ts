export enum PaymentMode {
  Cash = 'cash',
  CreditCard = 'credit_card',
  BankTransfer = 'bank_transfer',
  Other = 'other',
  PrepaidCard = 'prepaid_card',
  OnlineCard = 'online_card',
  Paypal = 'paypal',
  Klarna = 'klarna',
  Satispay = 'satispay',
}

/** Chosen by hand (`PaymentModeCodes.Manual`); the others are written by the backend. */
export const MANUAL_PAYMENT_MODES: readonly PaymentMode[] = [
  PaymentMode.Cash,
  PaymentMode.CreditCard,
  PaymentMode.BankTransfer,
  PaymentMode.Other,
];
