import { PrepaidCardMovementSource } from '../enums/prepaid-card-movement-source';
import { PrepaidCardItem } from './prepaid-card-item';

export class PrepaidCardMovement {
  source: PrepaidCardMovementSource | null = null;
  /** Negative when it takes credit away. */
  amount: number | null = null;
  occurredAt: string | null = null;
  /** What was bought; empty for the other movements and for many of the old management system. */
  items: PrepaidCardItem[] = [];
}
