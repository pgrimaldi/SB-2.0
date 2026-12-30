import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { MapDay } from '../../../entities/beachmap/map-day';
import { MapFreeSpot } from '../../../entities/beachmap/map-free-spot';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReleased } from '../../../entities/beachmap/map-released';
import { BookingChannel } from '../../../entities/enums/booking-channel';
import { DayPart } from '../../../entities/enums/day-part';
import { SpotAvailabilityStatus } from '../../../entities/enums/spot-availability-status';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { MapOccupantKind } from '../../../entities/enums/map-occupant-kind';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { ReleaseKind } from '../../../entities/enums/release-kind';
import { ResaleOfferState } from '../../../entities/enums/resale-offer-state';
import { ReservationKind } from '../../../entities/enums/reservation-kind';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { BOOKED_SPOT_IDS, mapSpotIds, mapSpotOf } from '../catalog/map.mock';
import { RESERVATIONS } from '../database/database.mock';
import { problem } from '../errors/problem.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { mapReservationsOf } from './map-reservations.mock';
import { daysOfOthersOn } from './reservation-detail.mock';

const CUSTOMERS = [
  'Giulia Ferri',
  'Marco Bassi',
  'Elena Russo',
  'Luca Conti',
  'Sara Gallo',
  'Paolo Marini',
  'Anna Greco',
];
const PAYMENTS: readonly [PaymentStatus, number][] = [
  [PaymentStatus.Partial, 45],
  [PaymentStatus.Paid, 0],
  [PaymentStatus.Unpaid, 120],
];
const DAY_PARTS = [DayPart.FullDay, DayPart.FullDay, DayPart.Morning, DayPart.Afternoon];
/** Days before and after the day of the map. */
const STAYS: readonly [number, number][] = [
  [3, 4],
  [0, 6],
  [14, 76],
  [1, 0],
  [2, 2],
  [0, 0],
  [6, 1],
];
const DAY_MS = 24 * 60 * 60 * 1000;
/** As the backend: the days of a booking at most. */
const MAX_STAY_DAYS = 366;
/** Bookings of the list (Prenotazioni) that can be changed: "Apri prenotazione" opens them. */
const ID_RESERVATIONS = RESERVATIONS.filter(
  ({ propertyId, reservationKind, reservationStatus }) =>
    propertyId === DEMO_PROPERTY.id &&
    reservationKind === ReservationKind.Spot &&
    reservationStatus !== ReservationStatus.Cancelled,
).map(({ idBooking }) => idBooking);

/** A day as the backend writes it (`2027-07-15`), some days away. */
function dayAway(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The bookings of the map mock on a day (`2027-07-15`), invented: one on each booked spot (B3, A3,
 * A4, A6, A8, C5, D10), some for half a day, with stays of different lengths around the day. Their
 * ids are those of the list, so the page of the booking opens; customer and days are the map's.
 */
export function bookedOccupants(date: string): MapOccupant[] {
  return mapSpotIds()
    .filter((id) => BOOKED_SPOT_IDS.includes(id))
    .map((spotId, index): MapOccupant => {
      const [paymentStatus, balanceDue] = PAYMENTS[index % PAYMENTS.length];
      const [daysBefore, daysAfter] = STAYS[index % STAYS.length];
      return {
        ...new MapOccupant(),
        spotId,
        dayPart: DAY_PARTS[index % DAY_PARTS.length],
        from: dayAway(date, -daysBefore),
        to: dayAway(date, daysAfter),
        kind: MapOccupantKind.Reservation,
        reservationId: ID_RESERVATIONS[index % ID_RESERVATIONS.length],
        lineId: `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5b${String(index).padStart(2, '0')}`,
        bookingNumber: `LDM-${String(42 + index).padStart(4, '0')}`,
        customerName: CUSTOMERS[index % CUSTOMERS.length],
        paymentStatus,
        balanceDue,
        isSeasonal: index % 2 === 0,
        channel: index % 3 === 1 ? BookingChannel.Customer : BookingChannel.Manager,
        isFirstDay: daysBefore === 0,
        isLastDay: daysAfter === 0,
        isCheckedIn: index % 3 !== 2,
        enteredToday: index % 3 === 0,
        hasNote: index === 1,
        seats: 1,
      };
    });
}

/**
 * The other spots of the map, areas left out, free on the day (`2027-07-15`) as the backend says,
 * a hold too: one in three taken again a few days later, one in three by a booking of July of the
 * next year, the others by none.
 */
function freeSpotsOf(date: string): MapFreeSpot[] {
  const nextYear = Number(date.slice(0, 4)) + 1;
  return mapSpotIds()
    .filter((id) => !BOOKED_SPOT_IDS.includes(id) && mapSpotOf(id)?.isArea !== true)
    .map((spotId, index) => ({
      spotId,
      nextOccupiedDate:
        index % 3 === 0 ? dayAway(date, 2 + index) : index % 3 === 1 ? `${nextYear}-07-02` : null,
    }));
}

/**
 * `GET /api/booking/map?date=`: every day the bookings of `bookedOccupants`, the sixth given up to
 * Sharing for the whole day and not resold yet, a hold in the morning on the first other spot (E14),
 * while they are on the map, and the free spots of `freeSpotsOf`. Without `date` the day of today.
 * 401 without a valid access token.
 */
export const mapDayMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const held = mapSpotIds().find((id) => !BOOKED_SPOT_IDS.includes(id));
  const date = request.params.get('date') ?? new Date().toISOString().slice(0, 10);
  const booked = bookedOccupants(date);
  const shared = booked.at(5);
  const body: Omit<MapDay, 'reservations'> = {
    date,
    occupants: [
      ...booked,
      ...(held
        ? [
            {
              ...new MapOccupant(),
              spotId: held,
              dayPart: DayPart.Morning,
              from: date,
              to: date,
              kind: MapOccupantKind.Hold,
              holdId: '9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5c01',
              isFirstDay: true,
              isLastDay: true,
              seats: 1,
            },
          ]
        : []),
    ],
    released: shared
      ? [
          {
            ...new MapReleased(),
            spotId: shared.spotId,
            offerId: '9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f5d01',
            dayPart: DayPart.FullDay,
            kind: ReleaseKind.Sharing,
            state: ResaleOfferState.Available,
            reservationId: shared.reservationId,
            bookingNumber: shared.bookingNumber,
          },
        ]
      : [],
    freeSpots: freeSpotsOf(date),
  };
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(150));
};

