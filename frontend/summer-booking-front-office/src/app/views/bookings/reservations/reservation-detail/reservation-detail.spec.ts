import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideLocationMocks } from '@angular/common/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationDetailAmounts } from '../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { SaveReservationRequest } from '../../../../entities/bookings/save-reservation-request';
import { DayPart } from '../../../../entities/enums/day-part';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { ReservationStatus } from '../../../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { RESERVATIONS_URL, RESERVATION_ORIGIN_STATE } from '../../bookings-pages';
import { ReservationDetail } from './reservation-detail';

const ID_RESERVATION = 'r1';
const FROM = '2026-07-14T00:00:00.000Z';
const TO = '2026-07-20T00:00:00.000Z';

/** A booking the page can save: confirmed, with its amounts, a customer and a spot. */
const BOOKING: Reservation = {
  ...new Reservation(),
  id: ID_RESERVATION,
  status: ReservationStatus.Confirmed,
  from: FROM,
  to: TO,
  customer: {
    ...new ReservationDetailCustomer(),
    id: 'c1',
    fullName: 'Anna Neri',
    email: 'anna@example.com',
    phoneCountryCode: '+39',
    phone: '3401112223',
  },
  amounts: { ...new ReservationDetailAmounts(), subtotal: 150, total: 150 },
  lines: [
    {
      ...new ReservationDetailLine(),
      id: 'l1',
      spotId: 's1',
      from: FROM,
      to: TO,
      dayPart: DayPart.FullDay,
      priceListId: 'p1',
    },
  ],
  note: 'Prima fila',
  guests: ['Luca Neri'],
  version: 3,
};

@Component({ template: '' })
class ReservationsPage {}

const refusal = (status: number, code: string) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code } }));

