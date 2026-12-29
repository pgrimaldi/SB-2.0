import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { MapDay } from '../../../entities/beachmap/map-day';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReleased } from '../../../entities/beachmap/map-released';
import { MapReservation } from '../../../entities/beachmap/map-reservation';
import { ReservationAdditional } from '../../../entities/beachmap/reservation-additional';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { SpotAvailability } from '../../../entities/beachmap/spot-availability';
import { DayPart } from '../../../entities/enums/day-part';
import { HttpMethod } from '../../../entities/enums/http-method';
import { SpotAvailabilityStatus } from '../../../entities/enums/spot-availability-status';
import { MapOccupantKind } from '../../../entities/enums/map-occupant-kind';
import { BookingMapService } from './booking-map.service';

describe('BookingMapService', () => {
  it('should read the map and its bookings of the day alone at the same time and give back its days at UTC midnight (the next booked day of the free spots too), the times of its bookings without seconds and only the known fields', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const bookingMap = TestBed.inject(BookingMapService);
    const controller = TestBed.inject(HttpTestingController);
    const days: MapDay[] = [];

    bookingMap.day('2027-07-15T00:00:00.000Z').subscribe((answer) => days.push(answer));

    const get = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/booking/map`,
    );
    const getReservations = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/booking/map/reservations`,
    );
    for (const { request } of [get, getReservations]) {
      expect(request.params.keys()).toEqual(['date']);
      expect(request.params.get('date')).toBe('2027-07-15');
    }
    const occupant = {
      ...new MapOccupant(),
      spotId: 's1',
      dayPart: DayPart.FullDay,
      kind: MapOccupantKind.Reservation,
    };
    const additional = { ...new ReservationAdditional(), name: 'sdraio' };
    const line = {
      ...new ReservationLine(),
      id: 'l1',
      agreementPartnerName: 'Hotel Miramare',
      additionals: [additional],
    };
    const service = { ...new ReservationService(), id: 'v1' };
    get.flush({
      date: '2027-07-15',
      occupants: [{ ...occupant, from: '2027-07-01', to: '2027-07-31', unknown: true }],
      released: [{ ...new MapReleased(), spotId: 's2', unknown: true }],
      freeSpots: [
        { spotId: 's3', nextOccupiedDate: '2027-08-02', unknown: true },
        { spotId: 's4', nextOccupiedDate: null },
      ],
    });
    getReservations.flush([
      {
        ...new MapReservation(),
        id: 'r1',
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
        version: 3,
      },
    ]);
    bookingMap.day('2027-07-16T00:00:00.000Z').subscribe((answer) => days.push(answer));
    controller
      .expectOne(({ url }) => url === `${environment.apiBaseUrl}/booking/map`)
      .flush({ date: '2027-07-16', occupants: [], released: [], freeSpots: [] });
    controller
      .expectOne(({ url }) => url === `${environment.apiBaseUrl}/booking/map/reservations`)
      .flush([]);
    controller.verify();

    expect(days).toEqual([
      {
        date: '2027-07-15T00:00:00.000Z',
        occupants: [
          { ...occupant, from: '2027-07-01T00:00:00.000Z', to: '2027-07-31T00:00:00.000Z' },
        ],
        released: [{ ...new MapReleased(), spotId: 's2' }],
        freeSpots: [
          { spotId: 's3', nextOccupiedDate: '2027-08-02T00:00:00.000Z' },
          { spotId: 's4', nextOccupiedDate: null },
        ],
        reservations: [
          {
            ...new MapReservation(),
            id: 'r1',
            customer: { id: 'c1', fullName: 'Mario Rossi' },
            amounts: { total: 76.1, deposit: 0, balanceDue: 76.1 },
            customerTags: ['pets'],
            lines: [{ ...line, from: '2027-07-15T00:00:00.000Z', to: '2027-07-17T00:00:00.000Z' }],
            services: [
              {
                ...service,
                date: '2027-07-16T00:00:00.000Z',
                slotStart: '14:00',
                slotEnd: '15:30',
              },
            ],
            group: { id: 'g1', name: 'Estate', reservationCount: 3 },
          },
        ],
      },
      { ...new MapDay(), date: '2027-07-16T00:00:00.000Z' },
    ]);
  });

  it('should ask which spots are free with the days alone and give back only the known fields, the busy days at UTC midnight', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const controller = TestBed.inject(HttpTestingController);
    let answer: SpotAvailability[] | undefined;

    TestBed.inject(BookingMapService)
      .availability({
        from: '2027-07-15T00:00:00.000Z',
        to: '2027-07-17T00:00:00.000Z',
        dayPart: DayPart.Afternoon,
        excludeReservationId: 'r1',
      })
      .subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/booking/availability`,
    );
    expect(call.request.params.toString()).toBe(
      'from=2027-07-15&to=2027-07-17&dayPart=afternoon&excludeReservationId=r1',
    );
    call.flush([{ spotId: 's1', status: 'occupied', busyDays: ['2027-07-16'], seatsFree: null }]);
    controller.verify();
    expect(answer).toEqual([
      {
        spotId: 's1',
        status: SpotAvailabilityStatus.Occupied,
        busyDays: ['2027-07-16T00:00:00.000Z'],
      },
    ]);
  });
});