/**
 * `GET /api/booking/map/reservations?date=`: the panel data of the bookings of `bookedOccupants` on
 * the day (`mapReservationsOf`). Without `date` the day of today. 401 without a valid access token.
 */
export const mapReservationsMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const date = request.params.get('date') ?? new Date().toISOString().slice(0, 10);
  const body = mapReservationsOf(bookedOccupants(date));
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(150));
};

/**
 * `GET /api/booking/availability?from=&to=&dayPart=&excludeReservationId=`: the spots of the map, those
 * of `bookedOccupants` today and of the bookings of the list occupied on the days asked that they have
 * when their part of the day meets the one asked, without the booking left out, E14 held all the days,
 * the others free. 422 `validation.out_of_range` with the days upside down or more than 366; 401 without
 * a valid access token.
 */
export const spotAvailabilityMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const from = request.params.get('from') ?? '';
  const to = request.params.get('to') ?? '';
  const dayPart = request.params.get('dayPart') ?? DayPart.FullDay;
  const excluded = request.params.get('excludeReservationId');
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  if (!(days >= 1 && days <= MAX_STAY_DAYS)) {
    return problem(request, 422, ApiErrorCode.ValidationOutOfRange, {
      args: { maxDays: MAX_STAY_DAYS },
    });
  }
  const daysAsked = Array.from({ length: days }, (_, index) => dayAway(from, index));
  const occupied = new Map(
    bookedOccupants(new Date().toISOString().slice(0, 10))
      .filter(
        (occupant) =>
          (excluded === null || occupant.reservationId !== excluded) &&
          (dayPart === DayPart.FullDay ||
            occupant.dayPart === DayPart.FullDay ||
            occupant.dayPart === dayPart),
      )
      .map(({ spotId, from: first, to: last }) => [
        spotId,
        daysAsked.filter((day) => String(first) <= day && day <= String(last)),
      ]),
  );
  const held = mapSpotIds().find((id) => !BOOKED_SPOT_IDS.includes(id));
  const body = mapSpotIds().map((spotId) => {
    const others = daysOfOthersOn(spotId, daysAsked, dayPart, excluded);
    const busyDays = daysAsked.filter(
      (day) => occupied.get(spotId)?.includes(day) || others.includes(day),
    );
    if (busyDays.length) {
      return { spotId, status: SpotAvailabilityStatus.Occupied, busyDays };
    }
    return spotId === held
      ? { spotId, status: SpotAvailabilityStatus.Held, busyDays: daysAsked }
      : { spotId, status: SpotAvailabilityStatus.Free, busyDays: [] };
  });
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(150));
};
