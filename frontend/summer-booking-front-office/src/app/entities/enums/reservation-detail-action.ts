/** The actions of "Cosa vuoi fare?" on the page of a booking. */
export enum ReservationDetailAction {
  CheckIn = 'check_in',
  CheckOut = 'check_out',
  ReportEntrance = 'report_entrance',
  ShowCode = 'show_code',
  SendSummary = 'send_summary',
  SendPayment = 'send_payment',
  SplitBill = 'split_bill',
  ApplyDiscountCode = 'apply_discount_code',
  ApplyDiscount = 'apply_discount',
  AddSurcharge = 'add_surcharge',
  Print = 'print',
  History = 'history',
  Renew = 'renew',
  Cancel = 'cancel',
}
