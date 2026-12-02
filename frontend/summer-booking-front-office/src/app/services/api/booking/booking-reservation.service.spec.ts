import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { Reservation } from '../../../entities/beachmap/reservation';
import { ReservationAdditional } from '../../../entities/beachmap/reservation-additional';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { BookingReservationService } from './booking-reservation.service';

describe('BookingReservationService', () => {
  it('should read a booking by its id, with its days at UTC midnight, its times without seconds and only the known fields', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const reservations = TestBed.inject(BookingReservationService);
    const controller = TestBed.inject(HttpTestingController);
    let reservation: Reservation | undefined;

    reservations.reservation('r 1').subscribe((answer) => (reservation = answer));

    const get = controller.expectOne(
      ({ method, url }) =>
        method === 'GET' && url === `${environment.apiBaseUrl}/booking/reservations/r%201`,
    );
    const additional = { ...new ReservationAdditional(), name: 'sdraio' };
    const line = { ...new ReservationLine(), id: 'l1', additionals: [additional] };
    const service = { ...new ReservationService(), id: 'v1' };
    get.flush({
      ...new Reservation(),
      id: 'r 1',
      customer: { id: 'c1', fullName: 'Mario Rossi', phone: '3331234567' },
      amounts: { total: 76.1, deposit: 0, balanceDue: 76.1, subtotal: 76.1 },
      customerTags: ['pets'],
      lines: [
        {
          ...line,
          from: '2027-07-15',
          to: '2027-07-17',
          isArea: false,
          additionals: [{ ...additional, priceListId: 'p1' }],
        },
      ],
      services: [
        {
          ...service,
          date: '2027-07-16',
          slotStart: '14:00:00',
          slotEnd: '15:30:00',
          spotId: 's1',
        },
      ],
      group: { id: 'g1', name: 'Estate', reservationCount: 3, unknown: true },
      warnings: [],
    });
    controller.verify();

    expect(reservation).toEqual({
      ...new Reservation(),
      id: 'r 1',
      customer: { id: 'c1', fullName: 'Mario Rossi' },
      amounts: { total: 76.1, deposit: 0, balanceDue: 76.1 },
      customerTags: ['pets'],
      lines: [{ ...line, from: '2027-07-15T00:00:00.000Z', to: '2027-07-17T00:00:00.000Z' }],
      services: [
        { ...service, date: '2027-07-16T00:00:00.000Z', slotStart: '14:00', slotEnd: '15:30' },
      ],
      group: { id: 'g1', name: 'Estate', reservationCount: 3 },
    });
  });
});
