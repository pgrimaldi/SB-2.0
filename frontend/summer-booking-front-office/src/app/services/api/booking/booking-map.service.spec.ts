import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { MapDay } from '../../../entities/beachmap/map-day';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReleased } from '../../../entities/beachmap/map-released';
import { DayPart } from '../../../entities/enums/day-part';
import { MapOccupantKind } from '../../../entities/enums/map-occupant-kind';
import { BookingMapService } from './booking-map.service';

describe('BookingMapService', () => {
  it('should ask for the day alone and give back its days at UTC midnight, with only the known fields', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const bookingMap = TestBed.inject(BookingMapService);
    const controller = TestBed.inject(HttpTestingController);
    let day: MapDay | undefined;

    bookingMap.day('2027-07-15T00:00:00.000Z').subscribe((answer) => (day = answer));

    const get = controller.expectOne(
      ({ method, url }) => method === 'GET' && url === `${environment.apiBaseUrl}/booking/map`,
    );
    expect(get.request.params.keys()).toEqual(['date']);
    expect(get.request.params.get('date')).toBe('2027-07-15');
    const occupant = {
      ...new MapOccupant(),
      spotId: 's1',
      dayPart: DayPart.FullDay,
      kind: MapOccupantKind.Reservation,
    };
    get.flush({
      date: '2027-07-15',
      occupants: [{ ...occupant, from: '2027-07-01', to: '2027-07-31', unknown: true }],
      released: [{ ...new MapReleased(), spotId: 's2', unknown: true }],
    });
    controller.verify();

    expect(day).toEqual({
      date: '2027-07-15T00:00:00.000Z',
      occupants: [
        { ...occupant, from: '2027-07-01T00:00:00.000Z', to: '2027-07-31T00:00:00.000Z' },
      ],
      released: [{ ...new MapReleased(), spotId: 's2' }],
    });
  });
});
