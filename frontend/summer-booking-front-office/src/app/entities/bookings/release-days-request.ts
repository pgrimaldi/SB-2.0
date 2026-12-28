import { ReleaseKind } from '../enums/release-kind';

/** The whole days of a spot (`lineId`, a line of the booking) that go back on sale. */
export class ReleaseDaysRequest {
  kind: ReleaseKind | null = null;
  lineId: string | null = null;
  dates: string[] = [];
  /** The days are taken off the bill and the booking is priced again with today's price list. */
  recalculatePrice = false;
}
