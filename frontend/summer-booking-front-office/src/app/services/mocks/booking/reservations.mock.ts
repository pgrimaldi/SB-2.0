import { HttpEvent, HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, map, of } from 'rxjs';
import { TABLE_PAGE_SIZE_OPTIONS } from '../../../components/shared/ui/tables/table/table';
import { BookingListExportRequest } from '../../../entities/bookings/booking-list-export-request';
import { CancellationVoucher } from '../../../entities/bookings/cancellation-voucher';
import { DeleteReservationsRequest } from '../../../entities/bookings/delete-reservations-request';
import { DeleteReservationsResult } from '../../../entities/bookings/delete-reservations-result';
import { RenewResult } from '../../../entities/bookings/renew-result';
import { PendingRefund } from '../../../entities/bookings/pending-refund';
import { ReservationItem } from '../../../entities/bookings/reservation-item';
import {
  AgreementBookingFilter,
  BookingTypologyFilter,
} from '../../../entities/database/existing-booking-filters';
import { BookingListExportFormat } from '../../../entities/enums/booking-list-export-format';
import { DayPart } from '../../../entities/enums/day-part';
import { BookingPaymentFilter } from '../../../entities/enums/booking-payment-filter';
import { DiscountType } from '../../../entities/enums/discount-type';
import { ExpiringFilter } from '../../../entities/enums/expiring-filter';
import { FilterField } from '../../../entities/enums/filter-field';
import { OnlineFilter } from '../../../entities/enums/online-filter';
import { PaymentStatus } from '../../../entities/enums/payment-status';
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
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import {
  RESERVATIONS,
  ReservationRow,
  UUID,
  bulkResult,
  customerEmailOf,
  filterValue,
  hiddenDataOf,
  invalidIdsOf,
  spotNumberOf,
  trashedBookings,
  typologyOf,
} from '../database/database.mock';
import { MockFieldError, problem } from '../errors/problem.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { nextSeasonOf } from '../seasons/seasons.mock';
import { addCancellationVoucher, discountToGive } from '../vouchers/vouchers.mock';
import { GROUPS } from './groups.mock';

const PAYMENT_STATUS_FIELD = 'paymentStatus' satisfies keyof ReservationItem;
const SPOT_LABELS_FIELD = 'spotLabels' satisfies keyof ReservationItem;
const SORT_FIELDS = [
  'customerName',
  'dateFrom',
  'dateTo',
  PAYMENT_STATUS_FIELD,
  SPOT_LABELS_FIELD,
  'total',
  'balanceDue',
] as const;

const PAYMENT_ORDER: readonly (PaymentStatus | null)[] = [
  PaymentStatus.Unpaid,
  PaymentStatus.Partial,
  PaymentStatus.Paid,
];
const PERIOD_FIELDS: readonly string[] = [FilterField.DatetimeFrom, FilterField.DatetimeTo];
/** The other filters of `booking-list`: allowed values (`null`: UUIDs) and whether only one is taken. */
const CHOICE_FILTERS: Record<string, { values: readonly string[] | null; isSingle: boolean }> = {
  [FilterField.PaymentStatus]: { values: Object.values(BookingPaymentFilter), isSingle: false },
  [FilterField.SeasonalBooking]: { values: Object.values(AgreementBookingFilter), isSingle: true },
  [FilterField.IdAffiliatedHotel]: { values: null, isSingle: false },
  [FilterField.IdGroup]: { values: null, isSingle: false },
  [FilterField.Expiring]: { values: Object.values(ExpiringFilter), isSingle: true },
  [FilterField.Online]: { values: Object.values(OnlineFilter), isSingle: false },
  [FilterField.VoucherBooking]: { values: Object.values(AgreementBookingFilter), isSingle: true },
  [FilterField.ReservationKind]: { values: Object.values(ReservationKind), isSingle: true },
};
const EXPIRING_DAYS: Record<ExpiringFilter, number> = {
  [ExpiringFilter.NextDay]: 1,
  [ExpiringFilter.NextThreeDays]: 3,
  [ExpiringFilter.NextSevenDays]: 7,
  [ExpiringFilter.NextFifteenDays]: 15,
};
const PROPERTY_TIME_ZONE = 'Europe/Rome';
const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: PROPERTY_TIME_ZONE });
const NATURAL_ORDER = new Intl.Collator('it', { numeric: true, sensitivity: 'base' });
const DAY = 86_400_000;
const EXPORT_FILE_NAME = 'prenotazioni';
/** A PDF with one empty page: enough for the browser to show it. */
const EMPTY_PDF =
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
  '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';
