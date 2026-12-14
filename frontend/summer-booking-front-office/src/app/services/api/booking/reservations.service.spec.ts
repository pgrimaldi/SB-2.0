import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { HttpMethod } from '../../../entities/enums/http-method';
import { PageRequest } from '../../../entities/pagination/page';
import { ReservationsService } from './reservations.service';

describe('ReservationsService', () => {
  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const controller = TestBed.inject(HttpTestingController);
    return {
      reservations: TestBed.inject(ReservationsService),
      controller,
      bodyOf: (route: string): unknown =>
        controller.expectOne({ method: HttpMethod.Post, url: `${environment.apiBaseUrl}${route}` })
          .request.body,
    };
  };

  it('should read the table with the standard request and move bookings to the trash without refunds', () => {
    const { reservations, controller, bodyOf } = setup();
    const request: PageRequest = {
      page: 1,
      pageSize: 10,
      search: '',
      filters: [],
      sortField: '',
      sortDirection: 'ascending',
    };
    reservations.bookingList(request).subscribe();
    reservations
      .deleteReservations({
        ids: ['b1', 'b2'],
        refund: false,
        voidReceipts: false,
        voucherPercentage: 10,
      })
      .subscribe();

    expect(bodyOf('/booking/reservations/booking-list')).toEqual(request);
    expect(bodyOf('/booking/reservations/bulk-delete')).toEqual({
      ids: ['b1', 'b2'],
      refund: false,
      voidReceipts: false,
      voucherPercentage: 10,
    });
    controller.verify();
  });

  it('should read the affiliated hotels and the groups of the dropdowns without a body', () => {
    const { reservations, controller, bodyOf } = setup();
    reservations.agreementPartnerCombobox().subscribe();
    reservations.groupCombobox().subscribe();

    expect(bodyOf('/catalog/agreement-partners/agreement-partner-combobox')).toBeNull();
    expect(bodyOf('/booking/groups/group-combobox')).toBeNull();
    controller.verify();
  });
});
