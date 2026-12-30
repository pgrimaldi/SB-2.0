import { HttpEvent, HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { isEmailAddress } from '../../../components/shared/forms/validators';
import { CreateExtraRequest } from '../../../entities/bookings/create-extra-request';
import { CreateReservationRequest } from '../../../entities/bookings/create-reservation-request';
import { MoveReservationRequest } from '../../../entities/bookings/move-reservation-request';
import { QuoteLine } from '../../../entities/bookings/quote-line';
import { QuoteRequest } from '../../../entities/bookings/quote-request';
import { QuoteServiceRequest } from '../../../entities/bookings/quote-service-request';
import { ReleaseDaysRequest } from '../../../entities/bookings/release-days-request';
import { ReleasedDay } from '../../../entities/bookings/released-day';
import { RepeatBlock } from '../../../entities/bookings/repeat-block';
import { RepeatPlanRequest } from '../../../entities/bookings/repeat-plan-request';
import { Reservation } from '../../../entities/bookings/reservation';
import { ReservationAttachment } from '../../../entities/bookings/reservation-attachment';
import {
  MAX_RESERVATION_ATTACHMENTS,
  MAX_RESERVATION_ATTACHMENT_MEGABYTES,
  RESERVATION_ATTACHMENT_TYPES,
} from '../../../entities/bookings/reservation-attachment-limits';
import { ReservationAdjustment } from '../../../entities/bookings/reservation-adjustment';
import { ReservationCustomerInput } from '../../../entities/bookings/reservation-customer-input';
import { ReservationAdditionalInput } from '../../../entities/bookings/reservation-additional-input';
import { ReservationDetailAdditional } from '../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../entities/bookings/reservation-detail-service';
import { ReservationExtra } from '../../../entities/bookings/reservation-extra';
import { ReservationGuest } from '../../../entities/bookings/reservation-guest';
import { ReservationMove } from '../../../entities/bookings/reservation-move';
import { ReservationServiceInput } from '../../../entities/bookings/reservation-service-input';
import { ReservationSpotInput } from '../../../entities/bookings/reservation-spot-input';
import {
  CUSTOMER_NAME_MAX_LENGTH,
  GUEST_NAME_MAX_LENGTH,
  MAX_GUESTS,
  MAX_RESERVATION_PRICE,
  MAX_RESERVATION_DAYS,
  MAX_RESERVATION_SERVICES,
  MAX_RESERVATION_SPOTS,
  MAX_SERVICE_QUANTITY,
  NOTE_MAX_LENGTH,
  SaveReservationRequest,
} from '../../../entities/bookings/save-reservation-request';
import { MapSpot } from '../../../entities/configuration/map-spot';
import {
  AgreementBookingFilter,
  BookingTypologyFilter,
} from '../../../entities/database/existing-booking-filters';
import { AdjustmentType } from '../../../entities/enums/adjustment-type';
import { BookingChannel } from '../../../entities/enums/booking-channel';
import { CustomerTag } from '../../../entities/enums/customer-tag';
import { DayPart } from '../../../entities/enums/day-part';
import { FilterField } from '../../../entities/enums/filter-field';
import { HttpMethod } from '../../../entities/enums/http-method';
import { LedgerEntryType } from '../../../entities/enums/ledger-entry-type';
import { LedgerSource } from '../../../entities/enums/ledger-source';
import { MarketingConsent } from '../../../entities/enums/marketing-consent';
import { OnlineFilter } from '../../../entities/enums/online-filter';
import { MANUAL_PAYMENT_MODES, PaymentMode } from '../../../entities/enums/payment-mode';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { QuoteLineKind } from '../../../entities/enums/quote-line-kind';
import { ReleaseKind } from '../../../entities/enums/release-kind';
import { ReservationKind } from '../../../entities/enums/reservation-kind';
import { ReservationServiceKind } from '../../../entities/enums/reservation-service-kind';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { ResaleOfferState } from '../../../entities/enums/resale-offer-state';
import { ServiceLimitRule } from '../../../entities/enums/service-limit-rule';
import { UploadContentType } from '../../../entities/enums/upload-content-type';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { MEGABYTE } from '../../../entities/shared/image-upload-types';
import { Language } from '../../../entities/shared/language';
import { ApiSpotConflict, MAX_SPOT_CONFLICTS } from '../../../entities/errors/api-problem';
import {
  PAYMENT_MAX_AMOUNT,
  PAYMENT_NOTE_MAX_LENGTH,
  RecordPaymentRequest,
} from '../../../entities/bookings/record-payment-request';
import { SplitReservationRequest } from '../../../entities/bookings/split-reservation-request';
import { SpotHistoryItem } from '../../../entities/bookings/spot-history-item';
import {
  EXTRA_DESCRIPTION_MAX_LENGTH,
  EXTRA_MAX_AMOUNT,
  EXTRA_NOTE_MAX_LENGTH,
  EXTRA_VAT_RATES,
} from '../../../entities/bookings/update-extra-request';
import { SplitMode } from '../../../entities/enums/split-mode';
import { daysOf } from '../../../components/management/bookings/reservation-detail/reservation-formats';
import {
  cardServicesAmountOf,
  splitPartsOf,
} from '../../../components/management/bookings/reservation-detail/reservation-split-popup/split-parts';
import { CreatePaymentLinkRequest } from '../../../entities/payment/create-payment-link-request';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
import { UpdateEntryRequest } from '../../../entities/payment/update-entry-request';
import { DEFAULT_PAGE_SIZE } from '../../../entities/pagination/page';
import { cardServicesOf } from '../../../behaviours/bookings/reservation-draft';
import { utcDayStart } from '../../../behaviours/dates/date-periods';
import { timeAfter } from '../../../behaviours/dates/times';
import { ifMatchOf } from '../../api/versions/version-headers';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import {
  AFFILIATED_HOTELS,
  RESERVATIONS,
  ReservationRow,
  UUID,
  customerEmailOf,
  hiddenDataOf,
  spotNumberOf,
  trashedBookings,
  typologyOf,
} from '../database/database.mock';
import { serviceToBook } from '../catalog/catalog.mock';
import { mapSpotIdNamed, mapSpotOf } from '../catalog/map.mock';
import { SECTORS } from '../catalog/sectors-data.mock';
import {
  HOTEL_ARTICLE,
  HOTEL_PACKAGE,
  HOTEL_VOUCHER,
  HOTEL_VOUCHER_PACKAGE,
  agreementItemNameOf,
  agreementPriceListsOf,
  agreementPriceOf,
} from '../catalog/agreement-price-lists.mock';
import {
  additionalItemIdNamed,
  additionalItemNameOf,
  packageIdNamed,
  packageToBook,
} from '../catalog/price-lists.mock';
import { languageOf } from '../catalog/service-tables.mock';
import { MockFieldError, MockServiceLimit, problem } from '../errors/problem.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { areAbsencesSharing } from '../sharing/sharing.mock';
import { codeDiscountOf, savedCodeOf } from '../vouchers/vouchers.mock';
import { bookedOccupants } from './booking-map.mock';
import { GROUPS } from './groups.mock';
import {
  EXTRA_PRICE,
  bookingOf,
  dayPartOf,
  filterDataOf,
  isPaidWithoutMode,
  linkedAtCreation,
  packagePriceOf,
  splitItems,
} from './reservations.mock';

const DAY = 86_400_000;
/** How long a payment link can last, as the backend. */
const MIN_LINK_TIME = 5 * 60_000;
const MAX_LINK_DAYS = 60;
const HOUR = 3_600_000;
const PACKAGE_NAME = 'Ombrellone e 2 lettini';
const COFFEE = '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c01';
const CROISSANT = '8a2c4e6f-1b3d-4f5a-9c7e-2d4f6a8b0c02';
const HOT_SHOWER = '9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d01';
const PEDAL_BOAT = '4c6e8a0b-3d5f-4b7c-9e1a-5f7b9d1e3a02';
const POOL_ENTRANCE = '9b3d5f7a-2c4e-4a6b-8d0f-3e5a7b9c1d04';
/** The second one comes from the old management system and is not in the price list. */
const EXTRAS = [
  { priceListId: additionalItemIdNamed('Sdraio'), name: 'Sdraio' },
  { priceListId: null, name: 'Cassaforte' },
];
/** Bookings have none, the first or both. */
const GUESTS: readonly Omit<ReservationGuest, 'id'>[] = [
  {
    fullName: 'Irene Galli',
    phoneCountryCode: '+39',
    phone: '3405550101',
    email: 'irene.galli@example.com',
  },
  { fullName: 'Tommaso Galli', phoneCountryCode: null, phone: null, email: null },
];
const MAX_ENTRANCES = 3;
const CODE_LENGTH = 8;
const CODE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STAFF_NAME = 'Giulia Ferri';
const WITH_ATTACHMENTS = '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a21';
/** The booking whose customer is in the blacklist. */
const WITH_BLACKLISTED_CUSTOMER = '0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a08';
const CONSENTS = [MarketingConsent.Granted, MarketingConsent.Unknown, MarketingConsent.Withdrawn];
/** How the bookings paid in full were paid, in turn: one every three bookings is paid. */
const PAID_MODES = [
  PaymentMode.OnlineCard,
  PaymentMode.PrepaidCard,
  PaymentMode.Paypal,
  PaymentMode.Klarna,
  PaymentMode.Satispay,
  PaymentMode.CreditCard,
];
/** The backend's `PhoneNumber` and `PhonePrefix` rules. */
const PHONE_DIGITS = /^[0-9 ]*$/;
const PHONE_PREFIX = /^\+?[0-9]{1,6}$/;

function idOf(prefix: string, index: number, item = 0): string {
  return `5e1a7c30-2b4d-4c6e-8f9a-${prefix}${String(index).padStart(8, '0')}${String(item).padStart(2, '0')}`;
}

/** Eight letters and digits without those easily mistaken, as `ReservationNumbers` of the backend. */
function codeOf(index: number): string {
  return Array.from(
    { length: CODE_LENGTH },
    (_, position) =>
      CODE_CHARACTERS[(index * 13 + position * (position * 7 + 3) + 5) % CODE_CHARACTERS.length],
  ).join('');
}

function dayOf(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function instantOf(time: number): string {
  return new Date(time).toISOString();
}

/** The day of today in Italy's calendar, as the days of the bookings. */
function todayOf(): string {
  return dayOf(Date.parse(utcDayStart(new Date())));
}

export function round(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** What a manual discount or a surcharge is worth on the subtotal, as the backend. */
function amountOf(adjustment: ReservationAdjustment | null, subtotal: number): number {
  if (!adjustment?.value) {
    return 0;
  }
  return adjustment.type === AdjustmentType.Percentage
    ? round((subtotal * adjustment.value) / 100)
    : adjustment.value;
}

function isSpotStarted(row: ReservationRow, today: number): boolean {
  return (
    row.reservationKind === ReservationKind.Spot &&
    (row.dateFrom === null || Date.parse(row.dateFrom) <= today)
  );
}

export function rowOf(idReservation: string): ReservationRow | null {
  return (
    RESERVATIONS.find(
      (row) => row.idBooking === idReservation && row.propertyId === DEMO_PROPERTY.id,
    ) ?? null
  );
}

/** A customer of the bookings of the property, by the id the bookings give it. */
export function mockCustomerOf(idCustomer: string): ReservationDetailCustomer | null {
  const saved = [...savedReservations.values()].find(({ customer }) => customer?.id === idCustomer);
  if (saved) {
    return saved.customer;
  }
  const row = RESERVATIONS.find(
    (other, index) => idOf('6f', index) === idCustomer && other.propertyId === DEMO_PROPERTY.id,
  );
  return row ? reservationOf(row).customer : null;
}

/**
 * The agreement partner of the property with the name of the booking's agreement; the first of the
 * property when that name is of another property or of none.
 */
function agreementPartnerOf(row: ReservationRow): string | null {
  const partners = AFFILIATED_HOTELS.filter(({ propertyId }) => propertyId === row.propertyId);
  return row.agreementName
    ? ((partners.find(({ value }) => value === row.agreementName) ?? partners.at(0))?.id ?? null)
    : null;
}

/**
 * A coffee and a croissant, two hot showers (or one with an automatic price) or a pedal boat, on the
 * first day (`SERVICES_PRICES`).
 */
function servicesOf(index: number, firstDay: number): ReservationDetailService[] {
  const service = (
    item: number,
    kind: ReservationServiceKind,
    name: string,
    quantity: number,
    amount: number,
  ): ReservationDetailService => ({
    ...new ReservationDetailService(),
    id: idOf('5e', index, item),
    serviceId: idOf('5f', item),
    kind,
    name,
    quantity,
    date: dayOf(firstDay),
    amount,
  });
  const shower = (quantity: number): ReservationDetailService => ({
    ...service(0, ReservationServiceKind.Normal, 'Doccia calda', quantity, quantity),
    serviceId: HOT_SHOWER,
  });
  return [
    [
      { ...service(0, ReservationServiceKind.Bar, 'Caffè', 1, 1.1), serviceId: COFFEE },
      { ...service(1, ReservationServiceKind.Bar, 'Croissant', 1, 1.8), serviceId: CROISSANT },
    ],
    index % 7 === 1
      ? [shower(1), service(1, ReservationServiceKind.AutomaticPrice, 'Coperto', 1, 1)]
      : [shower(2)],
    [
      {
        ...service(0, ReservationServiceKind.Hourly, 'Pedalò', 1, 15),
        serviceId: PEDAL_BOAT,
        slotStart: '14:00:00',
        slotEnd: '15:00:00',
        // Those from the old management system have no duration.
        timeSlotId: index % 7 === 0 ? null : timeSlotOf(PEDAL_BOAT, 60),
      },
    ],
  ][index % 3];
}

/**
 * The spots of the list (`bookingOf`), the first for the first half of the stay and the second for
 * the rest; the first spot has the `EXTRAS` added.
 */
function linesOf(row: ReservationRow, index: number, extraCount: number): ReservationDetailLine[] {
  const spotLabels = bookingOf(row).spotLabels ?? [];
  if (!row.dateFrom || !row.dateTo || !spotLabels.length) {
    return [];
  }
  const first = Date.parse(row.dateFrom);
  const last = Date.parse(row.dateTo);
  const middle = first + Math.floor((last - first) / DAY / 2) * DAY;
  const idAgreementPartner = agreementPartnerOf(row);
  const hasVoucher = filterDataOf(row)[FilterField.VoucherBooking].includes(
    AgreementBookingFilter.Yes,
  );
  const hotelPackage = !idAgreementPartner
    ? null
    : hasVoucher
      ? HOTEL_VOUCHER_PACKAGE
      : HOTEL_PACKAGE;
  // Some come from the old management system with a package that is no longer in the price list.
  const isPackageKnown = index % 7 !== 0;
  return spotLabels.map((spotLabel, line): ReservationDetailLine => {
    const from = line === 0 ? first : middle + DAY;
    const to = line === 0 && spotLabels.length > 1 ? middle : last;
    const days = Math.round((to - from) / DAY) + 1;
    return {
      ...new ReservationDetailLine(),
      id: idOf('1a', index, line),
      lineNumber: String(line + 1),
      spotId: mapSpotIdNamed(spotLabel) ?? idOf('2b', spotNumberOf(row), line),
      spotLabel,
      spotType: 'umbrella',
      sectorId: idOf('3c', line),
      sectorName: `Fila ${line + 1}`,
      from: dayOf(from),
      to: dayOf(to),
      dayPart: dayPartOf(row),
      seats: 2,
      isArea: false,
      priceListId: isPackageKnown && !idAgreementPartner ? packageIdNamed(PACKAGE_NAME) : null,
      packageName: hotelPackage?.value ?? PACKAGE_NAME,
      amount: packagePriceOf(days, dayPartOf(row)),
      agreementPartnerId: idAgreementPartner,
      agreementPriceListId: hotelPackage?.id ?? null,
      ...(hasVoucher && hotelPackage
        ? {
            voucherPriceListId: HOTEL_VOUCHER.id,
            voucherName: HOTEL_VOUCHER.value,
            voucherAmount: packageAmountOf(
              HOTEL_VOUCHER.id,
              dayOf(from),
              dayOf(to),
              dayPartOf(row),
              0,
            ),
          }
        : {}),
      additionals:
        line === 0
          ? (hotelPackage ? [HOTEL_ARTICLE, ...EXTRAS.slice(1)] : EXTRAS)
              .slice(0, extraCount)
              .map((extra) => ({ ...extra, quantity: 1, dates: [], amount: EXTRA_PRICE }))
          : [],
      enteredToday: false,
      releasedDays: line === 0 ? releasedDaysOf(index, from, to) : [],
    };
  });
}

/** On some bookings, two days of the first spot given away: the second one is taken by another booking. */
function releasedDaysOf(index: number, firstDay: number, lastDay: number): ReleasedDay[] {
  if (index % 5 !== 4) {
    return [];
  }
  return [firstDay + DAY, firstDay + 2 * DAY]
    .filter((day) => day <= lastDay)
    .map((day, item) => ({
      ...new ReleasedDay(),
      offerId: idOf('0f', index, item),
      date: dayOf(day),
      dayPart: DayPart.FullDay,
      kind: absenceKindOf(),
      state: item ? ResaleOfferState.Reassigned : ResaleOfferState.Available,
      excludesFromPrice: false,
      takenByReservationId: item ? RESERVATIONS[0].idBooking : null,
    }));
}

/** As the backend: "Imposta assenze programmate come Sharing" makes the absences come back as Sharing. */
function absenceKindOf(): ReleaseKind {
  return areAbsencesSharing() ? ReleaseKind.Sharing : ReleaseKind.Absence;
}

/**
 * The booking of `idReservation` as `GET /api/booking/reservations/{id}` would give it, invented from
 * its row of the list (`bookingOf`): same spots, payment and total; customer, services, receipts,
 * entrances, moves and the other fields made up around it.
 */
function reservationOf(row: ReservationRow): Reservation {
  const index = RESERVATIONS.indexOf(row);
  const item = bookingOf(row);
  const hidden = hiddenDataOf(row);
  const filterData = filterDataOf(row);
  const number = String(index + 1).padStart(2, '0');
  const firstDay = row.dateFrom ? Date.parse(row.dateFrom) : Date.parse('2026-06-01');
  const lastDay = row.dateTo ? Date.parse(row.dateTo) : firstDay;
  // A booking still to come was made, paid and changed before today.
  const today = Date.parse(todayOf());
  const lastWorkDay = Math.min(firstDay, today);
  const isStarted = isSpotStarted(row, today);
  const isTrashed = !!row.idBooking && trashedBookings.has(row.idBooking);
  const total = item.total ?? 0;
  const paid = round(total - (item.balanceDue ?? 0));
  const paymentStatus = item.paymentStatus;
  const isSpot = row.reservationKind === ReservationKind.Spot;
  const services = isSpot
    ? servicesOf(index, firstDay)
    : [
        {
          ...new ReservationDetailService(),
          id: idOf('5e', index),
          // Some of those from the old management system have no service of the settings.
          ...(index % 7 === 3
            ? { serviceId: null, kind: ReservationServiceKind.AutomaticPrice }
            : { serviceId: POOL_ENTRANCE, kind: ReservationServiceKind.Normal }),
          name: 'Ingresso piscina',
          quantity: 1,
          date: dayOf(firstDay),
          amount: total,
        },
      ];
  const lines = isSpot ? linesOf(row, index, index % 3) : [];
  const group = GROUPS.find(({ id }) => filterData[FilterField.IdGroup].includes(id));
  const entranceDays = isStarted
    ? Math.min(MAX_ENTRANCES, Math.round((lastDay - firstDay) / DAY) + 1)
    : 0;
  const lastLine = lines.at(-1);
  const firstLine = lines.at(0);
  return {
    ...new Reservation(),
    id: row.idBooking,
    bookingNumber: hidden.bookingNumber,
    reservationCode: codeOf(index),
    status: row.reservationStatus,
    channel: filterData[FilterField.Online].includes(OnlineFilter.No)
      ? BookingChannel.Manager
      : BookingChannel.Customer,
    isSeasonal: typologyOf(row) === BookingTypologyFilter.Seasonal,
    from: row.dateFrom && dayOf(firstDay),
    to: row.dateTo && dayOf(lastDay),
    customer: row.customerName
      ? {
          id: idOf('6f', index),
          fullName: row.customerName,
          email: customerEmailOf(row),
          phoneCountryCode: '+39',
          phone: `34011122${number}`,
          isBlacklisted: row.idBooking === WITH_BLACKLISTED_CUSTOMER,
          marketingConsent: CONSENTS[index % CONSENTS.length],
        }
      : null,
    paymentStatus,
    amounts: {
      subtotal: total,
      codeDiscount: 0,
      discountCode: null,
      manualDiscount: null,
      manualDiscountAmount: 0,
      surcharge: null,
      surchargeAmount: 0,
      priceOverride: null,
      total,
      deposit: paymentStatus === PaymentStatus.Partial ? paid : 0,
      paid,
      balanceDue: item.balanceDue,
      creditAmount: 0,
      prevalentPaymentMode:
        paymentStatus === PaymentStatus.Paid
          ? PAID_MODES[Math.floor(index / 3) % PAID_MODES.length]
          : paymentStatus === PaymentStatus.Partial && !isPaidWithoutMode(row)
            ? PaymentMode.Cash
            : null,
      isMarkedPaid: paymentStatus === PaymentStatus.Paid,
    },
    note: index % 2 ? null : 'Preferisce la prima fila.',
    noteUpdatedAt: index % 2 ? null : instantOf(lastWorkDay - 2 * DAY + 9 * HOUR),
    noteUpdatedBy: index % 2 ? null : idOf('7a', 0),
    customerTags: [[CustomerTag.Pets, CustomerTag.ArrowUp], [CustomerTag.Baby], []][index % 3],
    guests: GUESTS.slice(0, index % 3).map((guest, item) => ({
      ...guest,
      id: idOf('7b', index, item),
    })),
    lines,
    checkedInAt: isStarted ? instantOf(firstDay + 8.5 * HOUR) : null,
    checkedOutAt: isStarted && index % 2 ? instantOf(lastDay + 17 * HOUR) : null,
    isTrashed,
    trashedAt: isTrashed ? instantOf(lastDay + 3 * DAY + 9 * HOUR) : null,
    createdAt: instantOf(lastWorkDay - 20 * DAY + 10 * HOUR),
    createdBy: idOf('7a', 0),
    updatedAt: instantOf(lastWorkDay - 2 * DAY + 13.5 * HOUR),
    updatedByName: index % 4 === 3 ? null : STAFF_NAME,
    warnings: [],
    group: group
      ? {
          id: group.id,
          name: group.value,
          reservationCount: 2 + (index % 3),
        }
      : null,
    isRenewal: false,
    isSplitPart: false,
    kind: row.reservationKind,
    services,
    tables: [],
    receipts: paid
      ? [
          {
            id: idOf('8b', index, 1),
            issuedAt: instantOf(Math.min(firstDay, today - DAY) + 11 * HOUR + 12 * 60_000),
            amount: paid,
            isCancelled: false,
          },
          ...(index % 4 === 0
            ? [
                {
                  id: idOf('8b', index, 0),
                  issuedAt: instantOf(firstDay - DAY + 16 * HOUR),
                  amount: paid,
                  isCancelled: true,
                },
              ]
            : []),
        ]
      : [],
    entrances: Array.from({ length: entranceDays }, (_, day) => {
      const date = firstDay + (entranceDays - 1 - day) * DAY;
      const line = lines.find(({ to }) => !!to && Date.parse(to) >= date) ?? firstLine;
      return {
        enteredAt: instantOf(date + 8 * HOUR + (day % 2) * 75 * 60_000),
        spotLabel: line?.spotLabel ?? null,
        sectorName: line?.sectorName ?? null,
      };
    }),
    moves:
      lines.length > 1 && firstLine && lastLine
        ? [
            {
              id: idOf('9c', index),
              from: lastLine.from,
              to: lastLine.from,
              fromSpotId: firstLine.spotId,
              fromSpotLabel: firstLine.spotLabel,
              fromSectorName: firstLine.sectorName,
              toSpotId: lastLine.spotId,
              toSpotLabel: lastLine.spotLabel,
              toSectorName: lastLine.sectorName,
              movedAt: instantOf(lastWorkDay - DAY + 15 * HOUR),
            },
          ]
        : [],
    version: index + 1,
  };
}

/** The payments of the bookings that "Dividi conto", "Pagato" or an extra changed. */
export const changedEntries = new Map<string, LedgerEntry[]>();
/** The payment recorded by "Pagato" of each booking; without one, its first payment. */
const paidMarks = new Map<string, string | null>();

/** The payments of `reservationOf`: the whole total when paid, half of it in cash as a deposit. */
export function entriesOf(row: ReservationRow): LedgerEntry[] {
  const changed = changedEntries.get(row.idBooking ?? '');
  if (changed) {
    return changed;
  }
  const reservation = reservationOf(row);
  const paid = reservation.amounts?.paid ?? 0;
  if (!paid) {
    return [];
  }
  const isDeposit = reservation.paymentStatus === PaymentStatus.Partial;
  const mode = reservation.amounts?.prevalentPaymentMode ?? null;
  const isOldManagement = mode === null;
  const isManual = mode !== null && MANUAL_PAYMENT_MODES.includes(mode);
  const isWallet = mode === PaymentMode.PrepaidCard;
  return [
    {
      id: idOf('aa', RESERVATIONS.indexOf(row)),
      reservationId: reservation.id,
      type: isDeposit ? LedgerEntryType.Deposit : LedgerEntryType.Payment,
      mode,
      source: isOldManagement
        ? LedgerSource.OpeningBalance
        : isManual
          ? LedgerSource.Manual
          : isWallet
            ? LedgerSource.Wallet
            : LedgerSource.OnlineGateway,
      online: !isOldManagement && !isManual && !isWallet,
      amount: paid,
      occurredAt: reservation.createdAt,
      note: isOldManagement ? 'Incassi precedenti' : isDeposit ? 'Acconto alla prenotazione' : null,
      recordedByUserId: isManual ? idOf('7a', 0) : null,
    },
  ];
}

/**
 * `GET /api/booking/reservations/{id}`: a booking of the property of the token, also in the trash, as
 * the backend. 404 `booking.reservation_not_found` for any other id; 401 without a valid access token.
 */
export const reservationMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  return of(
    new HttpResponse({ status: 200, url: request.url, body: currentReservationOf(row) }),
  ).pipe(delay(300));
};

/**
 * `GET /api/booking/reservations?spotId=`: one page of the bookings of a spot, the latest first,
 * without those in the trash; the days as the backend writes them (`2027-07-15`).
 */
export const spotHistoryMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const idSpot = request.params.get('spotId');
  const page = Number(request.params.get('page') ?? 1);
  const pageSize = Number(request.params.get('pageSize') ?? DEFAULT_PAGE_SIZE);
  const found = RESERVATIONS.filter(
    ({ propertyId, idBooking }) =>
      propertyId === DEMO_PROPERTY.id && !trashedBookings.has(idBooking ?? ''),
  )
    .map(currentReservationOf)
    .filter(({ lines }) => lines.some(({ spotId }) => spotId === idSpot))
    .sort((first, second) => (second.from ?? '').localeCompare(first.from ?? ''));
  const items = found
    .slice((page - 1) * pageSize, page * pageSize)
    .map(({ id, status, customer, from, to, lines, amounts }): SpotHistoryItem => ({
      id,
      status,
      customerName: customer?.fullName ?? null,
      from,
      to,
      spotLabels: [...new Set(lines.flatMap(({ spotLabel }) => spotLabel ?? []))],
      total: amounts?.total ?? null,
      balanceDue: amounts?.balanceDue ?? null,
    }));
  const body = { total: found.length, page, pageSize, items };
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(300));
};

