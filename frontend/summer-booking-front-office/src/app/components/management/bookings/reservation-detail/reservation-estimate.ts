import { cardServicesOf } from '../../../../behaviours/bookings/reservation-draft';
import { Quote } from '../../../../entities/bookings/quote';
import { QuoteLine } from '../../../../entities/bookings/quote-line';
import { QuoteRequest } from '../../../../entities/bookings/quote-request';
import { QuoteServiceRequest } from '../../../../entities/bookings/quote-service-request';
import { QuoteSpotRequest } from '../../../../entities/bookings/quote-spot-request';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationAdditionalInput } from '../../../../entities/bookings/reservation-additional-input';
import { ReservationAdjustment } from '../../../../entities/bookings/reservation-adjustment';
import { ReservationDetailAdditional } from '../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../entities/bookings/reservation-detail-service';
import { ReservationSpotInput } from '../../../../entities/bookings/reservation-spot-input';
import { ReservationServiceInput } from '../../../../entities/bookings/reservation-service-input';
import { SaveReservationRequest } from '../../../../entities/bookings/save-reservation-request';
import { AdjustmentType } from '../../../../entities/enums/adjustment-type';
import { DayPart } from '../../../../entities/enums/day-part';
import { QuoteLineKind } from '../../../../entities/enums/quote-line-kind';
import { ReservationServiceKind } from '../../../../entities/enums/reservation-service-kind';
import { onlyFieldsOf } from '../../../../services/api/only-fields-of';
import { comparableJson } from '../../../shared/forms/text-comparison';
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
  /** The services of the form, in the order of `after.services`. */
  services: readonly ReservationDetailService[];
  isSpotRemoved: boolean;
  areServicesChanged: boolean;
  /**
   * The spots whose price changes with the form: those that change and, with another part of the day
   * or Stagionale, all of them.
   */
  repriced: readonly boolean[];
  /**
   * The spots asked with their package: those of `repriced` or, when no spot changes and the services
   * do, all of them, to see whether they still cost what they did.
   */
  asked: readonly boolean[];
  /**
   * As Salva asks them: one quote for each stretch of days, the first with the discount code and the
   * services, then one for each spot of `stay`. None when nothing is to price again, or when a spot
   * still misses its days or its package.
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

/**
 * `lines` and `services`: those of `after.spots` and `after.services`, in their order, of the booking or
 * added by the form.
 */
export function priceChangeOf(
  reservation: Reservation,
  before: SaveReservationRequest,
  after: SaveReservationRequest,
  lines: readonly ReservationDetailLine[] = reservation.lines,
  services: readonly ReservationDetailService[] = [],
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
  const areServicesChanged = comparableJson(before.services) !== comparableJson(after.services);
  const isAsked = ({ spot, isRepriced }: { spot: ReservationSpotInput; isRepriced: boolean }) =>
    isRepriced || (areServicesChanged && !isAnyRepriced && hasPackage(spot));
  const isUncertain =
    (isAnyRepriced ||
      isSpotRemoved ||
      areServicesChanged ||
      (before.priceOverride !== null && after.priceOverride === null)) &&
    spots.some(({ spot, isRepriced }) => !isRepriced && hasPackage(spot));
  const requests = new Map<string, QuoteRequest>();
  let stay: readonly PackageSpot[] = [];
  let repeatedPackages: readonly string[] = [];
  if (
    (isAnyRepriced || areServicesChanged || (isSpotRemoved && !isUncertain)) &&
    spots.every(({ spot, isRepriced }) => isPriceable(spot, isRepriced))
  ) {
    const byDay = [...spots].sort((one, other) =>
      (one.spot.from ?? '').localeCompare(other.spot.from ?? ''),
    );
    const requestOf = (from: string | null, to: string | null): QuoteRequest => ({
      ...new QuoteRequest(),
      from,
      to,
      dayPart: after.dayPart,
      seasonal: after.seasonal,
      discountCode: requests.size ? null : after.discountCode,
      services:
        areServicesChanged && !requests.size ? (after.services ?? []).map(quotedServiceOf) : [],
    });
    for (const asked of byDay) {
      const { spot, line } = asked;
      const days = `${spot.from} ${spot.to}`;
      const request = requests.get(days) ?? requestOf(spot.from, spot.to);
      request.spots.push(isAsked(asked) ? quotedSpotOf(spot, line) : pricedSpotOf(line));
      requests.set(days, request);
    }
    if (!spots.length && areServicesChanged) {
      requests.set('', requestOf(after.from, after.to));
    }
    const priced = byDay.filter(isAsked);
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
    services,
    isSpotRemoved,
    areServicesChanged,
    repriced: spots.map(({ isRepriced }) => isRepriced),
    asked: spots.map(isAsked),
    requests: [...requests.values(), ...stayRequests],
    stay: stay.map(({ index }) => index),
    repeatedPackages,
    isUncertain,
  };
}

