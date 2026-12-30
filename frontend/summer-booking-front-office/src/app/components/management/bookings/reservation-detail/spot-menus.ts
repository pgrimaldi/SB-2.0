import { ReservationDetailBehaviour } from '../../../../behaviours/bookings/reservation-detail.behaviour';
import { VoucherPriceList } from '../../../../entities/bookings/agreement-price-lists';
import { PriceListAdditional } from '../../../../entities/bookings/price-list-additional';
import { ReservationAdditionalInput } from '../../../../entities/bookings/reservation-additional-input';
import { ReservationSpotDraft } from '../../../../entities/bookings/reservation-spot-draft';
import { MAX_ADDITIONAL_QUANTITY } from '../../../../entities/bookings/save-reservation-request';
import { ComboboxItem } from '../../../../entities/combobox/combobox-item';
import { daysOf } from './reservation-formats';

/** What can be booked on a spot: the packages, and the articles of the one chosen. */
export interface SpotMenu {
  packages: readonly ComboboxItem[];
  additionals: readonly PriceListAdditional[];
  idPackage: string | null;
}

/** The menu of the property, or that of the hotel when it has one. */
export function spotMenuOf(
  booking: ReservationDetailBehaviour,
  spot: ReservationSpotDraft,
): SpotMenu {
  const list = booking.usesAgreementPriceList(spot)
    ? booking.priceListsOf(spot.agreementPartnerId)?.priceList
    : { packages: booking.packages.items(), additionals: booking.additionalItems.items() };
  return {
    packages: list?.packages ?? [],
    additionals: list?.additionals ?? [],
    idPackage: spot.priceListId ?? spot.agreementPriceListId,
  };
}

export function voucherMenuOf(
  booking: ReservationDetailBehaviour,
  spot: ReservationSpotDraft,
): SpotMenu {
  const voucher = booking.priceListsOf(spot.agreementPartnerId)?.voucher;
  return {
    packages: voucher?.packages ?? [],
    additionals: voucher?.additionals ?? [],
    idPackage: spot.voucherPriceListId,
  };
}

/** The articles that go with the package of the menu, or with every one. */
export function additionalsOf({ additionals, idPackage }: SpotMenu): PriceListAdditional[] {
  return additionals.filter((additional) => goesWith(additional, idPackage));
}

/** Those chosen that still go with the package; one no longer in the price list stays. */
export function keptAdditionalsOf(
  chosen: readonly ReservationAdditionalInput[],
  { additionals, idPackage }: SpotMenu,
): ReservationAdditionalInput[] {
  return chosen.filter(({ priceListId }) => {
    const additional = additionals.find(({ id }) => id === priceListId);
    return !additional || goesWith(additional, idPackage);
  });
}

export function maxQuantityOf(
  priceListId: string | null,
  { additionals, idPackage }: SpotMenu,
): number {
  const link = additionals
    .find(({ id }) => id === priceListId)
    ?.packages.find((item) => item.idPackage === idPackage);
  return Math.min(link?.maxQuantity ?? MAX_ADDITIONAL_QUANTITY, MAX_ADDITIONAL_QUANTITY);
}

/**
 * The days that a package or an article of the voucher needs, when the booking is shorter. What a
 * booking already has stays, until its days or the voucher change.
 */
export function missingVoucherDaysOf(
  booking: ReservationDetailBehaviour,
  spot: ReservationSpotDraft,
  priceListId: string | null,
): number | null {
  const minimum = minBookingDaysOf(
    booking.priceListsOf(spot.agreementPartnerId)?.voucher ?? null,
    priceListId,
  );
  const { from, to } = booking.stay();
  const days = daysOf(from, to);
  return minimum !== null &&
    days !== null &&
    days < minimum &&
    !isVoucherAsRead(booking, spot, priceListId)
    ? minimum
    : null;
}

function goesWith({ packages }: PriceListAdditional, idPackage: string | null): boolean {
  return !packages.length || packages.some((item) => item.idPackage === idPackage);
}

function minBookingDaysOf(voucher: VoucherPriceList | null, idItem: string | null): number | null {
  const items = voucher ? [...voucher.packages, ...voucher.additionals] : [];
  return items.find(({ id }) => id === idItem)?.minBookingDays ?? null;
}

function isVoucherAsRead(
  booking: ReservationDetailBehaviour,
  { line }: ReservationSpotDraft,
  priceListId: string | null,
): boolean {
  const saved = booking.lines()[line];
  const read = booking.reservation();
  const { from, to } = booking.stay();
  return (
    saved.id !== null &&
    read?.from === from &&
    read.to === to &&
    [
      saved.voucherPriceListId,
      ...saved.voucherAdditionals.map((item) => item.priceListId),
    ].includes(priceListId)
  );
}
