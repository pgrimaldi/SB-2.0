import { Quote } from '../../../../entities/bookings/quote';
import { QuoteLine } from '../../../../entities/bookings/quote-line';
import { QuoteRequest } from '../../../../entities/bookings/quote-request';
import { QuoteSpotRequest } from '../../../../entities/bookings/quote-spot-request';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationAdjustment } from '../../../../entities/bookings/reservation-adjustment';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ReservationSpotInput } from '../../../../entities/bookings/reservation-spot-input';
import { SaveReservationRequest } from '../../../../entities/bookings/save-reservation-request';
import { AdjustmentType } from '../../../../entities/enums/adjustment-type';
import { DayPart } from '../../../../entities/enums/day-part';
import { QuoteLineKind } from '../../../../entities/enums/quote-line-kind';
import { comparableJson } from '../../../shared/forms/text-comparison';
import { SelectOption } from '../../../shared/ui/selects/select/select';
import { daysOf } from './reservation-formats';
import { cents } from './reservation-split-popup/split-parts';

export enum EstimateState {
  Pending = 'pending',
  Ready = 'ready',
  Unavailable = 'unavailable',
}

/** What the form changes of the price of a booking, before Salva. */
export interface PriceChange {
  /** What Salva would send without the changes of the form, and with them. */
  before: SaveReservationRequest;
  after: SaveReservationRequest;
  /** The spots left, in the order of `after.spots`. */
  lines: readonly ReservationDetailLine[];
  isSpotRemoved: boolean;
  /**
   * The spots whose price changes with the form: those that change and, with another part of the day
   * or Stagionale, all of them.
   */
  repriced: readonly boolean[];
  /**
   * As Salva asks them: one quote for each stretch of days, the first with the discount code, then
   * one for each spot of `stay`. None when no spot is to price again, or when one of them still
   * misses its days or its package.
   */
  requests: readonly QuoteRequest[];
  /**
   * The spots of a stay that moves from one to the next with the same package, by day. The package
   * costs its part of the whole stay, which can be less than its days on their own.
   */
  stay: readonly number[];
  /**
   * The packages of a spot booked again after some days. When they are cumulative the days count
   * together, and no quote tells their price.
   */
  repeatedPackages: readonly string[];
  /**
   * A spot that does not change has a package: Salva prices it again with the price list of today,
   * or leaves it as it is when its price was agreed in the old management system, and the booking
   * read does not tell which.
   */
  isUncertain: boolean;
}

/** A spot to price again with the price list of its package. */
interface PackageSpot {
  index: number;
  spot: ReservationSpotInput;
  priceListId: string;
}

/** `lines`: those of `after.spots`, in their order, of the booking or added by the form. */
export function priceChangeOf(
  reservation: Reservation,
  before: SaveReservationRequest,
  after: SaveReservationRequest,
  lines: readonly ReservationDetailLine[] = reservation.lines,
): PriceChange {
  const spotBefore = (line: ReservationDetailLine): ReservationSpotInput | undefined =>
    before.spots[reservation.lines.indexOf(line)];
  const isSpotRemoved = reservation.lines.some((line) => !lines.includes(line));
  const isAllRepriced =
    reservation.id === null ||
    before.dayPart !== after.dayPart ||
    before.seasonal !== after.seasonal;
  const spots = after.spots.map((spot, index) => ({
    spot,
    line: lines[index],
    isRepriced: isAllRepriced || comparableJson(spot) !== comparableJson(spotBefore(lines[index])),
  }));
  const isAnyRepriced = spots.some(({ isRepriced }) => isRepriced);
  const isUncertain =
    (isAnyRepriced ||
      isSpotRemoved ||
      (before.priceOverride !== null && after.priceOverride === null)) &&
    spots.some(
      ({ spot, isRepriced }) =>
        !isRepriced && (spot.priceListId !== null || spot.agreementPriceListId !== null),
    );
  const requests = new Map<string, QuoteRequest>();
  let stay: readonly PackageSpot[] = [];
  let repeatedPackages: readonly string[] = [];
  if (
    (isAnyRepriced || (isSpotRemoved && !isUncertain)) &&
    spots.every(({ spot, isRepriced }) => isPriceable(spot, isRepriced))
  ) {
    const byDay = [...spots].sort((one, other) =>
      (one.spot.from ?? '').localeCompare(other.spot.from ?? ''),
    );
    for (const { spot, line, isRepriced } of byDay) {
      const days = `${spot.from} ${spot.to}`;
      const request = requests.get(days) ?? {
        ...new QuoteRequest(),
        from: spot.from,
        to: spot.to,
        dayPart: after.dayPart,
        seasonal: after.seasonal,
        discountCode: requests.size ? null : after.discountCode,
      };
      request.spots.push(isRepriced ? quotedSpotOf(spot, line) : pricedSpotOf(line));
      requests.set(days, request);
    }
    const priced = byDay.filter(({ isRepriced }) => isRepriced);
    const packageSpots = priced.flatMap(({ spot, line }): PackageSpot[] =>
      spot.priceListId !== null &&
      spot.agreementPriceListId === null &&
      quotedSpotOf(spot, line).manualPrice === null &&
      !line.isArea
        ? [{ index: after.spots.indexOf(spot), spot, priceListId: spot.priceListId }]
        : [],
    );
    stay = packageSpots.length === priced.length && isOneStay(packageSpots) ? packageSpots : [];
    repeatedPackages =
      after.dayPart === DayPart.FullDay && !after.seasonal ? repeatedPackagesOf(packageSpots) : [];
  }
  const stayRequests = stay.map(({ spot: { spotId }, priceListId }): QuoteRequest => ({
    ...new QuoteRequest(),
    from: stay[0].spot.from,
    to: stay[stay.length - 1].spot.to,
    dayPart: after.dayPart,
    seasonal: after.seasonal,
    spots: [{ ...new QuoteSpotRequest(), spotId, priceListId }],
  }));
  return {
    before,
    after,
    lines,
    isSpotRemoved,
    repriced: spots.map(({ isRepriced }) => isRepriced),
    requests: [...requests.values(), ...stayRequests],
    stay: stay.map(({ index }) => index),
    repeatedPackages,
    isUncertain,
  };
}