/**
 * Whether Salva leaves the total that `answers` give: a spot that does not change keeps its price also
 * when today's price list gives the same.
 */
export function isTotalKnown(priceChange: PriceChange, answers: readonly Quote[] | null): boolean {
  const { after, lines, repriced, asked, requests, isUncertain } = priceChange;
  if (!isUncertain || !answers) {
    return !isUncertain;
  }
  const quotes = stretchQuotesOf(priceChange, answers);
  return after.spots.every((spot, index) => {
    if (repriced[index] || !hasPackage(spot)) {
      return true;
    }
    const { amount, additionals } = lines[index];
    const listed = additionals.filter(({ priceListId }) => priceListId !== null);
    return (
      asked[index] &&
      cents(sumOf(quotedLinesOf(spot, requests, quotes) ?? [])) ===
        cents((amount ?? 0) + sumOf(listed))
    );
  });
}

/**
 * The booking as Salva would leave it, for the summary: days, packages, agreements, additionals and
 * services of the form, with the prices of `answers`, those to `requests`; `null` where a price is not
 * known. `names`: those of the packages and of the additionals, by their id.
 */
export function estimatedReservationOf(
  reservation: Reservation,
  priceChange: PriceChange,
  answers: readonly Quote[] | null,
  names: ReadonlyMap<string, string>,
  isKnown = isTotalKnown(priceChange, answers),
): Reservation {
  const { before, after, repriced, requests, isSpotRemoved, areServicesChanged } = priceChange;
  const { amounts } = reservation;
  const isPriceChanged = isSpotRemoved || repriced.includes(true) || areServicesChanged;
  if (!isPriceChanged && after.priceOverride === before.priceOverride) {
    return reservation;
  }
  const quotes = answers && isKnown ? stretchQuotesOf(priceChange, answers) : null;
  const lines = priceChange.lines.map((line, index) =>
    repriced[index] ? estimatedLineOf(line, after.spots[index], requests, quotes, names) : line,
  );
  const total =
    after.priceOverride ?? (isKnown ? computedTotalOf(reservation, priceChange, quotes) : null);
  const isStillToFill = reservation.id === null && total === null && !requests.length;
  const aside = sumOf([...reservation.extras, ...cardServicesOf(reservation)]);
  const fullTotal = total === null ? null : cents(total + aside) / 100;
  return {
    ...reservation,
    from: after.from === before.from ? reservation.from : after.from,
    to: after.to === before.to ? reservation.to : after.to,
    lines,
    services: estimatedServicesOf(reservation, priceChange, answers?.at(0) ?? null),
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

/** Of the property, of the hotel or of its voucher. */
function hasPackage(spot: ReservationSpotInput): boolean {
  const { priceListId, agreementPriceListId, voucherPriceListId } = spot;
  return priceListId !== null || agreementPriceListId !== null || voucherPriceListId !== null;
}

function isPriceable(spot: ReservationSpotInput, isRepriced: boolean): boolean {
  return (
    spot.spotId !== null &&
    spot.from !== null &&
    spot.to !== null &&
    spot.from <= spot.to &&
    (!isRepriced || hasPackage(spot))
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
    voucherAdditionals: spot.voucherAdditionals,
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

function quotedServiceOf(service: ReservationServiceInput): QuoteServiceRequest {
  return onlyFieldsOf(QuoteServiceRequest, service);
}

/** The lines of the quote for a spot. */
function quotedLinesOf(
  spot: ReservationSpotInput,
  requests: readonly QuoteRequest[],
  quotes: readonly Quote[] | null,
): QuoteLine[] | null {
  const index = requests.findIndex(({ from, to }) => from === spot.from && to === spot.to);
  return quotes?.at(index)?.lines.filter(({ spotId }) => spotId === spot.spotId) ?? null;
}

function serviceLinesOf({ lines }: Quote, ofKind: QuoteLineKind): QuoteLine[] {
  return lines.filter(({ kind }) => kind === ofKind);
}

/**
 * Those of the form, then the automatic prices that the backend makes from them and those paid with the
 * prepaid card.
 */
function estimatedServicesOf(
  { services: read }: Reservation,
  { after, services, areServicesChanged }: PriceChange,
  quote: Quote | null,
): ReservationDetailService[] {
  if (!areServicesChanged) {
    return read;
  }
  const quoted = quote && serviceLinesOf(quote, QuoteLineKind.Service);
  return [
    ...services.map((service, index) => ({
      ...service,
      amount: after.services?.[index].manualPrice ?? quoted?.at(index)?.amount ?? null,
    })),
    ...(quote
      ? serviceLinesOf(quote, QuoteLineKind.AutomaticPrice).map(
          ({ refId, description, quantity, amount }): ReservationDetailService => ({
            ...new ReservationDetailService(),
            serviceId: refId,
            kind: ReservationServiceKind.AutomaticPrice,
            name: description,
            quantity,
            date: services.at(0)?.date ?? null,
            amount,
          }),
        )
      : read
          .filter(({ kind }) => kind === ReservationServiceKind.AutomaticPrice)
          .map((service) => ({ ...service, amount: null }))),
    ...cardServicesOf({ services: read }),
  ];
}

/** What the services that do not change cost more, or less, than in the quote. */
function keptServicesDeltaOf(services: readonly ReservationServiceInput[], quote: Quote): number {
  const quoted = serviceLinesOf(quote, QuoteLineKind.Service);
  return services.reduce(
    (sum, { manualPrice }, index) =>
      manualPrice === null ? sum : sum + manualPrice - (quoted.at(index)?.amount ?? 0),
    0,
  );
}

function estimatedLineOf(
  line: ReservationDetailLine,
  spot: ReservationSpotInput,
  requests: readonly QuoteRequest[],
  quotes: readonly Quote[] | null,
  names: ReadonlyMap<string, string>,
): ReservationDetailLine {
  const quoted = quotedLinesOf(spot, requests, quotes);
  const priceOf = (...kinds: QuoteLineKind[]) =>
    quoted && sumOf(quoted.filter(({ kind }) => kind !== null && kinds.includes(kind)));
  const additionalsOf = (
    inputs: readonly ReservationAdditionalInput[],
    read: readonly ReservationDetailAdditional[],
    ofKind: QuoteLineKind,
  ) =>
    inputs.map((input): ReservationDetailAdditional => ({
      ...input,
      name:
        read.find(({ priceListId }) => priceListId === input.priceListId)?.name ??
        names.get(input.priceListId ?? '') ??
        null,
      amount:
        quoted?.find(({ kind, refId }) => kind === ofKind && refId === input.priceListId)?.amount ??
        null,
    }));
  const packageId = spot.priceListId ?? spot.agreementPriceListId;
  const isSamePackage = packageId === (line.priceListId ?? line.agreementPriceListId);
  const isSameVoucher = spot.voucherPriceListId === line.voucherPriceListId;
  const amount = priceOf(
    QuoteLineKind.Package,
    QuoteLineKind.Voucher,
    QuoteLineKind.VoucherAdditional,
  );
  return {
    ...line,
    from: spot.from,
    to: spot.to,
    packageName: isSamePackage ? line.packageName : (names.get(packageId ?? '') ?? null),
    amount,
    agreementPartnerId: spot.agreementPartnerId,
    agreementPriceListId: spot.agreementPriceListId,
    priceListId: spot.priceListId,
    voucherPriceListId: spot.voucherPriceListId,
    voucherName: isSameVoucher
      ? line.voucherName
      : (names.get(spot.voucherPriceListId ?? '') ?? null),
    voucherAmount: amount === null ? null : (priceOf(QuoteLineKind.Package) ?? 0) - amount,
    additionals: [
      ...additionalsOf(spot.additionals, line.additionals, QuoteLineKind.Additional),
      ...line.additionals.filter(({ priceListId }) => priceListId === null),
    ],
    voucherAdditionals: additionalsOf(
      spot.voucherAdditionals,
      line.voucherAdditionals,
      QuoteLineKind.VoucherAdditional,
    ),
  };
}

/**
 * The total as the backend makes it: code and manual discount both on the subtotal, then the
 * surcharge. The services that do not change and the additionals out of the price list are not in the
 * quotes.
 */
function computedTotalOf(
  { amounts, services }: Reservation,
  { after, lines, repriced, asked, isSpotRemoved, areServicesChanged }: PriceChange,
  quotes: readonly Quote[] | null,
): number | null {
  const { manualDiscount, surcharge } = after;
  let subtotal = amounts?.subtotal ?? 0;
  let codeDiscount = amounts?.codeDiscount ?? 0;
  if (isSpotRemoved || repriced.includes(true) || areServicesChanged) {
    if (!quotes?.length) {
      return null;
    }
    const unlisted = lines.flatMap(({ additionals }, index) =>
      asked[index] ? additionals.filter(({ priceListId }) => priceListId === null) : [],
    );
    subtotal =
      quotes.reduce((sum, quote) => sum + (quote.subtotal ?? 0), 0) +
      (areServicesChanged
        ? keptServicesDeltaOf(after.services ?? [], quotes[0])
        : sumOf(services.filter(({ isPaidWithCard }) => !isPaidWithCard))) +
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
