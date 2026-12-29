import { comparableJson, trimmedText } from '../../components/shared/forms/text-comparison';
import { Reservation } from '../../entities/bookings/reservation';
import { ReservationCustomerInput } from '../../entities/bookings/reservation-customer-input';
import { ReservationDetailCustomer } from '../../entities/bookings/reservation-detail-customer';
import { ReservationDetailDraft } from '../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../entities/bookings/reservation-detail-service';
import { ReservationGuest } from '../../entities/bookings/reservation-guest';
import { ReservationServiceInput } from '../../entities/bookings/reservation-service-input';
import { ReservationSpotDraft } from '../../entities/bookings/reservation-spot-draft';
import { ReservationSpotInput } from '../../entities/bookings/reservation-spot-input';
import { SaveReservationRequest } from '../../entities/bookings/save-reservation-request';
import { onlyFieldsOf } from '../../services/api/only-fields-of';
import { PhonePrefixBehaviour } from '../i18n/phone-prefix.behaviour';
import { bookedServicesOf, canSendServices, isServiceAsRead } from './reservation-draft';

/**
 * The whole booking as read, with the changes of the form; `lines` are those the spots of the form
 * refer to. Check-in, check-out, Pagato, payment method, marketing consent and Giornaliero are not in
 * this request; the tables are left out, which for the backend means unchanged.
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
  const services = serviceInputsOf(reservation, draft, spots);
  const days = [
    ...(spots.length ? spots : [reservation]).flatMap(({ from, to }) => [from, to]),
    ...(services ?? []).map(({ date }) => date),
  ]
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
    services,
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

/**
 * None while they are the ones read, except in a booking of services alone, which the backend refuses
 * without them. A service that does not change keeps what it costs.
 */
function serviceInputsOf(
  reservation: Reservation,
  { services }: ReservationDetailDraft,
  spots: readonly ReservationSpotInput[],
): ReservationServiceInput[] | null {
  const booked = bookedServicesOf(reservation);
  const isUnchanged = comparableJson(services) === comparableJson(booked);
  return !canSendServices(reservation) || (isUnchanged && (spots.length || !services.length))
    ? null
    : services.map((service) => serviceInputOf(service, booked, spots));
}

function serviceInputOf(
  service: ReservationDetailService,
  booked: readonly ReservationDetailService[],
  spots: readonly ReservationSpotInput[],
): ReservationServiceInput {
  const { id, serviceId, quantity, variant, date, timeSlotId, spotId } = service;
  return {
    serviceId,
    quantity,
    variant,
    date,
    timeSlotId,
    startTime: timeSlotId && service.slotStart,
    manualPrice: isServiceAsRead(service, booked) ? service.amount : null,
    spotId: spots.some((spot) => spot.spotId === spotId) ? spotId : null,
    lineId: id,
  };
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
