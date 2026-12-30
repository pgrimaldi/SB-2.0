import { ComboboxItem } from '../combobox/combobox-item';
import { PriceListAdditional } from './price-list-additional';

/** What a hotel sells with an agreement in place of the price list of the property. */
export interface AgreementPriceList {
  packages: ComboboxItem[];
  additionals: PriceListAdditional[];
}

/** The fewest days that a booking needs to use a voucher; `null` without a minimum. */
interface VoucherMinimum {
  minBookingDays: number | null;
}

/** What the vouchers of a hotel cover. */
export interface VoucherPriceList {
  packages: (ComboboxItem & VoucherMinimum)[];
  additionals: (PriceListAdditional & VoucherMinimum)[];
}

/** The price lists of the hotels with an agreement, those that have one at least. */
export interface AgreementPriceLists {
  idAgreementPartner: string;
  priceList: AgreementPriceList | null;
  voucher: VoucherPriceList | null;
}
