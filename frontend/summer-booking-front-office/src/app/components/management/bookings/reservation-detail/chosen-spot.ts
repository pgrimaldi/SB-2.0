import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ChosenMapSpot } from '../../map-spots-popup/map-spots-popup';

/** What a line of the booking keeps of its spot. */
export function lineSpotOf({
  id,
  label,
  spotType,
  sectorId,
  sectorName,
  isArea,
  seats,
}: ChosenMapSpot): Partial<ReservationDetailLine> {
  return { spotId: id, spotLabel: label, spotType, sectorId, sectorName, isArea, seats };
}

/** `B1 - Fila 1`. */
export function spotNameOf(label: string | null, sectorName: string | null): string {
  return [label, sectorName].filter(Boolean).join(' - ');
}
