import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { Reservation } from '../../../entities/bookings/reservation';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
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

  it('should read a booking with its days at UTC midnight, the times without seconds and only its fields', () => {
    const { reservations, controller } = setup();
    let booking: Reservation | undefined;
    reservations.reservation('r/1').subscribe((answer) => (booking = answer));

    controller
      .expectOne({
        method: HttpMethod.Get,
        url: `${environment.apiBaseUrl}/booking/reservations/r%2F1`,
      })
      .flush({
        id: 'r/1',
        from: '2026-07-14',
        to: '2026-07-29',
        customer: null,
        amounts: null,
        group: null,
        customerTags: [],
        guests: [],
        warnings: [],
        tables: [],
        lines: [
          {
            id: 'l1',
            from: '2026-07-14',
            to: '2026-07-29',
            additionals: [{ name: 'Sdraio', dates: ['2026-07-15'] }],
            releasedDays: [],
          },
        ],
        services: [{ id: 's1', date: '2026-07-14', slotStart: '14:00:00', slotEnd: '15:00:00' }],
        version: 3,
        internalNote: 'x',
      });

    expect(booking).toMatchObject({
      from: '2026-07-14T00:00:00.000Z',
      to: '2026-07-29T00:00:00.000Z',
      lines: [
        {
          from: '2026-07-14T00:00:00.000Z',
          agreementDiscount: null,
          additionals: [{ dates: ['2026-07-15T00:00:00.000Z'] }],
        },
      ],
      services: [{ date: '2026-07-14T00:00:00.000Z', slotStart: '14:00', slotEnd: '15:00' }],
      updatedByName: null,
      receipts: [],
      entrances: [],
      moves: [],
      version: 3,
    });
    expect(booking).not.toHaveProperty('internalNote');
    controller.verify();
  });

  it('should read the payments of a booking with only their fields', () => {
    const { reservations, controller } = setup();
    let entries: LedgerEntry[] | undefined;
    reservations.paymentEntries('r1').subscribe((answer) => (entries = answer));

    controller
      .expectOne({
        method: HttpMethod.Get,
        url: `${environment.apiBaseUrl}/payment/reservations/r1/entries`,
      })
      .flush([{ id: 'e1', amount: 10, internalNote: 'x' }]);

    expect(entries).toMatchObject([{ id: 'e1', amount: 10 }]);
    expect(entries?.[0]).not.toHaveProperty('internalNote');
    controller.verify();
  });
});