/**
 * `GET /api/booking/reservations/{id}/pdf`: an invented sheet with a few data of the booking, as the
 * requests doc asks for it. 404 `booking.reservation_not_found` for any other id.
 */
export const reservationPdfMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const { bookingNumber, customer, from, to, lines, amounts } = currentReservationOf(row);
  const sheet = pdfOf([
    'Riepilogo prenotazione (dati finti)',
    `Prenotazione ${bookingNumber}`,
    `Cliente: ${customer?.fullName ?? '-'}`,
    `Dal ${from} al ${to}`,
    ...lines.map(({ spotLabel, packageName }) => `Postazione ${spotLabel}: ${packageName}`),
    `Totale: ${amounts?.total} euro - Resta da pagare: ${amounts?.balanceDue} euro`,
  ]);
  const headers = new HttpHeaders({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="prenotazione-${bookingNumber}.pdf"`,
  });
  const body = new Blob([sheet], { type: 'application/pdf' });
  return of(new HttpResponse({ status: 200, url: request.url, headers, body })).pipe(delay(800));
};

/** One page with a line of text under the other. */
function pdfOf(texts: readonly string[]): string {
  const shown = texts.map((text) => `(${text.replace(/[()\\]/g, '\\$&')}) Tj T*`).join('\n');
  const stream = `BT /F1 12 Tf 20 TL 60 780 Td\n${shown}\nET`;
  return [
    '%PDF-1.4',
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj',
    `4 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream endobj`,
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj',
    'trailer<</Root 1 0 R>>',
    '%%EOF',
  ].join('\n');
}

/** How many lines `saveReservationMock` has added, for their ids. */
let newLines = 1000;

/** The bookings saved by `saveReservationMock`, in place of the ones made up from the list. */
export const savedReservations = new Map<string, Reservation>();

export function currentReservationOf(row: ReservationRow): Reservation {
  return savedReservations.get(row.idBooking ?? '') ?? reservationOf(row);
}

/** The checks on the name and the contacts of the customer or of a guest. */
function contactErrorsOf(
  field: string,
  contact: ReservationCustomerInput | ReservationGuest,
  nameMaxLength: number,
): MockFieldError[] {
  const errors: MockFieldError[] = [];
  if ((contact.fullName?.length ?? 0) > nameMaxLength) {
    errors.push({
      field: `${field}.fullName`,
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: nameMaxLength },
    });
  }
  if (contact.email != null && !isEmailAddress(contact.email)) {
    errors.push({ field: `${field}.email`, code: ApiErrorCode.ValidationEmail });
  }
  if (contact.phone != null && !PHONE_DIGITS.test(contact.phone)) {
    errors.push({ field: `${field}.phone`, code: ApiErrorCode.ValidationPhone });
  }
  if (contact.phoneCountryCode != null && !PHONE_PREFIX.test(contact.phoneCountryCode)) {
    errors.push({ field: `${field}.phoneCountryCode`, code: ApiErrorCode.ValidationPhonePrefix });
  }
  return errors;
}

/** The checks of the backend's `SaveReservationValidator` that the page can break. */
/** The backend has one code for the days upside down and for too many days. */
function isStayValid({ from, to }: { from: string | null; to: string | null }): boolean {
  const days = daysOf(from, to) ?? 0;
  return days > 0 && days <= MAX_RESERVATION_DAYS;
}

function saveErrorsOf(body: SaveReservationRequest): MockFieldError[] {
  const errors: MockFieldError[] = [];
  const customer = body.customer;
  if (!isStayValid(body)) {
    errors.push({ field: 'to', code: ApiErrorCode.ValidationEndBeforeStart });
  }
  if (customer) {
    errors.push(...contactErrorsOf('customer', customer, CUSTOMER_NAME_MAX_LENGTH));
  }
  if (body.guests.length > MAX_GUESTS) {
    errors.push({ field: 'guests', code: ApiErrorCode.ValidationInvalid });
  }
  body.guests.forEach((guest, index) => {
    if (!guest.fullName?.trim()) {
      errors.push({ field: `guests[${index}].fullName`, code: ApiErrorCode.ValidationRequired });
    }
    errors.push(...contactErrorsOf(`guests[${index}]`, guest, GUEST_NAME_MAX_LENGTH));
  });
  if (!body.spots.length && !body.services?.length) {
    errors.push({ field: 'spots', code: ApiErrorCode.ValidationRequired });
  }
  if (body.spots.length > MAX_RESERVATION_SPOTS) {
    errors.push({ field: 'spots', code: ApiErrorCode.ValidationInvalid });
  }
  body.spots.forEach((spot, index) => {
    if (spot.priceListId !== null && spot.agreementPriceListId !== null) {
      errors.push({ field: `spots[${index}].priceListId`, code: ApiErrorCode.ValidationRequired });
    }
    if (
      (spot.from === null) !== (spot.to === null) ||
      (spot.from && spot.to && spot.to < spot.from)
    ) {
      errors.push({ field: `spots[${index}].to`, code: ApiErrorCode.ValidationEndBeforeStart });
    }
  });
  const services = body.services ?? [];
  if (services.length > MAX_RESERVATION_SERVICES) {
    errors.push({ field: 'services', code: ApiErrorCode.ValidationInvalid });
  }
  services.forEach(({ quantity }, index) => {
    if (!quantity || quantity > MAX_SERVICE_QUANTITY) {
      errors.push({
        field: `services[${index}].quantity`,
        code: ApiErrorCode.ValidationOutOfRange,
      });
    }
  });
  if (services.some(({ date }) => date && (date < (body.from ?? '') || date > (body.to ?? '')))) {
    errors.push({ field: 'services', code: ApiErrorCode.ValidationOutOfRange });
  }
  if (
    body.priceOverride !== null &&
    (body.priceOverride < 0 || body.priceOverride > MAX_RESERVATION_PRICE)
  ) {
    errors.push({ field: 'priceOverride', code: ApiErrorCode.ValidationOutOfRange });
  }
  if ((body.note?.length ?? 0) > NOTE_MAX_LENGTH) {
    errors.push({
      field: 'note',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: NOTE_MAX_LENGTH },
    });
  }
  return errors;
}

function packageAmountOf(
  priceListId: string | null,
  from: string | null,
  to: string | null,
  dayPart: DayPart | null,
  unpaidDays: number,
): number {
  const days = Math.max(0, (daysOf(from, to) ?? 0) - unpaidDays);
  const price = agreementPriceOf(priceListId);
  if (price !== undefined) {
    return round((days * price) / (dayPart === null || dayPart === DayPart.FullDay ? 1 : 2));
  }
  const isOther = priceListId !== null && priceListId !== packageIdNamed(PACKAGE_NAME);
  return packagePriceOf(days, dayPart, isOther);
}

function additionalAmountOf({ priceListId, quantity }: ReservationAdditionalInput): number {
  return round((quantity ?? 1) * (agreementPriceOf(priceListId) ?? EXTRA_PRICE));
}

/**
 * The package of a spot, or its voucher when it is alone, and how much of it the voucher covers: never
 * more than its price.
 */
function spotPriceOf(
  spot: Pick<ReservationSpotInput, 'priceListId' | 'agreementPriceListId' | 'voucherPriceListId'>,
  ...stay: [string | null, string | null, DayPart | null, number]
): { price: number; covered: number } {
  const { priceListId, agreementPriceListId, voucherPriceListId } = spot;
  const price = packageAmountOf(priceListId ?? agreementPriceListId ?? voucherPriceListId, ...stay);
  return {
    price,
    covered: voucherPriceListId ? Math.min(price, packageAmountOf(voucherPriceListId, ...stay)) : 0,
  };
}

function unpaidDaysOf(releasedDays: readonly ReleasedDay[]): number {
  return releasedDays.filter(({ excludesFromPrice }) => excludesFromPrice).length;
}

/** The time slot of an hourly service that lasts so many minutes. */
function timeSlotOf(idService: string, minutes: number): string | null {
  const timeSlots = serviceToBook(idService, Language.It)?.timeSlots;
  return timeSlots?.find(({ durationMinutes }) => durationMinutes === minutes)?.idTimeSlot ?? null;
}

/**
 * A line for each service, in the order asked, at the price of the settings. The code of the error when
 * a variant or a duration is gone.
 */
export function serviceLinesOf(
  services: readonly (QuoteServiceRequest | ReservationServiceInput)[],
  language: string,
): QuoteLine[] | ApiErrorCode {
  const lines: QuoteLine[] = [];
  for (const { serviceId, variant, quantity, timeSlotId } of services) {
    const service = serviceToBook(serviceId, language);
    const chosen = service?.variants.find(({ variantName }) => variantName === variant);
    if (service && variant && !chosen) {
      return ApiErrorCode.PricingVariantNotFound;
    }
    const timeSlot = service?.timeSlots.find(({ idTimeSlot }) => idTimeSlot === timeSlotId);
    if (service && timeSlotId && !timeSlot) {
      return ApiErrorCode.PricingTimeSlotNotFound;
    }
    const unitPrice = (timeSlot?.price ?? service?.price ?? 0) + (chosen?.price ?? 0);
    lines.push({
      kind: QuoteLineKind.Service,
      refId: serviceId,
      spotId: null,
      description: [service?.serviceName, variant && `(${variant})`].filter(Boolean).join(' '),
      quantity,
      amount: round(unitPrice * (quantity ?? 1)),
    });
  }
  return lines;
}

/** A service of the booking as the limits count it. */
export function serviceInputOf({
  serviceId,
  quantity,
  date,
  timeSlotId,
}: ReservationDetailService): ReservationServiceInput {
  return { ...new ReservationServiceInput(), serviceId, quantity, date, timeSlotId };
}

/** The limits of the services that the booking goes past, each service by day. */
export function serviceLimitsOf(
  services: readonly ReservationServiceInput[],
  language: string,
): MockServiceLimit[] {
  const days = new Map(
    services.map(({ serviceId, date }) => [`${serviceId} ${date}`, { serviceId, date }]),
  );
  return [...days.values()].flatMap(({ serviceId, date }): MockServiceLimit[] => {
    const service = serviceToBook(serviceId, language);
    if (!service) {
      return [];
    }
    const day = date ?? '';
    const limitOf = (
      rule: ServiceLimitRule,
      limit: number | null = null,
      requested: number | null = null,
    ): MockServiceLimit => ({
      serviceId: serviceId ?? '',
      name: service.serviceName ?? '',
      date: day,
      rule,
      limit,
      requested,
    });
    const sameDay = services.filter(
      (other) => other.serviceId === serviceId && other.date === date,
    );
    const slotLimits = sameDay.flatMap(({ timeSlotId, quantity }) => {
      const slot = service.timeSlots.find(({ idTimeSlot }) => idTimeSlot === timeSlotId);
      return slot && slot.maxQuantity !== null && (quantity ?? 0) > slot.maxQuantity
        ? [limitOf(ServiceLimitRule.MaxPerSlot, slot.maxQuantity, quantity)]
        : [];
    });
    if (!service.bookingOptions.length) {
      return slotLimits;
    }
    const option = service.bookingOptions.find(
      ({ dateFrom, dateTo }) =>
        (!dateFrom || dateFrom.slice(0, 10) <= day) && (!dateTo || day <= dateTo.slice(0, 10)),
    );
    if (!option) {
      return [limitOf(ServiceLimitRule.NotAvailable)];
    }
    const requested = sameDay.reduce((sum, { quantity }) => sum + (quantity ?? 0), 0);
    const max = option.maxItemPerBookingQuantity;
    return max !== null && requested > max
      ? [limitOf(ServiceLimitRule.MaxItems, max, requested), ...slotLimits]
      : slotLimits;
  });
}

/**
 * The services of the request in place of those of the booking: the amount sent, or the price of the
 * settings.
 */
export function savedServicesOf(
  current: Reservation,
  services: readonly ReservationServiceInput[],
  language: string,
): ReservationDetailService[] {
  const lines = serviceLinesOf(services, language);
  return services.map((service, index): ReservationDetailService => {
    const read = current.services.find(({ id }) => id === service.lineId);
    const booked = serviceToBook(service.serviceId, language);
    const minutes = booked?.timeSlots.find(
      ({ idTimeSlot }) => idTimeSlot === service.timeSlotId,
    )?.durationMinutes;
    const line = Array.isArray(lines) ? lines[index] : null;
    return {
      ...(read ?? {
        ...new ReservationDetailService(),
        kind: booked?.kind ?? null,
      }),
      id: idOf('5d', (current.version ?? 0) + 1, index),
      serviceId: service.serviceId,
      name: line?.description || (read?.name ?? null),
      variant: service.variant,
      quantity: service.quantity,
      date: service.date,
      timeSlotId: service.timeSlotId,
      ...(service.startTime && minutes
        ? { slotStart: service.startTime, slotEnd: `${timeAfter(service.startTime, minutes)}:00` }
        : {}),
      amount: service.manualPrice ?? line?.amount ?? 0,
    };
  });
}

/**
 * `POST /api/catalog/quotes`, with the same prices as the save: 404 `pricing.price_list_not_found` for
 * a package that is gone and `pricing.variant_not_found` for a variant, 422
 * `pricing.package_not_for_sector` for one sold in no sector and `pricing.discount_not_valid` for a
 * wrong code; 401 without a valid access token.
 */
export const quoteMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { from, to, dayPart, spots, services, discountCode } = request.body as QuoteRequest;
  const chosen = spots.flatMap(({ priceListId }) =>
    priceListId ? [packageToBook(priceListId, languageOf(request))] : [],
  );
  if (chosen.includes(null)) {
    return problem(request, 404, ApiErrorCode.PricingPriceListNotFound);
  }
  if (chosen.some((item) => item?.isSold === false)) {
    return problem(request, 422, ApiErrorCode.PricingPackageNotForSector);
  }
  const serviceLines = serviceLinesOf(services, languageOf(request));
  if (!Array.isArray(serviceLines)) {
    return problem(request, 404, serviceLines);
  }
  const spotLines = spots.flatMap((spot): QuoteLine[] => {
    const { spotId, manualPrice, voucherPriceListId, voucherAdditionals } = spot;
    const { price, covered } = spotPriceOf(spot, from, to, dayPart, spot.absences.length);
    const lineOf = (kind: QuoteLineKind, refId: string | null, amount: number): QuoteLine => ({
      ...new QuoteLine(),
      kind,
      refId,
      spotId,
      amount,
    });
    const articles = voucherAdditionals.map((item) =>
      lineOf(QuoteLineKind.VoucherAdditional, item.priceListId, additionalAmountOf(item)),
    );
    return [
      lineOf(
        QuoteLineKind.Package,
        spot.priceListId ?? spot.agreementPriceListId ?? voucherPriceListId,
        manualPrice ?? price,
      ),
      ...(voucherPriceListId || articles.length
        ? [lineOf(QuoteLineKind.Voucher, voucherPriceListId, -covered - amountOfAll(articles))]
        : []),
      ...articles,
      ...spot.additionals.map((item) =>
        lineOf(QuoteLineKind.Additional, item.priceListId, additionalAmountOf(item)),
      ),
    ];
  });
  const lines = [...spotLines, ...serviceLines];
  const subtotal = round(lines.reduce((sum, { amount }) => sum + (amount ?? 0), 0));
  const discount = discountCode ? codeDiscountOf(discountCode, subtotal) : 0;
  if (discount === null) {
    return problem(request, 422, ApiErrorCode.PricingDiscountNotValid);
  }
  const body = { lines, subtotal, discount: discountCode ? { amount: discount } : null };
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(300));
};

/** What a line keeps of its spot. */
function lineSpotOf(spot: MapSpot): Partial<ReservationDetailLine> {
  return {
    spotId: spot.id,
    spotLabel: spot.label,
    spotType: spot.spotType,
    sectorId: spot.sectorId,
    sectorName: SECTORS.find(({ idSector }) => idSector === spot.sectorId)?.sectorName ?? null,
    isArea: spot.isArea === true,
  };
}

/**
 * The lines of the spots of the request, in its order: the others are taken away from the booking. A
 * spot already there, in more periods than before, has a new line for each period more; a spot of the
 * map that was not there has one too.
 */
function linesLeftOf(
  lines: readonly ReservationDetailLine[],
  { spots }: SaveReservationRequest,
): ReservationDetailLine[] {
  const left = [...lines];
  return spots.flatMap((spot, index): ReservationDetailLine | ReservationDetailLine[] => {
    const same = left.filter(({ spotId }) => spotId === spot.spotId);
    const line = same.find(({ from, to }) => from === spot.from && to === spot.to) ?? same.at(0);
    if (line) {
      return left.splice(left.indexOf(line), 1);
    }
    const source = lines.find(({ spotId }) => spotId === spot.spotId);
    const added = mapSpotOf(spot.spotId ?? '');
    if (!source && added && added.beachElementId === null) {
      return {
        ...new ReservationDetailLine(),
        ...lineSpotOf(added),
        id: idOf('1a', newLines++),
        lineNumber: String(index + 1),
        from: spot.from,
        to: spot.to,
        seats: added.isArea ? (spot.seats ?? 1) : 1,
      };
    }
    return source
      ? {
          ...source,
          id: `${source.id?.slice(0, -4)}${String(newLines++).padStart(4, '0')}`,
          lineNumber: String(index + 1),
          additionals: source.additionals.filter(({ priceListId }) => priceListId !== null),
          releasedDays: [],
          freedDates: [],
        }
      : [];
  });
}

/** The lines on a spot of the bookings that are neither the one given nor cancelled or in the trash. */
function linesOfOthersOn(
  spotId: string | null,
  idReservation: string | null,
): ReservationDetailLine[] {
  return RESERVATIONS.filter(
    ({ propertyId, idBooking }) =>
      propertyId === DEMO_PROPERTY.id &&
      idBooking !== idReservation &&
      !trashedBookings.has(idBooking ?? ''),
  )
    .map(currentReservationOf)
    .filter(({ status }) => status !== ReservationStatus.Cancelled)
    .flatMap(({ lines }) => lines.filter((line) => line.spotId === spotId));
}

/** The days, among those asked, on which another booking of the list has the spot. */
export function daysOfOthersOn(
  spotId: string,
  days: readonly string[],
  dayPart: string,
  idExcluded: string | null,
): string[] {
  const lines = linesOfOthersOn(spotId, idExcluded).filter(
    (line) =>
      !line.isArea &&
      (dayPart === DayPart.FullDay || line.dayPart === DayPart.FullDay || line.dayPart === dayPart),
  );
  return days.filter((day) =>
    lines.some(
      ({ from, to }) => String(from).slice(0, 10) <= day && day <= String(to).slice(0, 10),
    ),
  );
}

/** The days, of the spots new or changed, on which another booking has them; an area has seats for more. */
function spotConflictsOf(
  read: Reservation,
  spots: readonly Pick<ReservationSpotInput, 'spotId' | 'from' | 'to'>[],
): ApiSpotConflict[] {
  return spots
    .filter(
      ({ spotId, from, to }) =>
        !read.lines.some((line) => line.spotId === spotId && line.from === from && line.to === to),
    )
    .flatMap(({ spotId, from, to }) =>
      linesOfOthersOn(spotId, read.id)
        .filter(({ isArea }) => !isArea)
        .flatMap((line) => {
          const days: ApiSpotConflict[] = [];
          const last = Math.min(Date.parse(String(to)), Date.parse(String(line.to)));
          const first = Math.max(Date.parse(String(from)), Date.parse(String(line.from)));
          for (let day = first; day <= last; day += DAY) {
            days.push({ spotId: spotId ?? '', label: line.spotLabel ?? '', day: dayOf(day) });
          }
          return days;
        }),
    )
    .slice(0, MAX_SPOT_CONFLICTS);
}

/** The first spot without a package that changes: the price agreed for it stays only while it is the same. */
function lineWithoutPackageOf(
  read: Reservation,
  current: Reservation,
  body: SaveReservationRequest,
): ReservationDetailLine | undefined {
  return current.lines.find((line, index) => {
    const spot = body.spots.at(index);
    return (
      spot?.priceListId === null &&
      spot.agreementPriceListId === null &&
      spot.voucherPriceListId === null &&
      !(
        line.priceListId === null &&
        read.lines.some(({ id }) => id === line.id) &&
        spot.from === line.from &&
        spot.to === line.to &&
        spot.manualPrice === null &&
        spot.agreementPartnerId === line.agreementPartnerId &&
        spot.voucherPriceListId === line.voucherPriceListId &&
        (body.dayPart ?? DayPart.FullDay) === line.dayPart &&
        body.seasonal === current.isSeasonal &&
        line.additionals.every(
          ({ priceListId, quantity }) =>
            priceListId === null ||
            spot.additionals.some(
              (additional) =>
                additional.priceListId === priceListId && additional.quantity === quantity,
            ),
        )
      )
    );
  });
}

/**
 * `current` with what the request changes: customer (the same by its id, otherwise a new contact),
 * days, part of the day, package, agreement, voucher and additionals of each spot in the order of the
 * lines, seasonal, price applied, note and icons; a new version, edited now.
 */
function savedOf(
  current: Reservation,
  body: SaveReservationRequest,
  language: string,
): Reservation {
  const customer = body.customer;
  const now = new Date().toISOString();
  const amounts = current.amounts;
  const lines = current.lines.map((line, index) => {
    const spot = body.spots.at(index);
    if (!spot || (!spot.priceListId && !spot.agreementPriceListId && !spot.voucherPriceListId)) {
      return line;
    }
    // A spot with other days or another part of the day is made again: the absences not taken are lost
    // and the days freed by the check-out are taken again.
    const isKept =
      spot.from === line.from &&
      spot.to === line.to &&
      (body.dayPart ?? DayPart.FullDay) === line.dayPart;
    const releasedDays = isKept ? line.releasedDays : [];
    const { price, covered } = spotPriceOf(
      spot,
      spot.from,
      spot.to,
      body.dayPart,
      unpaidDaysOf(releasedDays),
    );
    const savedAdditionalOf = (item: ReservationAdditionalInput): ReservationDetailAdditional => ({
      ...item,
      name: additionalItemNameOf(item.priceListId) ?? agreementItemNameOf(item.priceListId),
      amount: additionalAmountOf(item),
    });
    return {
      ...line,
      releasedDays,
      freedDates: isKept ? line.freedDates : [],
      packageName: spot.priceListId
        ? (packageToBook(spot.priceListId, language)?.name ?? null)
        : agreementItemNameOf(spot.agreementPriceListId),
      amount: round(price - covered),
      voucherName: agreementItemNameOf(spot.voucherPriceListId),
      voucherAmount: spot.voucherPriceListId ? covered : null,
      additionals: [
        ...spot.additionals.map(savedAdditionalOf),
        ...line.additionals.filter(({ priceListId }) => priceListId === null),
      ],
      voucherAdditionals: spot.voucherAdditionals.map(savedAdditionalOf),
    };
  });
  const spotsAmount = lines
    .flatMap((line) => [line, ...line.additionals])
    .reduce((sum, { amount }) => sum + (amount ?? 0), 0);
  const formServices = body.services
    ? savedServicesOf(current, body.services, language)
    : current.services.filter(({ isPaidWithCard }) => !isPaidWithCard);
  const cardServices = cardServicesOf(current);
  const services = [...formServices, ...cardServices];
  const subtotal = round(
    formServices.reduce((sum, { amount }) => sum + (amount ?? 0), spotsAmount),
  );
  const codeDiscount = body.discountCode
    ? (codeDiscountOf(body.discountCode, body.services ? subtotal : spotsAmount) ?? 0)
    : 0;
  const manualDiscountAmount = Math.min(
    amountOf(body.manualDiscount, subtotal),
    Math.max(0, subtotal - codeDiscount),
  );
  const surchargeAmount = amountOf(body.surcharge, subtotal);
  const total = amounts
    ? round(
        (body.priceOverride ??
          Math.max(0, subtotal - codeDiscount - manualDiscountAmount + surchargeAmount)) +
          amountOfAll(current.extras) +
          amountOfAll(cardServices),
      )
    : null;
  return {
    ...current,
    isSeasonal: body.seasonal,
    from: body.from,
    to: body.to,
    customer:
      !customer || customer.isGeneric
        ? null
        : customer.customerId
          ? customer.customerId === current.customer?.id
            ? current.customer
            : mockCustomerOf(customer.customerId)
          : {
              ...new ReservationDetailCustomer(),
              id: idOf('6f', RESERVATIONS.length + savedReservations.size),
              fullName: customer.fullName,
              email: customer.email,
              phoneCountryCode: customer.phoneCountryCode,
              phone: customer.phone,
              isBlacklisted: false,
              marketingConsent: MarketingConsent.Unknown,
            },
    amounts: amounts && {
      ...amounts,
      subtotal,
      discountCode: body.discountCode && savedCodeOf(body.discountCode),
      codeDiscount,
      manualDiscount: body.manualDiscount,
      manualDiscountAmount,
      surcharge: body.surcharge,
      surchargeAmount,
      priceOverride: body.priceOverride,
      total,
      balanceDue: total === null ? amounts.balanceDue : round(total - (amounts.paid ?? 0)),
    },
    note: body.note,
    noteUpdatedAt: body.note === current.note ? current.noteUpdatedAt : now,
    customerTags: [...body.customerTags],
    services,
    guests: body.guests.map((guest, index) => ({
      ...guest,
      id: guest.id ?? idOf('7c', (current.version ?? 0) + 1, index),
    })),
    lines: lines.map((line, index) => {
      const spot = body.spots[index];
      return spot
        ? {
            ...line,
            from: spot.from,
            to: spot.to,
            dayPart: body.dayPart ?? DayPart.FullDay,
            priceListId: spot.priceListId,
            agreementPartnerId: spot.agreementPartnerId,
            agreementPriceListId: spot.agreementPriceListId,
            voucherPriceListId: spot.voucherPriceListId,
          }
        : line;
    }),
    updatedAt: now,
    updatedByName: STAFF_NAME,
    version: (current.version ?? 0) + 1,
  };
}

/**
 * `PUT /api/booking/reservations/{id}`: saves a booking of `reservationMock` until the page is
 * reloaded, as the backend: 404 `booking.reservation_not_found` for any other id or one in the trash,
 * 409 `booking.reservation_cancelled` for a cancelled one, 412 `booking.version_conflict` when
 * `If-Match` is not its version, 400 `validation.failed` with the errors of the fields, 422
 * `booking.customer_name_required` for a new contact without a name, `booking.package_required` for
 * a changed spot without a package and `pricing.package_not_for_sector` for a new package sold in no
 * sector, 404 `pricing.price_list_not_found` for one that is gone, 409 `booking.spot_unavailable` with
 * the days on which another booking has a spot, `booking.area_full` for more seats than an area has
 * and `booking.service_capacity_exceeded` for the services past their limits and not confirmed, 404
 * `booking.spot_not_found` for a spot not on the map and `pricing.variant_not_found` for a variant of
 * a service; 401 without a valid access token.
 */
export const saveReservationMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const read = currentReservationOf(row);
  if (read.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const expected = ifMatchOf(request.headers);
  if (expected !== null && expected !== String(read.version)) {
    return problem(request, 412, ApiErrorCode.BookingVersionConflict, {
      args: { version: read.version ?? 0 },
    });
  }
  const saved = savedReservationOf(request, read, request.body as SaveReservationRequest);
  if (saved instanceof Observable) {
    return saved;
  }
  savedReservations.set(idReservation, saved);
  return of(new HttpResponse({ status: 200, url: request.url, body: saved })).pipe(delay(600));
};

/**
 * `POST /api/booking/reservations`: a new booking confirmed, not paid, with the checks and the errors of
 * `saveReservationMock`, whose fields start with `reservation.`; it stays in the list and on its page
 * until the page is reloaded. 422 `booking.customer_name_required` also without a customer; 401 without
 * a valid access token.
 */
export const createReservationMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { reservation: body } = request.body as CreateReservationRequest;
  if (!body.customer) {
    return problem(request, 422, ApiErrorCode.BookingCustomerNameRequired);
  }
  const now = new Date().toISOString();
  const created = savedReservationOf(
    request,
    {
      ...new Reservation(),
      id: crypto.randomUUID(),
      status: ReservationStatus.Confirmed,
      channel: BookingChannel.Manager,
      kind: body.spots.length ? ReservationKind.Spot : ReservationKind.Service,
      paymentStatus: PaymentStatus.Unpaid,
      amounts: { ...new ReservationDetailAmounts(), paid: 0, deposit: 0, isMarkedPaid: false },
      createdAt: now,
      createdBy: idOf('7a', 0),
    },
    body,
    'reservation.',
  );
  if (created instanceof Observable) {
    return created;
  }
  const row: ReservationRow = {
    propertyId: DEMO_PROPERTY.id,
    idBooking: created.id,
    customerName: created.customer?.fullName ?? null,
    reservationKind: created.kind,
    dateFrom: `${created.from}T00:00:00.000Z`,
    dateTo: `${created.to}T00:00:00.000Z`,
    agreementName: null,
    reservationStatus: created.status,
  };
  RESERVATIONS.push(row);
  changedEntries.set(created.id ?? '', []);
  splitItems.set(created.id ?? '', {
    spotLabels: created.lines.flatMap(({ spotLabel }) => spotLabel ?? []),
    total: created.amounts?.total ?? null,
    balanceDue: created.amounts?.balanceDue ?? null,
    paymentStatus: PaymentStatus.Unpaid,
  });
  const saved: Reservation = {
    ...created,
    bookingNumber: hiddenDataOf(row).bookingNumber,
    reservationCode: codeOf(RESERVATIONS.indexOf(row)),
  };
  savedReservations.set(created.id ?? '', saved);
  return of(new HttpResponse({ status: 201, url: request.url, body: saved })).pipe(delay(600));
};

/** In the blacklist, by its id or by the email or the phone of a new contact. */
function isBlacklisted({ customerId, email, phone }: ReservationCustomerInput): boolean {
  const row = rowOf(WITH_BLACKLISTED_CUSTOMER);
  const listed = row && reservationOf(row).customer;
  return (
    !!listed &&
    (customerId
      ? customerId === listed.id
      : (!!email && email.toLowerCase() === listed.email?.toLowerCase()) ||
        (!!phone && phone === listed.phone))
  );
}

/**
 * As asked in section 33 of the requests: 404 for a package or a voucher that is not of the hotel of its
 * spot, 422 `pricing.voucher_min_days` for a voucher in a booking shorter than it asks, unless it had it
 * with the same days.
 */
function agreementProblemOf(
  request: HttpRequest<unknown>,
  read: Reservation,
  body: SaveReservationRequest,
): Observable<HttpEvent<unknown>> | null {
  const days = daysOf(body.from, body.to) ?? 0;
  const isSameStay = read.from === body.from && read.to === body.to;
  const readVouchers = read.lines.map(({ voucherPriceListId }) => voucherPriceListId);
  for (const { agreementPartnerId, agreementPriceListId, voucherPriceListId } of body.spots) {
    const lists = agreementPriceListsOf(agreementPartnerId);
    if (
      agreementPriceListId &&
      !lists?.priceList?.packages.some(({ id }) => id === agreementPriceListId)
    ) {
      return problem(request, 404, ApiErrorCode.PricingPriceListNotFound);
    }
    const voucher = lists?.voucher?.packages.find(({ id }) => id === voucherPriceListId);
    if (voucherPriceListId && !voucher) {
      return problem(request, 404, ApiErrorCode.PricingVoucherNotFound);
    }
    if (
      voucher &&
      days < (voucher.minBookingDays ?? 0) &&
      !(isSameStay && readVouchers.includes(voucher.id))
    ) {
      return problem(request, 422, ApiErrorCode.PricingVoucherMinDays, {
        args: { name: voucher.value, min: voucher.minBookingDays ?? 0 },
      });
    }
  }
  return null;
}

/** `read` with what the request changes, or the refusal of the backend. */
function savedReservationOf(
  request: HttpRequest<unknown>,
  read: Reservation,
  body: SaveReservationRequest,
  fieldPrefix = '',
): Reservation | Observable<HttpEvent<unknown>> {
  const current = { ...read, lines: linesLeftOf(read.lines, body) };
  const errors = saveErrorsOf(body).map((error) => ({
    ...error,
    field: `${fieldPrefix}${error.field}`,
  }));
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const customer = body.customer;
  if (customer && !customer.isGeneric && !customer.customerId && !customer.fullName?.trim()) {
    return problem(request, 422, ApiErrorCode.BookingCustomerNameRequired);
  }
  if (
    customer &&
    !customer.isGeneric &&
    !body.confirmBlacklisted &&
    !(customer.customerId && customer.customerId === read.customer?.id) &&
    isBlacklisted(customer)
  ) {
    return problem(request, 409, ApiErrorCode.BookingCustomerBlacklisted);
  }
  if (current.lines.length !== body.spots.length) {
    return problem(request, 404, ApiErrorCode.BookingSpotNotFound);
  }
  const lineWithoutPackage = lineWithoutPackageOf(read, current, body);
  if (lineWithoutPackage) {
    const { spotId, spotLabel } = lineWithoutPackage;
    return problem(request, 422, ApiErrorCode.BookingPackageRequired, {
      args: { spotId: spotId ?? '', label: spotLabel ?? '' },
    });
  }
  const language = languageOf(request);
  for (const [index, { priceListId }] of body.spots.entries()) {
    if (priceListId === null || priceListId === current.lines.at(index)?.priceListId) {
      continue;
    }
    const chosen = packageToBook(priceListId, language);
    if (!chosen) {
      return problem(request, 404, ApiErrorCode.PricingPriceListNotFound);
    }
    if (!chosen.isSold) {
      return problem(request, 422, ApiErrorCode.PricingPackageNotForSector);
    }
  }
  const agreementProblem = agreementProblemOf(request, read, body);
  if (agreementProblem) {
    return agreementProblem;
  }
  const amounts = current.amounts;
  if (
    amounts &&
    body.discountCode &&
    body.discountCode !== amounts.discountCode &&
    codeDiscountOf(body.discountCode, amounts.subtotal ?? 0) === null
  ) {
    return problem(request, 422, ApiErrorCode.PricingDiscountNotValid);
  }
  const full = current.lines.find(({ spotId, isArea, seats }) => {
    const capacity = mapSpotOf(spotId ?? '')?.areaSeatCount ?? null;
    return isArea && capacity !== null && (seats ?? 1) > capacity;
  });
  if (full) {
    return problem(request, 409, ApiErrorCode.BookingAreaFull, {
      args: {
        spotId: full.spotId ?? '',
        label: full.spotLabel ?? '',
        capacity: mapSpotOf(full.spotId ?? '')?.areaSeatCount ?? 0,
      },
    });
  }
  const conflicts = spotConflictsOf(read, body.spots);
  if (conflicts.length) {
    return problem(request, 409, ApiErrorCode.BookingSpotUnavailable, { args: { conflicts } });
  }
  const services = body.services ?? [];
  const serviceLines = serviceLinesOf(services, language);
  if (!Array.isArray(serviceLines)) {
    return problem(request, 404, serviceLines);
  }
  const violations = serviceLimitsOf(
    [...services, ...cardServicesOf(current).map(serviceInputOf)],
    language,
  );
  if (violations.length && !body.confirmCapacity) {
    return problem(request, 409, ApiErrorCode.BookingServiceCapacityExceeded, {
      args: { violations },
    });
  }
  return savedOf(current, body, language);
}

/**
 * `POST /api/booking/reservations/repeat-plan`: the days of the week asked, as periods of days in a
 * row, with those taken by the other bookings of the spot. It saves nothing. 400 `validation.failed`
 * with the days upside down or without a day of the week; 401 without a valid access token.
 */
export const repeatPlanMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { spotId, from, to, weekdays, excludeReservationId } = request.body as RepeatPlanRequest;
  const errors: MockFieldError[] = [];
  if (!isStayValid({ from, to })) {
    errors.push({ field: 'to', code: ApiErrorCode.ValidationEndBeforeStart });
  }
  if (!weekdays.length || weekdays.some((weekday) => weekday < 1 || weekday > 7)) {
    errors.push({ field: 'weekdays', code: ApiErrorCode.ValidationInvalid });
  }
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const others = linesOfOthersOn(spotId, excludeReservationId);
  const blocks: RepeatBlock[] = [];
  for (let time = Date.parse(String(from)); time <= Date.parse(String(to)); time += DAY) {
    if (!weekdays.includes(new Date(time).getUTCDay() || 7)) {
      continue;
    }
    const day = dayOf(time);
    if (blocks.at(-1)?.to !== dayOf(time - DAY)) {
      blocks.push({ from: day, to: day, busyDays: [] });
    }
    const block = blocks[blocks.length - 1];
    block.to = day;
    if (others.some((line) => (line.from ?? '') <= day && day <= (line.to ?? ''))) {
      block.busyDays.push(day);
    }
  }
  return of(new HttpResponse({ status: 200, url: request.url, body: { spotId, blocks } })).pipe(
    delay(500),
  );
};

/** The days from today that the check-out frees, without those given away already. */
function freedDatesOf({ from, to, isArea, releasedDays }: ReservationDetailLine): string[] {
  const released = releasedDays.map(({ date }) => date);
  const dates: string[] = [];
  const first = Math.max(Date.parse(String(from)), Date.parse(todayOf()));
  for (let day = first; !isArea && day <= Date.parse(String(to)); day += DAY) {
    dates.push(dayOf(day));
  }
  return dates.filter((date) => !released.includes(date));
}

/**
 * `POST /api/booking/reservations/{id}/check-in` and `/check-out`, as the backend: the check-in keeps its
 * first time, the check-out sets the check-in too when it is missing and frees the days from today
 * (`freedDates`, requested); a new version. 404
 * `booking.reservation_not_found` for a booking not there or in the trash, 409
 * `booking.reservation_cancelled` for a cancelled one; 401 without a valid access token.
 */
function checkMock(
  request: HttpRequest<unknown>,
  idReservation: string,
  isCheckOut: boolean,
): Observable<HttpEvent<unknown>> {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const now = new Date().toISOString();
  const checked: Reservation = {
    ...current,
    checkedInAt: current.checkedInAt ?? now,
    checkedOutAt: isCheckOut ? now : current.checkedOutAt,
    lines: isCheckOut
      ? current.lines.map((line) => ({ ...line, freedDates: freedDatesOf(line) }))
      : current.lines,
    version: (current.version ?? 0) + 1,
  };
  savedReservations.set(idReservation, checked);
  return of(new HttpResponse({ status: 200, url: request.url, body: checked })).pipe(delay(400));
}

export const checkInMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => checkMock(request, idReservation, false);

export const checkOutMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => checkMock(request, idReservation, true);

/** The mode that paid the most. */
export function prevalentModeOf(entries: readonly LedgerEntry[]): PaymentMode | null {
  const paidWith = (mode: PaymentMode | null) =>
    entries.reduce((sum, entry) => sum + (entry.mode === mode ? (entry.amount ?? 0) : 0), 0);
  return entries
    .map(({ mode }) => mode)
    .reduce<PaymentMode | null>(
      (best, mode) => (best && paidWith(best) >= paidWith(mode) ? best : mode),
      null,
    );
}

/**
 * `POST /api/booking/reservations/{id}/mark-paid` (`{ mode }`) and its `DELETE`, as the backend: what is
 * left to pay becomes a payment of now, the last of the booking, and the `DELETE` takes it away. 400 for a
 * mode not chosen by hand, 404 and 409 as the check-in, 409 `booking.already_marked_paid` or
 * `booking.not_marked_paid`, 422 `booking.nothing_to_pay`; 401 without a valid access token.
 */
export const markPaidMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const isPaid = request.method === HttpMethod.Post;
  const { mode = null } = (request.body ?? {}) as { mode?: PaymentMode | null };
  if (mode !== null && !MANUAL_PAYMENT_MODES.includes(mode)) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'mode', code: ApiErrorCode.ValidationInvalid }],
    });
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  const { amounts } = current;
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  if (isPaid === (amounts?.isMarkedPaid === true)) {
    return problem(
      request,
      409,
      isPaid ? ApiErrorCode.BookingAlreadyMarkedPaid : ApiErrorCode.BookingNotMarkedPaid,
    );
  }
  const balanceDue = amounts?.balanceDue ?? 0;
  if (isPaid && balanceDue <= 0) {
    return problem(request, 422, ApiErrorCode.BookingNothingToPay);
  }
  const recorded = entriesOf(row);
  const payment = manualPaymentOf(idReservation, balanceDue, mode);
  const paidMark = paidMarks.get(idReservation) ?? recorded.at(0)?.id;
  const entries = isPaid ? [...recorded, payment] : recorded.filter(({ id }) => id !== paidMark);
  paidMarks.set(idReservation, isPaid ? payment.id : null);
  const paid = round(entries.reduce((sum, { amount }) => sum + (amount ?? 0), 0));
  const answer: Reservation = {
    ...current,
    paymentStatus: isPaid
      ? PaymentStatus.Paid
      : paid > 0
        ? PaymentStatus.Partial
        : PaymentStatus.Unpaid,
    amounts: amounts && {
      ...amounts,
      paid,
      balanceDue: round(balanceDue + (amounts.paid ?? 0) - paid),
      prevalentPaymentMode: prevalentModeOf(entries),
      isMarkedPaid: isPaid,
    },
    version: (current.version ?? 0) + 1,
  };
  changedEntries.set(idReservation, entries);
  savedReservations.set(idReservation, answer);
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(400));
};

function manualPaymentOf(
  idReservation: string,
  amount: number | null,
  mode: PaymentMode | null,
  note: string | null = null,
): LedgerEntry {
  return {
    ...new LedgerEntry(),
    id: crypto.randomUUID(),
    reservationId: idReservation,
    type: LedgerEntryType.Payment,
    mode,
    source: LedgerSource.Manual,
    amount,
    occurredAt: new Date().toISOString(),
    note,
    recordedByUserId: idOf('7a', 0),
  };
}

function paymentErrorsOf(
  { amount = null, mode = null, note = null }: Partial<UpdateEntryRequest>,
  limitCode = ApiErrorCode.ValidationInvalid,
): MockFieldError[] {
  return [
    (amount === null || amount <= 0 || amount > PAYMENT_MAX_AMOUNT) && {
      field: 'amount',
      code: limitCode,
    },
    amount !== null &&
      round(amount) !== amount && { field: 'amount', code: ApiErrorCode.ValidationInvalid },
    mode !== null &&
      !MANUAL_PAYMENT_MODES.includes(mode) && {
        field: 'mode',
        code: ApiErrorCode.ValidationInvalid,
      },
    (note ?? '').length > PAYMENT_NOTE_MAX_LENGTH && {
      field: 'note',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: PAYMENT_NOTE_MAX_LENGTH },
    },
  ].filter((error) => error !== false);
}

/** Now for today, else noon in Italy. */
function occurredOn(date: string): string {
  return date === todayOf() ? new Date().toISOString() : `${date}T10:00:00.000Z`;
}

/**
 * `POST /api/booking/reservations/{id}/payments` (`RecordPaymentRequest`), as the backend: 400 for a
 * wrong amount, mode or note, 404 and 409 as the check-in, 409 `booking.payment_exceeds_balance` for
 * an amount over what is left to pay and not confirmed.
 */
export const recordPaymentMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<RecordPaymentRequest>;
  const { amount = null, mode = null, date = null, isDeposit = false } = body;
  const note = body.note?.trim() || null;
  const errors = paymentErrorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  const { amounts } = current;
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const balanceDue = amounts?.balanceDue ?? 0;
  const taken = amount ?? 0;
  if (taken > balanceDue && !body.confirmOverBalance) {
    return problem(request, 409, ApiErrorCode.BookingPaymentExceedsBalance, {
      args: { balanceDue },
    });
  }
  const payment: LedgerEntry = {
    ...manualPaymentOf(idReservation, taken, mode, note),
    ...(isDeposit && { type: LedgerEntryType.Deposit }),
    ...(date !== null && { occurredAt: occurredOn(date) }),
  };
  const entries = [...entriesOf(row), payment];
  const left = round(balanceDue - taken);
  const answer: Reservation = {
    ...current,
    paymentStatus: left > 0 ? PaymentStatus.Partial : PaymentStatus.Paid,
    amounts: amounts && {
      ...amounts,
      paid: round((amounts.paid ?? 0) + taken),
      deposit: round((amounts.deposit ?? 0) + (isDeposit ? taken : 0)),
      balanceDue: left,
      prevalentPaymentMode: prevalentModeOf(entries),
    },
    version: (current.version ?? 0) + 1,
  };
  changedEntries.set(idReservation, entries);
  savedReservations.set(idReservation, answer);
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(400));
};

/**
 * `PUT /api/payment/entries/{id}` (`UpdateEntryRequest`) and its `DELETE`, as the backend: the payment
 * is written again under a new id, an online one with its mode, and "Pagato" goes off when the booking
 * is paid less. 400 with the fields not valid, 404 `payment.entry_not_found`, 409 for a refund, for a
 * payment that does not change (`payment.entry_not_voidable`) and, as asked in section 27 of the
 * requests, for one raised over what is left to pay and not confirmed; 401 without a valid access token.
 */
export const paymentEntryMock = (
  request: HttpRequest<unknown>,
  idEntry: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<UpdateEntryRequest>;
  const isDeleted = request.method === HttpMethod.Delete;
  const errors = isDeleted ? [] : paymentErrorsOf(body, ApiErrorCode.ValidationOutOfRange);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const row = RESERVATIONS.find((other) => entriesOf(other).some(({ id }) => id === idEntry));
  const recorded = row ? entriesOf(row) : [];
  const entry = recorded.find(({ id }) => id === idEntry);
  if (!row || !entry) {
    return problem(request, 404, ApiErrorCode.PaymentEntryNotFound);
  }
  if (entry.type === LedgerEntryType.Refund) {
    return problem(request, 409, ApiErrorCode.PaymentRefundNotVoidable);
  }
  if (
    (entry.type !== LedgerEntryType.Deposit && entry.type !== LedgerEntryType.Payment) ||
    (entry.source !== LedgerSource.Manual &&
      entry.source !== LedgerSource.OnlineGateway &&
      entry.source !== LedgerSource.PaymentLink)
  ) {
    return problem(request, 409, ApiErrorCode.PaymentEntryNotVoidable);
  }
  const { amount = null, mode = null, date = null } = body;
  const difference = round((isDeleted ? 0 : (amount ?? 0)) - (entry.amount ?? 0));
  const current = currentReservationOf(row);
  const { amounts } = current;
  if (difference > Math.max(0, amounts?.balanceDue ?? 0) && !body.confirmOverBalance) {
    return problem(request, 409, ApiErrorCode.BookingPaymentExceedsBalance, {
      args: { balanceDue: round((amounts?.balanceDue ?? 0) + (entry.amount ?? 0)) },
    });
  }
  const isSameDay =
    entry.occurredAt !== null &&
    date === dayOf(Date.parse(utcDayStart(new Date(entry.occurredAt))));
  const changed: LedgerEntry = {
    ...entry,
    id: crypto.randomUUID(),
    amount,
    mode: entry.online ? entry.mode : mode,
    occurredAt: isSameDay || date === null ? entry.occurredAt : occurredOn(date),
    note: body.note?.trim() || null,
    recordedByUserId: idOf('7a', 0),
  };
  const entries = recorded.flatMap((other) => (other !== entry ? other : isDeleted ? [] : changed));
  const idBooking = row.idBooking ?? '';
  const paid = round((amounts?.paid ?? 0) + difference);
  const balanceDue = round((amounts?.balanceDue ?? 0) - difference);
  if (difference < 0) {
    paidMarks.set(idBooking, null);
  } else if (paidMarks.get(idBooking) === idEntry) {
    paidMarks.set(idBooking, changed.id);
  }
  changedEntries.set(idBooking, entries);
  savedReservations.set(idBooking, {
    ...current,
    paymentStatus:
      balanceDue <= 0
        ? PaymentStatus.Paid
        : paid > 0
          ? PaymentStatus.Partial
          : PaymentStatus.Unpaid,
    amounts: amounts && {
      ...amounts,
      paid,
      deposit: round(
        (amounts.deposit ?? 0) + (entry.type === LedgerEntryType.Deposit ? difference : 0),
      ),
      balanceDue,
      prevalentPaymentMode: prevalentModeOf(entries),
      isMarkedPaid: amounts.isMarkedPaid && difference >= 0,
    },
    version: (current.version ?? 0) + 1,
  });
  return of(
    isDeleted
      ? new HttpResponse({ status: 204, url: request.url })
      : new HttpResponse({ status: 200, url: request.url, body: changed }),
  ).pipe(delay(400));
};

function amountOfAll(items: readonly { amount: number | null }[]): number {
  return round(items.reduce((sum, { amount }) => sum + (amount ?? 0), 0));
}

function extraErrorsOf(body: Partial<CreateExtraRequest>): MockFieldError[] {
  const { amount = null, vatRate = null, mode = null } = body;
  const description = body.description?.trim() ?? '';
  const isTooLong = (text: string, max: number) => text.length > max;
  return [
    !description && { field: 'description', code: ApiErrorCode.ValidationRequired },
    isTooLong(description, EXTRA_DESCRIPTION_MAX_LENGTH) && {
      field: 'description',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: EXTRA_DESCRIPTION_MAX_LENGTH },
    },
    (amount === null || amount <= 0 || amount > EXTRA_MAX_AMOUNT || round(amount) !== amount) && {
      field: 'amount',
      code: ApiErrorCode.ValidationInvalid,
    },
    vatRate !== null &&
      !EXTRA_VAT_RATES.includes(vatRate) && {
        field: 'vatRate',
        code: ApiErrorCode.ValidationInvalid,
      },
    isTooLong(body.note ?? '', EXTRA_NOTE_MAX_LENGTH) && {
      field: 'note',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: EXTRA_NOTE_MAX_LENGTH },
    },
    mode !== null &&
      !MANUAL_PAYMENT_MODES.includes(mode) && {
        field: 'mode',
        code: ApiErrorCode.ValidationInvalid,
      },
  ].filter((error) => error !== false);
}

/**
 * `POST /api/booking/reservations/{id}/extras` (`CreateExtraRequest`), `PUT` (`UpdateExtraRequest`)
 * and `DELETE …/extras/{extraId}`, as the backend: the total follows the extras and, with `paid`, a
 * payment of the same amount is recorded, which stays when the extra changes or goes. 400 with the
 * fields not valid, 404 and 409 as the check-in, 404 `booking.extra_not_found`; 401 without a valid
 * access token.
 */
export const extraMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
  idExtra: string | null,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<CreateExtraRequest>;
  const isDeleted = request.method === HttpMethod.Delete;
  const errors = isDeleted ? [] : extraErrorsOf(body);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  const { amounts } = current;
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const saved = current.extras.find(({ id }) => id === idExtra) ?? null;
  if (idExtra !== null && !saved) {
    return problem(request, 404, ApiErrorCode.BookingExtraNotFound);
  }
  const extra: ReservationExtra = {
    id: saved?.id ?? crypto.randomUUID(),
    description: body.description?.trim() ?? null,
    amount: body.amount ?? null,
    vatRate: body.vatRate ?? saved?.vatRate ?? EXTRA_VAT_RATES[0],
    date: body.date ?? saved?.date ?? todayOf(),
    note: body.note?.trim() || null,
    isPaid: saved?.isPaid ?? body.paid === true,
  };
  const extras = isDeleted
    ? current.extras.filter((other) => other !== saved)
    : saved
      ? current.extras.map((other) => (other === saved ? extra : other))
      : [...current.extras, extra];
  const entries = [
    ...entriesOf(row),
    ...(!saved && extra.isPaid
      ? [manualPaymentOf(idReservation, extra.amount, body.mode ?? null, extra.description)]
      : []),
  ];
  const paid = round(entries.reduce((sum, { amount }) => sum + (amount ?? 0), 0));
  const total = round((amounts?.total ?? 0) + amountOfAll(extras) - amountOfAll(current.extras));
  const answer: Reservation = {
    ...current,
    extras,
    paymentStatus:
      total <= paid ? PaymentStatus.Paid : paid > 0 ? PaymentStatus.Partial : PaymentStatus.Unpaid,
    amounts: amounts && {
      ...amounts,
      total,
      paid,
      balanceDue: round(total - paid),
      prevalentPaymentMode: prevalentModeOf(entries),
    },
    version: (current.version ?? 0) + 1,
  };
  changedEntries.set(idReservation, entries);
  savedReservations.set(idReservation, answer);
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(400));
};

/** The files of the bookings opened; at first only one booking has some. */
const attachments = new Map<string, readonly ReservationAttachment[]>();

function attachmentsOf(idReservation: string): readonly ReservationAttachment[] {
  const files =
    attachments.get(idReservation) ??
    (idReservation === WITH_ATTACHMENTS
      ? [
          { id: crypto.randomUUID(), fileName: 'Ricevuta bonifico 2025.pdf', url: null },
          {
            id: crypto.randomUUID(),
            fileName: 'Modulo firmato.pdf',
            url: URL.createObjectURL(
              new Blob([pdfOf(['Modulo firmato (dati finti)'])], { type: UploadContentType.Pdf }),
            ),
          },
        ]
      : []);
  attachments.set(idReservation, files);
  return files;
}

/**
 * `GET` and `POST /api/booking/reservations/{id}/attachments` (multipart, field `file`) and `DELETE
 * …/attachments/{attachmentId}`, also for a booking cancelled or in the trash. 422
 * `booking.attachment_type`, `booking.attachment_too_large` and `booking.attachment_limit`; 404
 * `booking.reservation_not_found` and `booking.attachment_not_found`; 401 without a valid access token.
 */
export const attachmentsMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
  idAttachment: string | null,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  if (!UUID.test(idReservation) || !rowOf(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const files = attachmentsOf(idReservation);
  if (request.method === HttpMethod.Get) {
    return of(new HttpResponse({ status: 200, url: request.url, body: files })).pipe(delay(400));
  }
  if (request.method === HttpMethod.Delete) {
    const left = files.filter(({ id }) => id !== idAttachment);
    if (left.length === files.length) {
      return problem(request, 404, ApiErrorCode.BookingAttachmentNotFound);
    }
    attachments.set(idReservation, left);
    return of(new HttpResponse({ status: 204, url: request.url })).pipe(delay(400));
  }
  const file = request.body instanceof FormData ? request.body.get('file') : null;
  const maxBytes = MAX_RESERVATION_ATTACHMENT_MEGABYTES * MEGABYTE;
  if (!(file instanceof File) || file.size === 0 || file.size > maxBytes) {
    return problem(request, 422, ApiErrorCode.BookingAttachmentTooLarge, { args: { maxBytes } });
  }
  if (!RESERVATION_ATTACHMENT_TYPES.includes(file.type)) {
    return problem(request, 422, ApiErrorCode.BookingAttachmentType);
  }
  if (files.length >= MAX_RESERVATION_ATTACHMENTS) {
    return problem(request, 422, ApiErrorCode.BookingAttachmentLimit, {
      args: { max: MAX_RESERVATION_ATTACHMENTS },
    });
  }
  const added: ReservationAttachment = {
    id: crypto.randomUUID(),
    fileName: file.name,
    url: URL.createObjectURL(file),
  };
  attachments.set(idReservation, [...files, added]);
  return of(new HttpResponse({ status: 200, url: request.url, body: added })).pipe(delay(800));
};

/**
 * The extras of each part of a split booking: on the first one as far as they fit in its total, what
 * is left on the next ones (section 26 of the requests).
 */
function splitExtrasOf(
  extras: readonly ReservationExtra[],
  totals: readonly number[],
): ReservationExtra[][] {
  const left = extras.map(({ amount }) => amount ?? 0);
  return totals.map((total, part) => {
    let room = total;
    return extras.flatMap((extra, index) => {
      const amount = round(Math.min(left[index], room));
      left[index] = round(left[index] - amount);
      room = round(room - amount);
      return amount ? [{ ...extra, id: part ? crypto.randomUUID() : extra.id, amount }] : [];
    });
  });
}

/**
 * `POST /api/booking/reservations/{id}/split` (`SplitReservationRequest`), as the backend: the booking
 * keeps its first spot and the services, each other spot goes to a new booking of the table. 400 for
 * shares not of the mode, 404 and 409 as the check-in, 422 `booking.split_needs_two_spots` and
 * `booking.split_shares_invalid` when the shares are not one per spot or do not add up.
 */
export const splitReservationMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { mode, shares } = (request.body ?? {}) as Partial<SplitReservationRequest>;
  const isManual = mode === SplitMode.Manual;
  if (isManual !== !!shares?.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [
        {
          field: 'shares',
          code: isManual ? ApiErrorCode.ValidationRequired : ApiErrorCode.ValidationInvalid,
        },
      ],
    });
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const automatic = splitPartsOf(current);
  if (automatic.length < 2) {
    return problem(request, 422, ApiErrorCode.BookingSplitNeedsTwoSpots);
  }
  const { total, paid } = { total: current.amounts?.total ?? 0, paid: current.amounts?.paid ?? 0 };
  const parts = automatic.map((part) => {
    const share = shares?.find(({ spotId }) => spotId === part.spotId);
    return { ...part, ...(share && { total: share.total, paid: share.paid ?? part.paid }) };
  });
  const sumOf = (field: 'total' | 'paid') =>
    round(parts.reduce((sum, part) => sum + (part[field] ?? 0), 0));
  if (
    (shares && shares.length !== parts.length) ||
    sumOf('total') !== round(total) ||
    sumOf('paid') !== round(paid) ||
    (parts[0].total ?? 0) < cardServicesAmountOf(current)
  ) {
    return problem(request, 422, ApiErrorCode.BookingSplitSharesInvalid, { args: { total, paid } });
  }
  const extras = splitExtrasOf(
    current.extras,
    parts.map((part, index) => (part.total ?? 0) - (index ? 0 : cardServicesAmountOf(current))),
  );
  const entries = entriesOf(row);
  const [entry] = entries;
  const transferOf = (idBooking: string | null, amount: number): LedgerEntry => ({
    ...entry,
    id: crypto.randomUUID(),
    reservationId: idBooking,
    source: LedgerSource.ReservationSplit,
    online: false,
    amount,
    occurredAt: new Date().toISOString(),
    note: null,
    recordedByUserId: idOf('7a', 0),
  });
  const reservations = parts.map((part, index): Reservation => {
    const lines = current.lines.filter(({ spotId }) => spotId === part.spotId);
    const days = lines.flatMap(({ from, to }) => [from, to]).sort();
    const partRow: ReservationRow = index
      ? {
          ...row,
          idBooking: crypto.randomUUID(),
          dateFrom: `${days[0]}T00:00:00.000Z`,
          dateTo: `${days.at(-1)}T00:00:00.000Z`,
        }
      : row;
    if (index) {
      RESERVATIONS.push(partRow);
      if (part.paid) {
        changedEntries.set(partRow.idBooking ?? '', [transferOf(partRow.idBooking, part.paid)]);
        entries.push(transferOf(idReservation, -part.paid));
      }
    }
    const partTotal = part.total ?? 0;
    const partPaid = part.paid ?? 0;
    const balanceDue = round(Math.max(0, partTotal - partPaid));
    const paymentStatus = !balanceDue
      ? PaymentStatus.Paid
      : partPaid
        ? PaymentStatus.Partial
        : PaymentStatus.Unpaid;
    splitItems.set(partRow.idBooking ?? '', {
      spotLabels: lines.slice(0, 1).flatMap(({ spotLabel }) => spotLabel ?? []),
      total: partTotal,
      balanceDue,
      paymentStatus,
    });
    return {
      ...current,
      ...(index && {
        id: partRow.idBooking,
        bookingNumber: hiddenDataOf(partRow).bookingNumber,
        reservationCode: codeOf(RESERVATIONS.indexOf(partRow)),
        services: [],
        receipts: [],
        entrances: [],
        isSplitPart: true,
      }),
      from: days[0],
      to: days.at(-1) ?? null,
      lines,
      extras: extras[index],
      moves: [],
      paymentStatus,
      amounts: current.amounts && {
        ...current.amounts,
        codeDiscount: 0,
        discountCode: null,
        manualDiscount: null,
        manualDiscountAmount: 0,
        surcharge: null,
        surchargeAmount: 0,
        priceOverride: round(
          partTotal - amountOfAll(extras[index]) - (index ? 0 : cardServicesAmountOf(current)),
        ),
        total: partTotal,
        paid: partPaid,
        deposit: Math.min(current.amounts.deposit ?? 0, partPaid),
        balanceDue,
        isMarkedPaid: false,
      },
      version: index ? 1 : (current.version ?? 0) + 1,
    };
  });
  changedEntries.set(idReservation, entries);
  reservations.forEach((reservation) => savedReservations.set(reservation.id ?? '', reservation));
  return of(new HttpResponse({ status: 200, url: request.url, body: { reservations } })).pipe(
    delay(800),
  );
};

/**
 * `POST /api/payment/reservations/{id}/payment-links`, as the backend with Stripe connected: 404
 * `payment.reservation_not_found`, 409 `payment.reservation_not_active` for a cancelled booking, 422
 * for an amount over what is left to pay, an expiry too near or too far and a customer without an
 * email. Of some bookings the email does not leave (`lastSentAt` null).
 */
export const createPaymentLinkMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.PaymentReservationNotFound);
  }
  const { status, amounts, customer, bookingNumber } = currentReservationOf(row);
  if (status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.PaymentReservationNotActive);
  }
  const { amount, expiresAt, cancelReservationOnExpiry, sendEmail, atBookingCreation } =
    request.body as CreatePaymentLinkRequest;
  const balance = amounts?.balanceDue ?? 0;
  if (amount <= 0) {
    return problem(request, 422, ApiErrorCode.PaymentInvalidAmount);
  }
  if (amount > balance) {
    return problem(request, 422, ApiErrorCode.PaymentLinkOverBalance, { args: { balance } });
  }
  const time = Date.parse(expiresAt) - Date.now();
  if (!(time > MIN_LINK_TIME && time <= MAX_LINK_DAYS * DAY)) {
    return problem(request, 422, ApiErrorCode.PaymentLinkExpiryInvalid, {
      args: { maxDays: MAX_LINK_DAYS },
    });
  }
  if (sendEmail && !customer?.email) {
    return problem(request, 422, ApiErrorCode.PaymentLinkWithoutEmail);
  }
  if (atBookingCreation) {
    linkedAtCreation.add(idReservation);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const body = {
    id,
    reservationId: idReservation,
    bookingNumber,
    amount,
    status: 'pending',
    isDeposit: amount < balance,
    cancelReservationOnExpiry,
    expiresAt,
    createdAt: now,
    lastSentAt: sendEmail && RESERVATIONS.indexOf(row) % 5 !== 2 ? now : null,
    url: `https://www.example.com/pay/${id}`,
  };
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(800));
};

