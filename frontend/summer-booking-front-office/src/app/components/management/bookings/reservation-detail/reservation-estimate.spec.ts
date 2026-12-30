import { Quote } from '../../../../entities/bookings/quote';
import { QuoteLine } from '../../../../entities/bookings/quote-line';
import { ReleasedDay } from '../../../../entities/bookings/released-day';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationDetailAdditional } from '../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../entities/bookings/reservation-detail-service';
import { ReservationExtra } from '../../../../entities/bookings/reservation-extra';
import { ReservationServiceInput } from '../../../../entities/bookings/reservation-service-input';
import { ReservationSpotInput } from '../../../../entities/bookings/reservation-spot-input';
import { SaveReservationRequest } from '../../../../entities/bookings/save-reservation-request';
import { AdjustmentType } from '../../../../entities/enums/adjustment-type';
import { DayPart } from '../../../../entities/enums/day-part';
import { QuoteLineKind } from '../../../../entities/enums/quote-line-kind';
import { ReservationServiceKind } from '../../../../entities/enums/reservation-service-kind';
import { estimatedReservationOf, priceChangeOf } from './reservation-estimate';

const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
const PACKAGES = new Map([['p2', 'Gazebo']]);

/** 11 to 15 July on a spot with two additionals, one out of the price list, then 16 to 20 on another. */
const BOOKING: Reservation = {
  ...new Reservation(),
  id: 'r1',
  from: day(11),
  to: day(20),
  amounts: {
    ...new ReservationDetailAmounts(),
    subtotal: 285,
    codeDiscount: 10,
    discountCode: 'ESTATE',
    total: 280,
    paid: 100,
    balanceDue: 180,
  },
  lines: [
    {
      ...new ReservationDetailLine(),
      id: 'l1',
      spotId: 's1',
      from: day(11),
      to: day(15),
      priceListId: 'p1',
      packageName: 'Ombrellone',
      amount: 125,
      additionals: [
        { ...new ReservationDetailAdditional(), priceListId: 'a1', quantity: 1, amount: 10 },
        { ...new ReservationDetailAdditional(), quantity: 1, amount: 10 },
      ],
      releasedDays: [
        { ...new ReleasedDay(), date: day(12), excludesFromPrice: true },
        { ...new ReleasedDay(), date: day(13), excludesFromPrice: false },
      ],
    },
    {
      ...new ReservationDetailLine(),
      id: 'l2',
      spotId: 's2',
      from: day(16),
      to: day(20),
      packageName: 'Importato',
      amount: 125,
    },
  ],
  services: [{ ...new ReservationDetailService(), amount: 15 }],
  extras: [{ ...new ReservationExtra(), amount: 5 }],
};

const BEFORE: SaveReservationRequest = {
  ...new SaveReservationRequest(),
  from: day(11),
  to: day(20),
  dayPart: DayPart.FullDay,
  discountCode: 'ESTATE',
  spots: [
    {
      ...new ReservationSpotInput(),
      spotId: 's1',
      from: day(11),
      to: day(15),
      priceListId: 'p1',
      additionals: [{ priceListId: 'a1', quantity: 1, dates: [] }],
    },
    { ...new ReservationSpotInput(), spotId: 's2', from: day(16), to: day(20) },
  ],
};

const changed = (spot: Partial<ReservationSpotInput>, index = 0): SaveReservationRequest => ({
  ...BEFORE,
  spots: BEFORE.spots.map((read, item) => (item === index ? { ...read, ...spot } : read)),
});

const quoteOf = (lines: Partial<QuoteLine>[], discountAmount: number | null = null): Quote => ({
  lines: lines.map((line) => ({ ...new QuoteLine(), ...line })),
  subtotal: lines.reduce((sum, { amount }) => sum + (amount ?? 0), 0),
  discountAmount,
});

