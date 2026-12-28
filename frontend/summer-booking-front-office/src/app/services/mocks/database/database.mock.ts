import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, from, of, switchMap } from 'rxjs';
import { TABLE_PAGE_SIZE_OPTIONS } from '../../../components/shared/ui/tables/table/table';
import { utcDayStart } from '../../../behaviours/dates/date-periods';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import {
  AgreementBookingFilter,
  BookingTypologyFilter,
  PaymentStatusFilter,
} from '../../../entities/database/existing-booking-filters';
import { ExistingBookingItem } from '../../../entities/database/existing-booking-item';
import { MAX_BOOKING_IDS } from '../../../entities/database/move-to-trash-request';
import { FilterField } from '../../../entities/enums/filter-field';
import { ReservationKind } from '../../../entities/enums/reservation-kind';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import {
  DEFAULT_PAGE_SIZE,
  Page,
  PageFilter,
  PageRequest,
} from '../../../entities/pagination/page';
import { BulkResult } from '../../../entities/shared/bulk-result';
import { isAuthorized, isMockPassword, unauthorized } from '../auth/auth.mock';
import { MockFieldError, problem } from '../errors/problem.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { removeCancellationVoucher } from '../vouchers/vouchers.mock';

export type ReservationRow = Omit<ExistingBookingItem, 'isTrashed'> & { propertyId: number };

const DAY = 86_400_000;

/** For a booking always in progress, whatever day it is. */
function dayFromToday(days: number): string {
  return new Date(Date.parse(utcDayStart(new Date())) + days * DAY).toISOString();
}

/**
 * Rows of `booking.reservations` with the customer and agreement names already joined: same
 * structure as the sample DB, invented values. `stay_from`/`stay_to` are days: the API sends them
 * as UTC midnight.
 */
export const RESERVATIONS: ReservationRow[] = [
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a01',
    customerName: 'Gianni Riva',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-06-01T00:00:00.000Z',
    dateTo: '2026-06-30T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a02',
    customerName: 'Luca Verdi',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-06-15T00:00:00.000Z',
    dateTo: '2026-06-15T00:00:00.000Z',
    agreementName: 'Hotel Esempio',
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a03',
    customerName: 'Sara Neri',
    reservationKind: ReservationKind.Service,
    dateFrom: '2026-07-02T00:00:00.000Z',
    dateTo: '2026-07-02T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Pending,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a04',
    customerName: 'Marco Gialli',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-07-05T00:00:00.000Z',
    dateTo: '2026-07-12T00:00:00.000Z',
    agreementName: 'Residence Prova',
    reservationStatus: ReservationStatus.Cancelled,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a05',
    customerName: 'Anna Blu',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-07-10T00:00:00.000Z',
    dateTo: '2026-07-10T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a06',
    customerName: 'Paolo Viola',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-07-14T00:00:00.000Z',
    dateTo: '2026-08-14T00:00:00.000Z',
    agreementName: 'Hotel Esempio',
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a07',
    customerName: 'Elena Rosa',
    reservationKind: ReservationKind.Service,
    dateFrom: '2026-07-20T00:00:00.000Z',
    dateTo: '2026-07-20T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a08',
    customerName: 'Davide Grigi',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-07-21T00:00:00.000Z',
    dateTo: '2026-07-27T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Pending,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a09',
    customerName: 'Chiara Marroni',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-08-01T00:00:00.000Z',
    dateTo: '2026-08-31T00:00:00.000Z',
    agreementName: 'Residence Prova',
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a10',
    customerName: 'Fabio Azzurri',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-08-03T00:00:00.000Z',
    dateTo: '2026-08-03T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Cancelled,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a11',
    customerName: 'Irene Celesti',
    reservationKind: ReservationKind.Service,
    dateFrom: '2026-08-08T00:00:00.000Z',
    dateTo: '2026-08-08T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a12',
    customerName: 'Giorgio Arancio',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-08-10T00:00:00.000Z',
    dateTo: '2026-08-16T00:00:00.000Z',
    agreementName: 'Hotel Esempio',
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a13',
    customerName: 'Laura Ocra',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-08-15T00:00:00.000Z',
    dateTo: '2026-08-15T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a14',
    customerName: 'Stefano Indaco',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-08-20T00:00:00.000Z',
    dateTo: '2026-09-05T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a15',
    customerName: 'Marta Corallo',
    reservationKind: ReservationKind.Service,
    dateFrom: '2026-09-01T00:00:00.000Z',
    dateTo: '2026-09-01T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Pending,
  },
  {
    propertyId: 2,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a16',
    customerName: 'Pietro Ambra',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-07-01T00:00:00.000Z',
    dateTo: '2026-07-31T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a17',
    customerName: 'Roberto Lilla',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-06-05T00:00:00.000Z',
    dateTo: '2026-06-07T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a18',
    customerName: 'Silvia Senape',
    reservationKind: ReservationKind.Service,
    dateFrom: '2026-07-18T00:00:00.000Z',
    dateTo: '2026-07-18T00:00:00.000Z',
    agreementName: 'Hotel Esempio',
    reservationStatus: ReservationStatus.Pending,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a19',
    customerName: 'Tommaso Ruggine',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2026-08-22T00:00:00.000Z',
    dateTo: '2026-08-29T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Cancelled,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a20',
    customerName: 'Ugo Salvia',
    reservationKind: ReservationKind.Spot,
    dateFrom: '2027-07-12T00:00:00.000Z',
    dateTo: '2027-07-25T00:00:00.000Z',
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
  {
    propertyId: 1,
    idBooking: '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21',
    customerName: 'Nora Pervinca',
    reservationKind: ReservationKind.Spot,
    dateFrom: dayFromToday(-3),
    dateTo: dayFromToday(10),
    agreementName: null,
    reservationStatus: ReservationStatus.Confirmed,
  },
];

