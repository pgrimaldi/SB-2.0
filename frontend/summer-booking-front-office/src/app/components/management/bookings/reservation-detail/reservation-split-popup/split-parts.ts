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
 * prices of the spots, what is paid in proportion to those parts.
 */
export function splitPartsOf({ lines, amounts }: Reservation): SplitPart[] {
  const spots = new Map<string, ReservationDetailLine[]>();
  for (const line of lines) {
    if (line.spotId) {
      spots.set(line.spotId, [...(spots.get(line.spotId) ?? []), line]);
    }
  }
  const groups = [...spots];
  const totals = distributed(
    amounts?.total,
    groups.map(([, spotLines]) => spotLines.reduce((sum, { amount }) => sum + cents(amount), 0)),
  );
  const paid = distributed(Math.max(0, amounts?.paid ?? 0), totals.map(cents));
  return groups.map(([spotId, [line]], index) => ({
    spotId,
    label: spotLabelOf(line),
    total: amounts && totals[index],
    paid: amounts && paid[index],
  }));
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

export function cents(amount: number | null | undefined): number {
  return Math.round((amount ?? 0) * 100);
}