describe('ReservationDetail', () => {
  const setup = async ({
    origin,
    denied = [],
    answer = of({ ...new Reservation(), id: ID_RESERVATION }),
    saveAnswer = of(BOOKING),
  }: {
    origin?: ReservationDetailOrigin;
    denied?: Permission[];
    answer?: Observable<Reservation>;
    saveAnswer?: Observable<Reservation>;
  } = {}) => {
    const reservation = vi.fn(() => answer);
    const paymentEntries = vi.fn(() => of([]));
    const saveReservation = vi.fn(() => saveAnswer);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideLocationMocks(),
        provideNativeDateAdapter(),
        provideRouter([
          { path: 'bookings/reservations', component: ReservationsPage },
          { path: 'bookings/reservations/:idReservation', component: ReservationDetail },
        ]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        {
          provide: ReservationsService,
          useValue: {
            reservation,
            paymentEntries,
            saveReservation,
            agreementPartnerCombobox: () => of([]),
          },
        },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
        {
          provide: PermissionBehaviour,
          useValue: { isDenied: (permission: Permission) => signal(denied.includes(permission)) },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await TestBed.inject(Router).navigateByUrl(`${RESERVATIONS_URL}/${ID_RESERVATION}`, {
      state: origin && { [RESERVATION_ORIGIN_STATE]: origin },
    });
    await harness.fixture.whenStable();
    const element: HTMLElement = harness.routeNativeElement!;
    const retry = () =>
      element.querySelector<HTMLButtonElement>('.reservation__detail__failure button');
    const saveButtons = () =>
      element.querySelectorAll<HTMLButtonElement>('.reservation__detail__save button');
    return { harness, element, retry, saveButtons, reservation, paymentEntries, saveReservation };
  };

  it('should read the booking with its payments and go back to the map that opened it, saying so on its buttons', async () => {
    const { element, saveButtons, reservation, paymentEntries } = await setup({
      origin: ReservationDetailOrigin.Beachmap,
    });

    expect(reservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(paymentEntries).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(element.querySelector('.reservation__detail__columns')).not.toBeNull();
    expect(element.querySelector('.reservation__detail__back')?.getAttribute('href')).toBe(
      '/beachmap',
    );
    expect([...saveButtons()].map((button) => button.textContent?.trim())).toEqual([
      'management.bookings.reservation_detail.back_to_map',
      'management.bookings.reservation_detail.save',
      'management.bookings.reservation_detail.save_and_back_to_map',
    ]);
  });

  it('should not read the payments without the amounts permission and go back to the list by default', async () => {
    const { element, paymentEntries } = await setup({ denied: [Permission.BookingsAmounts] });

    expect(paymentEntries).not.toHaveBeenCalled();
    expect(element.querySelector('.reservation__detail__back')?.getAttribute('href')).toBe(
      RESERVATIONS_URL,
    );
  });

  it('should offer to read again a booking whose read failed, but not one that is gone', async () => {
    const failed = await setup({
      answer: refusal(500, ApiErrorCode.ServerUnexpected),
    });

    expect(failed.element.querySelector('.reservation__detail__columns')).toBeNull();
    failed.retry()!.click();
    await failed.harness.fixture.whenStable();
    expect(failed.reservation).toHaveBeenCalledTimes(2);

    TestBed.resetTestingModule();
    const gone = await setup({
      answer: refusal(404, ApiErrorCode.BookingReservationNotFound),
    });

    expect(gone.element.querySelector('.reservation__detail__error')).not.toBeNull();
    expect(gone.retry()).toBeNull();
  });

  it('should open ready to change and save the whole booking as read, with the changes', async () => {
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of(BOOKING),
      saveAnswer: of({ ...BOOKING, note: 'Seconda fila', version: 4 }),
    });
    const note = element.querySelector('textarea')!;
    note.value = 'Seconda fila ';
    note.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      {
        customer: {
          customerId: 'c1',
          fullName: 'Anna Neri',
          email: 'anna@example.com',
          phoneCountryCode: '+39',
          phone: '3401112223',
          isGeneric: false,
        },
        from: FROM,
        to: TO,
        dayPart: DayPart.FullDay,
        seasonal: false,
        spots: [
          {
            spotId: 's1',
            from: FROM,
            to: TO,
            priceListId: 'p1',
            agreementPartnerId: null,
            agreementPriceListId: null,
            voucherPriceListId: null,
            manualPrice: null,
            seats: null,
            additionals: [],
          },
        ],
        discountCode: null,
        manualDiscount: null,
        surcharge: null,
        priceOverride: null,
        note: 'Seconda fila',
        customerTags: [],
        guests: ['Luca Neri'],
        confirmBlacklisted: false,
        confirmCapacity: false,
      } satisfies SaveReservationRequest,
      3,
    );
    expect(harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('should switch on Giornaliero when all the spots are on one day, also with a table on another', async () => {
    const day = '2026-07-14T00:00:00.000Z';
    const { element } = await setup({
      answer: of({
        ...BOOKING,
        from: day,
        to: '2026-07-15T00:00:00.000Z',
        lines: BOOKING.lines.map((line) => ({ ...line, from: day, to: day })),
      }),
    });
    const daily = [...element.querySelectorAll('app-toggle')].find((toggle) =>
      toggle.textContent?.includes('customer.daily'),
    );

    expect(daily?.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('true');
  });

  it('should go back to the page that opened it after Salva ed esci', async () => {
    const { harness, saveButtons, saveReservation } = await setup({ answer: of(BOOKING) });
    saveButtons()[2].click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledOnce();
    expect(TestBed.inject(Router).url).toBe(RESERVATIONS_URL);
  });

  it('should read the booking again when someone else changed it in the meantime', async () => {
    const { harness, saveButtons, reservation } = await setup({
      answer: of(BOOKING),
      saveAnswer: refusal(412, ApiErrorCode.BookingVersionConflict),
    });
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(reservation).toHaveBeenCalledTimes(2);
  });

  it('should keep Salva off without the write permission', async () => {
    const { saveButtons } = await setup({
      answer: of(BOOKING),
      denied: [Permission.BookingsWrite],
    });

    expect(saveButtons()[1].disabled).toBe(true);
    expect(saveButtons()[2].disabled).toBe(true);
  });
});
