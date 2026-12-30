import { cardServicesOf } from '../../../../../behaviours/bookings/reservation-draft';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';

/** A spot of the booking with its part of the bill; `null` for who cannot see the amounts. */
export interface SplitPart {
  spotId: string;
  label: string;
  total: number | null;
  paid: number | null;
}

/**
 * The spots of the booking, each with the part the backend gives it: the total in proportion to the
 * prices of the spots, what is paid in proportion to those parts. The services paid with the prepaid
 * card stay on the first one with their payment.
 */
export function splitPartsOf(reservation: Reservation): SplitPart[] {
  const { lines, amounts } = reservation;
  const paidWithCard = cardServicesAmountOf(reservation);
  const spots = new Map<string, ReservationDetailLine[]>();
  for (const line of lines) {
    if (line.spotId) {
      spots.set(line.spotId, [...(spots.get(line.spotId) ?? []), line]);
    }
  }
  const groups = [...spots];
  const totals = distributed(
    (amounts?.total ?? 0) - paidWithCard,
    groups.map(([, spotLines]) => spotLines.reduce((sum, { amount }) => sum + cents(amount), 0)),
  );
  const allPaid = Math.max(0, amounts?.paid ?? 0);
  const paidAside = Math.min(allPaid, paidWithCard);
  const paid = distributed(allPaid - paidAside, totals.map(cents));
  return groups.map(([spotId, [line]], index) => ({
    spotId,
    label: spotLabelOf(line),
    total: amounts && sumOf(totals[index], index ? 0 : paidWithCard),
    paid: amounts && sumOf(paid[index], index ? 0 : paidAside),
  }));
}

export function cardServicesAmountOf(reservation: Reservation): number {
  return cardServicesOf(reservation).reduce((sum, { amount }) => sumOf(sum, amount), 0);
}

export function spotLabelOf({ spotLabel, sectorName }: ReservationDetailLine): string {
  return [spotLabel, sectorName].filter(Boolean).join(' - ');
}

/** To the cent; equal parts without weights, and the rest of the rounding to the last one. */
function distributed(amount: number | null | undefined, weights: readonly number[]): number[] {
  const whole = cents(amount);
  const sum = weights.reduce((total, weight) => total + weight, 0);
  let left = whole;
  return weights.map((weight, index) => {
    const share =
      index === weights.length - 1
        ? left
        : Math.round(sum ? (whole * weight) / sum : whole / weights.length);
    left -= share;
    return share / 100;
  });
}

function sumOf(one: number, other: number | null): number {
  return (cents(one) + cents(other)) / 100;
}

export function cents(amount: number | null | undefined): number {
  return Math.round((amount ?? 0) * 100);
}
