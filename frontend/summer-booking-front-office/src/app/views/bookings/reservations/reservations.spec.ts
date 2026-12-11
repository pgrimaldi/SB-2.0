import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { BulkResult } from '../../../entities/shared/bulk-result';
import { ReservationsService } from '../../../services/api/booking/reservations.service';
import { Reservations } from './reservations';

describe('Reservations', () => {
  const setup = async (result: BulkResult) => {
    const reservationList = vi.fn(() => of({ total: 0, rows: [] }));
    const deleteReservations = vi.fn(() => of(result));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideRouter([]),
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: ReservationsService, useValue: { reservationList, deleteReservations } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const fixture = TestBed.createComponent(Reservations);
    await fixture.whenStable();
    return { fixture, page: fixture.componentInstance, reservationList, deleteReservations };
  };

  afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

  it('should move the bookings to the trash only once confirmed, then say which were gone and read the table again', async () => {
    const { fixture, page, reservationList, deleteReservations } = await setup({
      succeeded: ['b1'],
      failed: [{ id: 'b2', code: ApiErrorCode.BookingReservationNotFound }],
    });
    page['idSelectedBookings'].set(['b1', 'b2', 'b3']);
    page['askDelete'](['b1', 'b2']);
    await fixture.whenStable();
    expect(deleteReservations).not.toHaveBeenCalled();
    reservationList.mockClear();

    [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
      .at(-1)!
      .click();
    await fixture.whenStable();
    expect(deleteReservations).toHaveBeenCalledWith(['b1', 'b2']);
    expect(reservationList).toHaveBeenCalledTimes(1);
    expect(page['idSelectedBookings']()).toEqual(['b3']);
    expect(document.querySelector('.alert__popup')).not.toBeNull();
  });
});
