import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationMove } from '../../../../../entities/bookings/reservation-move';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiSpotConflict } from '../../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { ReservationMoves } from './reservation-moves';

const day = (number: number) => `2027-07-${String(number).padStart(2, '0')}T00:00:00.000Z`;
const MOVE: ReservationMove = {
  ...new ReservationMove(),
  id: 'm1',
  from: day(5),
  to: day(6),
  fromSpotId: 's1',
  fromSpotLabel: 'A1',
  toSpotId: 's3',
};
const BOOKING: Reservation = {
  ...new Reservation(),
  id: 'r1',
  moves: [MOVE, { ...MOVE, id: 'm2', toSpotId: 's4' }],
};
const UNDONE: Reservation = { ...BOOKING, moves: [], version: 4 };

const refusal = (status: number, code: ApiErrorCode, conflicts: ApiSpotConflict[] = []) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code, args: { conflicts } } }));

describe('ReservationMoves', () => {
  const setup = async (isMoveDenied = false) => {
    const reservations = {
      deleteMove: vi.fn((): Observable<Reservation> => of(UNDONE)),
    };
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideNativeDateAdapter(),
        ReservationDetailBehaviour,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: AuthBehaviour, useValue: { user: signal(null) } },
        {
          provide: PermissionBehaviour,
          useValue: {
            isDenied: (permission: Permission) =>
              signal(isMoveDenied && permission === Permission.BookingsMove),
          },
        },
        { provide: ReservationsService, useValue: reservations },
        { provide: CatalogService, useValue: {} },
        { provide: PriceListService, useValue: {} },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const booking = TestBed.inject(ReservationDetailBehaviour);
    booking.show(BOOKING);
    const fixture = TestBed.createComponent(ReservationMoves);
    fixture.componentRef.setInput('spotId', 's3');
    fixture.componentRef.setInput('from', day(5));
    fixture.componentRef.setInput('to', day(6));
    await fixture.whenStable();
    const bins = () => (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    const click = async (button: HTMLButtonElement) => {
      button.click();
      await fixture.whenStable();
    };
    return {
      booking,
      reservations,
      bins,
      ask: () => click(bins()[0]),
      answer: (index: number) =>
        click(
          document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[index],
        ),
      closeDone: () =>
        click(document.querySelector<HTMLButtonElement>('.centered__message__popup button')!),
      isOpen: () => document.querySelector('.confirm__popup') !== null,
      isDoneShown: () => document.querySelector('.centered__message__popup') !== null,
      error: () => document.querySelector('.confirm__popup__error')?.textContent,
    };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should undo a move of its spot only when confirmed, and show the booking once its message is closed', async () => {
    const page = await setup();
    const { booking, reservations, bins, ask, answer, isOpen, isDoneShown, closeDone } = page;
    expect(bins()).toHaveLength(1);
    await ask();
    await answer(0);
    expect(isOpen()).toBe(false);
    expect(reservations.deleteMove).not.toHaveBeenCalled();

    await ask();
    await answer(1);
    expect(reservations.deleteMove).toHaveBeenCalledExactlyOnceWith('r1', 'm1');
    expect([isOpen(), isDoneShown()]).toEqual([false, true]);
    await closeDone();
    expect(booking.reservation()).toEqual(UNDONE);
    expect(bins()).toHaveLength(0);
  });

  it('should say why a move cannot be undone, reading the booking again only when it has changed', async () => {
    const { booking, reservations, ask, answer, error, isDoneShown } = await setup();
    const conflict = { spotId: 's1', label: 'A1', day: '2027-07-06' };
    reservations.deleteMove.mockReturnValueOnce(
      refusal(409, ApiErrorCode.BookingSpotUnavailable, [conflict]),
    );
    await ask();
    await answer(1);
    expect(error()).toMatch(/A1: \d/);
    await answer(0);
    expect(booking.reloads()).toBe(0);

    reservations.deleteMove.mockReturnValueOnce(
      refusal(409, ApiErrorCode.BookingMoveNotReversible),
    );
    await ask();
    expect(error()).toBeUndefined();
    await answer(1);
    expect(error()).not.toBeUndefined();
    await answer(0);
    expect(booking.reloads()).toBe(1);
    expect(isDoneShown()).toBe(false);
  });

  it('should keep the bin off without the permission to move', async () => {
    const { bins } = await setup(true);
    expect(bins()[0].disabled).toBe(true);
  });
});
