import { DayPart } from '../enums/day-part';
import { ReservationAdjustment } from './reservation-adjustment';
import { ReservationCustomerInput } from './reservation-customer-input';
import { ReservationGuest } from './reservation-guest';
import { ReservationServiceInput } from './reservation-service-input';
import { ReservationSpotInput } from './reservation-spot-input';

export const CUSTOMER_NAME_MAX_LENGTH = 200;
export const NOTE_MAX_LENGTH = 4000;
export const MAX_RESERVATION_PRICE = 1_000_000;
export const MAX_GUESTS = 50;
/** From the first day of its spots to the last, both counted. */
export const MAX_RESERVATION_DAYS = 366;
/** Also the periods of one spot count, each as a spot. */
export const MAX_RESERVATION_SPOTS = 50;
export const GUEST_NAME_MAX_LENGTH = 160;
export const MIN_ADDITIONAL_QUANTITY = 1;
export const MAX_ADDITIONAL_QUANTITY = 100;
/** The seats of an area booked together. */
export const MIN_SEATS = 1;
export const MAX_SEATS = 500;
export const MAX_RESERVATION_SERVICES = 200;
export const MAX_SERVICE_QUANTITY = 500;

export class SaveReservationRequest {
  customer: ReservationCustomerInput | null = null;
  from: string | null = null;
  to: string | null = null;
  dayPart: DayPart | null = null;
  seasonal = false;
  spots: ReservationSpotInput[] = [];
  discountCode: string | null = null;
  manualDiscount: ReservationAdjustment | null = null;
  surcharge: ReservationAdjustment | null = null;
  priceOverride: number | null = null;
  note: string | null = null;
  customerTags: string[] = [];
  guests: ReservationGuest[] = [];
  /** All of them, or `null` when none changes: the backend rewrites those it receives. */
  services: ReservationServiceInput[] | null = null;
  confirmBlacklisted = false;
  confirmCapacity = false;
}
