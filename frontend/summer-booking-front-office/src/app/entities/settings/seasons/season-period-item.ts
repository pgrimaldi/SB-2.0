import { SeasonPeriodInterval } from './season-period-interval';

export const MAX_SEASON_PERIOD_NAME_LENGTH = 80;
export const MAX_SEASON_PERIOD_RANGES = 20;

export class SeasonPeriodItem {
  key: number | null = null;
  name: string | null = null;
  ranges: SeasonPeriodInterval[] = [];
  /** Next season only: the key of the period of the current season it continues, for the renewals. */
  continuesPeriodKey: number | null = null;
  version: string | null = null;
}
