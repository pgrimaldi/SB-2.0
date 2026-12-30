import { ReservationDetailLine } from './reservation-detail-line';
import { ReservationSpotDraft } from './reservation-spot-draft';

/** Some days of a spot to put in the form of the page of a booking. */
export interface SpotPeriod {
  from: string;
  to: string;
  /** The spot of the form from which it takes package, agreement and articles. */
  source: ReservationSpotDraft;
  /** The spot booked in those days, when it is not the one of `source`. */
  spot?: Partial<ReservationDetailLine>;
}