const EXPORT_FILES: Record<string, { type: string; content: string }> = {
  [BookingListExportFormat.Xlsx]: {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    content: '',
  },
  [BookingListExportFormat.Pdf]: { type: 'application/pdf', content: EMPTY_PDF },
};

/**
 * `POST /api/booking/reservations/booking-list`: one page of the bookings of the property of the token
 * (never of other properties) that are not in the trash, with the columns of the Prenotazioni page and
 * the search, period, filters and order the requests doc asks for. 400 for a wrong table request; 401
 * without a valid access token.
 */
export const bookingListMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<PageRequest>;
  const errors = tableRequestErrors(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }

  const page = body.page ?? 1;
  const pageSize = body.pageSize ?? DEFAULT_PAGE_SIZE;
  const search = typeof body.search === 'string' ? body.search.trim().toLowerCase() : '';
  const from = filterValue(body.filters, FilterField.DatetimeFrom);
  const to = filterValue(body.filters, FilterField.DatetimeTo);
  const choices = (body.filters ?? []).filter(({ field }) => !PERIOD_FIELDS.includes(field));
  const found = RESERVATIONS.filter(
    (row) => row.propertyId === DEMO_PROPERTY.id && !trashedBookings.has(row.idBooking ?? ''),
  )
    .map((row) => ({
      row,
      item: { ...bookingOf(row), ...(isCancelled(row) && { balanceDue: null }) },
    }))
    .filter(({ row, item }) => {
      const hidden = hiddenDataOf(row);
      return (
        (!search ||
          [
            hidden.bookingNumber,
            row.customerName,
            ...hidden.texts,
            ...(item.spotLabels ?? []),
          ].some((text) => text?.trim().toLowerCase().includes(search))) &&
        // A booking is in the period when some of its days are; one without dates is in none.
        (!from || (!!item.dateTo && item.dateTo >= from)) &&
        (!to || (!!item.dateFrom && item.dateFrom <= to)) &&
        choices.every(({ field, value }) =>
          value.some((chosen) => filterDataOf(row)[field]?.includes(chosen)),
        )
      );
    })
    .map(({ item }) => item);
  const field = SORT_FIELDS.find((name) => name === body.sortField) ?? null;
  const sign = body.sortDirection === 'descending' ? -1 : 1;
  found.sort(
    (first, second) =>
      (field ? compareLast(sortValue(first, field), sortValue(second, field), sign) : 0) ||
      compareLast(first.dateFrom, second.dateFrom, 1) ||
      (first.idBooking ?? '').localeCompare(second.idBooking ?? ''),
  );

  const answer: Page<ReservationItem> = {
    total: found.length,
    rows: found.slice((page - 1) * pageSize, page * pageSize),
  };
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(150));
};

/**
 * `POST /api/booking/reservations/export-booking-list`: an invented empty file of the chosen format, with the
 * name the backend gives it. 400 for a format the backend does not make; 401 without a valid access token.
 */
export const exportBookingListMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { format } = (request.body ?? {}) as Partial<BookingListExportRequest>;
  const file = EXPORT_FILES[format ?? ''];
  if (!file) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'format', code: ApiErrorCode.ValidationInvalid }],
    });
  }
  const headers = new HttpHeaders({
    'Content-Type': file.type,
    'Content-Disposition': `attachment; filename="${EXPORT_FILE_NAME}-${DAY_FORMAT.format(new Date())}.${format}"`,
  });
  const body = new Blob([file.content], { type: file.type });
  return of(new HttpResponse({ status: 200, url: request.url, headers, body })).pipe(delay(600));
};

/**
 * `POST /api/booking/reservations/bulk-delete` (`DeleteReservationsRequest`): moves the bookings to the
 * trash of the Database page (no money moved, no receipts). With `isVoucher` each paid booking gets a
 * voucher of `voucherPercentageValue` or the discount `idVoucher`, in `vouchers`; `voucherReservationIds`
 * chooses who gets the discount, paid or not. One whose customer has no email and is not in
 * `voucherEmails` stays, in `failed` with booking.voucher_email_required. Some
 * emails do not leave (`emailSent` false). `refund` gives everything back but what was taken without a
 * payment method, in `pendingRefunds`. As the backend: 422 booking.refund_requires_void_receipts for
 * `refund` without `voidReceipts`, 400 for a voucher with a refund or without exactly one of percentage
 * and discount, 404 pricing.discount_not_found, 422 pricing.discount_not_usable.
 */
