import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { UnsavedChangesBehaviour } from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailCustomer } from '../../../../../entities/bookings/reservation-detail-customer';
import { PrepaidCardMovementSource } from '../../../../../entities/enums/prepaid-card-movement-source';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { PrepaidCard } from '../../../../../entities/payment/prepaid-card';
import { BathhouseGeneralInformation } from '../../../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { PaymentService } from '../../../../../services/api/payment/payment.service';
import { ReservationPrepaidCard } from './reservation-prepaid-card';

const CUSTOMER: ReservationDetailCustomer = {
  ...new ReservationDetailCustomer(),
  id: 'c1',
  phoneCountryCode: '+39',
  phone: '3401112221',
};
const CARD: PrepaidCard = {
  id: 'p1',
  cardNumber: '0A1B2C3D4E5F6071',
  email: 'nora@example.test',
  balance: 5,
  movements: [
    {
      source: PrepaidCardMovementSource.ServiceConsumption,
      amount: -3,
      occurredAt: '2026-06-01T08:40:00Z',
      items: [
        { description: 'caffè', quantity: 1, lineTotal: 1 },
        { description: 'croissant', quantity: 2, lineTotal: 2 },
      ],
    },
    {
      source: PrepaidCardMovementSource.TopUp,
      amount: 8,
      occurredAt: '2026-05-30T08:40:00Z',
      items: [],
    },
  ],
};
const EMPTY: PrepaidCard = { ...CARD, id: 'p2', balance: 0, movements: [] };
const POPUP = '.reservation__prepaid__card__popup';

const refusal = (status: number, code: ApiErrorCode, args?: Record<string, number>) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code, args } }));

