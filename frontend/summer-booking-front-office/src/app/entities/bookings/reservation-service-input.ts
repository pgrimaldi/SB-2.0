export class ReservationServiceInput {
  serviceId: string | null = null;
  quantity: number | null = null;
  variant: string | null = null;
  date: string | null = null;
  timeSlotId: string | null = null;
  startTime: string | null = null;
  /** What a service that does not change costs: without it the backend takes today's price list. */
  manualPrice: number | null = null;
  spotId: string | null = null;
  /** The service of the booking that this one is; `null` for one added. */
  lineId: string | null = null;
}
