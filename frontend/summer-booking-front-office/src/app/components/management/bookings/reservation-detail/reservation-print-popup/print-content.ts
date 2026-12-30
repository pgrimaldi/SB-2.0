import { Reservation } from '../../../../../entities/bookings/reservation';
import { PaymentMode } from '../../../../../entities/enums/payment-mode';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';

export interface PrintRow {
  label: string;
  amount: number;
}

export interface PrintContent {
  packages: PrintRow[];
  services: PrintRow[];
  extras: PrintRow[];
  /** The code and the manual discount, below 0. */
  discount: number;
  surcharge: number;
  /** What is left up to the total, e.g. for an applied price: with it the rows add up. */
  adjustment: number;
  total: number;
}

export interface PrintPayment {
  /** `null` for what was taken without a payment method. */
  mode: PaymentMode | null;
  amount: number;
}

/** With more than one spot each package says which it is of. */
export function printContentOf(reservation: Reservation): PrintContent {
  const hasManySpots = reservation.lines.length > 1;
  const packages = reservation.lines.flatMap((line) => [
    {
      label: [
        line.packageName ?? line.voucherName,
        hasManySpots && line.spotLabel && `(${line.spotLabel})`,
      ]
        .filter(Boolean)
        .join(' '),
      amount: line.amount ?? 0,
    },
    ...line.additionals.map(({ name, quantity, amount }) => quantityRow(name, quantity, amount)),
  ]);
  const services = reservation.services.map(({ name, quantity, amount }) =>
    quantityRow(name, quantity, amount),
  );
  const extras = reservation.extras.map(({ description, amount }) => ({
    label: description ?? '',
    amount: amount ?? 0,
  }));
  const { amounts } = reservation;
  const total = amounts?.total ?? 0;
  const discount = -sumOf([amounts?.codeDiscount ?? 0, amounts?.manualDiscountAmount ?? 0]) || 0;
  const surcharge = amounts?.surchargeAmount ?? 0;
  return {
    packages,
    services,
    extras,
    discount,
    surcharge,
    adjustment: sumOf([
      total,
      -discount,
      -surcharge,
      ...[...packages, ...services, ...extras].map(({ amount }) => -amount),
    ]),
    total,
  };
}

/** What was paid with each method, refunds taken off. */
export function printPaymentsOf(entries: readonly LedgerEntry[]): PrintPayment[] {
  const amounts = new Map<PaymentMode | null, number[]>();
  for (const { mode, amount } of entries) {
    amounts.set(mode, [...(amounts.get(mode) ?? []), amount ?? 0]);
  }
  return [...amounts]
    .map(([mode, paid]) => ({ mode, amount: sumOf(paid) }))
    .filter(({ amount }) => amount !== 0);
}

function quantityRow(
  name: string | null,
  quantity: number | null,
  amount: number | null,
): PrintRow {
  return { label: `${quantity ?? 1} ${name ?? ''}`, amount: amount ?? 0 };
}

function sumOf(amounts: readonly number[]): number {
  return amounts.reduce((cents, amount) => cents + Math.round(amount * 100), 0) / 100;
}