export const deleteReservationsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const {
    ids,
    refund,
    voidReceipts,
    isVoucher,
    voucherPercentageValue,
    idVoucher,
    voucherReservationIds,
    voucherEmails,
  } = (request.body ?? {}) as Partial<DeleteReservationsRequest>;
  const percentage = voucherPercentageValue ?? null;
  if (isVoucher && (refund || voidReceipts || (percentage === null) === !idVoucher)) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'isVoucher', code: ApiErrorCode.ValidationInvalid }],
    });
  }
  if (!isVoucher && (percentage !== null || idVoucher)) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [
        {
          field: idVoucher ? 'idVoucher' : 'voucherPercentageValue',
          code: ApiErrorCode.ValidationInvalid,
        },
      ],
    });
  }
  if (
    voucherReservationIds &&
    (!idVoucher ||
      !voucherReservationIds.length ||
      new Set(voucherReservationIds).size !== voucherReservationIds.length ||
      voucherReservationIds.some((id) => !ids?.includes(id)))
  ) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'voucherReservationIds', code: ApiErrorCode.ValidationInvalid }],
    });
  }
  if (refund === true && voidReceipts !== true) {
    return problem(request, 422, ApiErrorCode.BookingRefundRequiresVoidReceipts);
  }
  const discount = idVoucher ? discountToGive(idVoucher) : null;
  if (typeof discount === 'string') {
    return problem(
      request,
      discount === ApiErrorCode.PricingDiscountNotFound ? 404 : 422,
      discount,
    );
  }
  const vouchers: CancellationVoucher[] = [];
  const pendingRefunds: PendingRefund[] = [];
  const withoutEmail: string[] = [];
  return bulkResult(request, false, ApiErrorCode.BookingReservationNotFound, (id) => {
    const row = RESERVATIONS.find(({ idBooking }) => idBooking === id);
    const booking = row && bookingOf(row);
    const isRecipient =
      voucherReservationIds?.includes(id) ?? booking?.paymentStatus !== PaymentStatus.Unpaid;
    if (row && isVoucher && isRecipient) {
      const email =
        voucherEmails?.find(({ reservationId }) => reservationId === id)?.email ??
        customerEmailOf(row);
      if (!email) {
        withoutEmail.push(id);
        return;
      }
      vouchers.push({
        reservationId: id,
        bookingNumber: hiddenDataOf(row).bookingNumber,
        ...(discount ?? {
          code: `V-${id.slice(0, 6).toUpperCase()}${id.slice(-2).toUpperCase()}`,
          discountType: DiscountType.Fixed,
          amount: Math.round((booking?.total ?? 0) * (percentage ?? 0)) / 100,
          validUntil: `${new Date().getFullYear()}-12-31`,
        }),
        email,
        emailSent: RESERVATIONS.indexOf(row) % 5 !== 2,
      });
    }
    if (row && booking && refund && isPaidWithoutMode(row)) {
      pendingRefunds.push({
        reservationId: id,
        amount: (booking.total ?? 0) - (booking.balanceDue ?? 0),
      });
    }
    trashedBookings.add(id);
  }).pipe(
    map((event) => {
      if (!(event instanceof HttpResponse) || !event.ok) {
        return event;
      }
      const { succeeded, failed } = event.body as BulkResult;
      const body: DeleteReservationsResult = {
        succeeded: succeeded.filter((id) => !withoutEmail.includes(id)),
        failed: [
          ...failed,
          ...withoutEmail.map((id) => ({ id, code: ApiErrorCode.BookingVoucherEmailRequired })),
        ],
        vouchers,
        refundPendingOnline: 0,
        refundPendingManual: pendingRefunds.reduce((sum, { amount }) => sum + (amount ?? 0), 0),
        pendingRefunds,
      };
      if (!discount) {
        vouchers.forEach(addCancellationVoucher);
      }
      return event.clone({ body });
    }),
  );
};

/** Each booking renewed and its renewal: renewed once, again only after the renewal left, as in the backend. */
const renewals = new Map<string, string>();

/**
 * `POST /api/booking/reservations/renew` with `{ ids }`: each booking becomes a new one, confirmed, one
 * year later; those that cannot stay in `failed` with the reason, as the backend does. 422
 * booking.next_season_missing while the next season has no dates.
 */