/**
 * `POST /api/booking/reservations/{id}/entrances` (`{ lineId }`), as the backend: the entrance of today
 * on a spot of the booking, a line of its page or of the map mock; the version stays. 404
 * `booking.reservation_not_found` for a booking not there or in the trash, 409
 * `booking.reservation_cancelled` for a cancelled one, 404 `booking.line_not_found` for a spot not of
 * the booking, 422 `booking.day_not_in_reservation` when today is not one of its days.
 */
export const entranceMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const idLine = (request.body as { lineId?: unknown } | null)?.lineId;
  const today = todayOf();
  const line = current.lines.find(({ id }) => id === idLine);
  const isMapLine = bookedOccupants(today).some(
    ({ reservationId, lineId }) => reservationId === idReservation && lineId === idLine,
  );
  if (!line && !isMapLine) {
    return problem(request, 404, ApiErrorCode.BookingLineNotFound);
  }
  if (line && !(String(line.from) <= today && today <= String(line.to))) {
    return problem(request, 422, ApiErrorCode.BookingDayNotInReservation);
  }
  const entered: Reservation = {
    ...current,
    lines: current.lines.map((reservationLine) =>
      reservationLine.id === idLine ? { ...reservationLine, enteredToday: true } : reservationLine,
    ),
  };
  savedReservations.set(idReservation, entered);
  return of(new HttpResponse({ status: 200, url: request.url, body: entered })).pipe(delay(400));
};

