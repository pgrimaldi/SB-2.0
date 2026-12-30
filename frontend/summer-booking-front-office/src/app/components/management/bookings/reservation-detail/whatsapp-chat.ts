import { DEFAULT_PHONE_COUNTRY } from '../../../../behaviours/i18n/phone-prefix.behaviour';
import { ReservationDetailCustomer } from '../../../../entities/bookings/reservation-detail-customer';
import { PhonePrefix } from '../../../../entities/enums/phone-prefix';

const BOLD_MARK = '**';
const WHATSAPP_BOLD_MARK = '*';
const WHATSAPP_URL = 'https://wa.me/';
/** A phone kept with its own prefix, as some of those of the old management system. */
const INTERNATIONAL_PHONE = /^(\+|00)/;
const NOT_DIGITS = /\D/g;
/** Digits of a number with its prefix, the longest by E.164: the others are not phones. */
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

/**
 * The chat of the customer with the text ready to send, `**…**` in bold; `null` without a phone that
 * can be one.
 */
export function whatsappChatOf(
  customer: ReservationDetailCustomer | null,
  text: string,
): string | null {
  const customerPhone = customer?.phone?.trim() ?? '';
  const number = INTERNATIONAL_PHONE.test(customerPhone)
    ? customerPhone.replace(/^00/, '')
    : `${customer?.phoneCountryCode ?? PhonePrefix[DEFAULT_PHONE_COUNTRY]}${customerPhone}`;
  const digits = number.replace(NOT_DIGITS, '');
  if (digits.length < MIN_PHONE_DIGITS || digits.length > MAX_PHONE_DIGITS) {
    return null;
  }
  return `${WHATSAPP_URL}${digits}?text=${encodeURIComponent(text.replaceAll(BOLD_MARK, WHATSAPP_BOLD_MARK))}`;
}
