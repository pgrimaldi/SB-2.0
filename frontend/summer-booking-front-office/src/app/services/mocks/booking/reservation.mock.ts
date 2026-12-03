import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { utcDayStart } from '../../../behaviours/dates/date-periods';
import { Reservation } from '../../../entities/beachmap/reservation';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { CustomerTag } from '../../../entities/enums/customer-tag';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { ReservationServiceKind } from '../../../entities/enums/reservation-service-kind';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { mapSpotOf } from '../catalog/map.mock';
import { AFFILIATED_HOTELS } from '../database/database.mock';
import { problem } from '../errors/problem.mock';
import { bookedOccupants } from './booking-map.mock';

const PACKAGES: readonly [string, number][] = [
  ['Ombrellone e 2 lettini', 15],
  ['Ombrellone e 1 lettino', 12],
  ['Ombrellone e 2 sdraio', 14],
];
const TAGS: readonly CustomerTag[][] = [
  [CustomerTag.Pets, CustomerTag.ArrowUp],
  [CustomerTag.Baby],
];
const DAY_MS = 24 * 60 * 60 * 1000;
/** The note was last changed yesterday at 14:30 UTC. */
const NOTE_UPDATED_AFTER_MS = -DAY_MS + 14.5 * 60 * 60 * 1000;

function daysOf(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
}

function sumOf(amounts: readonly (number | null)[]): number {
  return Math.round(amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0) * 100) / 100;
}

function idOf(prefix: string, index: number): string {
  return `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f${prefix}${String(index).padStart(2, '0')}`;
}

function dayAfter(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString();
}

/** A coffee and a pedal boat on the first booking, a hot shower on the second. */
function servicesOf(index: number, from: string, to: string): ReservationService[] {
  const service = (kind: ReservationServiceKind, name: string): ReservationService => ({
    ...new ReservationService(),
    id: idOf('5d', index * 2),
    kind,
    name,
    quantity: 1,
    date: from,
  });
  if (index === 0) {
    return [
      { ...service(ReservationServiceKind.Bar, 'caffè'), amount: 1.1 },
      {
        ...service(ReservationServiceKind.Hourly, 'Pedalò'),
        id: idOf('5d', index * 2 + 1),
        date: to,
        slotStart: '14:00:00',
        slotEnd: '15:00:00',
        amount: 15,
      },
    ];
  }
  return index === 1
    ? [{ ...service(ReservationServiceKind.Normal, 'Doccia calda'), quantity: 2, amount: 2 }]
    : [];
}

/**
 * `GET /api/booking/reservations/{id}`: the bookings of the map mock of today (`bookedOccupants`),
 * invented around them: the package of the spot, a deckchair more on every other booking, the
 * services of `servicesOf`, an agreement on the third; group, note and information icons on the
 * first two. The first one has the same spot again the week after, with an agreement. 404
 * booking.reservation_not_found for another id, 401 without a valid access token.
 */
export const reservationMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const occupants = bookedOccupants(utcDayStart(new Date()).slice(0, 10));
  const index = occupants.findIndex(({ reservationId }) => reservationId === idReservation);
  const occupant = occupants[index];
  if (!occupant?.spotId || !occupant.from || !occupant.to) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const spot = mapSpotOf(occupant.spotId);
  const days = daysOf(occupant.from, occupant.to);
  const [packageName, dailyPrice] = PACKAGES[index % PACKAGES.length];
  const line: ReservationLine = {
    ...new ReservationLine(),
    id: occupant.lineId,
    spotId: occupant.spotId,
    spotLabel: spot?.label ?? null,
    sectorName: spot ? `Fila ${spot.row}` : null,
    from: occupant.from,
    to: occupant.to,
    packageName,
    amount: dailyPrice * days,
    agreementPartnerId: index === 2 ? AFFILIATED_HOTELS[0].id : null,
    additionals: index % 2 === 0 ? [{ name: 'sdraio', quantity: 1, amount: 5 * days }] : [],
  };
  const lines: ReservationLine[] =
    index === 0
      ? [
          line,
          {
            ...line,
            id: idOf('5f', index),
            from: dayAfter(occupant.to, 7),
            to: dayAfter(occupant.to, 9),
            amount: dailyPrice * 3,
            agreementPartnerId: AFFILIATED_HOTELS[0].id,
            additionals: [],
          },
        ]
      : [line];
  const services = servicesOf(index, occupant.from, occupant.to);
  const total = sumOf([
    ...lines.flatMap(({ amount, additionals }) => [
      amount,
      ...additionals.map((additional) => additional.amount),
    ]),
    ...services.map(({ amount }) => amount),
  ]);
  const balanceDue =
    occupant.paymentStatus === PaymentStatus.Unpaid
      ? total
      : occupant.paymentStatus === PaymentStatus.Partial
        ? Math.min(occupant.balanceDue ?? 0, total)
        : 0;
  const body: Reservation = {
    ...new Reservation(),
    id: occupant.reservationId,
    bookingNumber: occupant.bookingNumber,
    customer: { id: idOf('6c', index), fullName: occupant.customerName },
    paymentStatus: occupant.paymentStatus,
    amounts: { total, deposit: sumOf([total, -balanceDue]), balanceDue },
    note: occupant.hasNote ? 'Cliente abituale: preferisce la prima fila.' : null,
    noteUpdatedAt: occupant.hasNote
      ? new Date(Date.parse(utcDayStart(new Date())) + NOTE_UPDATED_AFTER_MS).toISOString()
      : null,
    noteUpdatedByName: occupant.hasNote ? 'Luca Verdi' : null,
    customerTags: TAGS[index] ?? [],
    lines,
    services,
    group:
      index === 0
        ? {
            id: idOf('5e', 0),
            name: `Prenotazioni estate ${occupant.customerName}`,
            reservationCount: 3,
          }
        : null,
    version: 3,
  };
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(150));
};
