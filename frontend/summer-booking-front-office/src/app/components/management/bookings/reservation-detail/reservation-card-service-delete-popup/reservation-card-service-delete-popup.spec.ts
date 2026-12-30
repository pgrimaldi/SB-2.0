import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { ReservationCardServiceDeletePopup } from './reservation-card-service-delete-popup';

const SERVICE: ReservationDetailService = {
  ...new ReservationDetailService(),
  id: 'e1',
  name: 'Caffè',
  quantity: 2,
  amount: 3,
  isPaidWithCard: true,
};
const BOOKING: Reservation = { ...new Reservation(), id: 'r1', services: [SERVICE] };

const refusal = (status: number, code: ApiErrorCode) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code } }));

describe('ReservationCardServiceDeletePopup', () => {
  const setup = async () => {
    const reservations = {
      deleteCardService: vi.fn((): Observable<Reservation> => of({ ...BOOKING, services: [] })),
      paymentEntries: vi.fn(() => of([])),
    };
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideNativeDateAdapter(),
        ReservationDetailBehaviour,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: AuthBehaviour, useValue: { user: signal(null) } },
        { provide: PermissionBehaviour, useValue: { isDenied: () => signal(false) } },
        { provide: ReservationsService, useValue: reservations },
        { provide: CatalogService, useValue: {} },
        { provide: PriceListService, useValue: {} },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const booking = TestBed.inject(ReservationDetailBehaviour);
    booking.show(BOOKING);
    const fixture = TestBed.createComponent(ReservationCardServiceDeletePopup);
    fixture.componentRef.setInput('service', SERVICE);
    await fixture.whenStable();
    return {
      booking,
      reservations,
      answer: async (index: number) => {
        document
          .querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')
          [index].click();
        await fixture.whenStable();
      },
      isOpen: () => document.querySelector('.confirm__popup') !== null,
      isDoneShown: () => document.querySelector('.centered__message__popup') !== null,
    };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should take the service away only when confirmed, reading the payments again', async () => {
    const cancelled = await setup();
    await cancelled.answer(0);
    expect(cancelled.isOpen()).toBe(false);
    expect(cancelled.reservations.deleteCardService).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const { booking, reservations, answer, isOpen, isDoneShown } = await setup();
    await answer(1);
    expect(reservations.deleteCardService).toHaveBeenCalledExactlyOnceWith('r1', 'e1');
    expect(reservations.paymentEntries).toHaveBeenCalledOnce();
    expect(booking.reservation()?.services).toEqual([]);
    expect(isOpen()).toBe(false);
    expect(isDoneShown()).toBe(true);
  });

  it('should say why it could not, reading the booking again only when the service is already gone', async () => {
    const { booking, reservations, answer, isDoneShown } = await setup();
    reservations.deleteCardService.mockReturnValueOnce(
      refusal(404, ApiErrorCode.PaymentPrepaidCardNotFound),
    );
    await answer(1);
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();
    expect(booking.reloads()).toBe(0);

    reservations.deleteCardService.mockReturnValueOnce(
      refusal(404, ApiErrorCode.BookingCardServiceNotFound),
    );
    await answer(1);
    expect(booking.reloads()).toBe(1);
    expect(isDoneShown()).toBe(false);
  });
});
