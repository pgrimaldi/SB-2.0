import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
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
        amount: 100.3,
        additionals: [
          { ...new ReservationDetailAdditional(), name: 'Sdraio', quantity: 2, amount: 20.1 },
        ],
      },
    ],
    services: [{ ...new ReservationDetailService(), name: 'Caffè', quantity: 1, amount: 1.1 }],
    extras: [{ id: 'x1', description: 'Telo', amount: 10 }],
  });

  it('should take the additionals out of the price of the package and leave nothing over', () => {
    expect(printContentOf(booking(111.4))).toEqual({
      packages: [
        { label: 'Ombrellone e 2 lettini', amount: 80.2 },
        { label: '2 Sdraio', amount: 20.1 },
      ],
      services: [{ label: '1 Caffè', amount: 1.1 }],
      extras: [{ label: 'Telo', amount: 10 }],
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

  it.each([
    { total: 90, adjustment: -21.4 },
    { total: 120, adjustment: 8.6 },
  ])('should add up to a total of $total', ({ total, adjustment }) => {
    expect(printContentOf(booking(total)).adjustment).toBe(adjustment);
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