/** Hotels with an agreement with the property: invented names and ids. */
export const AFFILIATED_HOTELS: { propertyId: number; id: string; value: string }[] = [
  { propertyId: 1, id: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a41', value: 'Hotel Miramare' },
  { propertyId: 1, id: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a42', value: 'Hotel 5 stelle' },
  { propertyId: 1, id: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a43', value: 'Hotel Sun' },
  { propertyId: 1, id: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a44', value: 'Beach Hotel' },
  { propertyId: 2, id: '5b1d2c3e-4f50-4a61-8b72-9c0d1e2f3a45', value: 'Hotel Esempio' },
];

/** Bookings in the trash: three from the start, then those moved there (until the page is reloaded). */
export const trashedBookings = new Set<string>([
  '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a17',
  '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a18',
  '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a19',
]);

/** In the trash for more than 30 days: it cannot be restored. */
const EXPIRED_BOOKING = '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a19';

/** Cancelled with a voucher that the customer has already used: it cannot be restored. */
const USED_VOUCHER_BOOKING = '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a18';

const RESTORE_FAILURES: Partial<Record<string, ApiErrorCode>> = {
  [EXPIRED_BOOKING]: ApiErrorCode.BookingRestoreWindowExpired,
  [USED_VOUCHER_BOOKING]: ApiErrorCode.BookingVoucherAlreadyUsed,
};

const RESERVATION_KIND_FIELD = 'reservationKind' satisfies keyof ExistingBookingItem;
const RESERVATION_STATUS_FIELD = 'reservationStatus' satisfies keyof ExistingBookingItem;
const SORT_FIELDS = [
  'customerName',
  RESERVATION_KIND_FIELD,
  'dateFrom',
  'dateTo',
  'agreementName',
  RESERVATION_STATUS_FIELD,
] as const;

const KIND_ORDER: readonly (ReservationKind | null)[] = [
  ReservationKind.Spot,
  ReservationKind.Service,
];
const STATUS_ORDER: readonly (ReservationStatus | null)[] = [
  ReservationStatus.Pending,
  ReservationStatus.Confirmed,
  ReservationStatus.Cancelled,
];
const FILTER_VALUES: Partial<Record<FilterField, readonly string[]>> = {
  [FilterField.BookingTypology]: Object.values(BookingTypologyFilter),
  [FilterField.AgreementBooking]: Object.values(AgreementBookingFilter),
  [FilterField.PaymentStatus]: Object.values(PaymentStatusFilter),
};
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `POST /api/booking/reservations/reservation-list`: one page of the bookings of the property of the token
 * (never of other properties) that are not in the trash, with search, filters and order as the requests
 * doc says. 400 for a wrong table request; 401 without a valid access token.
 */
export const existingBookingListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => bookingPageMock(request, false);

/** `POST /api/booking/trash/trash-list`: the same, for the bookings in the trash, last trashed first by default. */
export const trashItemListMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> =>
  bookingPageMock(request, true);

function bookingPageMock(
  request: HttpRequest<unknown>,
  isTrash: boolean,
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<PageRequest>;
  const errors = tableRequestErrors(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const property = DEMO_PROPERTY;

  const page = body.page ?? 1;
  const pageSize = body.pageSize ?? DEFAULT_PAGE_SIZE;
  const rows = RESERVATIONS.filter(
    (row) => row.propertyId === property.id && trashedBookings.has(row.idBooking ?? '') === isTrash,
  );
  const bookings = rows.map((row): ExistingBookingItem => ({
    idBooking: row.idBooking,
    customerName: row.customerName,
    reservationKind: row.reservationKind,
    dateFrom: row.dateFrom,
    dateTo: row.dateTo,
    agreementName: row.agreementName,
    reservationStatus: isTrash ? ReservationStatus.Cancelled : row.reservationStatus,
    isTrashed: isTrash,
  }));

  const search = typeof body.search === 'string' ? body.search.trim().toLowerCase() : '';
  const from = filterValue(body.filters, FilterField.DatetimeFrom);
  const to = filterValue(body.filters, FilterField.DatetimeTo);
  const typologies = filterValues(body.filters, FilterField.BookingTypology);
  const agreements = filterValues(body.filters, FilterField.AgreementBooking);
  const hotels = filterValues(body.filters, FilterField.IdAffiliatedHotel);
  const payments = filterValues(body.filters, FilterField.PaymentStatus);
  const found = bookings.filter((item, index) => {
    const row = rows[index];
    const hidden = hiddenDataOf(row);
    const typology = typologyOf(row);
    const hasAgreement = hidden.idAgreementPartner !== null || row.agreementName !== null;
    return (
      (!search ||
        [hidden.bookingNumber, row.customerName, ...hidden.texts].some((text) =>
          text?.trim().toLowerCase().includes(search),
        )) &&
      // A booking is in the period when some of its days are; one without dates is in none.
      (!from || (!!item.dateTo && item.dateTo >= from)) &&
      (!to || (!!item.dateFrom && item.dateFrom <= to)) &&
      (!typologies.length || (typology !== null && typologies.includes(typology))) &&
      (!agreements.length ||
        agreements.includes(
          hasAgreement ? AgreementBookingFilter.Yes : AgreementBookingFilter.No,
        )) &&
      (!hotels.length || hotels.includes(hidden.idAgreementPartner ?? '')) &&
      (!payments.length || payments.includes(hidden.paymentStatus))
    );
  });
  const field = SORT_FIELDS.find((name) => name === body.sortField) ?? null;
  const sign = body.sortDirection === 'descending' ? -1 : 1;
  const trashOrder = [...trashedBookings];
  found.sort((first, second) => {
    if (field) {
      const order = compareLast(sortValue(first, field), sortValue(second, field), sign);
      if (order) {
        return order;
      }
    } else if (isTrash) {
      return trashOrder.indexOf(second.idBooking ?? '') - trashOrder.indexOf(first.idBooking ?? '');
    }
    return (
      compareLast(first.dateFrom, second.dateFrom, 1) ||
      (first.idBooking ?? '').localeCompare(second.idBooking ?? '')
    );
  });

  const answer: Page<ExistingBookingItem> = {
    total: found.length,
    rows: found.slice((page - 1) * pageSize, page * pageSize),
  };
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(150));
}

/**
 * `POST /api/catalog/agreement-partners/agreement-partner-combobox` without a body: the hotels of the property, id and
 * name. 401 without a valid access token.
 */
export const affiliatedHotelComboboxMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const property = DEMO_PROPERTY;
  const hotels: ComboboxItem[] = AFFILIATED_HOTELS.filter(
    (hotel) => hotel.propertyId === property.id,
  ).map(({ id, value }) => ({ id, value }));
  return of(new HttpResponse({ status: 200, url: request.url, body: hotels })).pipe(delay(150));
};

/**
 * `POST /api/booking/cleanup/move-to-trash` with `{ ids, password }`: checks the password of the user
 * (the one of the test account), then moves the bookings to the trash: they leave the list.
 */
export const moveToTrashMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { password } = (request.body ?? {}) as { password?: unknown };
  return from(isMockPassword(password)).pipe(
    delay(600),
    switchMap((isRight) =>
      isRight
        ? bulkResult(request, false, ApiErrorCode.BookingReservationNotFound, (id) =>
            trashedBookings.add(id),
          )
        : problem(request, 422, ApiErrorCode.BookingPasswordInvalid),
    ),
  );
};

/**
 * `POST /api/booking/trash/empty` without a body: deletes for good every booking of the property
 * in the trash (until the page is reloaded) and says how many; 401 without a valid access token.
 */
export const emptyTrashMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const property = DEMO_PROPERTY;
  let purged = 0;
  for (let index = RESERVATIONS.length - 1; index >= 0; index--) {
    const row = RESERVATIONS[index];
    if (row.propertyId === property.id && trashedBookings.delete(row.idBooking ?? '')) {
      RESERVATIONS.splice(index, 1);
      purged++;
    }
  }
  return of(new HttpResponse({ status: 200, url: request.url, body: { purged } })).pipe(delay(600));
};

/** `POST /api/booking/trash/restore` with `{ ids }`: back to the bookings list, with the status it had before. */
export const restoreBookingItemMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? bulkResult(request, true, ApiErrorCode.BookingReservationNotInTrash, (id) => {
        trashedBookings.delete(id);
        removeCancellationVoucher(id);
      })
    : unauthorized(request);

/** `POST /api/booking/trash/purge` with `{ ids }`: deletes the bookings in the trash for good. */
export const deleteSelectedItemMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? bulkResult(request, true, ApiErrorCode.BookingReservationNotInTrash, (id) => {
        RESERVATIONS.splice(
          RESERVATIONS.findIndex((row) => row.idBooking === id),
          1,
        );
        trashedBookings.delete(id);
      })
    : unauthorized(request);

/** The 400 of the backend for a missing list of booking ids or a too long one; null for a good one. */
export function invalidIdsOf(
  request: HttpRequest<unknown>,
  ids: unknown,
): Observable<HttpEvent<unknown>> | null {
  if (!Array.isArray(ids) || !ids.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'ids', code: ApiErrorCode.ValidationRequired }],
    });
  }
  if (ids.length > MAX_BOOKING_IDS) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [
        { field: 'ids', code: ApiErrorCode.ValidationMaxItems, args: { max: MAX_BOOKING_IDS } },
      ],
    });
  }
  return null;
}

