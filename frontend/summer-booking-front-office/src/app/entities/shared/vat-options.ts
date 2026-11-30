/** The VAT of the country of the property (`VatOptionsDto`). */
export class VatOptions {
  countryCode: string | null = null;
  /** Percentages; the first is the one a new item starts from (Italy: 22). */
  rates: number[] = [];
  exemptNatures: string[] = [];
  defaultExemptNature: string | null = null;
}