/**
 * The booking priced again with today's price list, without the days given away with "ricalcola prezzo":
 * the discounts and the price by hand stay. The spot without a package that stops it, if any.
 */
function repricedOf(current: Reservation): Reservation | ReservationDetailLine {
  const unpriced = current.lines.find(
    (line) => !line.priceListId && !line.agreementPriceListId && !line.voucherPriceListId,
  );
  if (unpriced) {
    return unpriced;
  }
  const lines = current.lines.map((line) => {
    const { price, covered } = spotPriceOf(
      line,
      line.from,
      line.to,
      line.dayPart,
      unpaidDaysOf(line.releasedDays),
    );
    return {
      ...line,
      amount: round(price - covered),
      voucherAmount: line.voucherPriceListId ? covered : null,
    };
  });
  const amounts = current.amounts;
  if (!amounts) {
    return { ...current, lines };
  }
  const priceOf = (all: readonly ReservationDetailLine[]) =>
    all.reduce((sum, { amount }) => sum + (amount ?? 0), 0);
  const change = priceOf(lines) - priceOf(current.lines);
  const asideTotal = amountOfAll([...current.extras, ...cardServicesOf(current)]);
  const price = (amounts.total ?? 0) - asideTotal + change;
  const total = round((amounts.priceOverride ?? Math.max(0, price)) + asideTotal);
  return {
    ...current,
    lines,
    amounts: {
      ...amounts,
      subtotal: round((amounts.subtotal ?? 0) + change),
      total,
      balanceDue: round(total - (amounts.paid ?? 0)),
    },
  };
}

