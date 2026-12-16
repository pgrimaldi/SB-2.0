import { AdjustmentType } from '../enums/adjustment-type';

export class ReservationAdjustment {
  type: AdjustmentType | null = null;
  value: number | null = null;
  label: string | null = null;
}
