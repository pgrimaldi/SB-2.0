import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { BookingListExportRequest } from '../../../entities/bookings/booking-list-export-request';
import { ReleasedDay } from '../../../entities/bookings/released-day';
import { RepeatBlock } from '../../../entities/bookings/repeat-block';
import { Reservation } from '../../../entities/bookings/reservation';
import { ReservationAttachment } from '../../../entities/bookings/reservation-attachment';
import { ReservationDetailLine } from '../../../entities/bookings/reservation-detail-line';
import { SaveReservationRequest } from '../../../entities/bookings/save-reservation-request';
import { SplitReservationRequest } from '../../../entities/bookings/split-reservation-request';
import { SpotHistoryItem } from '../../../entities/bookings/spot-history-item';
import { CreatePaymentLinkRequest } from '../../../entities/payment/create-payment-link-request';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
import { BookingListExportFormat } from '../../../entities/enums/booking-list-export-format';
import { DayPart } from '../../../entities/enums/day-part';
import { HttpMethod } from '../../../entities/enums/http-method';
import { PaymentMode } from '../../../entities/enums/payment-mode';
import { ReleaseKind } from '../../../entities/enums/release-kind';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { SplitMode } from '../../../entities/enums/split-mode';
import { Page, PageRequest } from '../../../entities/pagination/page';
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
        voucherReservationIds: null,
        voucherEmails: null,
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
      voucherReservationIds: null,
      voucherEmails: null,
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

  it('should ask for the summary of a booking as a file', () => {
    const { reservations, controller } = setup();
    reservations.reservationPdf('r1').subscribe();

    const call = controller.expectOne(`${environment.apiBaseUrl}/booking/reservations/r1/pdf`);
    expect([call.request.method, call.request.responseType]).toEqual([HttpMethod.Get, 'blob']);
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
        guests: [
          'Luca Neri',
          {
            id: 'g1',
            fullName: 'Sara Blu',
            phoneCountryCode: '+39',
            phone: '3405550101',
            email: null,
          },
        ],
        warnings: [],
        tables: [],
        lines: [
          {
            id: 'l1',
            from: '2026-07-14',
            to: '2026-07-29',
            additionals: [{ name: 'Sdraio', dates: ['2026-07-15'] }],
            releasedDays: [],
            freedDates: ['2026-07-28'],
          },
          { id: 'l2', additionals: [], releasedDays: [] },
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
          voucherAmount: null,
          voucherAdditionals: [],
          additionals: [{ dates: ['2026-07-15T00:00:00.000Z'] }],
          freedDates: ['2026-07-28T00:00:00.000Z'],
        },
        { freedDates: [] },
      ],
      services: [{ date: '2026-07-14T00:00:00.000Z', slotStart: '14:00', slotEnd: '15:00' }],
      guests: [
        { id: null, fullName: 'Luca Neri', phoneCountryCode: null, phone: null, email: null },
        {
          id: 'g1',
          fullName: 'Sara Blu',
          phoneCountryCode: '+39',
          phone: '3405550101',
          email: null,
        },
      ],
      updatedByName: null,
      receipts: [],
      entrances: [],
      moves: [],
      version: 3,
    });
    expect(booking).not.toHaveProperty('internalNote');
    controller.verify();
  });

  it('should record what is left to pay with the method chosen and take it away, giving back the booking with its days at UTC midnight', () => {
    const { reservations, controller } = setup();
    const answers: Reservation[] = [];
    reservations.markPaid('r1', PaymentMode.Cash).subscribe((answer) => answers.push(answer));
    reservations.unmarkPaid('r1').subscribe((answer) => answers.push(answer));

    const url = `${environment.apiBaseUrl}/booking/reservations/r1/mark-paid`;
    const paid = controller.expectOne({ method: HttpMethod.Post, url });
    const unpaid = controller.expectOne({ method: HttpMethod.Delete, url });
    expect([paid.request.body, unpaid.request.body]).toEqual([{ mode: 'cash' }, null]);
    [paid, unpaid].forEach((call) =>
      call.flush({ ...new Reservation(), id: 'r1', from: '2027-07-15' }),
    );
    controller.verify();

    expect(answers.map(({ from }) => from)).toEqual([
      '2027-07-15T00:00:00.000Z',
      '2027-07-15T00:00:00.000Z',
    ]);
  });

  it('should record a deposit with its day, giving back the booking with its days at UTC midnight', () => {
    const { reservations, controller } = setup();
    const answers: Reservation[] = [];
    const deposit = {
      amount: 10,
      mode: PaymentMode.Cash,
      isDeposit: true,
      confirmOverBalance: false,
      date: '2027-07-15T00:00:00.000Z',
      note: 'Busta',
    };
    reservations.recordPayment('r1', deposit).subscribe((answer) => answers.push(answer));

    const call = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/payments`,
    });
    expect(call.request.body).toEqual({ ...deposit, date: '2027-07-15' });
    call.flush({ ...new Reservation(), id: 'r1', from: '2027-07-15' });
    controller.verify();

    expect(answers.map(({ from }) => from)).toEqual(['2027-07-15T00:00:00.000Z']);
  });

  it('should change a payment with its day, and delete it', () => {
    const { reservations, controller } = setup();
    const answers: unknown[] = [];
    const payment = {
      amount: 10,
      mode: PaymentMode.Cash,
      confirmOverBalance: false,
      date: '2027-07-15T00:00:00.000Z',
      note: 'Busta',
    };
    reservations.updatePaymentEntry('e1', payment).subscribe((answer) => answers.push(answer));
    reservations.deletePaymentEntry('e1').subscribe((answer) => answers.push(answer));

    const url = `${environment.apiBaseUrl}/payment/entries/e1`;
    const changed = controller.expectOne({ method: HttpMethod.Put, url });
    expect(changed.request.body).toEqual({ ...payment, date: '2027-07-15' });
    changed.flush({ ...new LedgerEntry(), id: 'e2' });
    controller.expectOne({ method: HttpMethod.Delete, url }).flush(null);
    controller.verify();

    expect(answers).toEqual([{ ...new LedgerEntry(), id: 'e2' }, null]);
  });

  it('should read, upload and delete the files of a booking, keeping only what the page uses', () => {
    const { reservations, controller } = setup();
    const answers: unknown[] = [];
    const attachment: ReservationAttachment = {
      id: 'a1',
      fileName: 'modulo.pdf',
      url: 'https://files.example.test/modulo.pdf',
    };
    const sent = { ...attachment, sizeBytes: 3, uploadedBy: 'u1' };
    const file = new File(['pdf'], 'modulo.pdf', { type: 'application/pdf' });
    reservations.attachments('r1').subscribe((answer) => answers.push(answer));
    reservations.uploadAttachment('r1', file).subscribe((answer) => answers.push(answer));
    reservations.deleteAttachment('r1', 'a1').subscribe((answer) => answers.push(answer));

    const url = `${environment.apiBaseUrl}/booking/reservations/r1/attachments`;
    controller.expectOne({ method: HttpMethod.Get, url }).flush([sent]);
    const uploaded = controller.expectOne({ method: HttpMethod.Post, url });
    expect((uploaded.request.body as FormData).get('file')).toEqual(file);
    uploaded.flush(sent);
    controller.expectOne({ method: HttpMethod.Delete, url: `${url}/a1` }).flush(null);
    controller.verify();

    expect(answers).toEqual([[attachment], attachment, null]);
  });

  it('should add, change and remove an extra with its day, giving back the booking with the day of its extras at UTC midnight', () => {
    const { reservations, controller } = setup();
    const answers: Reservation[] = [];
    const extra = {
      description: 'Telo mare',
      amount: 10,
      vatRate: 22,
      date: '2027-07-15T00:00:00.000Z',
      note: null,
    };
    reservations
      .addExtra('r1', { ...extra, paid: true, mode: PaymentMode.Cash })
      .subscribe((answer) => answers.push(answer));
    reservations.updateExtra('r1', 'x1', extra).subscribe((answer) => answers.push(answer));
    reservations.deleteExtra('r1', 'x1').subscribe((answer) => answers.push(answer));

    const url = `${environment.apiBaseUrl}/booking/reservations/r1/extras`;
    const added = controller.expectOne({ method: HttpMethod.Post, url });
    const changed = controller.expectOne({ method: HttpMethod.Put, url: `${url}/x1` });
    const removed = controller.expectOne({ method: HttpMethod.Delete, url: `${url}/x1` });
    expect([added, changed, removed].map(({ request }) => request.body)).toEqual([
      { ...extra, date: '2027-07-15', paid: true, mode: 'cash' },
      { ...extra, date: '2027-07-15' },
      null,
    ]);
    [added, changed, removed].forEach((call) =>
      call.flush({ ...new Reservation(), id: 'r1', extras: [{ id: 'x1', date: '2027-07-15' }] }),
    );
    controller.verify();

    expect(answers.map(({ extras }) => extras[0].date)).toEqual([
      '2027-07-15T00:00:00.000Z',
      '2027-07-15T00:00:00.000Z',
      '2027-07-15T00:00:00.000Z',
    ]);
  });

  it('should add the services paid with the card, with their day and time as the backend takes them, and take one away', () => {
    const { reservations, controller } = setup();
    const answers: Reservation[] = [];
    const service = {
      serviceId: 's1',
      quantity: 1,
      variant: null,
      date: '2027-07-15T00:00:00.000Z',
      timeSlotId: 't1',
      startTime: '10:00',
    };
    reservations
      .payServicesWithCard('r1', { services: [service], confirmCapacity: true })
      .subscribe((answer) => answers.push(answer));
    reservations.deleteCardService('r1', 'e1').subscribe((answer) => answers.push(answer));

    const url = `${environment.apiBaseUrl}/booking/reservations/r1/card-services`;
    const added = controller.expectOne({ method: HttpMethod.Post, url });
    const removed = controller.expectOne({ method: HttpMethod.Delete, url: `${url}/e1` });
    expect([added, removed].map(({ request }) => request.body)).toEqual([
      {
        services: [{ ...service, date: '2027-07-15', startTime: '10:00:00' }],
        confirmCapacity: true,
      },
      null,
    ]);
    const booked = { id: 'e1', date: '2027-07-15', slotStart: '10:00:00', slotEnd: '11:00:00' };
    added.flush({
      ...new Reservation(),
      id: 'r1',
      services: [
        { ...booked, isPaidWithCard: true },
        { ...booked, id: 'e2' },
      ],
    });
    removed.flush({ ...new Reservation(), id: 'r1', services: [] });
    controller.verify();

    expect(answers.map(({ services }) => services)).toEqual([
      [
        expect.objectContaining({ id: 'e1', slotStart: '10:00', isPaidWithCard: true }),
        expect.objectContaining({ id: 'e2', slotStart: '10:00', isPaidWithCard: false }),
      ],
      [],
    ]);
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

  it('should ask the periods of a repeated booking with plain days and read them at UTC midnight', () => {
    const { reservations, controller } = setup();
    const answers: RepeatBlock[][] = [];
    reservations
      .repeatPlan({
        spotId: 's1',
        from: '2027-07-14T00:00:00.000Z',
        to: '2027-07-20T00:00:00.000Z',
        weekdays: [6, 7],
        dayPart: DayPart.FullDay,
        excludeReservationId: 'r1',
      })
      .subscribe((answer) => answers.push(answer));

    const call = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/repeat-plan`,
    });
    expect(call.request.body).toEqual({
      spotId: 's1',
      from: '2027-07-14',
      to: '2027-07-20',
      weekdays: [6, 7],
      dayPart: 'full_day',
      excludeReservationId: 'r1',
    });
    call.flush({
      spotId: 's1',
      blocks: [{ from: '2027-07-17', to: '2027-07-18', busyDays: ['2027-07-18'] }],
    });
    controller.verify();

    expect(answers).toEqual([
      [
        {
          from: '2027-07-17T00:00:00.000Z',
          to: '2027-07-18T00:00:00.000Z',
          busyDays: ['2027-07-18T00:00:00.000Z'],
        },
      ],
    ]);
  });

  it('should give away the days of a spot as the backend keeps them and take one back with only its offer', () => {
    const { reservations, controller } = setup();
    const answers: Reservation[] = [];
    reservations
      .releaseDays('r1', {
        kind: ReleaseKind.Absence,
        lineId: 'l1',
        dates: ['2027-07-15T00:00:00.000Z', '2027-07-16T00:00:00.000Z'],
        recalculatePrice: true,
      })
      .subscribe((answer) => answers.push(answer));

    const release = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/released-days`,
    });
    expect(release.request.body).toEqual({
      kind: 'absence',
      lineId: 'l1',
      dates: ['2027-07-15', '2027-07-16'],
      recalculatePrice: true,
    });
    release.flush({
      ...new Reservation(),
      id: 'r1',
      lines: [
        {
          ...new ReservationDetailLine(),
          id: 'l1',
          releasedDays: [{ ...new ReleasedDay(), offerId: 'o1', date: '2027-07-15' }],
        },
      ],
    });
    expect(answers[0].lines[0].releasedDays[0].date).toBe('2027-07-15T00:00:00.000Z');

    reservations.withdrawReleasedDays('r1', ['o1']).subscribe();
    const withdraw = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/released-days/withdraw`,
    });
    expect(withdraw.request.body).toEqual({ offerIds: ['o1'] });
    withdraw.flush({ ...new Reservation(), id: 'r1' });
    controller.verify();
  });

  it('should move the days of a spot with plain days and give back the booking at UTC midnight', () => {
    const { reservations, controller } = setup();
    let moved: Reservation | undefined;
    reservations
      .moveReservation('r1', {
        lineId: 'l1',
        toSpotId: 's2',
        from: '2027-07-15T00:00:00.000Z',
        to: '2027-07-16T00:00:00.000Z',
      })
      .subscribe((answer) => (moved = answer));

    const move = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/move`,
    });
    expect(move.request.body).toEqual({
      lineId: 'l1',
      toSpotId: 's2',
      from: '2027-07-15',
      to: '2027-07-16',
    });
    move.flush({ ...new Reservation(), id: 'r1', from: '2027-07-15' });
    expect(moved?.from).toBe('2027-07-15T00:00:00.000Z');
    controller.verify();
  });

  it('should undo a move by its id and give back the booking', () => {
    const { reservations, controller } = setup();
    let undone: Reservation | undefined;
    reservations.deleteMove('r1', 'm1').subscribe((answer) => (undone = answer));

    const call = controller.expectOne({
      method: HttpMethod.Delete,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/moves/m1`,
    });
    expect(call.request.body).toBeNull();
    call.flush({ ...new Reservation(), id: 'r1', from: '2027-07-15' });
    expect(undone?.from).toBe('2027-07-15T00:00:00.000Z');
    controller.verify();
  });

  it('should split a booking with only its shares and give back all its bookings', () => {
    const { reservations, controller } = setup();
    const request: SplitReservationRequest = {
      mode: SplitMode.Manual,
      shares: [
        { spotId: 's1', total: 60, paid: 10 },
        { spotId: 's2', total: 40, paid: 0 },
      ],
    };
    let answer: Reservation[] = [];
    reservations.splitReservation('r1', request).subscribe((split) => (answer = split));

    const call = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations/r1/split`,
    });
    expect(call.request.body).toEqual(request);
    call.flush({
      reservations: ['r1', 'r2'].map((id) => ({ ...new Reservation(), id, from: '2027-07-15' })),
    });
    controller.verify();

    expect(answer.map(({ id, from }) => [id, from])).toEqual([
      ['r1', '2027-07-15T00:00:00.000Z'],
      ['r2', '2027-07-15T00:00:00.000Z'],
    ]);
  });

  it('should read the bookings of a spot from the latest, with their days at UTC midnight and only their fields', () => {
    const { reservations, controller } = setup();
    let history: Page<SpotHistoryItem> | undefined;
    reservations
      .spotHistory('s1', { page: 2, pageSize: 10 })
      .subscribe((answer) => (history = answer));

    const item: SpotHistoryItem = {
      id: 'r1',
      status: ReservationStatus.Confirmed,
      customerName: 'Anna Neri',
      from: '2027-07-15',
      to: '2027-07-20',
      spotLabels: ['A1'],
      total: 150,
      balanceDue: 50,
    };
    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/booking/reservations`,
    );
    expect(Object.fromEntries(new URLSearchParams(call.request.params.toString()))).toEqual({
      spotId: 's1',
      page: '2',
      pageSize: '10',
      sortBy: 'from',
      sortDir: 'desc',
    });
    call.flush({
      total: 11,
      page: 2,
      pageSize: 10,
      items: [{ ...item, bookingNumber: '2027-0042' }],
    });
    controller.verify();

    expect(history).toEqual({
      total: 11,
      rows: [{ ...item, from: '2027-07-15T00:00:00.000Z', to: '2027-07-20T00:00:00.000Z' }],
    });
  });

  it.each([
    { lastSentAt: '2027-07-01T10:00:00Z', isEmailSent: true },
    { lastSentAt: null, isEmailSent: false },
  ])(
    'should make the payment link of a booking and say whether its email left: $isEmailSent',
    ({ lastSentAt, isEmailSent }) => {
      const { reservations, controller } = setup();
      const request: CreatePaymentLinkRequest = {
        amount: 50,
        expiresAt: '2027-07-02T21:59:00.000Z',
        cancelReservationOnExpiry: true,
        sendEmail: true,
        atBookingCreation: false,
      };
      let answer: boolean | undefined;
      reservations.createPaymentLink('r1', request).subscribe((sent) => (answer = sent));

      const call = controller.expectOne({
        method: HttpMethod.Post,
        url: `${environment.apiBaseUrl}/payment/reservations/r1/payment-links`,
      });
      expect(call.request.body).toEqual(request);
      call.flush({ id: 'k1', lastSentAt });
      controller.verify();
      expect(answer).toBe(isEmailSent);
    },
  );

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
          voucherAdditionals: [
            { priceListId: 'v1', quantity: 1, dates: ['2026-07-16T00:00:00.000Z'] },
          ],
        },
      ],
      services: [
        {
          serviceId: 'h1',
          quantity: 1,
          variant: null,
          date: '2026-07-15T00:00:00.000Z',
          timeSlotId: 't1',
          startTime: '14:00',
          manualPrice: 15,
          spotId: 's1',
          lineId: 'e1',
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
          voucherAdditionals: [{ priceListId: 'v1', quantity: 1, dates: ['2026-07-16'] }],
        },
      ],
      services: [{ ...request.services![0], date: '2026-07-15', startTime: '14:00:00' }],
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

  it('should create a booking with its days as the backend keeps them', () => {
    const { reservations, controller } = setup();
    const request: SaveReservationRequest = {
      ...new SaveReservationRequest(),
      from: '2026-07-14T00:00:00.000Z',
      to: '2026-07-14T00:00:00.000Z',
    };
    let created: Reservation | undefined;
    reservations.createReservation(request).subscribe((answer) => (created = answer));

    const post = controller.expectOne({
      method: HttpMethod.Post,
      url: `${environment.apiBaseUrl}/booking/reservations`,
    });
    expect(post.request.body).toEqual({
      reservation: { ...request, from: '2026-07-14', to: '2026-07-14' },
    });
    post.flush(
      {
        id: 'r9',
        from: '2026-07-14',
        to: '2026-07-14',
        customerTags: [],
        guests: [],
        warnings: [],
        tables: [],
        lines: [],
        services: [],
        version: 1,
      },
      { status: 201, statusText: 'Created' },
    );

    expect(created).toMatchObject({ id: 'r9', from: '2026-07-14T00:00:00.000Z', version: 1 });
    controller.verify();
  });
});