/** The booking with other lines, priced again only when `isRepriced`. */
function linesAnswer(
  request: HttpRequest<unknown>,
  idReservation: string,
  current: Reservation,
  lines: ReservationDetailLine[],
  isRepriced: boolean,
): Observable<HttpEvent<unknown>> {
  const changed = { ...current, lines, version: (current.version ?? 0) + 1 };
  const answer = isRepriced ? repricedOf(changed) : changed;
  if (!('lines' in answer)) {
    return problem(request, 422, ApiErrorCode.BookingPackageRequired, {
      args: { spotId: answer.spotId ?? '', label: answer.spotLabel ?? '' },
    });
  }
  savedReservations.set(idReservation, answer);
  return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(delay(500));
}

/**
 * `line` with the days given on another spot, and those before and after in lines of their own, each
 * with the articles of its days (those out of the price list only in the first). They are still to price
 * again: together they cost what `line` does.
 */
function movedLinesOf(
  line: ReservationDetailLine,
  first: string,
  last: string,
  spot: ReturnType<typeof lineSpotOf>,
): ReservationDetailLine[] {
  const lineFrom = String(line.from);
  const lineTo = String(line.to);
  const pieceOf = (pieceFrom: string, pieceTo: string): ReservationDetailLine => ({
    ...line,
    id: idOf('1a', newLines++),
    from: pieceFrom,
    to: pieceTo,
    additionals: line.additionals.flatMap((additional) => {
      const dates = additional.dates.filter((date) => pieceFrom <= date && date <= pieceTo);
      const isInPiece =
        additional.priceListId === null
          ? pieceFrom === lineFrom
          : !additional.dates.length || dates.length > 0;
      return isInPiece ? { ...additional, dates } : [];
    }),
    releasedDays: [],
    freedDates: [],
  });
  return [
    ...(first > lineFrom ? [pieceOf(lineFrom, dayOf(Date.parse(first) - DAY))] : []),
    { ...pieceOf(first, last), ...spot, manualPrice: null },
    ...(last < lineTo ? [pieceOf(dayOf(Date.parse(last) + DAY), lineTo)] : []),
  ].map((piece, index) => ({ ...piece, amount: index ? 0 : line.amount }));
}