/** What can be done is done, the others come back with the reason, as the backend does. */
export function bulkResult(
  request: HttpRequest<unknown>,
  isTrash: boolean,
  missing: ApiErrorCode,
  act: (id: string) => void,
): Observable<HttpEvent<unknown>> {
  const { ids } = (request.body ?? {}) as { ids?: unknown };
  const invalid = invalidIdsOf(request, ids);
  if (invalid) {
    return invalid;
  }
  const body: BulkResult = { succeeded: [], failed: [] };
  for (const id of ids as string[]) {
    const isKnown = RESERVATIONS.some(
      (row) =>
        row.propertyId === DEMO_PROPERTY.id &&
        row.idBooking === id &&
        trashedBookings.has(id) === isTrash,
    );
    const code = !isKnown
      ? missing
      : request.url.endsWith('/restore')
        ? RESTORE_FAILURES[id]
        : null;
    if (code) {
      body.failed.push({ id, code });
    } else {
      act(id);
      body.succeeded.push(id);
    }
  }
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(600));
}

/** Texts alphabetically, ignoring case and accents; a missing value last in both directions. */
function compareLast(
  first: string | number | null,
  second: string | number | null,
  sign: number,
): number {
  if (first === null || second === null) {
    return first === second ? 0 : first === null ? 1 : -1;
  }
  return (
    sign *
    (typeof first === 'number' && typeof second === 'number'
      ? first - second
      : String(first).trim().localeCompare(String(second).trim(), 'it', { sensitivity: 'base' }))
  );
}

