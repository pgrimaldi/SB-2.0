/** Why the credit of a prepaid card changed (`WalletMovementSource` of the backend). */
export enum PrepaidCardMovementSource {
  TopUp = 'top_up',
  ServiceConsumption = 'service_consumption',
  ResaleCreditEarned = 'resale_credit_earned',
  ReservationSettlement = 'reservation_settlement',
  Reversal = 'reversal',
  Adjustment = 'adjustment',
  Expiry = 'expiry',
}
