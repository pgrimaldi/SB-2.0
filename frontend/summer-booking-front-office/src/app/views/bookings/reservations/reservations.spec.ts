import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { ReservationFiltersPopup } from '../../../components/management/bookings/reservation-filters-popup/reservation-filters-popup';
import { PaymentStatusFilter } from '../../../entities/database/existing-booking-filters';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { BulkResult } from '../../../entities/shared/bulk-result';
import { ReservationsService } from '../../../services/api/booking/reservations.service';
import { Reservations } from './reservations';

describe('Reservations', () => {
  const setup = async (result: BulkResult, paymentStatus = PaymentStatus.Unpaid) => {
    const bookingList = vi.fn(() =>
      of({ total: 1, rows: [{ idBooking: 'b1', customerName: 'Cliente', paymentStatus }] }),
    );
    const deleteReservations = vi.fn(() => of(result));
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
            agreementPartnerCombobox: combobox,
            groupCombobox: combobox,
          },
        },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const fixture = TestBed.createComponent(Reservations);
    await fixture.whenStable();
    return { fixture, page: fixture.componentInstance, bookingList, deleteReservations };
  };

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should read the table again with the applied filters only when they change', async () => {
    const { fixture, page, bookingList } = await setup({ succeeded: [], failed: [] });
    bookingList.mockClear();
    const applyFilters = async (paymentStatuses: PaymentStatusFilter[]) => {
      page['isFiltersOpen'].set(true);
      await fixture.whenStable();
      const popup = fixture.debugElement.query(By.directive(ReservationFiltersPopup))
        .componentInstance as ReservationFiltersPopup;
      popup['paymentStatusChoice'].set(paymentStatuses);
      popup['apply']();
      await fixture.whenStable();
    };

    await applyFilters([PaymentStatusFilter.Paid]);
    expect(bookingList).toHaveBeenCalledTimes(1);
    expect(bookingList).toHaveBeenCalledWith(
      expect.objectContaining({ filters: [{ field: 'paymentStatus', value: ['paid'] }] }),
    );

    await applyFilters([PaymentStatusFilter.Paid]);
    expect(bookingList).toHaveBeenCalledTimes(1);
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
      voucherPercentage: null,
    });
    expect(bookingList).toHaveBeenCalledTimes(1);
    expect(page['idSelectedBookings']()).toEqual(['b3']);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
  });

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
      voucherPercentage: 15.5,
    });
  });
});
