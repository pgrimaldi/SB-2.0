import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { provideLocationMocks } from '@angular/common/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationDetailAmounts } from '../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { SaveReservationRequest } from '../../../../entities/bookings/save-reservation-request';
import { AdjustmentType } from '../../../../entities/enums/adjustment-type';
import { DayPart } from '../../../../entities/enums/day-part';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { PaymentMode } from '../../../../entities/enums/payment-mode';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { ReservationStatus } from '../../../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { CancellationVoucher } from '../../../../entities/bookings/cancellation-voucher';
import { DeleteReservationsResult } from '../../../../entities/bookings/delete-reservations-result';
import { RenewResult } from '../../../../entities/bookings/renew-result';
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

/** The items of "Cosa vuoi fare?" after Check-In and Check-Out, always on. */
const OTHER_ACTIONS_ON = Array<boolean>(12).fill(false);

const refusal = (status: number, code: string) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code } }));

/** The texts of "Segnala ingresso" and "Ingresso segnalato" in the menu. */
async function showMenuTexts(harness: RouterTestingHarness): Promise<void> {
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('it', {
    management: {
      bookings: {
        reservation_detail: {
          actions_menu: {
            report_entrance: 'Segnala ingresso',
            entrance_done: 'Ingresso segnalato',
          },
        },
      },
    },
  });
  translate.use('it');
  await harness.fixture.whenStable();
}

/** Text and state of the third item of "Cosa vuoi fare?", the menu closed again. */
async function entranceItemOf(
  harness: RouterTestingHarness,
): Promise<[string | undefined, boolean]> {
  document.querySelector<HTMLButtonElement>('app-button-menu button')!.click();
  await harness.fixture.whenStable();
  const item = document.querySelectorAll<HTMLButtonElement>('.button__menu__panel button')[2];
  const state: [string | undefined, boolean] = [item.textContent?.trim(), item.disabled];
  document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
  await harness.fixture.whenStable();
  return state;
}

