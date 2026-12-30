import { comparableJson } from '../../components/shared/forms/text-comparison';
import { Reservation } from '../../entities/bookings/reservation';
import { ReservationAdditionalInput } from '../../entities/bookings/reservation-additional-input';
import { ReservationDetailAdditional } from '../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailDraft } from '../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../entities/bookings/reservation-detail-service';
import { ReservationSpotDraft } from '../../entities/bookings/reservation-spot-draft';
import { SpotPeriod } from '../../entities/bookings/spot-period';
import { DayPart } from '../../entities/enums/day-part';
import { MarketingConsent } from '../../entities/enums/marketing-consent';
import { ReservationServiceKind } from '../../entities/enums/reservation-service-kind';

/** The empty choice of the agreements: the spot has none. */
export const NO_AGREEMENT = '';

/** A booking not saved yet, for the customer of `source`, in the days of `spot`: it may be still to choose. */
export function newReservationOf(
  source: Reservation | null,
  spot: Partial<ReservationDetailLine>,
): Reservation {
  const line = { ...new ReservationDetailLine(), ...spot };
  return {
    ...new Reservation(),
    from: line.from,
    to: line.to,
    customer: source?.customer ?? null,
    amounts: { ...new ReservationDetailAmounts(), total: 0, deposit: 0, balanceDue: 0 },
    lines: [line],
  };
}

/** The form of the page of a booking, as the booking was read. */
export function draftOf(reservation: Reservation): ReservationDetailDraft {
  const customer = reservation.customer;
  const amounts = reservation.amounts;
  return {
    hasMarketingConsent: customer?.marketingConsent === MarketingConsent.Granted,
    isGeneric: customer === null,
    fullName: customer?.fullName ?? null,
    phoneCountryCode: customer?.phoneCountryCode ?? null,
    phone: customer?.phone ?? null,
    email: customer?.email ?? null,
    guests: reservation.guests.map((guest) => ({ ...guest })),
    isDaily: false,
    seasonal: reservation.isSeasonal === true,
    dayPart: reservation.lines.at(0)?.dayPart ?? DayPart.FullDay,
    spots: reservation.lines.map(spotDraftOf),
    services: bookedServicesOf(reservation),
    customerTags: [...reservation.customerTags],
    priceOverride: amounts?.priceOverride ?? null,
    note: reservation.note,
  };
}

/** The services of the form. */
export function bookedServicesOf({ services }: Reservation): ReservationDetailService[] {
  return services.filter(isFormService);
}

/**
 * Not an automatic price, which the backend makes from the services, nor a service already paid with
 * the prepaid card, which Salva leaves as it is.
 */
export function isFormService({ kind, isPaidWithCard }: ReservationDetailService): boolean {
  return kind !== ReservationServiceKind.AutomaticPrice && !isPaidWithCard;
}

/** On top of the price of the booking, as its extras: no discount touches them. */
export function cardServicesOf({
  services,
}: Pick<Reservation, 'services'>): ReservationDetailService[] {
  return services.filter(({ isPaidWithCard }) => isPaidWithCard);
}

/**
 * The backend rewrites all the services with those it receives. One without its id, or an hourly one
 * without its duration, cannot be sent back and would be lost. One no longer in the settings arrives as
 * an automatic price, so also a real automatic price keeps the services as they are.
 */
export function canSendServices({ services }: Reservation): boolean {
  return services.every(
    ({ serviceId, kind, timeSlotId, isPaidWithCard }) =>
      isPaidWithCard ||
      (serviceId !== null &&
        kind !== ReservationServiceKind.AutomaticPrice &&
        (kind !== ReservationServiceKind.Hourly || timeSlotId !== null)),
  );
}

/** A service of the form that is still as in the booking. */
export function isServiceAsRead(
  service: ReservationDetailService,
  booked: readonly ReservationDetailService[],
): boolean {
  return (
    service.id !== null &&
    booked.some(
      (other) => other.id === service.id && comparableJson(other) === comparableJson(service),
    )
  );
}

/** Those of a price list: the others stay as they are in the booking. */
function additionalInputsOf(
  additionals: readonly ReservationDetailAdditional[],
): ReservationAdditionalInput[] {
  return additionals
    .filter(({ priceListId }) => priceListId !== null)
    .map(({ priceListId, quantity, dates }) => ({ priceListId, quantity, dates: [...dates] }));
}

/** A spot of the form as its line, which is at `index` among those of the page. */
export function spotDraftOf(line: ReservationDetailLine, index: number): ReservationSpotDraft {
  return {
    line: index,
    spotId: line.spotId,
    from: line.from,
    to: line.to,
    priceListId: line.priceListId,
    agreementPartnerId: line.agreementPartnerId ?? NO_AGREEMENT,
    agreementPriceListId: line.agreementPriceListId,
    hasVoucher: line.voucherPriceListId !== null || line.voucherAdditionals.length > 0,
    voucherPriceListId: line.voucherPriceListId,
    additionals: additionalInputsOf(line.additionals),
    voucherAdditionals: additionalInputsOf(line.voucherAdditionals),
    isRemoved: false,
  };
}

/**
 * `line`, of a spot of the form, booked in a period. The articles out of the price list, which the
 * backend keeps once, go only in the first period (`isFirst`). A price by hand is lost, as for every
 * spot that changes its days.
 */
export function periodLineOf(
  line: ReservationDetailLine,
  { from, to, spot }: SpotPeriod,
  isFirst: boolean,
): ReservationDetailLine {
  return {
    ...line,
    ...spot,
    id: null,
    from,
    to,
    manualPrice: null,
    additionals: line.additionals.filter(({ priceListId }) => priceListId !== null || isFirst),
  };
}

/** The articles of a spot in a period: those bought for some days only with the days it has. */
export function periodAdditionalsOf(
  additionals: readonly ReservationAdditionalInput[],
  { from, to }: Pick<SpotPeriod, 'from' | 'to'>,
): ReservationAdditionalInput[] {
  return additionals.flatMap((additional) => {
    const dates = additional.dates.filter((date) => from <= date && date <= to);
    return additional.dates.length && !dates.length ? [] : { ...additional, dates };
  });
}

/** What a spot of the form costs besides its days: package, agreement, voucher and articles. */
export function spotTermsOf(spot: ReservationSpotDraft): string {
  const { priceListId, agreementPartnerId, agreementPriceListId, voucherPriceListId } = spot;
  const { additionals, voucherAdditionals } = spot;
  return comparableJson({
    priceListId,
    agreementPartnerId,
    agreementPriceListId,
    voucherPriceListId,
    additionals,
    voucherAdditionals,
  });
}
