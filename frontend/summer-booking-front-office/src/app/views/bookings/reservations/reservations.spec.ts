import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../behaviours/auth/permission.behaviour';
import { FileDownloadBehaviour } from '../../../behaviours/files/file-download.behaviour';
import { ReservationFiltersPopup } from '../../../components/management/bookings/reservation-filters-popup/reservation-filters-popup';
import { SearchField } from '../../../components/shared/ui/inputs/search-field/search-field';
import { Permission } from '../../../entities/auth/permission';
import { CancellationVoucher } from '../../../entities/bookings/cancellation-voucher';
import { DeleteReservationsResult } from '../../../entities/bookings/delete-reservations-result';
import { RenewResult } from '../../../entities/bookings/renew-result';
import { BookingPaymentFilter } from '../../../entities/enums/booking-payment-filter';
import { DiscountType } from '../../../entities/enums/discount-type';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { ReservationDetailOrigin } from '../../../entities/enums/reservation-detail-origin';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { TrashOrigin } from '../../../entities/enums/trash-origin';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { BulkResult } from '../../../entities/shared/bulk-result';
import { ReservationsService } from '../../../services/api/booking/reservations.service';
import { DATABASE_TRASH_URL, TRASH_ORIGIN_STATE } from '../../settings/settings-pages';
import { NEW_RESERVATION, RESERVATION_ORIGIN_STATE, reservationDetailUrl } from '../bookings-pages';
import { Reservations } from './reservations';