describe('ReservationPrepaidCard', () => {
  const setup = async ({
    card = CARD as PrepaidCard | null,
    id = 'r1' as string | null,
    customer = CUSTOMER as ReservationDetailCustomer | null,
    denied = [] as Permission[],
  } = {}) => {
    const payments = {
      prepaidCardOf: vi.fn((): Observable<PrepaidCard | null> => of(card)),
      createPrepaidCard: vi.fn((): Observable<PrepaidCard> => of(EMPTY)),
      topUpPrepaidCard: vi.fn((): Observable<PrepaidCard> => of({ ...CARD, balance: 25 })),
      sendPrepaidCard: vi.fn((): Observable<void> => of(undefined)),
      deletePrepaidCard: vi.fn((): Observable<void> => of(undefined)),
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
          useValue: { isDenied: (permission: Permission) => signal(denied.includes(permission)) },
        },
        { provide: ReservationsService, useValue: {} },
        {
          provide: CatalogService,
          useValue: { bathhouseConfigurationGeneral: () => of(new BathhouseGeneralInformation()) },
        },
        { provide: PriceListService, useValue: {} },
        { provide: PaymentService, useValue: payments },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const booking = TestBed.inject(ReservationDetailBehaviour);
    booking.show({ ...new Reservation(), id, customer });
    const fixture = TestBed.createComponent(ReservationPrepaidCard);
    await fixture.whenStable();
    const click = (button: HTMLButtonElement | null | undefined) => {
      button!.click();
      return fixture.whenStable();
    };
    const buttonsOf = (selector: string) => [
      ...document.querySelectorAll<HTMLButtonElement>(selector),
    ];
    const button = fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement;
    const actions = () => buttonsOf(`${POPUP}__buttons button`);
    return {
      booking,
      payments,
      click,
      button,
      actions,
      open: () => click(button),
      popup: () => document.querySelector(POPUP),
      balance: () => document.querySelector(`${POPUP}__data strong`)?.textContent.trim(),
      sends: () => buttonsOf(`${POPUP}__sends button`),
      single: () => document.querySelector<HTMLButtonElement>(`${POPUP}__single button`),
      back: () => document.querySelector<HTMLButtonElement>(`${POPUP}__back button`),
      confirmButtons: () => buttonsOf('.confirm__popup__actions button'),
      isDoneShown: () => document.querySelector('.centered__message__popup') !== null,
      isAlertShown: () => document.querySelector('.alert__popup') !== null,
      openCredit: () => click(actions()[2]),
      type: async (text: string) => {
        const field = document.querySelector<HTMLInputElement>(`${POPUP} input`)!;
        field.value = text;
        field.dispatchEvent(new Event('input'));
        await fixture.whenStable();
      },
      add: () =>
        document.querySelector<HTMLButtonElement>(
          '.reservation__prepaid__card__credit__add button',
        ),
    };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should read the card of the customer when the popup opens, with a row for each thing bought', async () => {
    const { payments, open, balance, actions, click } = await setup();
    expect(payments.prepaidCardOf).not.toHaveBeenCalled();

    await open();
    expect(payments.prepaidCardOf).toHaveBeenCalledExactlyOnceWith('c1');
    expect(balance()).toMatch(/^5,00/);

    await click(actions()[1]);
    const rows = [...document.querySelectorAll('.reservation__prepaid__card__movements li')].map(
      ({ textContent }) => textContent.replace(/\s+/g, ' ').trim(),
    );
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatch(/^1 caffè ?-1,00/);
    expect(rows[1]).toMatch(/^2 croissant ?-2,00/);
    expect(rows[2]).toMatch(/sources\.top_up ?\+8,00/);
  });

  it('should make the card of a customer without one, reading it when someone else made it meanwhile', async () => {
    const { payments, open, single, balance, click } = await setup({ card: null });
    await open();
    expect(balance()).toBeUndefined();

    payments.createPrepaidCard.mockReturnValueOnce(
      refusal(422, ApiErrorCode.PaymentPrepaidCardCustomerWithoutContacts),
    );
    await click(single());
    expect(document.querySelector(`${POPUP}__error`)).not.toBeNull();

    payments.createPrepaidCard.mockReturnValueOnce(
      refusal(409, ApiErrorCode.PaymentPrepaidCardExists),
    );
    payments.prepaidCardOf.mockReturnValueOnce(of(CARD));
    await click(single());
    expect(payments.createPrepaidCard).toHaveBeenLastCalledWith('c1');
    expect(balance()).toMatch(/^5,00/);
  });

  it('should add only a credit the backend accepts and show the new balance', async () => {
    const { payments, open, openCredit, type, add, click, balance, isDoneShown } = await setup();
    await open();
    await openCredit();
    for (const wrong of ['', '0', '1000001']) {
      await type(wrong);
      expect(add()!.disabled).toBe(true);
    }

    await type('20');
    await click(add());
    expect(payments.topUpPrepaidCard).toHaveBeenCalledExactlyOnceWith('p1', {
      amount: 20,
      mode: null,
    });
    expect(balance()).toMatch(/^25,00/);
    expect(isDoneShown()).toBe(true);
  });

  it('should keep the credit typed after an error and ask before losing it', async () => {
    const { payments, open, openCredit, type, add, back, click, popup, isDoneShown } =
      await setup();
    payments.topUpPrepaidCard.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await open();
    await openCredit();
    await type('20');
    await click(add());
    expect(
      popup()!.querySelector('.reservation__prepaid__card__credit__error')?.textContent,
    ).toBeTruthy();
    expect(isDoneShown()).toBe(false);

    await click(back());
    expect(TestBed.inject(UnsavedChangesBehaviour).asking()).toBe(true);
    expect(add()).not.toBeNull();
  });

  it('should send the card by email, or say why it cannot, and by WhatsApp in a new tab', async () => {
    const openTab = vi.spyOn(window, 'open').mockReturnValue(null);
    const { payments, open, sends, click, isAlertShown, isDoneShown } = await setup();
    await open();
    payments.sendPrepaidCard.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await click(sends()[0]);
    expect([isAlertShown(), isDoneShown()]).toEqual([true, false]);

    await click(sends()[0]);
    expect(payments.sendPrepaidCard).toHaveBeenLastCalledWith('p1');
    expect(isDoneShown()).toBe(true);

    await click(sends()[1]);
    expect(openTab).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^https:\/\/wa\.me\/393401112221\?text=/),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it.each([
    { card: CARD, isCreditLost: true },
    { card: EMPTY, isCreditLost: false },
  ])(
    'should delete the card only once confirmed, with credit lost: $isCreditLost',
    async ({ card, isCreditLost }) => {
      const { payments, open, actions, confirmButtons, click, popup, isDoneShown } = await setup({
        card,
      });
      await open();
      await click(actions()[0]);
      expect(document.querySelector('.confirm__popup__text') !== null).toBe(isCreditLost);
      expect(payments.deletePrepaidCard).not.toHaveBeenCalled();

      await click(confirmButtons()[1]);
      expect(payments.deletePrepaidCard).toHaveBeenCalledExactlyOnceWith(card.id, isCreditLost);
      expect(popup()).toBeNull();
      expect(isDoneShown()).toBe(true);
    },
  );

  it('should ask again when credit was added meanwhile, and read the card again when it is gone', async () => {
    const { payments, open, actions, confirmButtons, balance, click, single, isAlertShown } =
      await setup({ card: EMPTY });
    payments.deletePrepaidCard.mockReturnValueOnce(
      refusal(409, ApiErrorCode.PaymentPrepaidCardHasCredit, { balance: 12 }),
    );
    await open();
    await click(actions()[0]);
    await click(confirmButtons()[1]);
    expect(balance()).toMatch(/^12,00/);
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();

    payments.deletePrepaidCard.mockReturnValueOnce(
      refusal(404, ApiErrorCode.PaymentPrepaidCardNotFound),
    );
    payments.prepaidCardOf.mockReturnValueOnce(of(null));
    await click(confirmButtons()[1]);
    expect(payments.deletePrepaidCard).toHaveBeenLastCalledWith('p2', true);
    expect(isAlertShown()).toBe(true);
    expect(confirmButtons()).toHaveLength(0);
    expect(single()).not.toBeNull();
  });

  it('should offer to read again a card that could not be read, without its actions', async () => {
    const { payments, open, single, actions, click } = await setup();
    payments.prepaidCardOf.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await open();
    expect(actions()).toHaveLength(0);

    await click(single());
    expect(actions()).toHaveLength(3);
  });

  it.each([
    { booking: 'not saved yet', options: { id: null } },
    { booking: 'without a customer', options: { customer: null } },
    { booking: 'without the permission', options: { denied: [Permission.WalletUse] } },
  ])('should not open the card of a booking $booking', async ({ options }) => {
    const { button } = await setup(options);
    expect(button.disabled).toBe(true);
  });

  it('should leave only what the role can do, and what the customer can receive', async () => {
    const { open, actions, sends } = await setup({
      denied: [Permission.WalletManage],
      customer: { ...CUSTOMER, phone: null },
    });
    await open();
    expect(actions().map(({ disabled }) => disabled)).toEqual([true, false, false]);
    expect(sends().map(({ disabled }) => disabled)).toEqual([true, true]);
  });
});