export const renewReservationsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { ids } = (request.body ?? {}) as { ids?: unknown };
  const invalid = invalidIdsOf(request, ids);
  if (invalid) {
    return invalid;
  }
  const nextSeason = nextSeasonOf(DEMO_PROPERTY.id);
  if (!nextSeason) {
    return problem(request, 422, ApiErrorCode.BookingNextSeasonMissing);
  }
  const body: RenewResult = { succeeded: [], failed: [] };
  for (const id of new Set(ids as string[])) {
    const row = RESERVATIONS.find(
      (reservation) =>
        reservation.propertyId === DEMO_PROPERTY.id &&
        reservation.idBooking === id &&
        !trashedBookings.has(id),
    );
    if (!row) {
      body.failed.push({ id, code: ApiErrorCode.BookingReservationNotFound });
      continue;
    }
    const idRenewal = crypto.randomUUID();
    const renewal: ReservationRow = {
      ...row,
      idBooking: idRenewal,
      dateFrom: nextYearOf(row.dateFrom),
      dateTo: nextYearOf(row.dateTo),
      reservationStatus: ReservationStatus.Confirmed,
    };
    const code = isCancelled(row)
      ? ApiErrorCode.BookingReservationCancelled
      : isRenewed(id)
        ? ApiErrorCode.BookingAlreadyRenewed
        : !renewal.dateFrom ||
            !renewal.dateTo ||
            renewal.dateFrom < nextSeason.from ||
            renewal.dateTo > nextSeason.to
          ? ApiErrorCode.BookingRenewalOutsideNextSeason
          : null;
    if (code) {
      body.failed.push({ id, code });
      continue;
    }
    RESERVATIONS.push(renewal);
    renewals.set(id, idRenewal);
    body.succeeded.push({
      sourceId: id,
      reservationId: idRenewal,
      bookingNumber: hiddenDataOf(renewal).bookingNumber,
      total: bookingOf(renewal).total,
    });
  }
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(600));
};

function isRenewed(idBooking: string): boolean {
  const idRenewal = renewals.get(idBooking);
  return (
    !!idRenewal &&
    !trashedBookings.has(idRenewal) &&
    RESERVATIONS.some((row) => row.idBooking === idRenewal)
  );
}

/** The same day one year later. */
function nextYearOf(day: string | null): string | null {
  return day && `${Number(day.slice(0, 4)) + 1}${day.slice(4)}`;
}

/**
 * The values of each filter a booking matches: the payment (or cancelled), the hotel and the seasonal pass
 * as in the Database mock, the rest invented from the row; "In scadenza" on the last day, from tomorrow
 * in Italy.
 */
export function filterDataOf(row: ReservationRow): Record<string, readonly string[]> {
  const index = RESERVATIONS.indexOf(row);
  const hidden = hiddenDataOf(row);
  const groups = GROUPS.filter(({ propertyId }) => propertyId === row.propertyId);
  const yesOrNo = (isYes: boolean) => [
    isYes ? AgreementBookingFilter.Yes : AgreementBookingFilter.No,
  ];
  const tomorrow = Date.parse(DAY_FORMAT.format(new Date())) + DAY;
  const lastDay = row.dateTo ? Date.parse(row.dateTo.slice(0, 10)) : null;
  return {
    [FilterField.PaymentStatus]: [
      isCancelled(row) ? BookingPaymentFilter.Cancelled : hidden.paymentStatus,
    ],
    [FilterField.SeasonalBooking]: yesOrNo(typologyOf(row) === BookingTypologyFilter.Seasonal),
    [FilterField.IdAffiliatedHotel]: hidden.idAgreementPartner ? [hidden.idAgreementPartner] : [],
    [FilterField.IdGroup]: index % 3 && groups.length ? [groups[index % groups.length].id] : [],
    [FilterField.Expiring]: Object.values(ExpiringFilter).filter(
      (expiring) =>
        lastDay !== null &&
        lastDay >= tomorrow &&
        lastDay <= tomorrow + (EXPIRING_DAYS[expiring] - 1) * DAY,
    ),
    [FilterField.Online]: [
      index % 5 === 0
        ? OnlineFilter.Yes
        : index % 5 === 3 || linkedAtCreation.has(row.idBooking ?? '')
          ? OnlineFilter.PaymentLink
          : OnlineFilter.No,
    ],
    [FilterField.VoucherBooking]: yesOrNo(index % 4 === 1),
    [FilterField.ReservationKind]: row.reservationKind ? [row.reservationKind] : [],
  };
}

