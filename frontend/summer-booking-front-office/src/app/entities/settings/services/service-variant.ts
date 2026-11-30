/** Booking takes the name of a chosen variant up to 100 characters (Catalog would save 120). */
export const MAX_SERVICE_VARIANT_NAME_LENGTH = 100;

export class ServiceVariant {
  variantName: string | null = null;
  /** Added to the price of the service. */
  price: number | null = null;
}
