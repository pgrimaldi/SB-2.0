/** The limits of the backend on an extra of a booking. */
export const EXTRA_DESCRIPTION_MAX_LENGTH = 200;
export const EXTRA_NOTE_MAX_LENGTH = 500;
export const EXTRA_MAX_AMOUNT = 1_000_000;
/** Percentages, 0 for an exempt extra; a new one starts from the first. */
export const EXTRA_VAT_RATES: readonly number[] = [22, 10, 4, 0];

/** An extra of a booking as changed by the user. */
export class UpdateExtraRequest {
  description: string | null = null;
  amount: number | null = null;
  vatRate: number | null = null;
  date: string | null = null;
  note: string | null = null;
}
