import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideLocationMocks } from '@angular/common/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { RESERVATIONS_URL, RESERVATION_ORIGIN_STATE } from '../../bookings-pages';
import { ReservationDetail } from './reservation-detail';

const ID_RESERVATION = 'r1';

const refusal = (status: number, code: string) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code } }));

describe('ReservationDetail', () => {
  const setup = async ({
    origin,
    isAmountsDenied = false,
    answer = of({ ...new Reservation(), id: ID_RESERVATION }),
  }: {
    origin?: ReservationDetailOrigin;
    isAmountsDenied?: boolean;
    answer?: Observable<Reservation>;
  } = {}) => {
    const reservation = vi.fn(() => answer);
    const paymentEntries = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideLocationMocks(),
        provideNativeDateAdapter(),
        provideRouter([
          { path: 'bookings/reservations/:idReservation', component: ReservationDetail },
        ]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        {
          provide: ReservationsService,
          useValue: { reservation, paymentEntries, agreementPartnerCombobox: () => of([]) },
        },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
        { provide: PermissionBehaviour, useValue: { isDenied: () => signal(isAmountsDenied) } },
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
    return { harness, element, retry, reservation, paymentEntries };
  };

  it('should read the booking with its payments and go back to the page that opened it', async () => {
    const { element, reservation, paymentEntries } = await setup({
      origin: ReservationDetailOrigin.Beachmap,
    });

    expect(reservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(paymentEntries).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(element.querySelector('.reservation__detail__columns')).not.toBeNull();
    expect(element.querySelector('.reservation__detail__back')?.getAttribute('href')).toBe(
      '/beachmap',
    );
  });

  it('should not read the payments without the amounts permission and go back to the list by default', async () => {
    const { element, paymentEntries } = await setup({ isAmountsDenied: true });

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
});