describe('reservation estimate', () => {
  it('should ask a quote for each stretch of days, with the spots that keep their price at what they cost and the code only once', () => {
    const { requests } = priceChangeOf(BOOKING, BEFORE, changed({ priceListId: 'p2' }));

    expect(requests).toEqual([
      {
        from: day(11),
        to: day(15),
        dayPart: DayPart.FullDay,
        seasonal: false,
        discountCode: 'ESTATE',
        services: [],
        spots: [
          {
            spotId: 's1',
            priceListId: 'p2',
            agreementPriceListId: null,
            voucherPriceListId: null,
            absences: [day(12)],
            manualPrice: null,
            additionals: [{ priceListId: 'a1', quantity: 1, dates: [] }],
            voucherAdditionals: [],
          },
        ],
      },
      {
        from: day(16),
        to: day(20),
        dayPart: DayPart.FullDay,
        seasonal: false,
        discountCode: null,
        services: [],
        spots: [
          {
            spotId: 's2',
            priceListId: null,
            agreementPriceListId: null,
            voucherPriceListId: null,
            absences: [],
            manualPrice: 125,
            additionals: [],
            voucherAdditionals: [],
          },
        ],
      },
    ]);
  });

  it('should show what the voucher covers of the package and of its articles, and only the difference to pay', () => {
    const articles = [{ priceListId: 'v2', quantity: 1, dates: [] }];
    const estimateOf = (
      spot: Partial<ReservationSpotInput>,
      ...lines: [kind: QuoteLineKind, amount: number, refId?: string][]
    ) => {
      const change = priceChangeOf(BOOKING, BEFORE, changed(spot));
      const quotes = [
        quoteOf(lines.map(([kind, amount, refId]) => ({ kind, amount, refId, spotId: 's1' }))),
        quoteOf([{ kind: QuoteLineKind.Package, spotId: 's2', amount: 125 }]),
      ];
      const names = new Map([['v1', 'Voucher']]);
      return estimatedReservationOf(BOOKING, change, quotes, names).lines[0];
    };
    const { Package, Voucher, VoucherAdditional } = QuoteLineKind;

    expect(
      estimateOf(
        { voucherPriceListId: 'v1', voucherAdditionals: articles, additionals: [] },
        [Package, 125],
        [Voucher, -105],
        [VoucherAdditional, 5, 'v2'],
      ),
    ).toMatchObject({
      amount: 25,
      voucherName: 'Voucher',
      voucherAmount: 100,
      voucherAdditionals: [{ priceListId: 'v2', amount: 5 }],
    });
    expect(
      estimateOf(
        { priceListId: null, voucherPriceListId: 'v1', additionals: [] },
        [Package, 100],
        [Voucher, -100],
      ),
    ).toMatchObject({ amount: 0, voucherAmount: 100 });
  });

  it('should ask nothing when the price does not change or a spot to price again has no package', () => {
    expect(priceChangeOf(BOOKING, BEFORE, { ...BEFORE, note: 'Mare' }).requests).toEqual([]);
    expect(priceChangeOf(BOOKING, BEFORE, changed({ to: day(19) }, 1)).requests).toEqual([]);
    expect(
      priceChangeOf(BOOKING, BEFORE, { ...BEFORE, dayPart: DayPart.Morning }).requests,
    ).toEqual([]);
  });

  it('should make the total as the backend: services, additionals out of the price list, discounts, surcharge and extras', () => {
    const after: SaveReservationRequest = {
      ...changed({ priceListId: 'p2' }),
      manualDiscount: { type: AdjustmentType.Percentage, value: 10, label: null },
      surcharge: { type: AdjustmentType.Amount, value: 20, label: 'Vista mare' },
    };
    const change = priceChangeOf(BOOKING, BEFORE, after);
    const quotes = [
      quoteOf(
        [
          { kind: QuoteLineKind.Package, spotId: 's1', refId: 'p2', amount: 150 },
          { kind: QuoteLineKind.Voucher, spotId: 's1', refId: 'v1', amount: -20 },
          { kind: QuoteLineKind.Additional, spotId: 's1', refId: 'a1', amount: 10 },
        ],
        15,
      ),
      quoteOf([{ kind: QuoteLineKind.Package, spotId: 's2', amount: 125 }]),
    ];

    const { amounts, lines } = estimatedReservationOf(BOOKING, change, quotes, PACKAGES);

    // 140 + 125 + 15 of services + 10 out of the price list = 290; -15 -29 +20, and 5 of extras.
    expect(amounts).toMatchObject({ total: 271, balanceDue: 171 });
    expect(lines[0]).toMatchObject({ packageName: 'Gazebo', amount: 130 });
    expect(lines[0].additionals.map(({ amount }) => amount)).toEqual([10, 10]);
    expect(lines[1]).toEqual(BOOKING.lines[1]);
  });

  it('should price the package of a stay that changes spot on the whole stay, as the backend', () => {
    const after: SaveReservationRequest = {
      ...BEFORE,
      spots: [
        { ...BEFORE.spots[0], priceListId: 'p2', to: day(14) },
        { ...BEFORE.spots[1], priceListId: 'p2', from: day(15) },
      ],
    };
    const change = priceChangeOf(BOOKING, BEFORE, after);
    const packageQuote = (spotId: string, amount: number) =>
      quoteOf([{ kind: QuoteLineKind.Package, spotId, refId: 'p2', amount }]);

    expect(
      change.requests.map(({ from, to, discountCode, spots }) => [
        from,
        to,
        discountCode,
        spots.map(({ spotId, additionals }) => [spotId, additionals.length]),
      ]),
    ).toEqual([
      [day(11), day(14), 'ESTATE', [['s1', 1]]],
      [day(15), day(20), null, [['s2', 0]]],
      [day(11), day(20), null, [['s1', 0]]],
      [day(11), day(20), null, [['s2', 0]]],
    ]);

    const quotes = [
      quoteOf(
        [
          { kind: QuoteLineKind.Package, spotId: 's1', refId: 'p2', amount: 100 },
          { kind: QuoteLineKind.Additional, spotId: 's1', refId: 'a1', amount: 10 },
        ],
        15,
      ),
      packageQuote('s2', 150),
      packageQuote('s1', 200.01),
      packageQuote('s2', 220.01),
    ];
    const { amounts, lines } = estimatedReservationOf(BOOKING, change, quotes, PACKAGES);

    // 4 days of 10 at 200.01 and 6 at 220.01 are 212.01 in all: 80.00 and the rest.
    expect(lines.map(({ amount }) => amount)).toEqual([80, 132.01]);
    // 212.01 + 10 + 15 of services + 10 out of the price list - 15, and 5 of extras.
    expect(amounts).toMatchObject({ total: 237.01, balanceDue: 137.01 });
  });

  it('should not price as one stay the spots with days between them, on two packages or priced by hand', () => {
    const stayWith = (second: Partial<ReservationSpotInput>, first = {}) =>
      priceChangeOf(BOOKING, BEFORE, {
        ...BEFORE,
        spots: [
          { ...BEFORE.spots[0], priceListId: 'p2', ...first },
          { ...BEFORE.spots[1], priceListId: 'p2', ...second },
        ],
      }).stay;

    expect(stayWith({})).toEqual([0, 1]);
    expect(stayWith({ from: day(17) })).toEqual([]);
    expect(stayWith({ priceListId: 'p3' })).toEqual([]);
    expect(stayWith({}, { manualPrice: 90 })).toEqual([]);
  });

  it('should tell the packages of a spot booked again after some days, only for the whole day', () => {
    const again = (to: string, dayPart = DayPart.FullDay) =>
      priceChangeOf(BOOKING, BEFORE, {
        ...BEFORE,
        dayPart,
        spots: [
          { ...BEFORE.spots[0], priceListId: 'p2', to },
          { ...BEFORE.spots[1], priceListId: 'p2', spotId: 's1' },
        ],
      }).repeatedPackages;

    expect(again(day(13))).toEqual(['p2']);
    expect(again(day(15))).toEqual([]);
    expect(again(day(13), DayPart.Morning)).toEqual([]);
  });

  it('should not show the prices read next to the changes while the new ones are not known', () => {
    const change = priceChangeOf(BOOKING, BEFORE, changed({ to: day(14) }));

    const { amounts, lines } = estimatedReservationOf(BOOKING, change, null, PACKAGES);

    expect(amounts).toMatchObject({ total: null, balanceDue: null, paid: 100 });
    expect(lines[0]).toMatchObject({ to: day(14), packageName: 'Ombrellone', amount: null });
    expect(lines[0].additionals.map(({ amount }) => amount)).toEqual([null, 10]);
  });

  it('should show at once the price applied by hand, and not the one Salva calculates when it is removed', () => {
    const totalWith = (reservation: Reservation, before: number | null, after: number | null) =>
      estimatedReservationOf(
        reservation,
        priceChangeOf(
          reservation,
          { ...BEFORE, priceOverride: before },
          { ...BEFORE, priceOverride: after },
        ),
        null,
        PACKAGES,
      ).amounts;

    expect(totalWith(BOOKING, null, 200)).toMatchObject({ total: 205, balanceDue: 105 });
    expect(totalWith(BOOKING, 200, null)).toMatchObject({ total: null, balanceDue: null });
  });

  it('should make the total of the spots left when one is taken away, but not when they have a package', () => {
    const without = (index: number) =>
      priceChangeOf(
        BOOKING,
        BEFORE,
        { ...BEFORE, from: day(16), spots: BEFORE.spots.filter((_, item) => item !== index) },
        BOOKING.lines.filter((_, item) => item !== index),
      );
    const change = without(0);
    const quotes = [quoteOf([{ kind: QuoteLineKind.Package, spotId: 's2', amount: 125 }], 10)];

    expect(change.requests).toHaveLength(1);
    expect(change.requests[0]).toMatchObject({
      from: day(16),
      discountCode: 'ESTATE',
      spots: [{ spotId: 's2', manualPrice: 125 }],
    });
    // 125 + 15 of services - 10, and 5 of extras.
    expect(estimatedReservationOf(BOOKING, change, quotes, PACKAGES)).toMatchObject({
      from: day(16),
      lines: [BOOKING.lines[1]],
      amounts: { total: 135, balanceDue: 35 },
    });

    expect(without(1)).toMatchObject({ requests: [], isUncertain: true });
    expect(estimatedReservationOf(BOOKING, without(1), null, PACKAGES)).toMatchObject({
      lines: [BOOKING.lines[0]],
      amounts: { total: null, balanceDue: null },
    });
  });

  it('should not be sure of the price when a spot that does not change has a package', () => {
    const isUncertain = (change: Partial<SaveReservationRequest>, before = BEFORE) =>
      priceChangeOf(BOOKING, before, { ...BEFORE, ...change }).isUncertain;
    const { spots: withPackages } = changed({ priceListId: 'p1' }, 1);

    expect(isUncertain({ note: 'Mare' })).toBe(false);
    expect(isUncertain({ priceOverride: 200 })).toBe(false);
    expect(isUncertain({ spots: changed({ priceListId: 'p2' }).spots })).toBe(false);
    expect(isUncertain({ spots: withPackages })).toBe(true);
    expect(isUncertain({}, { ...BEFORE, priceOverride: 200 })).toBe(true);
    expect(isUncertain({ spots: withPackages, dayPart: DayPart.Morning })).toBe(false);
  });

  it('should price the services that change with the first stretch of days and keep what the others cost, with the automatic prices of the quote', () => {
    const [read] = BOOKING.services;
    const added = { ...new ReservationDetailService(), name: 'Pizza', date: day(12) };
    const priceChange = priceChangeOf(
      BOOKING,
      BEFORE,
      {
        ...BEFORE,
        services: [
          { ...new ReservationServiceInput(), serviceId: 'b1', quantity: 1, manualPrice: 15 },
          { ...new ReservationServiceInput(), serviceId: 'b2', quantity: 2, date: day(12) },
        ],
      },
      BOOKING.lines,
      [read, added],
    );
    const answers = (packageAmount: number) => [
      quoteOf(
        [
          { kind: QuoteLineKind.Package, spotId: 's1', amount: packageAmount },
          { kind: QuoteLineKind.Additional, refId: 'a1', spotId: 's1', amount: 10 },
          { kind: QuoteLineKind.Service, refId: 'b1', amount: 18 },
          { kind: QuoteLineKind.Service, refId: 'b2', amount: 6 },
          { kind: QuoteLineKind.AutomaticPrice, refId: 'x1', description: 'Coperto', amount: 2 },
        ],
        20,
      ),
      quoteOf([{ kind: QuoteLineKind.Package, spotId: 's2', amount: 125 }]),
    ];
    const estimateOf = (packageAmount: number) =>
      estimatedReservationOf(BOOKING, priceChange, answers(packageAmount), PACKAGES);

    expect(
      priceChange.requests.map(({ services }) => services.map(({ serviceId }) => serviceId)),
    ).toEqual([['b1', 'b2'], []]);
    // 125 + 10 + 10 out of the price list + 125 + 15 kept + 6 + 2 - 20, and 5 of extras.
    expect(estimateOf(125)).toMatchObject({
      services: [
        { amount: 15 },
        { name: 'Pizza', amount: 6 },
        { kind: ReservationServiceKind.AutomaticPrice, name: 'Coperto', amount: 2 },
      ],
      amounts: { total: 278, balanceDue: 178 },
    });
    // The package does not cost today what it did: Salva may leave it as it is.
    expect(estimateOf(130)).toMatchObject({
      services: [{ amount: 15 }, { amount: 6 }, { amount: 2 }],
      amounts: { total: null, balanceDue: null },
    });
  });

  it('should leave the services paid with the card out of the price, and add them to the total as the extras', () => {
    const paid = { ...new ReservationDetailService(), id: 'e9', amount: 3, isPaidWithCard: true };
    const [read] = BOOKING.services;
    const booking = { ...BOOKING, services: [read, paid] };
    const estimateOf = (
      change: Partial<SaveReservationRequest>,
      services: ReservationDetailService[],
      answers: Quote[] | null,
    ) =>
      estimatedReservationOf(
        booking,
        priceChangeOf(booking, BEFORE, { ...BEFORE, ...change }, booking.lines, services),
        answers,
        PACKAGES,
      );

    expect(estimateOf({ priceOverride: 200 }, [read], null).amounts?.total).toBe(208);
    // 130 + 10 + 10 out of the price list + 125 + 15 - 20, then 5 of extras and 3 paid with the card.
    const spotQuotes = [
      quoteOf(
        [
          { kind: QuoteLineKind.Package, spotId: 's1', amount: 130 },
          { kind: QuoteLineKind.Additional, refId: 'a1', spotId: 's1', amount: 10 },
        ],
        20,
      ),
      quoteOf([{ kind: QuoteLineKind.Package, spotId: 's2', amount: 125 }]),
    ];
    expect(
      estimateOf({ spots: changed({ priceListId: 'p2' }).spots }, [read], spotQuotes).amounts
        ?.total,
    ).toBe(278);
    expect(estimateOf({ services: [] }, [], null).services).toEqual([paid]);
  });
});
