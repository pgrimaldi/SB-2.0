import { Reservation } from '../../../../../entities/bookings/reservation';
import { PaymentMode } from '../../../../../entities/enums/payment-mode';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { packageAmountOf } from '../package-amount';

export interface PrintRow {
  label: string;
  amount: number;
}

export interface PrintContent {
  packages: PrintRow[];
  services: PrintRow[];
  extras: PrintRow[];
  /**
   * What the discounts take off (below 0) or the surcharges and an applied price add: with it the
   * rows add up to the total.
   */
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
      label: [line.packageName, hasManySpots && line.spotLabel && `(${line.spotLabel})`]
        .filter(Boolean)
        .join(' '),
      amount: packageAmountOf(line) ?? 0,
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
  const total = reservation.amounts?.total ?? 0;
  return {
    packages,
    services,
    extras,
    adjustment: sumOf([total, ...[...packages, ...services, ...extras].map((row) => -row.amount)]),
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
