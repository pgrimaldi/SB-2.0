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
import { ReservationDetailAmounts } from '../../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { ServiceLimitRule } from '../../../../../entities/enums/service-limit-rule';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { PrepaidCard } from '../../../../../entities/payment/prepaid-card';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { PaymentService } from '../../../../../services/api/payment/payment.service';
import { ReservationCardPaymentPopup } from './reservation-card-payment-popup';

const DAY = '2026-07-15T00:00:00.000Z';
const BOOKING: Reservation = {
  ...new Reservation(),
  id: 'r1',
  from: DAY,
  to: DAY,
  customer: { ...new ReservationDetailCustomer(), id: 'c1' },
  amounts: new ReservationDetailAmounts(),
};
const COFFEE: ReservationDetailService = {
  ...new ReservationDetailService(),
  serviceId: 'b1',
  kind: ReservationServiceKind.Bar,
  name: 'Caffè',
  quantity: 1,
  date: DAY,
  amount: 1.1,
};
const PEDAL_BOAT: ReservationDetailService = {
  ...new ReservationDetailService(),
  serviceId: 'h1',
  kind: ReservationServiceKind.Hourly,
  name: 'Pedalò',
  quantity: 1,
  date: DAY,
  slotStart: '10:00',
  slotEnd: '11:00',
  timeSlotId: 't1',
  amount: 2,
};
const CARD: PrepaidCard = { ...new PrepaidCard(), id: 'p1', balance: 5 };
const POPUP = '.reservation__card__payment__popup';

const refusal = (status: number, code: ApiErrorCode, args?: object) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code, args } }));

