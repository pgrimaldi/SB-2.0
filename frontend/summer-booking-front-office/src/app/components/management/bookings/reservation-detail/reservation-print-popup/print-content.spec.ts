import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ReservationExtra } from '../../../../../entities/bookings/reservation-extra';
import { PaymentMode } from '../../../../../entities/enums/payment-mode';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { printContentOf, printPaymentsOf } from './print-content';

describe('printContentOf', () => {
  const booking = (total: number): Reservation => ({
    ...new Reservation(),
    amounts: { ...new ReservationDetailAmounts(), total },
    lines: [
      {
        ...new ReservationDetailLine(),
        packageName: 'Ombrellone e 2 lettini',
        amount: 80.2,
        additionals: [
          { ...new ReservationDetailAdditional(), name: 'Sdraio', quantity: 2, amount: 20.1 },
        ],
      },
    ],
    services: [{ ...new ReservationDetailService(), name: 'Caffè', quantity: 1, amount: 1.1 }],
    extras: [{ ...new ReservationExtra(), id: 'x1', description: 'Telo', amount: 10 }],
  });

  it('should list packages, additionals, services and extras and leave nothing over', () => {
    expect(printContentOf(booking(111.4))).toEqual({
      packages: [
        { label: 'Ombrellone e 2 lettini', amount: 80.2 },
        { label: '2 Sdraio', amount: 20.1 },
      ],
      services: [{ label: '1 Caffè', amount: 1.1 }],
      extras: [{ label: 'Telo', amount: 10 }],
      discount: 0,
      surcharge: 0,
      adjustment: 0,
      total: 111.4,
    });
  });

  it('should say the spot of each package when there is more than one', () => {
    const line = { ...new ReservationDetailLine(), packageName: 'Ombrellone', amount: 10 };
    const { packages } = printContentOf({
      ...booking(20),
      lines: ['A1', 'B1'].map((spotLabel) => ({ ...line, spotLabel })),
    });

    expect(packages.map(({ label }) => label)).toEqual(['Ombrellone (A1)', 'Ombrellone (B1)']);
  });

  it('should tell the discounts and the surcharge from what an applied price changes', () => {
    const { discount, surcharge, adjustment } = printContentOf({
      ...booking(0),
      amounts: {
        ...new ReservationDetailAmounts(),
        codeDiscount: 10.1,
        manualDiscountAmount: 5,
        surchargeAmount: 8,
        priceOverride: 90,
        total: 90,
      },
    });

    // 111.40 of rows, 15.10 off and 8 more: 104.30, not the 90 applied.
    expect([discount, surcharge, adjustment]).toEqual([-15.1, 8, -14.3]);
  });
});

describe('printPaymentsOf', () => {
  it('should add up what was paid with each method, without those given back whole', () => {
    const entry = (mode: PaymentMode | null, amount: number): LedgerEntry => ({
      ...new LedgerEntry(),
      mode,
      amount,
    });

    expect(
      printPaymentsOf([
        entry(PaymentMode.Cash, 50.1),
        entry(PaymentMode.CreditCard, 30),
        entry(PaymentMode.Cash, 20.2),
        entry(PaymentMode.CreditCard, -30),
        entry(null, 5),
      ]),
    ).toEqual([
      { mode: PaymentMode.Cash, amount: 70.3 },
      { mode: null, amount: 5 },
    ]);
  });
});
