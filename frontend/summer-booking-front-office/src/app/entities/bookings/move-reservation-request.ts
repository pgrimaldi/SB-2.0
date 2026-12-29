/** The days of a line of the booking, from the first to the last, that go to another spot. */
export class MoveReservationRequest {
  lineId: string | null = null;
  toSpotId: string | null = null;
  from: string | null = null;
  to: string | null = null;
}