function sortValue(
  item: ExistingBookingItem,
  field: (typeof SORT_FIELDS)[number],
): string | number | null {
  switch (field) {
    case RESERVATION_KIND_FIELD:
      return KIND_ORDER.indexOf(item.reservationKind);
    case RESERVATION_STATUS_FIELD:
      return STATUS_ORDER.indexOf(item.reservationStatus);
    default:
      return item[field];
  }
}

/** What the table does not show but the search and the filters look at: invented from the row. */
export function customerEmailOf(row: ReservationRow): string | null {
  const index = RESERVATIONS.indexOf(row);
  return row.customerName && index % 5 !== 1
    ? `cliente${String(index + 1).padStart(2, '0')}@example.com`
    : null;
}

/** Several bookings have the same spots, so that "Storico" has something to show. */
const SPOT_QUANTITY = 5;

export function spotNumberOf(row: ReservationRow): number {
  return (RESERVATIONS.indexOf(row) % SPOT_QUANTITY) + 1;
}

export function hiddenDataOf(row: ReservationRow): {
  bookingNumber: string;
  texts: (string | null)[];
  idAgreementPartner: string | null;
  paymentStatus: PaymentStatusFilter;
} {
  const index = RESERVATIONS.indexOf(row);
  const number = String(index + 1).padStart(2, '0');
  const statuses = Object.values(PaymentStatusFilter);
  return {
    bookingNumber: `2026-00${number}`,
    texts: [
      customerEmailOf(row),
      row.customerName ? `34011122${number}` : null,
      row.reservationKind === ReservationKind.Spot ? `A${spotNumberOf(row)}` : null,
    ],
    idAgreementPartner:
      AFFILIATED_HOTELS.find(({ value }) => value === row.agreementName)?.id ?? null,
    paymentStatus: statuses[index % statuses.length],
  };
}

