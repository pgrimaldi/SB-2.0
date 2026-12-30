import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { AgreementPriceLists } from '../../../entities/bookings/agreement-price-lists';
import { isAuthorized, unauthorized } from '../auth/auth.mock';

const idOf = (index: number) =>
  `6e2f8b40-7a1c-4d3e-9b5a-0c1d2e3f4a${String(index).padStart(2, '0')}`;

/** What the invented bookings with an agreement have. */
export const HOTEL_PACKAGE = { id: idOf(1), value: 'Ombrellone e 2 lettini hotel' };
export const HOTEL_VOUCHER_PACKAGE = { id: idOf(2), value: 'Gazebo hotel' };
export const HOTEL_ARTICLE = { priceListId: idOf(3), name: 'Lettino hotel' };
export const HOTEL_VOUCHER = { id: idOf(5), value: 'Voucher ombrellone' };

/** Miramare has both, 5 stelle only vouchers, Sun only its price list; Beach Hotel is not here. */
const AGREEMENT_PRICE_LISTS: readonly AgreementPriceLists[] = [
  {
    idAgreementPartner: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41',
    priceList: {
      packages: [HOTEL_VOUCHER_PACKAGE, HOTEL_PACKAGE],
      additionals: [
        { id: HOTEL_ARTICLE.priceListId, value: HOTEL_ARTICLE.name, packages: [] },
        {
          id: idOf(4),
          value: 'Sdraio hotel',
          packages: [{ idPackage: HOTEL_PACKAGE.id, maxQuantity: 2 }],
        },
      ],
    },
    voucher: {
      packages: [
        { ...HOTEL_VOUCHER, minBookingDays: 1 },
        { id: idOf(6), value: 'Voucher settimana', minBookingDays: 7 },
      ],
      additionals: [{ id: idOf(7), value: 'Lettino voucher', packages: [], minBookingDays: 1 }],
    },
  },
  {
    idAgreementPartner: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42',
    priceList: null,
    voucher: {
      packages: [
        { id: idOf(8), value: 'Voucher base', minBookingDays: 1 },
        { id: idOf(9), value: 'Voucher prima fila', minBookingDays: 3 },
      ],
      additionals: [
        {
          id: idOf(10),
          value: 'Telo mare voucher',
          packages: [{ idPackage: idOf(8), maxQuantity: 2 }],
          minBookingDays: null,
        },
      ],
    },
  },
  {
    idAgreementPartner: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a43',
    priceList: {
      packages: [{ id: idOf(11), value: 'Pacchetto Sun' }],
      additionals: [{ id: idOf(12), value: 'Cabina Sun', packages: [] }],
    },
    voucher: null,
  },
];

/** A package costs its price each day, an article once. */
const PRICES = new Map<string, number>([
  [HOTEL_PACKAGE.id, 25],
  [HOTEL_VOUCHER_PACKAGE.id, 40],
  [HOTEL_ARTICLE.priceListId, 10],
  [idOf(4), 5],
  [HOTEL_VOUCHER.id, 15],
  [idOf(6), 12],
  [idOf(7), 4],
  [idOf(8), 20],
  [idOf(9), 45],
  [idOf(10), 2],
  [idOf(11), 22],
  [idOf(12), 8],
]);

export function agreementPriceOf(id: string | null): number | undefined {
  return PRICES.get(id ?? '');
}

export function agreementItemNameOf(id: string | null): string | null {
  return (
    AGREEMENT_PRICE_LISTS.flatMap(({ priceList, voucher }) => [priceList, voucher])
      .flatMap((list) => (list ? [...list.packages, ...list.additionals] : []))
      .find((item) => item.id === id)?.value ?? null
  );
}

export function agreementPriceListsOf(
  idAgreementPartner: string | null,
): AgreementPriceLists | null {
  return (
    AGREEMENT_PRICE_LISTS.find((lists) => lists.idAgreementPartner === idAgreementPartner) ?? null
  );
}

/**
 * `POST /api/catalog/agreement-partners/agreement-price-list-combobox` without a body, as asked in
 * section 32 of the requests: the price lists and the vouchers of the hotels that have one. 401 without
 * a valid access token.
 */
export const agreementPriceListComboboxMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? of(new HttpResponse({ status: 200, url: request.url, body: AGREEMENT_PRICE_LISTS })).pipe(
        delay(150),
      )
    : unauthorized(request);
