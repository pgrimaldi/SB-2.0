import { DayPart } from '../enums/day-part';
import { ReleaseKind } from '../enums/release-kind';
import { ResaleOfferState } from '../enums/resale-offer-state';

/** A day given up by its booking (absence or sharing): the spot is free that day. */
export class MapReleased {
  spotId: string | null = null;
  offerId: string | null = null;
  dayPart: DayPart | null = null;
  kind: ReleaseKind | null = null;
  state: ResaleOfferState | null = null;
  reservationId: string | null = null;
  bookingNumber: string | null = null;
}
