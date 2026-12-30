import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailAmounts } from '../../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { splitPartsOf } from './split-parts';

describe('splitPartsOf', () => {
  it('should leave the services paid with the card, and their payment, on the first booking', () => {
    const bookingWith = (paid: number): Reservation => ({
      ...new Reservation(),
      amounts: { ...new ReservationDetailAmounts(), total: 103, paid },
      lines: ['s1', 's2'].map((spotId) => ({ ...new ReservationDetailLine(), spotId, amount: 50 })),
      services: [{ ...new ReservationDetailService(), amount: 3, isPaidWithCard: true }],
    });
    const amountsOf = (reservation: Reservation) =>
      splitPartsOf(reservation).map(({ total, paid }) => [total, paid]);

    expect(amountsOf(bookingWith(3))).toEqual([
      [53, 3],
      [50, 0],
    ]);
    expect(amountsOf(bookingWith(23))).toEqual([
      [53, 13],
      [50, 10],
    ]);
  });
});