/** As the requests doc proposes, on the days of the booking; here the long stays have the seasonal pass. */
export function typologyOf({ dateFrom, dateTo }: ReservationRow): BookingTypologyFilter | null {
  if (!dateFrom || !dateTo) {
    return null;
  }
  const days = Math.round((Date.parse(dateTo) - Date.parse(dateFrom)) / DAY) + 1;
  if (days > 60) {
    return BookingTypologyFilter.Seasonal;
  }
  if (days >= 28 && days <= 31) {
    return BookingTypologyFilter.Monthly;
  }
  return (
    {
      1: BookingTypologyFilter.Daily,
      7: BookingTypologyFilter.SevenDays,
      14: BookingTypologyFilter.FourteenDays,
    }[days] ?? BookingTypologyFilter.MultiDay
  );
}

function tableRequestErrors(body: Partial<PageRequest>): MockFieldError[] {
  const filters: unknown[] = Array.isArray(body.filters) ? body.filters : [];
  const fields = filters.map((filter) => (filter as Partial<PageFilter> | null)?.field);
  const isFilterWrong =
    !Array.isArray(body.filters) ||
    new Set(fields).size !== fields.length ||
    filters.some((filter) => {
      const { field, value } = (filter ?? {}) as Partial<PageFilter>;
      const values: unknown[] = Array.isArray(value) ? value : [];
      const allowed = FILTER_VALUES[field as FilterField];
      return (
        !Object.values(FilterField).includes(field as FilterField) ||
        !values.length ||
        values.some((item) => typeof item !== 'string') ||
        (allowed && values.some((item) => !allowed.includes(item as string))) ||
        (field === FilterField.IdAffiliatedHotel &&
          values.some((item) => !UUID.test(item as string))) ||
        ((field === FilterField.DatetimeFrom || field === FilterField.DatetimeTo) &&
          (values.length !== 1 || Number.isNaN(Date.parse(values[0] as string))))
      );
    });
  const from = filterValue(body.filters, FilterField.DatetimeFrom);
  const to = filterValue(body.filters, FilterField.DatetimeTo);
  const wrong = [
    {
      field: 'page',
      code: ApiErrorCode.ValidationInvalid,
      isWrong: !Number.isInteger(body.page) || (body.page ?? 0) < 1,
    },
    {
      field: 'pageSize',
      code: ApiErrorCode.ValidationInvalid,
      isWrong: !TABLE_PAGE_SIZE_OPTIONS.includes(body.pageSize ?? 0),
    },
    {
      field: 'search',
      code: ApiErrorCode.ValidationMaxLength,
      isWrong: (body.search ?? '').length > 100,
    },
    {
      field: 'sortField',
      code: ApiErrorCode.ValidationInvalid,
      isWrong: !!body.sortField && !SORT_FIELDS.some((name) => name === body.sortField),
    },
    { field: 'filters', code: ApiErrorCode.ValidationInvalid, isWrong: isFilterWrong },
    {
      field: 'filters',
      code: ApiErrorCode.ValidationEndBeforeStart,
      isWrong: !isFilterWrong && !!from && !!to && to.slice(0, 10) < from.slice(0, 10),
    },
  ];
  return wrong.filter(({ isWrong }) => isWrong).map(({ field, code }) => ({ field, code }));
}

function filterValues(filters: unknown, field: FilterField): string[] {
  const filter = Array.isArray(filters)
    ? (filters as Partial<PageFilter>[]).find((item) => item.field === field)
    : undefined;
  return Array.isArray(filter?.value) ? filter.value : [];
}

export function filterValue(filters: unknown, field: FilterField): string | null {
  const filter = Array.isArray(filters)
    ? (filters as Partial<PageFilter>[]).find((item) => item.field === field)
    : undefined;
  const [value] = Array.isArray(filter?.value) ? filter.value : [];
  return typeof value === 'string' ? value : null;
}
