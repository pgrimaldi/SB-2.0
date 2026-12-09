/** The menu of a booked spot on Mappa; the values are also the keys of `management.beachmap.booked_spot_menu`. */
export enum BookedSpotMenuAction {
  /** Only where the booking panel is a popup: it opens the panel. */
  ShortInfo = 'short_info',
  OpenBooking = 'open_booking',
  AddScheduledAbsence = 'add_scheduled_absence',
  Miniplanner = 'miniplanner',
  History = 'history',
}