/**
 * `POST /api/booking/reservations/{id}/move` (`MoveReservationRequest`), as the backend: the days given
 * of a line go to another spot, those before and after stay in new lines, each with the articles of its
 * days (those out of the price list only in the first), and the booking is priced again. 400 with the days upside down, 404 and 409 as the check-in, 404 `booking.line_not_found`, 422
 * `booking.move_outside_line` for days not of the line, 404 `booking.spot_not_found`, 422
 * `validation.invalid` for a spot the booking has on those days, 409 `booking.spot_unavailable` with the
 * days another booking has it, 422 `booking.package_required` for a spot without a package.
 */
export const moveReservationMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { lineId, toSpotId, from, to } = request.body as MoveReservationRequest;
  if (!from !== !to || (from && to && to < from)) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'to', code: ApiErrorCode.ValidationEndBeforeStart }],
    });
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const line = current.lines.find(({ id }) => id === lineId);
  if (!line) {
    return problem(request, 404, ApiErrorCode.BookingLineNotFound);
  }
  const lineFrom = String(line.from);
  const lineTo = String(line.to);
  const first = from ?? lineFrom;
  const last = to ?? lineTo;
  if (first < lineFrom || last > lineTo) {
    return problem(request, 422, ApiErrorCode.BookingMoveOutsideLine);
  }
  const spot = mapSpotOf(toSpotId ?? '');
  if (!spot || spot.beachElementId !== null) {
    return problem(request, 404, ApiErrorCode.BookingSpotNotFound);
  }
  if (
    current.lines.some(
      (other) =>
        other !== line &&
        other.spotId === spot.id &&
        String(other.from) <= last &&
        first <= String(other.to),
    )
  ) {
    return problem(request, 422, ApiErrorCode.ValidationInvalid, {
      errors: [{ field: 'spots', code: ApiErrorCode.ValidationInvalid }],
    });
  }
  const conflicts = spotConflictsOf(current, [{ spotId: spot.id, from: first, to: last }]);
  if (conflicts.length) {
    return problem(request, 409, ApiErrorCode.BookingSpotUnavailable, { args: { conflicts } });
  }
  const pieces = movedLinesOf(line, first, last, lineSpotOf(spot));
  const moves = [
    ...current.moves,
    {
      ...new ReservationMove(),
      id: crypto.randomUUID(),
      from: first,
      to: last,
      fromSpotId: line.spotId,
      fromSpotLabel: line.spotLabel,
      fromSectorName: line.sectorName,
      toSpotId: spot.id,
      toSpotLabel: spot.label,
      movedAt: new Date().toISOString(),
    },
  ];
  return linesAnswer(
    request,
    idReservation,
    { ...current, moves },
    current.lines
      .flatMap((other) => (other === line ? pieces : other))
      .sort((one, other) => String(one.from).localeCompare(String(other.from))),
    true,
  );
};

