import { comparableJson, trimmedText } from '../../components/shared/forms/text-comparison';
import { Reservation } from '../../entities/bookings/reservation';
import { ReservationCustomerInput } from '../../entities/bookings/reservation-customer-input';
import { ReservationDetailCustomer } from '../../entities/bookings/reservation-detail-customer';
import { ReservationDetailDraft } from '../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../entities/bookings/reservation-detail-line';
import { ReservationGuest } from '../../entities/bookings/reservation-guest';
import { ReservationSpotDraft } from '../../entities/bookings/reservation-spot-draft';
import { ReservationSpotInput } from '../../entities/bookings/reservation-spot-input';
import { SaveReservationRequest } from '../../entities/bookings/save-reservation-request';
import { onlyFieldsOf } from '../../services/api/only-fields-of';
import { PhonePrefixBehaviour } from '../i18n/phone-prefix.behaviour';

/**
 * The whole booking as read, with the changes of the form; `lines` are those the spots of the form
 * refer to. Check-in, check-out, Pagato, payment
 * method, marketing consent and Giornaliero are not in this request; services and tables are left
 * out, which for the backend means unchanged.
 */
export function saveRequestOf(
  reservation: Reservation,
  lines: readonly ReservationDetailLine[],
  draft: ReservationDetailDraft,
  phonePrefix: PhonePrefixBehaviour,
): SaveReservationRequest {
  const spots = draft.spots
    .filter(({ isRemoved }) => !isRemoved)
    .map((spot) => spotInputOf(lines[spot.line], spot));
  const days = spots
    .flatMap(({ from, to }) => [from, to])
    .filter((day): day is string => day !== null)
    .sort();
  const amounts = reservation.amounts;
  return {
    customer: customerInputOf(reservation.customer, draft, phonePrefix),
    from: days.at(0) ?? reservation.from,
    to: days.at(-1) ?? reservation.to,
    dayPart: draft.dayPart,
    seasonal: draft.seasonal,
    spots,
    discountCode: amounts?.discountCode ?? null,
    manualDiscount: amounts?.manualDiscount ?? null,
    surcharge: amounts?.surcharge ?? null,
    priceOverride: draft.priceOverride,
    note: trimmedText(draft.note),
    customerTags: [...draft.customerTags],
    guests: draft.guests.map((guest) => onlyFieldsOf(ReservationGuest, guest)),
    confirmBlacklisted: false,
    confirmCapacity: false,
  };
}

/** The details of the contact in the form are the ones read. */
export function isSameContact(
  customer: ReservationDetailCustomer | null,
  draft: ReservationDetailDraft,
  phonePrefix: PhonePrefixBehaviour,
): boolean {
  return (
    customer !== null &&
    comparableJson(contactOf(draft, phonePrefix)) ===
      comparableJson(contactOf(customer, phonePrefix))
  );
}

/** The price list of the agreement as read: it stays only with the same partner. */
export function agreementPriceListOf(
  line: ReservationDetailLine,
  agreementPartnerId: string | null,
): string | null {
  return (agreementPartnerId || null) === line.agreementPartnerId
    ? line.agreementPriceListId
    : null;
}

/** The same contact by its id while its details are the ones read; otherwise found or made from them. */
function customerInputOf(
  customer: ReservationDetailCustomer | null,
  draft: ReservationDetailDraft,
  phonePrefix: PhonePrefixBehaviour,
): ReservationCustomerInput {
  return {
    customerId:
      customer && !draft.isGeneric && isSameContact(customer, draft, phonePrefix)
        ? customer.id
        : null,
    ...contactOf(draft, phonePrefix),
    isGeneric: draft.isGeneric,
  };
}

/** As the backend takes a contact: no empty texts, the prefix only with a number. */
function contactOf(
  {
    fullName,
    email,
    phoneCountryCode,
    phone,
  }: Pick<ReservationDetailDraft, 'fullName' | 'email' | 'phoneCountryCode' | 'phone'>,
  phonePrefix: PhonePrefixBehaviour,
) {
  return {
    fullName: trimmedText(fullName),
    email: trimmedText(email),
    phoneCountryCode: phonePrefix.prefixFor(phone, phoneCountryCode),
    phone: trimmedText(phone),
  };
}

/**
 * A spot as the backend saves it: the package only without the agreement's price list, which (with
 * the voucher) stays only with the same partner; manual price, seats and additionals as read.
 */
function spotInputOf(
  line: ReservationDetailLine,
  spot: ReservationSpotDraft,
): ReservationSpotInput {
  const agreementPartnerId = spot.agreementPartnerId || null;
  const isSamePartner = agreementPartnerId === line.agreementPartnerId;
  const agreementPriceListId = agreementPriceListOf(line, agreementPartnerId);
  return {
    spotId: line.spotId,
    from: spot.from,
    to: spot.to,
    priceListId: agreementPriceListId ? null : spot.priceListId,
    agreementPartnerId,
    agreementPriceListId,
    voucherPriceListId: isSamePartner && spot.hasVoucher ? line.voucherPriceListId : null,
    manualPrice: line.manualPrice,
    seats: line.isArea ? line.seats : null,
    additionals: line.additionals
      .map((additional, index) => ({
        priceListId: additional.priceListId,
        quantity: spot.additionalQuantities[index] ?? additional.quantity,
        dates: [...additional.dates],
      }))
      .filter(({ priceListId }) => priceListId !== null),
  };
}