/** Created with "Salva e invia link di pagamento". */
export const linkedAtCreation = new Set<string>();

function isCancelled(row: ReservationRow): boolean {
  return row.reservationStatus === ReservationStatus.Cancelled;
}

/** Some of the deposits are taken without a payment method, as in the bookings of the old management. */
export function isPaidWithoutMode(row: ReservationRow): boolean {
  return RESERVATIONS.indexOf(row) % 6 === 5;
}

/** The bookings of "Dividi conto", each with its spot and its part of the bill. */
export const splitItems = new Map<string, Partial<ReservationItem>>();

/** What the invented services of a booking on a spot cost, in turn. */
export const SERVICES_PRICES = [2.9, 2, 15];
export const EXTRA_PRICE = 10;
/** A day of the package of the invented bookings and of any other one; half of it for half a day. */
const PACKAGE_PRICE = 25;
const OTHER_PACKAGE_PRICE = 30;

/** One booking every five is for the morning. */
export function dayPartOf(row: ReservationRow): DayPart {
  return RESERVATIONS.indexOf(row) % 5 === 2 ? DayPart.Morning : DayPart.FullDay;
}

export function packagePriceOf(days: number, dayPart: DayPart | null, isOther = false): number {
  const price = days * (isOther ? OTHER_PACKAGE_PRICE : PACKAGE_PRICE);
  return dayPart === DayPart.Morning || dayPart === DayPart.Afternoon ? price / 2 : price;
}

/** The row of the table: spots, amounts and payment invented from the booking, what is paid follows the status. */
export function bookingOf(row: ReservationRow): ReservationItem {
  const index = RESERVATIONS.indexOf(row);
  const paymentStatus = hiddenDataOf(row).paymentStatus as string as PaymentStatus;
  const days =
    row.dateFrom && row.dateTo
      ? Math.round((Date.parse(row.dateTo) - Date.parse(row.dateFrom)) / DAY) + 1
      : 1;
  const total =
    packagePriceOf(days, dayPartOf(row)) +
    (index % 3) * EXTRA_PRICE +
    (row.reservationKind === ReservationKind.Spot ? SERVICES_PRICES[index % 3] : 0);
  return {
    idBooking: row.idBooking,
    customerName: row.customerName,
    dateFrom: row.dateFrom,
    dateTo: row.dateTo,
    paymentStatus,
    reservationStatus: row.reservationStatus,
    spotLabels:
      row.reservationKind === ReservationKind.Spot
        ? [`A${spotNumberOf(row)}`, ...(days > 7 ? [`B${spotNumberOf(row)}`] : [])]
        : [],
    total,
    balanceDue: {
      [PaymentStatus.Paid]: 0,
      [PaymentStatus.Partial]: Math.round(total * 50) / 100,
      [PaymentStatus.Unpaid]: total,
    }[paymentStatus],
    ...splitItems.get(row.idBooking ?? ''),
  };
}

/** Texts in natural order ("A2" before "A10"), ignoring case and accents; a missing value last in both directions. */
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
      : NATURAL_ORDER.compare(String(first).trim(), String(second).trim()))
  );
}

function sortValue(
  item: ReservationItem,
  field: (typeof SORT_FIELDS)[number],
): string | number | null {
  switch (field) {
    case PAYMENT_STATUS_FIELD:
      return item.reservationStatus === ReservationStatus.Cancelled
        ? PAYMENT_ORDER.length
        : PAYMENT_ORDER.indexOf(item.paymentStatus);
    case SPOT_LABELS_FIELD:
      return item.spotLabels?.[0] ?? null;
    default:
      return item[field];
  }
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
      const rule = CHOICE_FILTERS[field ?? ''];
      if (rule) {
        return (
          !values.length ||
          (rule.isSingle && values.length > 1) ||
          new Set(values).size !== values.length ||
          values.some(
            (item) =>
              typeof item !== 'string' ||
              !(rule.values ? rule.values.includes(item) : UUID.test(item)),
          )
        );
      }
      return (
        !PERIOD_FIELDS.includes(field ?? '') ||
        values.length !== 1 ||
        typeof values[0] !== 'string' ||
        Number.isNaN(Date.parse(values[0]))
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
