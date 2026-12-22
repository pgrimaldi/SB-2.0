import { DayPart } from '../enums/day-part';

/** The days asked for a spot, the first and the last at UTC midnight. */
export interface SpotStay {
  from: string;
  to: string;
  dayPart: DayPart;
}
