import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
import { seasonOf, withoutChange } from './season-periods';

const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
const spotOf = (line: number, spotId: string, from: number, to: number): ReservationSpotDraft => ({
  ...new ReservationSpotDraft(),
  line,
  spotId,
  from: day(from),
  to: day(to),
});
const BEFORE = spotOf(0, 's1', 10, 14);
const CHANGE = spotOf(1, 's2', 15, 16);
const AFTER = spotOf(2, 's1', 17, 20);

describe('season-periods', () => {
  it('should take as one season the spots without a day between, until more than one could be the next', () => {
    const spotIds = (spots: ReservationSpotDraft[]) =>
      seasonOf(CHANGE, spots).map(({ source }) => source.line);
    expect(spotIds([AFTER, CHANGE, BEFORE, spotOf(3, 's4', 22, 25)])).toEqual([0, 1, 2]);
    expect(spotIds([AFTER, CHANGE, BEFORE, spotOf(3, 's4', 17, 20)])).toEqual([0, 1]);
  });

  it('should not lose the articles of the days after when a change is removed', () => {
    const line = new ReservationDetailLine();
    const article = { ...new ReservationDetailAdditional(), priceListId: 'a1', dates: [day(18)] };
    const daysWith = (after: ReservationDetailLine) => {
      const season = seasonOf(BEFORE, [BEFORE, CHANGE, AFTER]);
      return withoutChange(season, season[1], BEFORE, [line, line, after]).map(
        ({ from, to, source }) => [from, to, source.line],
      );
    };
    expect(daysWith(line)).toEqual([[day(10), day(20), 0]]);
    expect(daysWith({ ...line, additionals: [article] })).toEqual([
      [day(10), day(16), 0],
      [day(17), day(20), 2],
    ]);
  });
});