describe('ReservationCardPaymentPopup', () => {
  const setup = async (
    services: readonly ReservationDetailService[],
    cardAnswer: Observable<PrepaidCard | null> = of(CARD),
  ) => {
    const reservations = {
      payServicesWithCard: vi.fn((): Observable<Reservation> => of({ ...BOOKING, version: 2 })),
      paymentEntries: vi.fn(() => of([])),
    };
    const prepaidCardOf = vi.fn(() => cardAnswer);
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
        { provide: PaymentService, useValue: { prepaidCardOf } },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const booking = TestBed.inject(ReservationDetailBehaviour);
    booking.show(BOOKING);
    const fixture = TestBed.createComponent(ReservationCardPaymentPopup);
    fixture.componentRef.setInput('services', services);
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    const click = async (selector: string, index = 0) => {
      document.querySelectorAll<HTMLButtonElement>(selector)[index].click();
      await fixture.whenStable();
    };
    return {
      booking,
      reservations,
      prepaidCardOf,
      click,
      confirm: () => click(`${POPUP}__buttons button`, 1),
      isConfirmDisabled: () =>
        document.querySelectorAll<HTMLButtonElement>(`${POPUP}__buttons button`)[1].disabled,
      amounts: () =>
        [...document.querySelectorAll(`${POPUP}__amount`)].map(({ textContent }) =>
          textContent.replace(/\s+/g, ' ').trim(),
        ),
      error: () => document.querySelector(`${POPUP}__error`)?.textContent.trim(),
      text: () => document.querySelector(`${POPUP}__text`)?.textContent.trim(),
      isOpen: () => document.querySelector(POPUP) !== null,
      isDoneShown: () => document.querySelector('.centered__message__popup') !== null,
    };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should pay a service in the quantity chosen, reading the payments again', async () => {
    const { booking, reservations, prepaidCardOf, click, confirm, amounts, isOpen, isDoneShown } =
      await setup([COFFEE]);
    expect(prepaidCardOf).toHaveBeenCalledExactlyOnceWith('c1');
    expect(amounts()).toEqual(['1,10 €', '5,00 €']);

    await click(`${POPUP} app-quantity-stepper button`, 1);
    await click(`${POPUP} app-quantity-stepper button`, 1);
    expect(amounts()).toEqual(['3,30 €', '5,00 €']);

    await confirm();
    expect(reservations.payServicesWithCard).toHaveBeenCalledExactlyOnceWith('r1', {
      services: [
        {
          serviceId: 'b1',
          quantity: 3,
          variant: null,
          date: DAY,
          timeSlotId: null,
          startTime: null,
        },
      ],
      confirmCapacity: false,
    });
    expect(reservations.paymentEntries).toHaveBeenCalledOnce();
    expect(booking.reservation()?.version).toBe(2);
    expect(isOpen()).toBe(false);
    expect(isDoneShown()).toBe(true);
  });

  it('should pay more services together, each in its quantity, and past their limits only when confirmed', async () => {
    const { reservations, click, confirm, amounts, isOpen } = await setup([PEDAL_BOAT, COFFEE]);
    expect(amounts()).toEqual(['2,00 €', '1,10 €', '3,10 €', '5,00 €']);
    expect(document.querySelector(`${POPUP} app-quantity-stepper`)).toBeNull();

    reservations.payServicesWithCard.mockReturnValueOnce(
      refusal(409, ApiErrorCode.BookingServiceCapacityExceeded, {
        violations: [
          {
            serviceId: 'h1',
            name: 'Pedalò',
            date: '2026-07-15',
            rule: ServiceLimitRule.MaxPerSlot,
            limit: 1,
            requested: 2,
          },
        ],
      }),
    );
    await confirm();
    expect(isOpen()).toBe(true);

    await click('.confirm__popup__actions button', 1);
    expect(reservations.payServicesWithCard).toHaveBeenLastCalledWith('r1', {
      services: [
        expect.objectContaining({ serviceId: 'h1', timeSlotId: 't1', startTime: '10:00' }),
        expect.objectContaining({ serviceId: 'b1', startTime: null }),
      ],
      confirmCapacity: true,
    });
    expect(isOpen()).toBe(false);
  });

  it('should not pay without a card, without enough credit or for a day not saved yet', async () => {
    const { text, isOpen, click } = await setup([COFFEE], of(null));
    expect(text()).toContain('no_card');
    await click(`${POPUP}__single button`);
    expect(isOpen()).toBe(false);

    TestBed.resetTestingModule();
    const low = await setup([{ ...COFFEE, amount: 6 }]);
    expect(low.error()).toContain('low_credit');
    expect(low.isConfirmDisabled()).toBe(true);

    TestBed.resetTestingModule();
    const unsaved = await setup([{ ...COFFEE, date: '2026-07-16T00:00:00.000Z' }]);
    expect(unsaved.error()).toContain('unsaved_day');
    expect(unsaved.isConfirmDisabled()).toBe(true);
  });

  it('should show the card as it is now when its credit was used or it was deleted meanwhile', async () => {
    const { booking, reservations, confirm, amounts, error, text } = await setup([COFFEE]);
    reservations.payServicesWithCard.mockReturnValueOnce(
      refusal(422, ApiErrorCode.PaymentPrepaidCardInsufficientCredit, { balance: 1 }),
    );
    await confirm();
    expect(amounts()).toEqual(['1,10 €', '1,00 €']);
    expect(error()).toContain('low_credit');

    TestBed.resetTestingModule();
    const deleted = await setup([COFFEE]);
    deleted.reservations.payServicesWithCard.mockReturnValueOnce(
      refusal(404, ApiErrorCode.PaymentPrepaidCardNotFound),
    );
    await deleted.confirm();
    expect(text()).toContain('no_card');
    // Reading the booking again would lose the changes not saved.
    expect([booking.reloads(), deleted.booking.reloads()]).toEqual([0, 0]);
  });

  it('should say why the card was not read, or the services not paid, and try again', async () => {
    const { prepaidCardOf, reservations, click, confirm, error, isDoneShown } = await setup(
      [COFFEE],
      refusal(500, ApiErrorCode.ServerUnexpected),
    );
    expect(error()).toBeDefined();
    prepaidCardOf.mockReturnValueOnce(of(CARD));
    await click(`${POPUP}__single button`);
    expect(error()).toBeUndefined();

    reservations.payServicesWithCard.mockReturnValueOnce(
      refusal(500, ApiErrorCode.ServerUnexpected),
    );
    await confirm();
    expect(error()).toBeDefined();
    await confirm();
    expect(isDoneShown()).toBe(true);
  });
});
