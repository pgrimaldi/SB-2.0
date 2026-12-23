import { ComboboxItem } from './combobox-item';

/** A discount to give in place of a refund. */
export interface DiscountVoucherComboboxItem extends ComboboxItem {
  /** Null without a limit. */
  remainingUses: number | null;
}
