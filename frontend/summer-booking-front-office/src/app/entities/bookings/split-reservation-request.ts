import { SplitMode } from '../enums/split-mode';

/** The part of a spot; `paid` for every spot or for none, then in proportion to the totals. */
export class SplitShare {
  spotId: string | null = null;
  total: number | null = null;
  paid: number | null = null;
}

export class SplitReservationRequest {
  mode: SplitMode = SplitMode.Proportional;
  /** Every spot of the booking, once, only with `SplitMode.Manual`. */
  shares: SplitShare[] | null = null;
}
