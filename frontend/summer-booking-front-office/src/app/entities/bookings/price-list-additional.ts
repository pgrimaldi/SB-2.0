/** A package with which an additional item can be booked. */
export interface AdditionalPackageLink {
  idPackage: string;
  /** How many of the item at most with this package; `null` without a limit. */
  maxQuantity: number | null;
}

/** An additional item of a price list, for the menu of a spot. */
export interface PriceListAdditional {
  id: string;
  value: string;
  /** The packages it goes with; none: all of them. */
  packages: AdditionalPackageLink[];
}
