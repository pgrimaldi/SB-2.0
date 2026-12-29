/** Why a service, or an article of the packages, goes past its limits. */
export enum ServiceLimitRule {
  NotAvailable = 'not_available',
  OutsideHours = 'outside_hours',
  SlotNotAligned = 'slot_not_aligned',
  MaxPerDay = 'max_per_day',
  MaxPerHour = 'max_per_hour',
  MaxPerSlot = 'max_per_slot',
  MinItems = 'min_items',
  MaxItems = 'max_items',
  Interval = 'interval',
  Inventory = 'inventory',
  /** Any other one, e.g. of the tables. */
  Other = 'other',
}