describe('ReservationDetail', () => {
  const setup = async ({
    origin,
    denied = [],
    answer = of({ ...new Reservation(), id: ID_RESERVATION }),
    saveAnswer = of(BOOKING),
    checkInAnswer = of({ ...BOOKING, checkedInAt: '2026-07-14T08:00:00.000Z', version: 4 }),
    checkOutAnswer = of(BOOKING),
    entranceAnswer = of({
      ...BOOKING,
      lines: BOOKING.lines.map((line) => ({ ...line, enteredToday: true })),
    }),
  }: {
    origin?: ReservationDetailOrigin;
    denied?: Permission[];
    answer?: Observable<Reservation>;
    saveAnswer?: Observable<Reservation>;
    checkInAnswer?: Observable<Reservation>;
    checkOutAnswer?: Observable<Reservation>;
    entranceAnswer?: Observable<Reservation>;
  } = {}) => {
    // Today among the days of BOOKING.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 6, 15, 10, 0));
    const reservation = vi.fn(() => answer);
    const paymentEntries = vi.fn(() => of([]));
    const saveReservation = vi.fn(() => saveAnswer);
    const checkIn = vi.fn(() => checkInAnswer);
    const checkOut = vi.fn(() => checkOutAnswer);
    const reportEntrance = vi.fn(() => entranceAnswer);
    const renewReservations = vi.fn((): Observable<RenewResult> =>
      of({
        succeeded: [
          {
            sourceId: ID_RESERVATION,
            reservationId: 'r2',
            bookingNumber: 'LDM-0043',
            total: null,
          },
        ],
        failed: [],
      }),
    );
    const deleteReservations = vi.fn((): Observable<DeleteReservationsResult> =>
      of({ ...new DeleteReservationsResult(), succeeded: [ID_RESERVATION] }),
    );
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
            checkIn,
            checkOut,
            reportEntrance,
            renewReservations,
            deleteReservations,
            agreementPartnerCombobox: () => of([]),
            discountCombobox: () => of([]),
            discountCodeCombobox: () => of([{ id: 'd1', value: 'PROMO10' }]),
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
    const chooseAction = async (index: number | null) => {
      element.querySelector<HTMLButtonElement>('app-button-menu button')!.click();
      await harness.fixture.whenStable();
      const items = [
        ...document.querySelectorAll<HTMLButtonElement>('.button__menu__panel button'),
      ];
      const disabled = items.map((item) => item.disabled);
      if (index === null) {
        document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
      } else {
        items[index].click();
      }
      await harness.fixture.whenStable();
      return disabled;
    };
    return {
      harness,
      element,
      retry,
      saveButtons,
      chooseAction,
      reservation,
      paymentEntries,
      saveReservation,
      checkIn,
      checkOut,
      reportEntrance,
      renewReservations,
      deleteReservations,
    };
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

  it.each([
    { mode: PaymentMode.Cash, quantity: 4 },
    { mode: PaymentMode.OnlineCard, quantity: 5 },
  ])(
    'should offer the payment methods chosen by hand, and the one written by the backend only when it is the one of the booking: $quantity with $mode',
    async ({ mode, quantity }) => {
      const { harness, element } = await setup({
        answer: of({ ...BOOKING, amounts: { ...BOOKING.amounts!, prevalentPaymentMode: mode } }),
      });
      element.querySelector<HTMLElement>('.reservation__summary__mode mat-select')!.click();
      await harness.fixture.whenStable();

      expect(document.querySelectorAll('mat-option')).toHaveLength(quantity);
      expect(document.querySelectorAll('mat-option.mdc-list-item--selected')).toHaveLength(1);
    },
  );

  it('should go back to the page that opened it after Salva ed esci', async () => {
    const { harness, saveButtons, saveReservation } = await setup({ answer: of(BOOKING) });
    saveButtons()[2].click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledOnce();
    expect(TestBed.inject(Router).url).toBe(RESERVATIONS_URL);
  });

  it('should show check-in and check-out as read only, check the booking in from "Cosa vuoi fare?", keeping the changes not saved yet and saving then with the new version, and offer only what is not done yet', async () => {
    const { harness, element, chooseAction, saveButtons, checkIn, saveReservation } = await setup({
      answer: of(BOOKING),
    });
    const note = element.querySelector<HTMLTextAreaElement>('textarea')!;
    note.value = 'Ombrellone vicino al mare';
    note.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();

    const checks = [
      ...element.querySelectorAll<HTMLInputElement>('.reservation__detail__checks input'),
    ];
    checks.forEach((check) => check.click());
    await harness.fixture.whenStable();
    expect(checks.map((check) => check.checked)).toEqual([false, false]);
    expect(await chooseAction(0)).toEqual([false, false, ...OTHER_ACTIONS_ON]);
    expect(checkIn).toHaveBeenCalledWith(ID_RESERVATION);
    expect(note.value).toBe('Ombrellone vicino al mare');
    expect(
      element.querySelector<HTMLInputElement>('.reservation__detail__checks input')!.checked,
    ).toBe(true);
    expect(await chooseAction(null)).toEqual([true, false, ...OTHER_ACTIONS_ON]);

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledWith(
      ID_RESERVATION,
      expect.objectContaining({ note: 'Ombrellone vicino al mare' }),
      4,
    );
  });

  it('should say why the check-in failed and read again a booking that is gone', async () => {
    const { harness, chooseAction, reservation } = await setup({
      answer: of(BOOKING),
      checkInAnswer: refusal(404, ApiErrorCode.BookingReservationNotFound),
    });

    await chooseAction(0);
    await harness.fixture.whenStable();

    expect(document.querySelector('.alert__popup')).not.toBeNull();
    expect(reservation).toHaveBeenCalledTimes(2);
  });

  it('should ask before the check-out, keep its error in the question, close it once done and leave the check-out on', async () => {
    const { harness, element, chooseAction, checkOut } = await setup({
      answer: of(BOOKING),
      checkOutAnswer: refusal(500, ApiErrorCode.ServerUnexpected),
    });
    const confirm = () =>
      [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')].pop()!;

    await chooseAction(1);
    expect(checkOut).not.toHaveBeenCalled();
    expect(document.querySelector('.confirm__popup')).not.toBeNull();

    confirm().click();
    await harness.fixture.whenStable();
    expect(checkOut).toHaveBeenCalledWith(ID_RESERVATION);
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();

    checkOut.mockReturnValue(
      of({
        ...BOOKING,
        checkedInAt: '2026-07-14T08:00:00.000Z',
        checkedOutAt: '2026-07-16T18:00:00.000Z',
        version: 4,
      }),
    );
    confirm().click();
    await harness.fixture.whenStable();
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(
      [...element.querySelectorAll<HTMLInputElement>('.reservation__detail__checks input')].map(
        (check) => check.checked,
      ),
    ).toEqual([true, true]);
    expect(await chooseAction(null)).toEqual([true, false, ...OTHER_ACTIONS_ON]);
  });

  it('should ask on which spot to report the entrance of today, all of them first, and then say it is done', async () => {
    const { harness, chooseAction, reportEntrance } = await setup({ answer: of(BOOKING) });
    await showMenuTexts(harness);

    expect(await entranceItemOf(harness)).toEqual(['Segnala ingresso', false]);

    await chooseAction(2);
    expect(reportEntrance).not.toHaveBeenCalled();
    [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
      .pop()!
      .click();
    await harness.fixture.whenStable();

    expect(reportEntrance).toHaveBeenCalledWith(ID_RESERVATION, 'l1');
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(await entranceItemOf(harness)).toEqual(['Ingresso segnalato', true]);
  });

  it('should keep Segnala ingresso off when today is not one of the days of its spots', async () => {
    const { harness } = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({
          ...line,
          from: '2026-08-01T00:00:00.000Z',
          to: '2026-08-10T00:00:00.000Z',
        })),
      }),
    });
    await showMenuTexts(harness);

    expect(await entranceItemOf(harness)).toEqual(['Segnala ingresso', true]);
  });

  it('should save from Applica sconto only the new manual discount on the booking as read, keeping the changes not saved yet', async () => {
    const { harness, element, chooseAction, saveReservation } = await setup({
      answer: of(BOOKING),
    });
    const note = element.querySelector<HTMLTextAreaElement>('textarea')!;
    note.value = 'Ombrellone vicino al mare';
    note.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    const popup = () =>
      document.querySelector<HTMLElement>('.reservation__manual__discount__popup');

    await chooseAction(8);
    const apply = () =>
      popup()!.querySelector<HTMLButtonElement>(
        '.reservation__manual__discount__popup__buttons button',
      )!;
    const value = () => popup()!.querySelector<HTMLInputElement>('input')!;
    const typeValue = async (text: string) => {
      value().value = text;
      value().dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };
    expect(apply().disabled).toBe(true);
    expect(value().disabled).toBe(true);
    popup()!
      .querySelectorAll<HTMLButtonElement>(
        '.reservation__manual__discount__popup__choices button',
      )[1]
      .click();
    await harness.fixture.whenStable();
    expect(value().disabled).toBe(false);
    await typeValue('0');
    expect(apply().disabled).toBe(false);
    await typeValue('101');
    expect(apply().disabled).toBe(true);
    await typeValue('10');
    apply().click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledWith(
      ID_RESERVATION,
      expect.objectContaining({
        manualDiscount: { type: AdjustmentType.Percentage, value: 10, label: null },
        note: 'Prima fila',
      }),
      3,
    );
    expect(popup()).toBeNull();
    expect(note.value).toBe('Ombrellone vicino al mare');
  });

  it('should start Applica sconto from the manual discount of the booking and remove it with 0', async () => {
    const { harness, chooseAction, saveReservation } = await setup({
      answer: of({
        ...BOOKING,
        amounts: {
          ...BOOKING.amounts!,
          manualDiscount: { type: AdjustmentType.Percentage, value: 10, label: null },
        },
      }),
    });
    const popup = () =>
      document.querySelector<HTMLElement>('.reservation__manual__discount__popup')!;

    await chooseAction(8);
    const value = popup().querySelector<HTMLInputElement>('input')!;
    expect(value.value).toBe('10');
    value.value = '0';
    value.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    popup()
      .querySelector<HTMLButtonElement>('.reservation__manual__discount__popup__buttons button')!
      .click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledWith(
      ID_RESERVATION,
      expect.objectContaining({ manualDiscount: null }),
      3,
    );
  });

  it('should save from Applica codice sconto only the new code on the booking as read, starting from its code and removing it with Nessun codice', async () => {
    const { harness, chooseAction, saveReservation } = await setup({
      answer: of({ ...BOOKING, amounts: { ...BOOKING.amounts!, discountCode: 'ESTATE10' } }),
    });
    const popup = () => document.querySelector<HTMLElement>('.reservation__discount__code__popup')!;

    await chooseAction(7);
    expect(popup().querySelector('.mat-mdc-select-value')?.textContent?.trim()).toBe('ESTATE10');
    popup().querySelector<HTMLElement>('mat-select')!.click();
    await harness.fixture.whenStable();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')];
    expect(options.map((option) => option.textContent?.trim())).toEqual([
      'management.bookings.reservation_detail.code_popup.none',
      'ESTATE10',
      'PROMO10',
    ]);
    options[0].click();
    await harness.fixture.whenStable();
    popup()
      .querySelector<HTMLButtonElement>('.reservation__discount__code__popup__buttons button')!
      .click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledWith(
      ID_RESERVATION,
      expect.objectContaining({ discountCode: null, note: 'Prima fila' }),
      3,
    );
  });

  it('should save from Applica codice sconto the code written by hand, without the spaces around it, in place of the choice of the dropdown', async () => {
    const { harness, chooseAction, saveReservation } = await setup({
      answer: of({ ...BOOKING, amounts: { ...BOOKING.amounts!, discountCode: 'ESTATE10' } }),
    });
    const popup = () => document.querySelector<HTMLElement>('.reservation__discount__code__popup')!;
    const isDropdownOff = () =>
      popup().querySelector('mat-select')?.getAttribute('aria-disabled') === 'true';
    const chosen = () => popup().querySelector('.mat-mdc-select-value')?.textContent?.trim();
    const write = async (text: string) => {
      const field = popup().querySelector<HTMLInputElement>('input')!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };

    await chooseAction(7);
    await write(' V-7KMN2PQR ');
    expect(isDropdownOff()).toBe(true);
    expect(chosen()).toBe('');
    await write('   ');
    expect(isDropdownOff()).toBe(false);
    expect(chosen()).toBe('ESTATE10');
    await write(' V-7KMN2PQR ');
    popup()
      .querySelector<HTMLButtonElement>('.reservation__discount__code__popup__buttons button')!
      .click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledWith(
      ID_RESERVATION,
      expect.objectContaining({ discountCode: 'V-7KMN2PQR', note: 'Prima fila' }),
      3,
    );
  });

  it('should save from Aggiungi incremento only the new surcharge, starting from the one of the booking and keeping its label', async () => {
    const { harness, chooseAction, saveReservation } = await setup({
      answer: of({
        ...BOOKING,
        amounts: {
          ...BOOKING.amounts!,
          surcharge: { type: AdjustmentType.Amount, value: 20, label: 'Servizio spiaggia' },
        },
      }),
    });
    const popup = () => document.querySelector<HTMLElement>('.reservation__surcharge__popup')!;

    await chooseAction(9);
    const value = popup().querySelector<HTMLInputElement>('input')!;
    expect(value.value).toBe('20');
    value.value = '30';
    value.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    popup()
      .querySelector<HTMLButtonElement>('.reservation__surcharge__popup__buttons button')!
      .click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledWith(
      ID_RESERVATION,
      expect.objectContaining({
        surcharge: { type: AdjustmentType.Amount, value: 30, label: 'Servizio spiaggia' },
        note: 'Prima fila',
      }),
      3,
    );
  });

  it('should keep Applica sconto and Aggiungi incremento off without the pricing permission', async () => {
    const { chooseAction } = await setup({
      answer: of(BOOKING),
      denied: [Permission.BookingsPricing],
    });

    const disabled = await chooseAction(null);
    expect([disabled[8], disabled[9]]).toEqual([true, true]);
  });

  it('should renew the booking from Rinnova prenotazione only once confirmed, then say how it went', async () => {
    const { harness, chooseAction, renewReservations } = await setup({ answer: of(BOOKING) });
    const confirm = async () => {
      [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
        .at(-1)!
        .click();
      await harness.fixture.whenStable();
    };

    await chooseAction(12);
    expect(renewReservations).not.toHaveBeenCalled();
    await confirm();
    expect(renewReservations).toHaveBeenCalledExactlyOnceWith([ID_RESERVATION]);
    document
      .querySelector<HTMLButtonElement>('.centered__message__popup app-button button')!
      .click();
    await harness.fixture.whenStable();

    renewReservations.mockReturnValueOnce(
      of({
        succeeded: [],
        failed: [{ id: ID_RESERVATION, code: ApiErrorCode.BookingAlreadyRenewed }],
      }),
    );
    await chooseAction(12);
    await confirm();
    expect(document.querySelectorAll('.failure__popup__lines li')).toHaveLength(1);
  });

  it('should move the booking to the trash from Cancella prenotazione only once confirmed, then go back to the bookings', async () => {
    const { harness, chooseAction, deleteReservations } = await setup({ answer: of(BOOKING) });

    await chooseAction(13);
    expect(deleteReservations).not.toHaveBeenCalled();
    [...document.querySelectorAll<HTMLButtonElement>('.reservation__cancel__popup__buttons button')]
      .at(-1)!
      .click();
    await harness.fixture.whenStable();

    expect(deleteReservations).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ids: [ID_RESERVATION] }),
    );
    expect(TestBed.inject(Router).url).toBe(RESERVATIONS_URL);
  });

  it('should stay on the booking left without the email of the voucher, and leave only once the voucher is read', async () => {
    const { harness, chooseAction, deleteReservations } = await setup({ answer: of(BOOKING) });
    const press = async (selector: string, index: number) => {
      [...document.querySelectorAll<HTMLButtonElement>(selector)].at(index)!.click();
      await harness.fixture.whenStable();
    };
    deleteReservations.mockReturnValueOnce(
      of({
        ...new DeleteReservationsResult(),
        failed: [{ id: ID_RESERVATION, code: ApiErrorCode.BookingVoucherEmailRequired }],
      }),
    );
    await chooseAction(13);
    await press('.reservation__cancel__popup__buttons button', -1);
    await press('.reservation__voucher__emails__popup__buttons button', 0);
    expect(TestBed.inject(Router).url).toBe(`${RESERVATIONS_URL}/${ID_RESERVATION}`);
    expect(document.querySelector('.alert__popup')).toBeNull();

    deleteReservations.mockReturnValueOnce(
      of({
        ...new DeleteReservationsResult(),
        succeeded: [ID_RESERVATION],
        vouchers: [{ ...new CancellationVoucher(), reservationId: ID_RESERVATION, code: 'V-1' }],
      }),
    );
    await chooseAction(13);
    await press('.reservation__cancel__popup__buttons button', -1);
    expect(TestBed.inject(Router).url).toBe(`${RESERVATIONS_URL}/${ID_RESERVATION}`);
    await press('.reservation__vouchers__popup button', -1);
    expect(TestBed.inject(Router).url).toBe(RESERVATIONS_URL);
  });

  it('should cancel a paid booking without a refund nor a voucher for who lacks the refund permission', async () => {
    const { harness, chooseAction, deleteReservations } = await setup({
      answer: of({ ...BOOKING, paymentStatus: PaymentStatus.Partial }),
      denied: [Permission.PaymentsRefund],
    });

    await chooseAction(13);
    const popup = document.querySelector<HTMLElement>('.reservation__cancel__popup')!;
    popup
      .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
      .forEach((checkbox) => checkbox.click());
    await harness.fixture.whenStable();
    [...popup.querySelectorAll<HTMLButtonElement>('.reservation__cancel__popup__buttons button')]
      .at(-1)!
      .click();
    await harness.fixture.whenStable();

    expect(deleteReservations).toHaveBeenCalledExactlyOnceWith({
      ids: [ID_RESERVATION],
      refund: false,
      voidReceipts: false,
      voucherPercentage: null,
      voucherEmails: null,
      idVoucher: null,
    });
  });

  it('should keep Rinnova prenotazione and Cancella prenotazione off without their permission', async () => {
    const { chooseAction } = await setup({
      answer: of(BOOKING),
      denied: [Permission.BookingsMove, Permission.BookingsDelete],
    });

    const disabled = await chooseAction(null);
    expect([disabled[12], disabled[13]]).toEqual([true, true]);
  });

  it('should keep check-in and check-out off without their permission', async () => {
    const { chooseAction, checkIn } = await setup({
      answer: of(BOOKING),
      denied: [Permission.BookingsCheckIn],
    });

    expect(await chooseAction(0)).toEqual([true, true, true, ...OTHER_ACTIONS_ON.slice(1)]);
    expect(checkIn).not.toHaveBeenCalled();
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