/**
 * The booking as Salva would leave it, for the summary: days, packages, agreements and additionals of
 * the form, with the prices of `quotes`, the answers to `requests`; `null` where a price is not known.
 */
export function estimatedReservationOf(
  reservation: Reservation,
  priceChange: PriceChange,
  answers: readonly Quote[] | null,
  packageOptions: readonly SelectOption[],
): Reservation {
  const { before, after, repriced, requests, isSpotRemoved, isUncertain } = priceChange;
  const { amounts } = reservation;
  const isPriceChanged = isSpotRemoved || repriced.includes(true);
  if (!isPriceChanged && after.priceOverride === before.priceOverride) {
    return reservation;
  }
  const quotes = answers && stretchQuotesOf(priceChange, answers);
  const lines = priceChange.lines.map((line, index) =>
    repriced[index]
      ? estimatedLineOf(line, after.spots[index], requests, quotes, packageOptions)
      : line,
  );
  const total =
    after.priceOverride ?? (isUncertain ? null : computedTotalOf(reservation, priceChange, quotes));
  const isStillToFill = reservation.id === null && total === null && !requests.length;
  const extras = sumOf(reservation.extras);
  const fullTotal = total === null ? null : cents(total + extras) / 100;
  return {
    ...reservation,
    from: after.from === before.from ? reservation.from : after.from,
    to: after.to === before.to ? reservation.to : after.to,
    lines,
    amounts:
      !amounts || isStillToFill
        ? amounts
        : {
            ...amounts,
            total: fullTotal,
            balanceDue: fullTotal === null ? null : cents(fullTotal - (amounts.paid ?? 0)) / 100,
          },
  };
}

function isPriceable(spot: ReservationSpotInput, isRepriced: boolean): boolean {
  return (
    spot.spotId !== null &&
    spot.from !== null &&
    spot.to !== null &&
    spot.from <= spot.to &&
    (!isRepriced || spot.priceListId !== null || spot.agreementPriceListId !== null)
  );
}

/** One spot after the other, with no days between them. */
function isOneStay(spots: readonly PackageSpot[]): boolean {
  return (
    spots.length > 1 &&
    spots.every(
      ({ spot, priceListId }, index) =>
        priceListId === spots[0].priceListId &&
        (index === 0 || daysOf(spots[index - 1].spot.to, spot.from) === 2),
    )
  );
}

function repeatedPackagesOf(spots: readonly PackageSpot[]): string[] {
  const repeated = spots.filter(({ spot, priceListId }, index) =>
    spots
      .slice(0, index)
      .some(
        (other) =>
          other.spot.spotId === spot.spotId &&
          other.priceListId === priceListId &&
          (daysOf(other.spot.to, spot.from) ?? 0) > 2,
      ),
  );
  return [...new Set(repeated.map(({ priceListId }) => priceListId))];
}

/**
 * The quotes of the stretches of days, with the package of a stay at its part of the whole stay: to
 * the cent, and the rest of the rounding to the last spot.
 */
function stretchQuotesOf(
  { after, requests, stay }: PriceChange,
  answers: readonly Quote[],
): readonly Quote[] {
  const count = answers.length - stay.length;
  const spots = stay.map((index) => after.spots[index]);
  const days = spots.map(({ from, to }) => daysOf(from, to) ?? 0);
  const allDays = days.reduce((sum, value) => sum + value, 0);
  const weighted = days.map(
    (value, index) => value * cents(packageLineOf(answers[count + index])?.amount),
  );
  let left = Math.round(weighted.reduce((sum, value) => sum + value, 0) / allDays);
  const quotes = answers.slice(0, count);
  spots.forEach(({ spotId, from, to }, index) => {
    const part = index === spots.length - 1 ? left : Math.round(weighted[index] / allDays);
    left -= part;
    const stretch = requests.findIndex((request) => request.from === from && request.to === to);
    const quote = quotes[stretch];
    const line = packageLineOf(quote, spotId);
    quotes[stretch] = {
      ...quote,
      lines: quote.lines.map((other) => (other === line ? { ...line, amount: part / 100 } : other)),
      subtotal: (cents(quote.subtotal) - cents(line?.amount) + part) / 100,
    };
  });
  return quotes;
}

