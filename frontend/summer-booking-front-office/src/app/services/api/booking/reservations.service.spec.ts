import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { BookingListExportRequest } from '../../../entities/bookings/booking-list-export-request';
import { Reservation } from '../../../entities/bookings/reservation';
import { SaveReservationRequest } from '../../../entities/bookings/save-reservation-request';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
import { BookingListExportFormat } from '../../../entities/enums/booking-list-export-format';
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
        isVoucher: true,
        voucherPercentageValue: 10,
        idVoucher: null,
      })
      .subscribe();

    expect(bodyOf('/booking/reservations/booking-list')).toEqual(request);
    expect(bodyOf('/booking/reservations/bulk-delete')).toEqual({
      ids: ['b1', 'b2'],
      refund: false,
      voidReceipts: false,
      isVoucher: true,
      voucherPercentageValue: 10,
      idVoucher: null,
    });
    controller.verify();
  });

  it('should renew the bookings for the next season sending only their ids', () => {
    const { reservations, controller, bodyOf } = setup();
    reservations.renewReservations(['b1', 'b2']).subscribe();

    expect(bodyOf('/booking/reservations/renew')).toEqual({ ids: ['b1', 'b2'] });
    controller.verify();
  });

  it('should send the search, filters, sorting and format of the table to export-booking-list, asking for a file', () => {
    const { reservations, controller } = setup();
    const request: BookingListExportRequest = {
      search: 'rossi',
      filters: [{ field: 'datetimeFrom', value: ['2026-07-01T00:00:00.000Z'] }],
      sortField: 'dateFrom',
      sortDirection: 'descending',
      format: BookingListExportFormat.Pdf,
    };
    reservations.exportBookingList(request).subscribe();

    const call = controller.expectOne(
      `${environment.apiBaseUrl}/booking/reservations/export-booking-list`,
    ).request;
    expect(call.method).toBe(HttpMethod.Post);
    expect(call.responseType).toBe('blob');
    expect(call.body).toEqual(request);
    controller.verify();
  });

  it('should read the affiliated hotels, the groups, the discounts and the discount codes of the dropdowns without a body', () => {
    const { reservations, controller, bodyOf } = setup();
    reservations.agreementPartnerCombobox().subscribe();
    reservations.groupCombobox().subscribe();
    reservations.discountCombobox().subscribe();
    reservations.discountCodeCombobox().subscribe();

    expect(bodyOf('/catalog/agreement-partners/agreement-partner-combobox')).toBeNull();
    expect(bodyOf('/booking/groups/group-combobox')).toBeNull();
    expect(bodyOf('/catalog/discounts/discount-combobox')).toBeNull();
    expect(bodyOf('/catalog/discounts/discount-code-combobox')).toBeNull();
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

  it('should check a booking in and out with its own APIs, without a body, giving back the booking with its days at UTC midnight', () => {
    const { reservations, controller } = setup();
    const answers: Reservation[] = [];
    reservations.checkIn('r1').subscribe((answer) => answers.push(answer));
    reservations.checkOut('r1').subscribe((answer) => answers.push(answer));

    for (const action of ['check-in', 'check-out']) {
      const call = controller.expectOne({
        method: HttpMethod.Post,
        url: `${environment.apiBaseUrl}/booking/reservations/r1/${action}`,
      });
      expect(call.request.body).toBeNull();
      call.flush({
        ...new Reservation(),
        id: 'r1',
        from: '2027-07-15',
        to: '2027-07-17',
        version: 4,
      });
    }
    controller.verify();

    expect(answers.map(({ from, to, version }) => [from, to, version])).toEqual([
      ['2027-07-15T00:00:00.000Z', '2027-07-17T00:00:00.000Z', 4],
      ['2027-07-15T00:00:00.000Z', '2027-07-17T00:00:00.000Z', 4],
    ]);
  });

  it('should report the entrance of today on a spot of a booking with only the id of its line', () => {
    const { reservations, controller } = setup();
    reservations.reportEntrance('r1', 'l1').subscribe();

    const call = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/entrances`,
    });
    expect(call.request.body).toEqual({ lineId: 'l1' });
    call.flush({ ...new Reservation(), id: 'r1' });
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

  it('should save the whole booking with its version and its days as the backend keeps them', () => {
    const { reservations, controller } = setup();
    const request: SaveReservationRequest = {
      ...new SaveReservationRequest(),
      from: '2026-07-14T00:00:00.000Z',
      to: '2026-07-29T00:00:00.000Z',
      spots: [
        {
          spotId: 's1',
          from: '2026-07-14T00:00:00.000Z',
          to: '2026-07-29T00:00:00.000Z',
          priceListId: 'p1',
          agreementPartnerId: null,
          agreementPriceListId: null,
          voucherPriceListId: null,
          manualPrice: null,
          seats: null,
          additionals: [{ priceListId: 'a1', quantity: 2, dates: ['2026-07-15T00:00:00.000Z'] }],
        },
      ],
      note: 'Prima fila',
    };
    let saved: Reservation | undefined;
    reservations.saveReservation('r/1', request, 3).subscribe((answer) => (saved = answer));

    const put = controller.expectOne({
      method: HttpMethod.Put,
      url: `${environment.apiBaseUrl}/booking/reservations/r%2F1`,
    });
    expect(put.request.headers.get('If-Match')).toBe('"3"');
    expect(put.request.body).toEqual({
      ...request,
      from: '2026-07-14',
      to: '2026-07-29',
      spots: [
        {
          ...request.spots[0],
          from: '2026-07-14',
          to: '2026-07-29',
          additionals: [{ priceListId: 'a1', quantity: 2, dates: ['2026-07-15'] }],
        },
      ],
    });
    put.flush({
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
      lines: [],
      services: [],
      version: 4,
    });

    expect(saved).toMatchObject({ from: '2026-07-14T00:00:00.000Z', version: 4 });
    controller.verify();
  });
});
