import { DayPart } from '../enums/day-part';
import { ReleaseKind } from '../enums/release-kind';
import { ResaleOfferState } from '../enums/resale-offer-state';

export class ReleasedDay {
  offerId: string | null = null;
  date: string | null = null;
  dayPart: DayPart | null = null;
  kind: ReleaseKind | null = null;
  state: ResaleOfferState | null = null;
  excludesFromPrice: boolean | null = null;
  takenByReservationId: string | null = null;
}