describe('Reservations', () => {
  const setup = async (
    result: BulkResult,
    paymentStatus = PaymentStatus.Unpaid,
    reservationStatus = ReservationStatus.Confirmed,
  ) => {
    const row = { idBooking: 'b1', customerName: 'Cliente', paymentStatus, reservationStatus };
    const bookingList = vi.fn(() => of({ total: 1, rows: [row] }));
    const deleteReservations = vi.fn((): Observable<DeleteReservationsResult> =>
      of({ ...new DeleteReservationsResult(), ...result }),
    );
    const renewReservations = vi.fn((): Observable<RenewResult> =>
      of({ succeeded: [], failed: result.failed }),
    );
    const exportBookingList = vi.fn(() => of(new HttpResponse({ body: new Blob(['file']) })));
    const combobox = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        {
          provide: ReservationsService,
          useValue: {
            bookingList,
            deleteReservations,
            renewReservations,
            exportBookingList,
            agreementPartnerCombobox: combobox,
            groupCombobox: combobox,
            discountCombobox: vi.fn(() =>
              of([{ id: 'v1', value: 'Estate 2026', remainingUses: 1 }]),
            ),
          },
        },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        bookings: {
          reservations: { payment_status: { partial: 'Parziale', cancelled: 'Annullata' } },
        },
      },
    });
    translate.use('it');
    const fixture = TestBed.createComponent(Reservations);
    await fixture.whenStable();
    return {
      fixture,
      page: fixture.componentInstance,
      bookingList,
      deleteReservations,
      renewReservations,
      exportBookingList,
    };
  };

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should read the table again with the applied filters only when they change', async () => {
    const { fixture, page, bookingList } = await setup({ succeeded: [], failed: [] });
    bookingList.mockClear();
    const applyFilters = async (paymentStatuses: BookingPaymentFilter[]) => {
      page['isFiltersOpen'].set(true);
      await fixture.whenStable();
      const popup = fixture.debugElement.query(By.directive(ReservationFiltersPopup))
        .componentInstance as ReservationFiltersPopup;
      popup['paymentStatusChoice'].set(paymentStatuses);
      popup['apply']();
      await fixture.whenStable();
    };

    const choices = [BookingPaymentFilter.Paid, BookingPaymentFilter.Cancelled];
    await applyFilters(choices);
    expect(bookingList).toHaveBeenCalledTimes(1);
    expect(bookingList).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: [{ field: 'paymentStatus', value: ['paid', 'cancelled'] }],
      }),
    );

    await applyFilters(choices);
    expect(bookingList).toHaveBeenCalledTimes(1);
  });

  it('should remove period, filters and search together with "Azzera filtri", reading the table once', async () => {
    const { fixture, page, bookingList } = await setup({ succeeded: [], failed: [] });
    const clear = () =>
      fixture.nativeElement.querySelector(
        '.reservations__clear button',
      ) as HTMLButtonElement | null;
    expect(clear()).toBeNull();

    const day = new Date(2026, 6, 1);
    page['dateRange'].set({ start: day, end: day });
    page['reservationFilters'].update((filters) => ({
      ...filters,
      paymentStatuses: [BookingPaymentFilter.Paid],
    }));
    const search = fixture.debugElement.query(By.directive(SearchField))
      .componentInstance as SearchField;
    search.searched.emit('Rossi');
    await fixture.whenStable();
    expect(bookingList).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Rossi' }));
    bookingList.mockClear();

    clear()?.click();
    await fixture.whenStable();
    expect(bookingList).toHaveBeenCalledTimes(1);
    expect(bookingList).toHaveBeenCalledWith(
      expect.objectContaining({ search: '', filters: [], page: 1 }),
    );
    expect(clear()).toBeNull();
  });

  it('should save "Esporta" and show "Stampa" in a tab opened at the click, with what the table shows, closing the tab on an error', async () => {
    const { fixture, exportBookingList } = await setup({ succeeded: [], failed: [] });
    const save = vi.spyOn(FileDownloadBehaviour.prototype, 'save').mockImplementation(() => {});
    const show = vi.spyOn(FileDownloadBehaviour.prototype, 'show').mockImplementation(() => {});
    const tab = { close: vi.fn() } as unknown as Window;
    vi.spyOn(FileDownloadBehaviour.prototype, 'openTab').mockReturnValue(tab);
    const press = async (button: string) => {
      document.querySelector<HTMLButtonElement>(`.reservations__${button} button`)!.click();
      await fixture.whenStable();
    };
    const tableRequest = { search: '', filters: [], sortField: '', sortDirection: 'ascending' };

    await press('export');
    expect(exportBookingList).toHaveBeenLastCalledWith({ ...tableRequest, format: 'xlsx' });
    expect(save).toHaveBeenCalledWith(expect.any(HttpResponse), 'prenotazioni.xlsx');

    await press('print');
    expect(exportBookingList).toHaveBeenLastCalledWith({ ...tableRequest, format: 'pdf' });
    expect(show).toHaveBeenCalledWith(expect.any(HttpResponse), tab);

    exportBookingList.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { status: 422, code: ApiErrorCode.BookingExportTooLarge, args: { max: 20000 } },
          }),
      ),
    );
    await press('print');
    expect(tab.close).toHaveBeenCalled();
    expect(show).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
  });

  it('should open the trash of the Database page from "Vai al cestino", telling it Prenotazioni opened it', async () => {
    const { fixture } = await setup({ succeeded: [], failed: [] });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    fixture.nativeElement.querySelector('.reservations__trash button').click();

    expect(navigate).toHaveBeenCalledWith(DATABASE_TRASH_URL, {
      state: { [TRASH_ORIGIN_STATE]: TrashOrigin.Reservations },
    });
  });

  it('should open an empty new booking from "Nuova prenotazione", with neither a customer nor a spot, only for who can write bookings', async () => {
    const { fixture } = await setup({ succeeded: [], failed: [] });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.reservations__new button',
    );
    button.click();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(reservationDetailUrl(NEW_RESERVATION), {
      state: { [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Reservations },
    });

    TestBed.resetTestingModule();
    TestBed.overrideProvider(PermissionBehaviour, {
      useValue: {
        can: () => true,
        isDenied: (permission: Permission) => signal(permission === Permission.BookingsWrite),
      },
    });
    const denied = await setup({ succeeded: [], failed: [] });
    expect(denied.fixture.nativeElement.querySelector('.reservations__new button').disabled).toBe(
      true,
    );
  });

  it('should move the bookings to the trash only once confirmed, then say which were gone and read the table again', async () => {
    const { fixture, page, bookingList, deleteReservations } = await setup({
      succeeded: ['b1'],
      failed: [{ id: 'b2', code: ApiErrorCode.BookingReservationNotFound }],
    });
    page['idSelectedBookings'].set(['b1', 'b2', 'b3']);
    page['askDelete'](['b1', 'b2']);
    await fixture.whenStable();
    expect(deleteReservations).not.toHaveBeenCalled();
    expect(document.querySelector('.reservation__cancel__popup input[type="checkbox"]')).toBeNull();
    bookingList.mockClear();

    [...document.querySelectorAll<HTMLButtonElement>('.reservation__cancel__popup__buttons button')]
      .at(-1)!
      .click();
    await fixture.whenStable();
    expect(deleteReservations).toHaveBeenCalledWith({
      ids: ['b1', 'b2'],
      refund: false,
      voidReceipts: false,
      isVoucher: false,
      voucherPercentageValue: null,
      idVoucher: null,
      voucherReservationIds: null,
      voucherEmails: null,
    });
    expect(bookingList).toHaveBeenCalledTimes(1);
    expect(page['idSelectedBookings']()).toEqual(['b3']);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
  });

  it('should renew one booking or the chosen ones only once confirmed, asking in the singular or the plural, then say which could not and read the table again', async () => {
    const { fixture, page, bookingList, renewReservations } = await setup({
      succeeded: [],
      failed: [{ id: 'b2', code: ApiErrorCode.BookingAlreadyRenewed }],
    });
    const title = () => document.querySelector('.confirm__popup__title')?.textContent?.trim();
    const buttons = () => [
      ...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button'),
    ];
    page['askRenew'](['b1']);
    await fixture.whenStable();
    expect(title()).toBe('management.bookings.reservations.renew_popup.one');
    buttons()[0].click();
    await fixture.whenStable();
    expect(renewReservations).not.toHaveBeenCalled();

    page['idSelectedBookings'].set(['b1', 'b2', 'b3']);
    page['askRenew'](['b1', 'b2']);
    await fixture.whenStable();
    expect(title()).toBe('management.bookings.reservations.renew_popup.many');
    bookingList.mockClear();
    buttons().at(-1)!.click();
    await fixture.whenStable();
    expect(renewReservations).toHaveBeenCalledExactlyOnceWith(['b1', 'b2']);
    expect(bookingList).toHaveBeenCalledTimes(1);
    expect(page['idSelectedBookings']()).toEqual(['b3']);
    expect(document.querySelectorAll('.failure__popup__lines li')).toHaveLength(1);
  });

  it('should say the renewal went well when all were renewed, and how many when only some were', async () => {
    const { fixture, page, renewReservations } = await setup({ succeeded: [], failed: [] });
    const renewed = {
      sourceId: 'b1',
      reservationId: 'n1',
      bookingNumber: 'LDM-0043',
      total: null,
    };
    const renew = async () => {
      page['askRenew'](['b1', 'b2']);
      await fixture.whenStable();
      [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
        .at(-1)!
        .click();
      await fixture.whenStable();
    };
    renewReservations.mockReturnValueOnce(
      of({ succeeded: [renewed, { ...renewed, sourceId: 'b2' }], failed: [] }),
    );
    await renew();
    expect(document.querySelector('.centered__message__popup')).not.toBeNull();
    expect(document.querySelector('.failure__popup')).toBeNull();

    document.querySelector('.cdk-overlay-container')?.replaceChildren();
    renewReservations.mockReturnValueOnce(
      of({
        succeeded: [renewed],
        failed: [{ id: 'b2', code: ApiErrorCode.BookingAlreadyRenewed }],
      }),
    );
    await renew();
    expect(document.querySelector('.failure__popup__text')).not.toBeNull();
    expect(document.querySelectorAll('.failure__popup__lines li')).toHaveLength(1);
  });

  it('should say the whole renewal failed with the message of the backend and no list', async () => {
    const { fixture, page, renewReservations } = await setup({ succeeded: [], failed: [] });
    renewReservations.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { status: 422, code: ApiErrorCode.BookingNextSeasonMissing },
          }),
      ),
    );
    page['askRenew'](['b1', 'b2']);
    await fixture.whenStable();
    [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
      .at(-1)!
      .click();
    await fixture.whenStable();

    expect(document.querySelector('.failure__popup__text')?.textContent?.trim()).toBeTruthy();
    expect(document.querySelector('.failure__popup__lines')).toBeNull();
  });

  it('should cancel a paid booking refunding the payments and voiding the receipts with "Annulla le transazioni"', async () => {
    const { fixture, page, deleteReservations } = await setup(
      { succeeded: ['b1'], failed: [] },
      PaymentStatus.Paid,
    );
    page['askDelete'](['b1'], 'Cliente');
    await fixture.whenStable();
    document
      .querySelector<HTMLInputElement>('.reservation__cancel__popup input[type="checkbox"]')!
      .click();
    await fixture.whenStable();
    [...document.querySelectorAll<HTMLButtonElement>('.reservation__cancel__popup__buttons button')]
      .at(-1)!
      .click();
    await fixture.whenStable();

    expect(deleteReservations).toHaveBeenCalledWith({
      ids: ['b1'],
      refund: true,
      voidReceipts: true,
      isVoucher: false,
      voucherPercentageValue: null,
      idVoucher: null,
      voucherReservationIds: null,
      voucherEmails: null,
    });
  });

  it('should say "Annullata" in place of the payment for a cancelled booking, still offering the refund of what was paid', async () => {
    const { fixture, page } = await setup(
      { succeeded: [], failed: [] },
      PaymentStatus.Partial,
      ReservationStatus.Cancelled,
    );
    const rows = fixture.nativeElement.querySelector('tbody').textContent;
    expect(rows).toContain('Annullata');
    expect(rows).not.toContain('Parziale');

    page['askDelete'](['b1'], 'Cliente');
    await fixture.whenStable();
    expect(
      document.querySelector('.reservation__cancel__popup input[type="checkbox"]'),
    ).not.toBeNull();
  });

  it('should ask the email of the voucher only for the customers without one, send those again and show all the vouchers', async () => {
    const { fixture, page, bookingList, deleteReservations } = await setup(
      { succeeded: [], failed: [] },
      PaymentStatus.Paid,
    );
    const voucherOf = (reservationId: string): CancellationVoucher => ({
      ...new CancellationVoucher(),
      reservationId,
      code: `V-${reservationId}`,
    });
    const emailRequired = (id: string) => ({ id, code: ApiErrorCode.BookingVoucherEmailRequired });
    deleteReservations
      .mockReturnValueOnce(
        of({
          ...new DeleteReservationsResult(),
          succeeded: ['b1'],
          failed: [emailRequired('b2'), emailRequired('b3')],
          vouchers: [voucherOf('b1')],
        }),
      )
      .mockReturnValueOnce(
        of({
          ...new DeleteReservationsResult(),
          succeeded: ['b2'],
          vouchers: [voucherOf('b2')],
        }),
      );
    page['askDelete'](['b1', 'b2', 'b3']);
    page['idPaidBookingsToCancel'].set(['b1']);
    await fixture.whenStable();
    const type = async (selector: string, text: string) => {
      const field = document.querySelector<HTMLInputElement>(selector)!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const confirmOf = (popup: string) =>
      [...document.querySelectorAll<HTMLButtonElement>(`${popup}__buttons button`)].at(-1)!;
    document
      .querySelectorAll<HTMLInputElement>('.reservation__cancel__popup input[type="checkbox"]')[1]
      .click();
    await fixture.whenStable();
    await type('.reservation__cancel__popup app-filled-number-field input', '10');
    bookingList.mockClear();
    confirmOf('.reservation__cancel__popup').click();
    await fixture.whenStable();

    const emails = '.reservation__voucher__emails__popup';
    expect(document.querySelectorAll(`${emails} input`)).toHaveLength(2);
    expect(confirmOf(emails).disabled).toBe(true);
    await type(`${emails} input`, 'cliente@');
    expect(confirmOf(emails).disabled).toBe(true);
    await type(`${emails} input`, ' cliente@example.com ');
    confirmOf(emails).click();
    await fixture.whenStable();

    expect(deleteReservations).toHaveBeenLastCalledWith({
      ids: ['b2'],
      refund: false,
      voidReceipts: false,
      isVoucher: true,
      voucherPercentageValue: 10,
      idVoucher: null,
      voucherReservationIds: null,
      voucherEmails: [{ reservationId: 'b2', email: 'cliente@example.com' }],
    });
    expect(document.querySelectorAll('.reservation__vouchers__popup li')).toHaveLength(2);
    expect(bookingList).toHaveBeenCalledTimes(1);
    document.querySelector<HTMLButtonElement>('.reservation__vouchers__popup button')!.click();
    await fixture.whenStable();
    expect(document.querySelector('.alert__popup')).toBeNull();
  });

  it('should ask which of more bookings get an existing discount, those paid at the start, warning when they are more than its uses', async () => {
    const { fixture, page, deleteReservations } = await setup(
      { succeeded: ['b2'], failed: [] },
      PaymentStatus.Paid,
    );
    deleteReservations.mockReturnValueOnce(
      of({
        ...new DeleteReservationsResult(),
        succeeded: ['b1', 'b3'],
        failed: [{ id: 'b2', code: ApiErrorCode.BookingVoucherEmailRequired }],
      }),
    );
    const recipients = '.reservation__voucher__recipients__popup';
    const click = async (selector: string, index: number) => {
      [...document.querySelectorAll<HTMLElement>(selector)].at(index)!.click();
      await fixture.whenStable();
    };
    const boxes = () => [
      ...document.querySelectorAll<HTMLInputElement>(`${recipients} input[type="checkbox"]`),
    ];
    const isWarned = () => document.querySelector(`${recipients}__warning`) !== null;
    const chooseDiscount = async () => {
      page['askDelete'](['b1', 'b2', 'b3']);
      await fixture.whenStable();
      await click('.reservation__cancel__popup input[type="checkbox"]', 1);
      await click('.reservation__cancel__popup .mat-mdc-select-trigger', 0);
      await click('mat-option', 1);
      await click('.reservation__cancel__popup__buttons button', -1);
    };

    await chooseDiscount();
    await click(`${recipients}__buttons button`, 0);
    expect([document.querySelector(recipients), deleteReservations.mock.calls]).toEqual([null, []]);

    await chooseDiscount();
    expect([boxes().map(({ checked }) => checked), isWarned()]).toEqual([
      [true, false, false],
      false,
    ]);
    boxes()[0].click();
    await fixture.whenStable();
    expect(
      [...document.querySelectorAll<HTMLButtonElement>(`${recipients}__buttons button`)].at(-1)!
        .disabled,
    ).toBe(true);
    boxes()[0].click();
    boxes()[1].click();
    await fixture.whenStable();
    expect(isWarned()).toBe(true);
    await click(`${recipients}__buttons button`, -1);
    const request = {
      refund: false,
      voidReceipts: false,
      isVoucher: true,
      voucherPercentageValue: null,
      idVoucher: 'v1',
    };
    expect(deleteReservations).toHaveBeenLastCalledWith({
      ...request,
      ids: ['b1', 'b2', 'b3'],
      voucherReservationIds: ['b1', 'b2'],
      voucherEmails: null,
    });

    const email = document.querySelector<HTMLInputElement>(
      '.reservation__voucher__emails__popup input',
    )!;
    email.value = 'cliente@example.com';
    email.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await click('.reservation__voucher__emails__popup__buttons button', -1);
    expect(deleteReservations).toHaveBeenLastCalledWith({
      ...request,
      ids: ['b2'],
      voucherReservationIds: ['b2'],
      voucherEmails: [{ reservationId: 'b2', email: 'cliente@example.com' }],
    });
  });

  it('should show an existing discount given to more bookings once for each, a percentage or an amount, with its end if any', async () => {
    const { fixture, page, deleteReservations } = await setup(
      { succeeded: [], failed: [] },
      PaymentStatus.Paid,
    );
    const texts = await import('../../../../assets/i18n/it.json');
    TestBed.inject(TranslateService).setTranslation('it', texts.default);
    const given = {
      code: 'ESTATE',
      discountType: DiscountType.Percentage,
      amount: 12.5,
      email: 'cliente@example.com',
    };
    const last = { discountType: DiscountType.Fixed, amount: 5, validUntil: '2027-08-31' };
    deleteReservations.mockReturnValueOnce(
      of({
        ...new DeleteReservationsResult(),
        succeeded: ['b1', 'b2', 'b3'],
        vouchers: [
          { ...new CancellationVoucher(), ...given, reservationId: 'b1', emailSent: true },
          { ...new CancellationVoucher(), ...given, reservationId: 'b2' },
          { ...new CancellationVoucher(), ...given, ...last, reservationId: 'b3', emailSent: true },
        ],
      }),
    );
    page['askDelete'](['b1', 'b2', 'b3']);
    await fixture.whenStable();
    [...document.querySelectorAll<HTMLButtonElement>('.reservation__cancel__popup__buttons button')]
      .at(-1)!
      .click();
    await fixture.whenStable();

    const rows = [...document.querySelectorAll('.reservation__vouchers__popup li')].map((row) =>
      row.textContent.replace(/\s+/g, ' '),
    );
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('ESTATE da 12,5%, inviato a cliente@example.com.');
    expect(rows[1]).toContain("ESTATE da 12,5%. L'email a cliente@example.com non è partita");
    expect(rows[2]).toContain('ESTATE da 5,00 €, valido fino al 31/08/2027, inviato a');
  });

  it.each([
    { answer: 'one booking', ids: ['b1'], pendingRefunds: [], text: 'one', quantity: 0 },
    {
      answer: 'more bookings, with the amount of each one',
      ids: ['b1', 'b2', 'b3'],
      pendingRefunds: [
        { reservationId: 'b1', amount: 30 },
        { reservationId: 'b3', amount: 25 },
      ],
      text: 'many',
      quantity: 2,
    },
    {
      answer: 'more bookings, without the amount of each one',
      ids: ['b1', 'b2'],
      pendingRefunds: [],
      text: 'total',
      quantity: 0,
    },
  ])(
    'should say what is left to give back by hand after the refund of $answer',
    async ({ ids, pendingRefunds, text, quantity }) => {
      const { fixture, page, deleteReservations } = await setup(
        { succeeded: ids, failed: [] },
        PaymentStatus.Paid,
      );
      deleteReservations.mockReturnValueOnce(
        of({
          ...new DeleteReservationsResult(),
          succeeded: ids,
          refundPendingOnline: 30,
          refundPendingManual: 25,
          pendingRefunds,
        }),
      );
      page['askDelete'](ids);
      page['idPaidBookingsToCancel'].set(['b1']);
      await fixture.whenStable();
      document
        .querySelector<HTMLInputElement>('.reservation__cancel__popup input[type="checkbox"]')!
        .click();
      await fixture.whenStable();
      [
        ...document.querySelectorAll<HTMLButtonElement>(
          '.reservation__cancel__popup__buttons button',
        ),
      ]
        .at(-1)!
        .click();
      await fixture.whenStable();

      const popup = document.querySelector('.reservation__pending__refunds__popup')!;
      expect(
        popup.querySelector('.reservation__pending__refunds__popup__text')?.textContent?.trim(),
      ).toBe(`management.bookings.reservations.cancel.pending_refunds.${text}`);
      expect(popup.querySelectorAll('li')).toHaveLength(quantity);
    },
  );

  it('should cancel a paid booking with a voucher in place of the refund', async () => {
    const { fixture, page, deleteReservations } = await setup(
      { succeeded: ['b1'], failed: [] },
      PaymentStatus.Paid,
    );
    page['askDelete'](['b1'], 'Cliente');
    await fixture.whenStable();
    const [refund, voucher] = document.querySelectorAll<HTMLInputElement>(
      '.reservation__cancel__popup input[type="checkbox"]',
    );
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '.reservation__cancel__popup__buttons button',
      ),
    ].at(-1)!;

    voucher.click();
    await fixture.whenStable();
    expect(refund.disabled).toBe(true);
    expect(confirm.disabled).toBe(true);
    const percentage = document.querySelector<HTMLInputElement>(
      '.reservation__cancel__popup app-filled-number-field input',
    )!;
    percentage.value = '15,5';
    percentage.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    confirm.click();
    await fixture.whenStable();

    expect(deleteReservations).toHaveBeenCalledWith({
      ids: ['b1'],
      refund: false,
      voidReceipts: false,
      isVoucher: true,
      voucherPercentageValue: 15.5,
      idVoucher: null,
      voucherReservationIds: null,
      voucherEmails: null,
    });
  });

  it('should cancel a paid booking with an existing voucher, the percentage and the voucher never both, both emptied unticking the voucher', async () => {
    const { fixture, page, deleteReservations } = await setup(
      { succeeded: ['b1'], failed: [] },
      PaymentStatus.Paid,
    );
    page['askDelete'](['b1'], 'Cliente');
    await fixture.whenStable();
    const voucher = document.querySelectorAll<HTMLInputElement>(
      '.reservation__cancel__popup input[type="checkbox"]',
    )[1];
    const percentage = document.querySelector<HTMLInputElement>(
      '.reservation__cancel__popup app-filled-number-field input',
    )!;
    const select = document.querySelector<HTMLElement>('.reservation__cancel__popup mat-select')!;
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '.reservation__cancel__popup__buttons button',
      ),
    ].at(-1)!;
    const typePercentage = async (value: string) => {
      percentage.value = value;
      percentage.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const chooseVoucher = async (index: number) => {
      select.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
      await fixture.whenStable();
      document.querySelectorAll<HTMLElement>('mat-option')[index].click();
      await fixture.whenStable();
    };
    const tickVoucherAgain = async () => {
      voucher.click();
      await fixture.whenStable();
      voucher.click();
      await fixture.whenStable();
    };

    voucher.click();
    await fixture.whenStable();
    await typePercentage('10');
    expect(select.getAttribute('aria-disabled')).toBe('true');
    await tickVoucherAgain();
    expect([percentage.value, select.getAttribute('aria-disabled')]).toEqual(['', 'false']);
    await chooseVoucher(1);
    expect([percentage.disabled, confirm.disabled]).toEqual([true, false]);
    await chooseVoucher(0);
    expect([percentage.disabled, confirm.disabled]).toEqual([false, true]);
    await chooseVoucher(1);
    await tickVoucherAgain();
    expect([percentage.disabled, confirm.disabled]).toEqual([false, true]);
    await chooseVoucher(1);
    confirm.click();
    await fixture.whenStable();

    expect(deleteReservations).toHaveBeenCalledWith({
      ids: ['b1'],
      refund: false,
      voidReceipts: false,
      isVoucher: true,
      voucherPercentageValue: null,
      idVoucher: 'v1',
      voucherReservationIds: null,
      voucherEmails: null,
    });
  });
});