/** Two lines of a spot, one just after the other, as one when they cost the same; `null` when not. */
function joinedLineOf(
  one: ReservationDetailLine,
  other: ReservationDetailLine,
): ReservationDetailLine | null {
  const termsOf = (line: ReservationDetailLine) =>
    JSON.stringify([
      line.spotId,
      line.priceListId,
      line.agreementPartnerId,
      line.agreementPriceListId,
      line.voucherPriceListId,
      line.seats,
      line.additionals
        .filter(({ priceListId, dates }) => priceListId !== null && !dates.length)
        .map(({ priceListId, quantity }) => [priceListId, quantity]),
    ]);
  if (
    dayOf(Date.parse(String(one.to)) + DAY) !== String(other.from) ||
    termsOf(one) !== termsOf(other)
  ) {
    return null;
  }
  const additionals = [...one.additionals];
  for (const additional of other.additionals) {
    const index = additionals.findIndex(
      ({ priceListId, quantity }) =>
        priceListId !== null &&
        priceListId === additional.priceListId &&
        quantity === additional.quantity,
    );
    if (index < 0) {
      additionals.push(additional);
    } else {
      const dates = [...additionals[index].dates, ...additional.dates];
      additionals[index] = { ...additionals[index], dates };
    }
  }
  return {
    ...one,
    to: other.to,
    additionals,
    amount: (one.amount ?? 0) + (other.amount ?? 0),
  };
}

