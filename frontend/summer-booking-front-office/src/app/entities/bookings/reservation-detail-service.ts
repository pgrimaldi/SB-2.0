import { ReservationServiceKind } from '../enums/reservation-service-kind';

export class ReservationDetailService {
  id: string | null = null;
  serviceId: string | null = null;
  kind: ReservationServiceKind | null = null;
  name: string | null = null;
  variant: string | null = null;
  quantity: number | null = null;
  date: string | null = null;
  slotStart: string | null = null;
  slotEnd: string | null = null;
  timeSlotId: string | null = null;
  amount: number | null = null;
  spotId: string | null = null;
  /** With the prepaid card of the customer, when it was added: it only goes away, giving the credit back. */
  isPaidWithCard = false;
}