function packageLineOf({ lines }: Quote, ofSpot = lines.at(0)?.spotId): QuoteLine | undefined {
  return lines.find(({ kind, spotId }) => kind === QuoteLineKind.Package && spotId === ofSpot);
}

/** The days given away with "ricalcola prezzo" are not paid; a price by hand is lost with other days. */
function quotedSpotOf(spot: ReservationSpotInput, line: ReservationDetailLine): QuoteSpotRequest {
  const { from, to } = spot;
  return {
    spotId: spot.spotId,
    priceListId: spot.priceListId,
    agreementPriceListId: spot.agreementPriceListId,
    voucherPriceListId: spot.voucherPriceListId,
    absences: line.releasedDays.flatMap(({ date, excludesFromPrice }) =>
      excludesFromPrice && date && from && to && from <= date && date <= to ? date : [],
    ),
    manualPrice: from === line.from && to === line.to ? spot.manualPrice : null,
    additionals: spot.additionals,
  };
}

/** A spot that keeps its price still counts for the discount. */
function pricedSpotOf(line: ReservationDetailLine): QuoteSpotRequest {
  return {
    ...new QuoteSpotRequest(),
    spotId: line.spotId,
    manualPrice: cents((line.amount ?? 0) + sumOf(line.additionals)) / 100,
  };
}

function estimatedLineOf(
  line: ReservationDetailLine,
  spot: ReservationSpotInput,
  requests: readonly QuoteRequest[],
  quotes: readonly Quote[] | null,
  packageOptions: readonly SelectOption[],
): ReservationDetailLine {
  const index = requests.findIndex(({ from, to }) => from === spot.from && to === spot.to);
  const quoted = quotes?.at(index)?.lines.filter(({ spotId }) => spotId === spot.spotId) ?? null;
  const isSamePartner = spot.agreementPartnerId === line.agreementPartnerId;
  const isSamePackage =
    spot.priceListId === line.priceListId &&
    spot.agreementPriceListId === line.agreementPriceListId;
  return {
    ...line,
    from: spot.from,
    to: spot.to,
    packageName: isSamePackage
      ? line.packageName
      : (packageOptions.find(({ value }) => value === spot.priceListId)?.label ?? null),
    amount: quoted && sumOf(quoted.filter(({ kind }) => kind !== QuoteLineKind.Additional)),
    agreementPartnerId: spot.agreementPartnerId,
    agreementDiscount: isSamePartner ? line.agreementDiscount : null,
    additionals: line.additionals.map((additional) => {
      const { priceListId } = additional;
      return priceListId === null
        ? additional
        : {
            ...additional,
            quantity:
              spot.additionals.find((input) => input.priceListId === priceListId)?.quantity ??
              additional.quantity,
            amount:
              quoted?.find(
                ({ kind, refId }) => kind === QuoteLineKind.Additional && refId === priceListId,
              )?.amount ?? null,
          };
    }),
  };
}

/**
 * The total as the backend makes it: code and manual discount both on the subtotal, then the
 * surcharge. The services and the additionals out of the price list are not in the quotes.
 */
function computedTotalOf(
  { amounts, services }: Reservation,
  { after: { manualDiscount, surcharge }, lines, repriced, isSpotRemoved }: PriceChange,
  quotes: readonly Quote[] | null,
): number | null {
  let subtotal = amounts?.subtotal ?? 0;
  let codeDiscount = amounts?.codeDiscount ?? 0;
  if (isSpotRemoved || repriced.includes(true)) {
    if (!quotes?.length) {
      return null;
    }
    const unlisted = lines.flatMap(({ additionals }, index) =>
      repriced[index] ? additionals.filter(({ priceListId }) => priceListId === null) : [],
    );
    subtotal =
      quotes.reduce((sum, quote) => sum + (quote.subtotal ?? 0), 0) +
      sumOf(services) +
      sumOf(unlisted);
    codeDiscount = quotes[0].discountAmount ?? 0;
  }
  const discounted = subtotal - codeDiscount;
  const manualDiscountAmount = Math.min(
    adjustmentAmountOf(manualDiscount, subtotal),
    Math.max(0, discounted),
  );
  return Math.max(0, discounted - manualDiscountAmount + adjustmentAmountOf(surcharge, subtotal));
}

function adjustmentAmountOf(adjustment: ReservationAdjustment | null, subtotal: number): number {
  const value = adjustment?.value ?? 0;
  return adjustment?.type === AdjustmentType.Percentage
    ? Math.round(subtotal * value) / 100
    : value;
}

function sumOf(items: readonly { amount: number | null }[]): number {
  return items.reduce((sum, { amount }) => sum + (amount ?? 0), 0);
}
