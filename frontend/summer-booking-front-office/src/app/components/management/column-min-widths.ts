/**
 * Least widths of the columns with the same kind of text in every table (`minWidth` of `TableColumn`,
 * in em): on phones the table scrolls sideways and the texts stay whole. On a 1280px screen they
 * still leave room for every column.
 */
export const COLUMN_MIN_WIDTHS = {
  /** A person or a hotel. */
  name: 13,
  /** An article, a service, a package, a discount... */
  itemName: 15,
  email: 20,
  phone: 10,
  date: 7,
  dateTime: 11,
  amount: 7,
} as const;