/**
 * `DELETE /api/booking/reservations/{id}/moves/{moveId}`, as asked in section 30 of the requests: the
 * days go back to the spot they came from, in one line with those it has just before and after, and the
 * move is no longer there. 404 and 409 as the check-in, 404 `booking.move_not_found` and
 * `booking.spot_not_found`, 409 `booking.move_not_reversible` when the booking has changed after the
 * move, 409 `booking.spot_unavailable` with the days another booking has the spot.
 */
export const deleteMoveMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
  idMove: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const index = current.moves.findIndex(({ id }) => id === idMove);
  if (index < 0) {
    return problem(request, 404, ApiErrorCode.BookingMoveNotFound);
  }
  const { from, to, fromSpotId, toSpotId } = current.moves[index];
  const first = String(from);
  const last = String(to);
  const spot = mapSpotOf(fromSpotId ?? '');
  if (!spot || spot.beachElementId !== null) {
    return problem(request, 404, ApiErrorCode.BookingSpotNotFound);
  }
  const hasDays = (period: Pick<ReservationDetailLine, 'from' | 'to'>) =>
    String(period.from) <= last && first <= String(period.to);
  const line = current.lines.find(
    (other) => other.spotId === toSpotId && String(other.from) <= first && last <= String(other.to),
  );
  const isMovedAgain = current.moves
    .slice(index + 1)
    .some((move) => move.fromSpotId === toSpotId && hasDays(move));
  if (
    !line ||
    isMovedAgain ||
    current.lines.some((other) => other.spotId === spot.id && hasDays(other))
  ) {
    return problem(request, 409, ApiErrorCode.BookingMoveNotReversible);
  }
  const conflicts = spotConflictsOf(current, [{ spotId: spot.id, from: first, to: last }]);
  if (conflicts.length) {
    return problem(request, 409, ApiErrorCode.BookingSpotUnavailable, { args: { conflicts } });
  }
  const lines = current.lines
    .flatMap((other) =>
      other === line ? movedLinesOf(line, first, last, lineSpotOf(spot)) : other,
    )
    .sort((one, other) => String(one.from).localeCompare(String(other.from)));
  return linesAnswer(
    request,
    idReservation,
    { ...current, moves: current.moves.filter(({ id }) => id !== idMove) },
    lines.reduce<ReservationDetailLine[]>((joined, next) => {
      const before = joined.find((other) => joinedLineOf(other, next) !== null);
      const whole = before && joinedLineOf(before, next);
      return whole ? joined.map((other) => (other === before ? whole : other)) : [...joined, next];
    }, []),
    true,
  );
};

/**
 * `POST /api/booking/reservations/{id}/released-days` (`ReleaseDaysRequest`), as the backend: the days
 * of a spot go back on sale. 400 without days, 404 and 409 as the check-in, 404
 * `booking.line_not_found` for a spot not of the booking, 422 `booking.day_not_releasable` for an area
 * or a day already gone, `booking.day_not_in_reservation` for a day not of the spot and
 * `booking.package_required` when the price of a spot without a package is asked again, 409
 * `booking.day_already_released`.
 */
export const releaseDaysMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { lineId, dates, recalculatePrice } = request.body as ReleaseDaysRequest;
  if (!dates.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'dates', code: ApiErrorCode.ValidationRequired }],
    });
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const line = current.lines.find(({ id }) => id === lineId);
  if (!line) {
    return problem(request, 404, ApiErrorCode.BookingLineNotFound);
  }
  if (line.isArea || line.spotId === null) {
    return problem(request, 422, ApiErrorCode.BookingDayNotReleasable);
  }
  const days = [...new Set(dates)].sort();
  const today = todayOf();
  for (const day of days) {
    if (day < String(line.from) || day > String(line.to)) {
      return problem(request, 422, ApiErrorCode.BookingDayNotInReservation, { args: { day } });
    }
    if (day < today) {
      return problem(request, 422, ApiErrorCode.BookingDayNotReleasable, { args: { day } });
    }
  }
  const released = days.find((day) => line.releasedDays.some(({ date }) => date === day));
  if (released) {
    return problem(request, 409, ApiErrorCode.BookingDayAlreadyReleased, {
      args: { day: released },
    });
  }
  const freed = days.find((day) => line.freedDates.includes(day));
  if (freed) {
    return problem(request, 422, ApiErrorCode.BookingDayNotReleasable, { args: { day: freed } });
  }
  const releasedDays = [
    ...line.releasedDays,
    ...days.map((date) => ({
      ...new ReleasedDay(),
      offerId: crypto.randomUUID(),
      date,
      dayPart: line.dayPart,
      kind: absenceKindOf(),
      state: ResaleOfferState.Available,
      excludesFromPrice: recalculatePrice,
    })),
  ].sort((first, second) => String(first.date).localeCompare(String(second.date)));
  return linesAnswer(
    request,
    idReservation,
    current,
    current.lines.map((other) => (other === line ? { ...line, releasedDays } : other)),
    recalculatePrice,
  );
};

/**
 * `POST /api/booking/reservations/{id}/released-days/withdraw` (`{ offerIds }`), as the backend: the
 * days go back to the customer, those taken off the bill are paid again. 404 and 409 as the check-in,
 * 404 `booking.offer_not_found` for a day not of the booking, 409 `booking.offer_already_taken` for one
 * taken by another booking.
 */
export const withdrawReleasedDaysMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const { offerIds } = request.body as { offerIds: readonly string[] };
  const isAsked = ({ offerId }: ReleasedDay) => offerId !== null && offerIds.includes(offerId);
  const asked = current.lines.flatMap(({ releasedDays }) => releasedDays.filter(isAsked));
  if (!asked.length || asked.length !== new Set(offerIds).size) {
    return problem(request, 404, ApiErrorCode.BookingOfferNotFound);
  }
  const taken = asked.find(({ state }) => state === ResaleOfferState.Reassigned);
  if (taken) {
    return problem(request, 409, ApiErrorCode.BookingOfferAlreadyTaken, {
      args: { offerId: taken.offerId ?? '', day: taken.date ?? '' },
    });
  }
  return linesAnswer(
    request,
    idReservation,
    current,
    current.lines.map((line) => ({
      ...line,
      releasedDays: line.releasedDays.filter((day) => !isAsked(day)),
    })),
    unpaidDaysOf(asked) > 0,
  );
};

/**
 * `GET /api/payment/reservations/{id}/entries`: the payments of a booking of `reservationMock`, oldest
 * first. 404 `payment.reservation_not_found` for any other id; 401 without a valid access token.
 */
export const paymentEntriesMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row) {
    return problem(request, 404, ApiErrorCode.PaymentReservationNotFound);
  }
  return of(new HttpResponse({ status: 200, url: request.url, body: entriesOf(row) })).pipe(
    delay(200),
  );
};
