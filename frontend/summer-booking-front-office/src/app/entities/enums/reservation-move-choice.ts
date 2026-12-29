/** Which days of a spot "Sposta prenotazione" moves: all, those from a day to the last, or some. */
export enum ReservationMoveChoice {
  Whole = 'whole',
  Today = 'today',
  Tomorrow = 'tomorrow',
  Custom = 'custom',
}
