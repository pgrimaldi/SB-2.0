import { DayPart } from '../enums/day-part';
import { ReservationGuest } from './reservation-guest';
import { ReservationSpotDraft } from './reservation-spot-draft';

export class ReservationDetailDraft {
  hasMarketingConsent = false;
  isGeneric = false;
  fullName: string | null = null;
  phoneCountryCode: string | null = null;
  phone: string | null = null;
  email: string | null = null;
  guests: ReservationGuest[] = [];
  /** Giornaliero of a new booking: a shortcut of the form, the backend has no such field. */
  isDaily = false;
  seasonal = false;
  dayPart: DayPart | null = null;
  spots: ReservationSpotDraft[] = [];
  customerTags: string[] = [];
  priceOverride: number | null = null;
  note: string | null = null;
}
