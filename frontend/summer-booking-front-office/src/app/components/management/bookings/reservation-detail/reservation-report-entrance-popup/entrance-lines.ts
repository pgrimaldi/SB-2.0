import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';

/** The spots of the booking whose days include `today`. */
export function todayLinesOf(
  reservation: Reservation | null,
  today: string,
): readonly ReservationDetailLine[] {
  return (reservation?.lines ?? []).filter(
    ({ id, from, to }) =>
      id !== null && from !== null && to !== null && from <= today && today <= to,
  );
}

/** The spots of today whose entrance of today is not reported yet. */
export function entranceLinesOf(
  reservation: Reservation | null,
  today: string,
): readonly ReservationDetailLine[] {
  return todayLinesOf(reservation, today).filter(({ enteredToday }) => !enteredToday);
}
