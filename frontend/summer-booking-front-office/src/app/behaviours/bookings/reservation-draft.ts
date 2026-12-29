import { Reservation } from '../../entities/bookings/reservation';
import { ReservationDetailAmounts } from '../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailDraft } from '../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../entities/bookings/reservation-detail-line';
import { ReservationSpotDraft } from '../../entities/bookings/reservation-spot-draft';
import { RepeatBlock } from '../../entities/bookings/repeat-block';
import { DayPart } from '../../entities/enums/day-part';
import { MarketingConsent } from '../../entities/enums/marketing-consent';

/** The empty choice of the agreements: the spot has none. */
export const NO_AGREEMENT = '';

/** A booking not saved yet: one day, the whole of it, on a spot still to choose. */
export function newReservationOf(source: Reservation | null, day: string): Reservation {
  return {
    ...new Reservation(),
    from: day,
    to: day,
    customer: source?.customer ?? null,
    amounts: { ...new ReservationDetailAmounts(), total: 0, deposit: 0, balanceDue: 0 },
    lines: [{ ...new ReservationDetailLine(), from: day, to: day, dayPart: DayPart.FullDay }],
  };
}

/** The form of the page of a booking, as the booking was read. */
export function draftOf(reservation: Reservation): ReservationDetailDraft {
  const customer = reservation.customer;
  const amounts = reservation.amounts;
  const spotDays = new Set(reservation.lines.flatMap(({ from, to }) => [from, to]));
  return {
    hasMarketingConsent: customer?.marketingConsent === MarketingConsent.Granted,
    isGeneric: customer === null,
    fullName: customer?.fullName ?? null,
    phoneCountryCode: customer?.phoneCountryCode ?? null,
    phone: customer?.phone ?? null,
    email: customer?.email ?? null,
    guests: reservation.guests.map((guest) => ({ ...guest })),
    isDaily: !reservation.isSeasonal && spotDays.size === 1 && !spotDays.has(null),
    seasonal: reservation.isSeasonal === true,
    dayPart: reservation.lines.at(0)?.dayPart ?? null,
    spots: reservation.lines.map((line, index): ReservationSpotDraft => ({
      line: index,
      spotId: line.spotId,
      from: line.from,
      to: line.to,
      priceListId: line.priceListId,
      agreementPartnerId: line.agreementPartnerId ?? NO_AGREEMENT,
      hasVoucher: line.voucherPriceListId !== null,
      additionalQuantities: line.additionals.map(({ quantity }) => quantity),
      isRemoved: false,
    })),
    customerTags: [...reservation.customerTags],
    priceOverride: amounts?.priceOverride ?? null,
    isMarkedPaid: amounts?.isMarkedPaid === true,
    paymentMode: amounts?.prevalentPaymentMode ?? null,
    note: reservation.note,
  };
}

/**
 * The lines of a spot booked only in `periods`: in each one the articles bought for its days, with
 * the quantities of the form; those out of the price list, which the backend keeps once, in the
 * first. A price by hand is lost, as for every spot that changes its days.
 */
export function repeatedLinesOf(
  line: ReservationDetailLine,
  { additionalQuantities }: ReservationSpotDraft,
  periods: readonly Pick<RepeatBlock, 'from' | 'to'>[],
): ReservationDetailLine[] {
  return periods.map(({ from, to }, period) => ({
    ...line,
    id: null,
    from,
    to,
    manualPrice: null,
    additionals: line.additionals.flatMap((additional, index) => {
      if (additional.priceListId === null) {
        return period === 0 ? additional : [];
      }
      const dates = additional.dates.filter((date) => from <= date && date <= to);
      const quantity = additionalQuantities[index] ?? additional.quantity;
      return additional.dates.length && !dates.length ? [] : { ...additional, quantity, dates };
    }),
  }));
}
