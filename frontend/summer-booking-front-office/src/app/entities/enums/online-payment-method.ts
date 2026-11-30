export enum OnlinePaymentMethod {
  PayNow = 'pay_now',
  PayAtProperty = 'pay_at_property',
  PayAtPropertyWithoutCard = 'pay_at_property_no_card',
  Deposit = 'deposit_half',
  PrepaidCard = 'pay_at_property_prepaid',
}

/** Paid by card on the site: they work only with a connected Stripe account (`OnlinePaymentMethods.PaidOnline`). */
export const PAID_ONLINE_METHODS: readonly OnlinePaymentMethod[] = [
  OnlinePaymentMethod.PayNow,
  OnlinePaymentMethod.Deposit,
];
