import { SpotAvailability } from '../../../../../entities/beachmap/spot-availability';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
import { SpotPeriod } from '../../../../../entities/bookings/spot-period';
import { SpotAvailabilityStatus } from '../../../../../entities/enums/spot-availability-status';
import { comparableJson } from '../../../../shared/forms/text-comparison';
import { rangesOverlap } from '../../../../shared/forms/validators';
import { DayPeriod, dayAway, daysOf, eachDayOf, periodsOf } from '../reservation-formats';

/** From the last day of a period to the first of the next: no day between, both counted. */
const NEXT_DAY = 2;

export function periodOf(source: ReservationSpotDraft): SpotPeriod | null {
  const { from, to } = source;
  return from && to && from <= to ? { from, to, source } : null;
}

export function spotIdOf({ spot, source }: SpotPeriod): string | null {
  return spot?.spotId ?? source.spotId;
}

export function overlaps(period: DayPeriod, other: DayPeriod): boolean {
  return rangesOverlap(
    { startsOn: period.from, endsOn: period.to },
    { startsOn: other.from, endsOn: other.to },
  );
}

/**
 * The spots of the form one after the other, without a day between, of which `spot` is one: the season
 * of a customer who changes spot. It ends where more spots could be the next.
 */
export function seasonOf(
  spot: ReservationSpotDraft,
  spots: readonly ReservationSpotDraft[],
): SpotPeriod[] {
  const others = spots.flatMap((other) =>
    other.line === spot.line || other.spotId === null ? [] : (periodOf(other) ?? []),
  );
  const start = periodOf(spot);
  const season = start ? [start] : [];
  const extend = (isNext: (other: SpotPeriod) => boolean, add: (other: SpotPeriod) => void) => {
    for (let next = others.filter(isNext); next.length === 1; next = others.filter(isNext)) {
      add(next[0]);
    }
  };
  if (start) {
    extend(
      ({ to }) => daysOf(to, season[0].from) === NEXT_DAY,
      (other) => season.unshift(other),
    );
    extend(
      ({ from }) => daysOf(season[season.length - 1].to, from) === NEXT_DAY,
      (other) => season.push(other),
    );
  }
  return season;
}

/** The days of `change` go to its spot, and who had them keeps the others. */
export function withChange(season: readonly SpotPeriod[], change: SpotPeriod): SpotPeriod[] {
  return [
    ...season.flatMap((period) =>
      overlaps(period, change)
        ? [
            { ...period, to: dayAway(change.from, -1) },
            { ...period, from: dayAway(change.to, 1) },
          ].filter(({ from, to }) => from <= to)
        : period,
    ),
    change,
  ].sort((one, other) => one.from.localeCompare(other.from));
}

/**
 * The days of `change` go back to the spot `base` of the season, in one period with those it has just
 * before and just after when they cost the same.
 */
export function withoutChange(
  season: readonly SpotPeriod[],
  change: SpotPeriod,
  base: ReservationSpotDraft,
  lines: readonly ReservationDetailLine[],
): SpotPeriod[] {
  const own = season.filter((period) => spotIdOf(period) === base.spotId);
  const before = own.find(({ to }) => daysOf(to, change.from) === NEXT_DAY);
  const next = own.find(({ from }) => daysOf(change.to, from) === NEXT_DAY);
  const after =
    before && next && termsOf(before.source, lines) !== termsOf(next.source, lines)
      ? undefined
      : next;
  return [
    ...season.filter((period) => period !== change && period !== before && period !== after),
    {
      from: before?.from ?? change.from,
      to: after?.to ?? change.to,
      source: (before ?? after)?.source ?? base,
    },
  ].sort((one, other) => one.from.localeCompare(other.from));
}

/**
 * The days of `stay` on which a spot is taken: by others, all of them without an `answer`, or by
 * `ownSpots`. The booking cannot have a spot twice on the same day, not even an area with seats left.
 */
export function busyDaysOf(
  spotId: string,
  stay: DayPeriod,
  answer: SpotAvailability | undefined,
  ownSpots: readonly ReservationSpotDraft[],
): ReadonlySet<string> {
  const isTakeable =
    answer?.status === SpotAvailabilityStatus.Free ||
    answer?.status === SpotAvailabilityStatus.Held;
  const own = ownSpots.flatMap((spot) => (spot.spotId === spotId ? (periodOf(spot) ?? []) : []));
  return new Set(
    eachDayOf(stay.from, stay.to).filter(
      (day) =>
        (!isTakeable && (answer?.busyDays.includes(day) ?? true)) ||
        own.some(({ from, to }) => from <= day && day <= to),
    ),
  );
}

export function freePeriodsOf(stay: DayPeriod, busyDays: ReadonlySet<string>): DayPeriod[] {
  return periodsOf(eachDayOf(stay.from, stay.to).filter((day) => !busyDays.has(day)));
}

/** Package, agreement and articles of the price list, with their days. */
function termsOf(spot: ReservationSpotDraft, lines: readonly ReservationDetailLine[]): string {
  const { line, priceListId, agreementPartnerId, hasVoucher, additionalQuantities } = spot;
  const articles = lines[line].additionals.flatMap((additional, index) =>
    additional.priceListId === null
      ? []
      : [[additional.priceListId, additional.dates, additionalQuantities[index]]],
  );
  return comparableJson({ priceListId, agreementPartnerId, hasVoucher, articles });
}
