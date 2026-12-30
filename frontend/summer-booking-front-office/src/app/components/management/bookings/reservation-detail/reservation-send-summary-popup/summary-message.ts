import { otherPaymentsOf } from '../../../../../behaviours/bookings/other-payments';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailCustomer } from '../../../../../entities/bookings/reservation-detail-customer';
import { BathhouseGeneralInformation } from '../../../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { ReservationFormats } from '../reservation-formats';
import { whatsappChatOf } from '../whatsapp-chat';

/** Keys of `management.bookings.reservation_detail.send_summary_popup.message`. */
export enum SummaryText {
  Greeting = 'greeting',
  Period = 'period',
  Spots = 'spots',
  Packages = 'packages',
  Total = 'total',
  FinalBalance = 'final_balance',
  Deposit = 'deposit',
  Payments = 'payments',
  Refunds = 'refunds',
  BalanceDue = 'balance_due',
  Contact = 'contact',
}

/** The "Default" message, `**…**` in bold; the phone is apart, to be shown from left to right in Arabic too. */
export interface SummaryMessage {
  readonly booking: string;
  readonly contact: string | null;
  readonly phone: string | null;
  readonly signature: string;
}

const LINE_BREAK = '\n';
const BLANK_LINE = '\n\n';
const LIST_SEPARATOR = ', ';

/** The amounts only for who can see them; no line for what the booking or the property does not have. */
export function summaryMessageOf(
  { from, to, lines, amounts }: Reservation,
  { bathhouseName, address, postalCode, city, phone }: BathhouseGeneralInformation,
  { day, amount }: ReservationFormats,
  textOf: (text: SummaryText, values: Record<string, string>) => string,
): SummaryMessage {
  const name = bathhouseName ?? '';
  // A spot booked in more periods is written once.
  const spots = listOf(new Map(lines.map(({ spotId, spotLabel }) => [spotId, spotLabel])));
  const packages = listOf(
    new Map(
      lines.map(({ spotId, packageName, voucherName }) => {
        const name = packageName ?? voucherName;
        return [`${spotId} ${name}`, name];
      }),
    ),
  );
  const payments = otherPaymentsOf(amounts?.paid ?? null, amounts?.deposit ?? null);
  const paymentRows: readonly (readonly [SummaryText, number])[] = payments
    ? [[payments < 0 ? SummaryText.Refunds : SummaryText.Payments, payments]]
    : [];
  const amountRows: readonly (readonly [SummaryText, number | null])[] = amounts
    ? [
        // The bookings of the old management system may have no subtotal.
        [SummaryText.Total, amounts.subtotal || amounts.total],
        [SummaryText.FinalBalance, amounts.total],
        [SummaryText.Deposit, amounts.deposit],
        ...paymentRows,
        [SummaryText.BalanceDue, amounts.balanceDue],
      ]
    : [];
  return {
    booking: [
      textOf(SummaryText.Greeting, { name }),
      from && to && textOf(SummaryText.Period, { from: day(from) ?? '', to: day(to) ?? '' }),
      spots && textOf(SummaryText.Spots, { spots }),
      packages && textOf(SummaryText.Packages, { packages }),
      amountRows
        .map(([text, value]) => textOf(text, { amount: amount(value ?? 0) ?? '' }))
        .join(LINE_BREAK),
    ]
      .filter(Boolean)
      .join(BLANK_LINE),
    contact: phone && textOf(SummaryText.Contact, {}),
    phone,
    signature: [`${name},`, [address, postalCode, city].filter(Boolean).join(LIST_SEPARATOR)]
      .filter(Boolean)
      .join(BLANK_LINE),
  };
}

/** The chat of the customer with the message ready to send; `null` without a phone that can be one. */
export function whatsappUrlOf(
  customer: ReservationDetailCustomer | null,
  { booking, contact, phone, signature }: SummaryMessage,
): string | null {
  return whatsappChatOf(
    customer,
    [booking, contact && `${contact} ${phone}`, signature].filter(Boolean).join(BLANK_LINE),
  );
}

function listOf(names: ReadonlyMap<string | null, string | null>): string {
  return [...names.values()].filter(Boolean).join(LIST_SEPARATOR);
}
