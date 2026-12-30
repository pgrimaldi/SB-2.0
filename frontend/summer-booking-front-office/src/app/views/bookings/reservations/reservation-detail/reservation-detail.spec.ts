import { Clipboard } from '@angular/cdk/clipboard';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { UnsavedChangesBehaviour } from '../../../../behaviours/forms/unsaved-changes.behaviour';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { FileDownloadBehaviour } from '../../../../behaviours/files/file-download.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { MoveReservationRequest } from '../../../../entities/bookings/move-reservation-request';
import { Quote } from '../../../../entities/bookings/quote';
import { QuoteLine } from '../../../../entities/bookings/quote-line';
import { QuoteRequest } from '../../../../entities/bookings/quote-request';
import { ReleasedDay } from '../../../../entities/bookings/released-day';
import { RepeatBlock } from '../../../../entities/bookings/repeat-block';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationBarServiceItem } from '../../../../entities/bookings/reservation-bar-service-item';
import { ReservationHourlyServiceItem } from '../../../../entities/bookings/reservation-hourly-service-item';
import { ReservationHourlyTimeSlot } from '../../../../entities/bookings/reservation-hourly-time-slot';
import { ReservationStandardServiceItem } from '../../../../entities/bookings/reservation-standard-service-item';
import { AgreementPriceLists } from '../../../../entities/bookings/agreement-price-lists';
import { PriceListAdditional } from '../../../../entities/bookings/price-list-additional';
import { ReservationDetailAdditional } from '../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../../entities/bookings/reservation-detail-service';
import { ReservationExtra } from '../../../../entities/bookings/reservation-extra';
import { ReservationGuest } from '../../../../entities/bookings/reservation-guest';
import {
  MAX_RESERVATION_SPOTS,
  SaveReservationRequest,
} from '../../../../entities/bookings/save-reservation-request';
import { ReservationSpotInput } from '../../../../entities/bookings/reservation-spot-input';
import { SpotHistoryItem } from '../../../../entities/bookings/spot-history-item';
import { AdjustmentType } from '../../../../entities/enums/adjustment-type';
import { DayPart } from '../../../../entities/enums/day-part';
import { LedgerEntryType } from '../../../../entities/enums/ledger-entry-type';
import { LedgerSource } from '../../../../entities/enums/ledger-source';
import { SpotAvailabilityStatus } from '../../../../entities/enums/spot-availability-status';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { PaymentMode } from '../../../../entities/enums/payment-mode';
import { LedgerEntry } from '../../../../entities/payment/ledger-entry';
import { PrepaidCard } from '../../../../entities/payment/prepaid-card';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { ReleaseKind } from '../../../../entities/enums/release-kind';
import { ResaleOfferState } from '../../../../entities/enums/resale-offer-state';
import { ReservationServiceKind } from '../../../../entities/enums/reservation-service-kind';
import { ReservationStatus } from '../../../../entities/enums/reservation-status';
import { QuoteLineKind } from '../../../../entities/enums/quote-line-kind';
import { SplitMode } from '../../../../entities/enums/split-mode';
import { UserRole } from '../../../../entities/enums/user-role';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { CancellationVoucher } from '../../../../entities/bookings/cancellation-voucher';
import { DeleteReservationsResult } from '../../../../entities/bookings/delete-reservations-result';
import { RenewResult } from '../../../../entities/bookings/renew-result';
import { ComboboxItem } from '../../../../entities/combobox/combobox-item';
import { Page } from '../../../../entities/pagination/page';
import { BathhouseSelectedGeneralInformation } from '../../../../entities/settings/bathhouse-configuration/bathhouse-selected-general-information';
import { MapLayout } from '../../../../entities/settings/map-configuration/map-layout';
import { BookingMapService } from '../../../../services/api/booking/booking-map.service';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { CatalogService } from '../../../../services/api/catalog/catalog.service';
import { MapService } from '../../../../services/api/catalog/map.service';
import { PackageSelectedItem } from '../../../../entities/settings/catalog/package-selected-item';
import { PriceListService } from '../../../../services/api/catalog/price-list.service';
import { NotificationService } from '../../../../services/api/notification/notification.service';
import { PaymentService } from '../../../../services/api/payment/payment.service';
import { QUOTE_DEBOUNCE } from '../../../../components/management/bookings/reservation-detail/reservation-summary/reservation-summary';
import {
  NEW_RESERVATION,
  RESERVATIONS_URL,
  RESERVATION_ORIGIN_STATE,
  RESERVATION_SOURCE_STATE,
  RESERVATION_SPOT_STATE,
} from '../../bookings-pages';
import { ReservationDetail } from './reservation-detail';

const ID_RESERVATION = 'r1';
const FROM = '2026-07-14T00:00:00.000Z';
const TO = '2026-07-20T00:00:00.000Z';
const STAY = [14, 15, 16, 17, 18, 19, 20].map((day) => `2026-07-${day}T00:00:00.000Z`);

const GUEST: ReservationGuest = {
  id: 'g1',
  fullName: 'Luca Neri',
  phoneCountryCode: '+39',
  phone: '3405550101',
  email: 'luca@example.com',
};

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
  amounts: { ...new ReservationDetailAmounts(), subtotal: 150, total: 150, balanceDue: 150 },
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
  guests: [GUEST],
  version: 3,
};

/** Miramare has its price list, Sole only a voucher; Beach Hotel has none. */
const AGREEMENT_PRICE_LISTS: AgreementPriceLists[] = [
  {
    idAgreementPartner: 'h1',
    priceList: {
      packages: [{ id: 'hp1', value: 'Pacchetto hotel' }],
      additionals: [{ id: 'ha1', value: 'Lettino hotel', packages: [] }],
    },
    voucher: null,
  },
  {
    idAgreementPartner: 'h2',
    priceList: null,
    voucher: {
      packages: [
        { id: 'hv1', value: 'Voucher', minBookingDays: null },
        { id: 'hv2', value: 'Voucher settimana', minBookingDays: 7 },
      ],
      additionals: [{ id: 'hv3', value: 'Telo', packages: [], minBookingDays: null }],
    },
  },
];

/** The booking that "Nuova prenotazione" makes for the customer of `BOOKING`. */
const CREATED_BOOKING: Reservation = {
  ...BOOKING,
  id: 'r9',
  from: '2026-07-15T00:00:00.000Z',
  to: '2026-07-15T00:00:00.000Z',
  lines: [
    {
      ...BOOKING.lines[0],
      spotId: 's2',
      from: '2026-07-15T00:00:00.000Z',
      to: '2026-07-15T00:00:00.000Z',
      priceListId: 'p2',
    },
  ],
  note: null,
  guests: [],
  version: 1,
};

/** `BOOKING` with "Pagato" on. */
const PAID_BOOKING: Reservation = {
  ...BOOKING,
  amounts: {
    ...BOOKING.amounts!,
    paid: 150,
    balanceDue: 0,
    prevalentPaymentMode: PaymentMode.Cash,
    isMarkedPaid: true,
  },
  version: 4,
};
const PAYMENT: LedgerEntry = { ...new LedgerEntry(), id: 'e1', amount: 150 };
const DEPOSIT: LedgerEntry = {
  ...PAYMENT,
  type: LedgerEntryType.Deposit,
  mode: PaymentMode.Cash,
  source: LedgerSource.Manual,
  occurredAt: '2026-07-14T10:00:00.000Z',
  note: 'Busta',
};

const EXTRA: ReservationExtra = {
  id: 'x1',
  description: 'Telo mare',
  amount: 10,
  vatRate: 10,
  date: FROM,
  note: 'Blu',
  isPaid: true,
};
const BOOKING_WITH_EXTRA: Reservation = { ...BOOKING, extras: [EXTRA] };

const BAR_SERVICES: ReservationBarServiceItem[] = [
  { ...new ReservationBarServiceItem(), idBarService: 'b1', serviceName: 'Pizza', price: 3 },
  {
    ...new ReservationBarServiceItem(),
    idBarService: 'b2',
    serviceName: 'Croissant',
    price: 1.4,
    variants: [
      { variantName: 'Crema', price: 0.2 },
      { variantName: 'Integrale', price: 0 },
    ],
  },
];

const STANDARD_SERVICES: ReservationStandardServiceItem[] = [
  {
    ...new ReservationStandardServiceItem(),
    idStandardService: 'n1',
    serviceName: 'Cassetta di sicurezza',
    price: 2,
  },
];

/** A pedal boat from 9 to 12, one hour long, at the times given or at any time. */
const pedalBoatOf = (
  timeSlot: Partial<ReservationHourlyTimeSlot>,
): ReservationHourlyServiceItem => ({
  ...new ReservationHourlyServiceItem(),
  idHourlyService: 'h1',
  serviceName: 'Pedalò',
  availabilities: [
    {
      startTime: '09:00',
      endTime: '12:00',
      timeSlots: [
        { ...new ReservationHourlyTimeSlot(), durationMinutes: 60, price: 5, ...timeSlot },
      ],
    },
  ],
});

/** `BOOKING` with a coffee of 14 July. */
const BOOKING_WITH_COFFEE: Reservation = {
  ...BOOKING,
  services: [
    {
      ...new ReservationDetailService(),
      id: 'e1',
      serviceId: 'b3',
      kind: ReservationServiceKind.Bar,
      name: 'Caffè',
      quantity: 1,
      date: FROM,
      amount: 1.1,
    },
  ],
};

@Component({ template: '' })
class ReservationsPage {}

/** The place of "Dividi conto" in "Cosa vuoi fare?": off for `BOOKING`, which has one spot. */
const SPLIT_BILL = 6;
const HISTORY = 11;
const PRINT = 10;
const SEND_PAYMENT = 5;
const SEND_SUMMARY = 4;
/** The items of "Cosa vuoi fare?" after Check-In and Check-Out: all on, but "Dividi conto". */
const OTHER_ACTIONS_ON = Array.from({ length: 12 }, (_, index) => index + 2 === SPLIT_BILL);

const refusal = (status: number, code: string, args = {}) =>
  throwError(() => new HttpErrorResponse({ status, error: { status, code, args } }));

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

const moveButton = (element: HTMLElement) =>
  element.querySelectorAll<HTMLButtonElement>('.reservation__spot__actions button')[2];

/** Opens Sposta prenotazione and chooses the second spot of the map. */
async function openMoveDays(harness: RouterTestingHarness, element: HTMLElement): Promise<void> {
  moveButton(element).click();
  await harness.fixture.whenStable();
  document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')[1].click();
  await harness.fixture.whenStable();
}

const moveChoices = () => [
  ...document.querySelectorAll<HTMLButtonElement>('.reservation__move__days__choice'),
];

async function answerMove(harness: RouterTestingHarness, isConfirmed: boolean): Promise<void> {
  document
    .querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')
    [isConfirmed ? 1 : 0].click();
  await harness.fixture.whenStable();
}

/** The buttons Servizi bar, Servizi and Servizi orari. */
const serviceKindButtons = (element: HTMLElement) =>
  element.querySelectorAll<HTMLButtonElement>('.reservation__services__kind button');
const serviceAddButtons = (element: HTMLElement) => [
  ...element.querySelectorAll<HTMLButtonElement>(
    '.reservation__service__card__actions app-button:first-child button',
  ),
];
const hourlyPopup = () => document.querySelector<HTMLElement>('.reservation__hourly__popup')!;
const hourlyConfirm = () =>
  hourlyPopup().querySelector<HTMLButtonElement>('.reservation__hourly__popup__confirm button')!;

/** Opens the popup of the first hourly service. */
async function openHourlyPopup(harness: RouterTestingHarness, element: HTMLElement): Promise<void> {
  if (!element.querySelector('app-reservation-hourly-services')) {
    serviceKindButtons(element)[2].click();
    await harness.fixture.whenStable();
  }
  serviceAddButtons(element)[0].click();
  await harness.fixture.whenStable();
}

async function chooseDuration(harness: RouterTestingHarness): Promise<void> {
  hourlyPopup().querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  await harness.fixture.whenStable();
}

async function chooseHourlyDay(harness: RouterTestingHarness, day: number): Promise<void> {
  hourlyPopup().querySelector<HTMLInputElement>('app-filled-date-field input')!.click();
  await harness.fixture.whenStable();
  [...document.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')]
    .find(({ textContent }) => textContent?.trim() === String(day))!
    .click();
  await harness.fixture.whenStable();
}

/** The buttons − and + of a service of the summary. */
const quantityButtons = (element: HTMLElement, row: number) =>
  element
    .querySelectorAll('.reservation__summary__service')
    [row].querySelectorAll<HTMLButtonElement>('app-quantity-stepper button');

const addSpotButton = (element: HTMLElement) =>
  element.querySelector<HTMLButtonElement>('.reservation__detail__add__spot button')!;
const addSpotPopup = () => document.querySelector<HTMLElement>('.reservation__add__spot__popup');
const addSpotMapButton = () =>
  document.querySelector<HTMLButtonElement>('.reservation__add__spot__popup__map button')!;
const addSpotConfirm = () =>
  document.querySelector<HTMLButtonElement>('.reservation__add__spot__popup__add button')!;

/** Chooses a day in one of the two dates of Aggiungi postazione and gives back the days it offers. */
async function chooseAddSpotDay(
  harness: RouterTestingHarness,
  date: 0 | 1,
  day: number,
  popup = addSpotPopup()!,
): Promise<number[]> {
  popup.querySelectorAll<HTMLInputElement>('app-filled-date-field input')[date].click();
  await harness.fixture.whenStable();
  const days = [
    ...document.querySelectorAll<HTMLElement>(
      '.mat-calendar-body-cell:not(.mat-calendar-body-disabled)',
    ),
  ];
  days.find(({ textContent }) => textContent?.trim() === String(day))!.click();
  await harness.fixture.whenStable();
  return days.map(({ textContent }) => Number(textContent));
}

/** Chooses on its map the second spot, the one free. */
async function chooseAddSpotOnMap(harness: RouterTestingHarness): Promise<void> {
  addSpotMapButton().click();
  await harness.fixture.whenStable();
  document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')[1].click();
  await harness.fixture.whenStable();
  document.querySelector<HTMLButtonElement>('.map__spots__popup__buttons button')!.click();
  await harness.fixture.whenStable();
}

const seasonLink = (element: HTMLElement) =>
  element.querySelector<HTMLButtonElement>('.reservation__spot__link button')!;
const seasonPopup = () => document.querySelector<HTMLElement>('.reservation__seasonal__popup')!;
const seasonMapButton = () =>
  seasonPopup().querySelector<HTMLButtonElement>('.reservation__seasonal__popup__map button')!;
const seasonAdd = () =>
  seasonPopup().querySelector<HTMLButtonElement>('.reservation__seasonal__popup__add button')!;
/** Chooses on its map the second spot, confirmed in the box beside it. */
async function chooseSeasonSpot(harness: RouterTestingHarness): Promise<void> {
  seasonMapButton().click();
  await harness.fixture.whenStable();
  document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')[1].click();
  await harness.fixture.whenStable();
  document
    .querySelector<HTMLButtonElement>('app-reservation-season-choice app-button button')!
    .click();
  await harness.fixture.whenStable();
}
/** Closes it with Esc, leaving what is not added yet. */
async function closeSeason(harness: RouterTestingHarness): Promise<void> {
  seasonPopup().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  TestBed.inject(UnsavedChangesBehaviour).answer(true);
  await harness.fixture.whenStable();
}
/** The pencil and the bin of the changes of spot. */
const seasonRowButtons = () => [
  ...seasonPopup().querySelectorAll<HTMLButtonElement>(
    '.reservation__seasonal__popup__actions button',
  ),
];

async function chooseMoveDay(harness: RouterTestingHarness, day: number): Promise<void> {
  [...document.querySelectorAll<HTMLElement>('.reservation__move__days .mat-calendar-body-cell')]
    .find(({ textContent }) => textContent?.trim() === String(day))!
    .click();
  await harness.fixture.whenStable();
}

describe('ReservationDetail', () => {
  // Vitest keeps every mock until the last test: made here, none holds the page with it in memory.
  const apiMocks = ({
    answer = of({ ...new Reservation(), id: ID_RESERVATION }),
    entries = [],
    saveAnswer = of(BOOKING),
    createAnswers = [of(CREATED_BOOKING)],
    checkInAnswer = of({ ...BOOKING, checkedInAt: '2026-07-14T08:00:00.000Z', version: 4 }),
    checkOutAnswer = of(BOOKING),
    entranceAnswer = of({
      ...BOOKING,
      lines: BOOKING.lines.map((line) => ({ ...line, enteredToday: true })),
    }),
    releaseAnswer = of(BOOKING),
    withdrawAnswer = of(BOOKING),
    splitAnswer = of([BOOKING]),
    historyAnswer = of({ total: 0, rows: [] }),
    linkAnswer = of(true),
    bathhouseAnswer = of({
      ...new BathhouseSelectedGeneralInformation(),
      bathhouseName: 'Bagno Riva',
    }),
    packagesAnswer = of([
      { id: 'p2', value: 'Gazebo' },
      { id: 'p3', value: 'Lettino singolo' },
    ]),
    additionals = [],
    priceListsAnswer = of(AGREEMENT_PRICE_LISTS),
  }: {
    answer?: Observable<Reservation>;
    entries?: LedgerEntry[];
    saveAnswer?: Observable<Reservation>;
    createAnswers?: Observable<Reservation>[];
    checkInAnswer?: Observable<Reservation>;
    checkOutAnswer?: Observable<Reservation>;
    entranceAnswer?: Observable<Reservation>;
    releaseAnswer?: Observable<Reservation>;
    withdrawAnswer?: Observable<Reservation>;
    splitAnswer?: Observable<Reservation[]>;
    historyAnswer?: Observable<Page<SpotHistoryItem>>;
    linkAnswer?: Observable<boolean>;
    bathhouseAnswer?: Observable<BathhouseSelectedGeneralInformation>;
    packagesAnswer?: Observable<ComboboxItem[]>;
    additionals?: PriceListAdditional[];
    priceListsAnswer?: Observable<AgreementPriceLists[]>;
  }) => {
    const reservation = vi.fn(() => answer);
    const paymentEntries = vi.fn((): Observable<LedgerEntry[]> => of(entries));
    const saveReservation = vi.fn(() => saveAnswer);
    const createReservation = vi.fn((_request: SaveReservationRequest): Observable<Reservation> =>
      createAnswers.shift()!,
    );
    const checkIn = vi.fn(() => checkInAnswer);
    const checkOut = vi.fn(() => checkOutAnswer);
    const markPaid = vi.fn((): Observable<Reservation> => of(PAID_BOOKING));
    const unmarkPaid = vi.fn((): Observable<Reservation> => of({ ...BOOKING, version: 5 }));
    const recordPayment = vi.fn((): Observable<Reservation> => of(BOOKING));
    const updatePaymentEntry = vi.fn((): Observable<LedgerEntry> => of(DEPOSIT));
    const deletePaymentEntry = vi.fn((): Observable<void> => of(undefined));
    const addExtra = vi.fn((): Observable<Reservation> => of(BOOKING_WITH_EXTRA));
    const updateExtra = vi.fn((): Observable<Reservation> => of(BOOKING_WITH_EXTRA));
    const deleteExtra = vi.fn((): Observable<Reservation> => of(BOOKING));
    const payServicesWithCard = vi.fn((): Observable<Reservation> => of(BOOKING));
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
    const repeatPlan = vi.fn((): Observable<RepeatBlock[]> => of([]));
    const releaseDays = vi.fn(() => releaseAnswer);
    const withdrawReleasedDays = vi.fn(() => withdrawAnswer);
    const moveReservation = vi.fn(
      (_id: string, _request: MoveReservationRequest): Observable<Reservation> => of(BOOKING),
    );
    const splitReservation = vi.fn(() => splitAnswer);
    const spotHistory = vi.fn(() => historyAnswer);
    const createPaymentLink = vi.fn(() => linkAnswer);
    const reservationPdf = vi.fn((): Observable<HttpResponse<Blob>> =>
      of(new HttpResponse<Blob>()),
    );
    const bathhouseConfigurationGeneral = vi.fn(() => bathhouseAnswer);
    const reservationBarServiceList = vi.fn((_day: string) => of(BAR_SERVICES));
    const reservationStandardServiceList = vi.fn((_day: string) => of(STANDARD_SERVICES));
    const reservationHourlyServiceList = vi.fn(
      (_day: string): Observable<ReservationHourlyServiceItem[]> =>
        of([pedalBoatOf({ idTimeSlot: 't1', startTimes: ['09:00', '10:00', '11:00'] })]),
    );
    const packageCombobox = vi.fn((): Observable<ComboboxItem[]> => packagesAnswer);
    const additionalItemCombobox = vi.fn((): Observable<PriceListAdditional[]> => of(additionals));
    const agreementPriceListCombobox = vi.fn(
      (): Observable<AgreementPriceLists[]> => priceListsAnswer,
    );
    const quote = vi.fn(({ spots }: QuoteRequest): Observable<Quote> =>
      of({
        lines: spots.map(({ spotId, priceListId }) => ({
          ...new QuoteLine(),
          kind: QuoteLineKind.Package,
          refId: priceListId,
          spotId,
          amount: 210,
        })),
        subtotal: 210,
        discountAmount: null,
      }),
    );
    const selectedPackage = vi.fn((): Observable<PackageSelectedItem> =>
      of(new PackageSelectedItem()),
    );
    const summaryTemplateCombobox = vi.fn((): Observable<ComboboxItem[]> =>
      of([
        { id: 't2', value: 'Preventivo' },
        { id: 't1', value: 'Default' },
      ]),
    );
    const layout = vi.fn((): Observable<MapLayout> =>
      of({
        ...new MapLayout(),
        settings: { ...new MapLayout().settings, rows: 1, columns: 2 },
        spots: [
          { ...new MapSpot(), id: 's1', row: 1, column: 1, label: '5', sectorId: 'f1' },
          { ...new MapSpot(), id: 's2', row: 1, column: 2, label: '6', sectorId: 'f1' },
        ],
        sectors: [{ id: 'f1', name: 'Fila 1', sortOrder: 0 }],
      }),
    );
    const availability = vi.fn(() =>
      of([
        { spotId: 's1', status: SpotAvailabilityStatus.Occupied, busyDays: STAY },
        { spotId: 's2', status: SpotAvailabilityStatus.Free, busyDays: [] as string[] },
      ]),
    );
    return {
      reservations: {
        reservation,
        paymentEntries,
        saveReservation,
        createReservation,
        checkIn,
        checkOut,
        markPaid,
        unmarkPaid,
        recordPayment,
        updatePaymentEntry,
        deletePaymentEntry,
        addExtra,
        updateExtra,
        deleteExtra,
        payServicesWithCard,
        reportEntrance,
        renewReservations,
        deleteReservations,
        repeatPlan,
        releaseDays,
        withdrawReleasedDays,
        moveReservation,
        splitReservation,
        spotHistory,
        createPaymentLink,
        reservationPdf,
        agreementPartnerCombobox: () =>
          of([
            { id: 'h1', value: 'Hotel Miramare' },
            { id: 'h2', value: 'Hotel Sole' },
            { id: 'h3', value: 'Beach Hotel' },
          ]),
        discountCombobox: () => of([]),
        discountCodeCombobox: () => of([{ id: 'd1', value: 'PROMO10' }]),
      },
      catalog: {
        bathhouseConfigurationGeneral,
        reservationBarServiceList,
        reservationStandardServiceList,
        reservationHourlyServiceList,
      },
      priceLists: {
        packageCombobox,
        additionalItemCombobox,
        agreementPriceListCombobox,
        quote,
        selectedPackage,
      },
      notifications: { summaryTemplateCombobox },
      map: { layout },
      bookingMap: { availability },
    };
  };

  const setup = async ({
    id = ID_RESERVATION,
    source,
    spot,
    origin,
    denied = [],
    role,
    ...answers
  }: {
    id?: string;
    source?: string;
    spot?: Partial<ReservationDetailLine>;
    origin?: ReservationDetailOrigin;
    denied?: Permission[];
    role?: UserRole;
  } & Parameters<typeof apiMocks>[0] = {}) => {
    // Today among the days of BOOKING.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 6, 15, 10, 0));
    const mocks = apiMocks(answers);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideLocationMocks(),
        provideNativeDateAdapter(),
        provideRouter([
          { path: 'bookings/reservations', component: ReservationsPage },
          { path: 'beachmap', component: ReservationsPage },
          { path: 'bookings/reservations/:idReservation', component: ReservationDetail },
        ]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        {
          provide: ReservationsService,
          useValue: mocks.reservations,
        },
        { provide: CatalogService, useValue: mocks.catalog },
        { provide: PriceListService, useValue: mocks.priceLists },
        { provide: NotificationService, useValue: mocks.notifications },
        { provide: MapService, useValue: mocks.map },
        { provide: BookingMapService, useValue: mocks.bookingMap },
        {
          provide: PaymentService,
          useValue: { prepaidCardOf: () => of({ ...new PrepaidCard(), balance: 20 }) },
        },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1', role }) } },
        {
          provide: PermissionBehaviour,
          useValue: { isDenied: (permission: Permission) => signal(denied.includes(permission)) },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await TestBed.inject(Router).navigateByUrl(`${RESERVATIONS_URL}/${id}`, {
      state: {
        [RESERVATION_ORIGIN_STATE]: origin,
        [RESERVATION_SOURCE_STATE]: source,
        [RESERVATION_SPOT_STATE]: spot,
      },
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
      ...mocks.reservations,
      ...mocks.catalog,
      ...mocks.priceLists,
      ...mocks.notifications,
      ...mocks.map,
      ...mocks.bookingMap,
    };
  };

  it('should read the booking with its payments and go back to the map that opened it', async () => {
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

  const newButton = (element: HTMLElement) =>
    element.querySelector<HTMLButtonElement>('.reservation__detail__buttons > app-button button')!;
  const customerOf = (element: HTMLElement) =>
    [
      ...element.querySelectorAll<HTMLInputElement>(
        '.reservation__customer__fields input:not([type="search"])',
      ),
    ].map(({ value }) => value);

  it('should open from Nuova prenotazione an empty booking of today with the customer of this one, without reading it again, and choose its spot on the map among the free ones', async () => {
    const { harness, element, saveButtons, reservation, availability } = await setup({
      answer: of(BOOKING),
    });
    const click = async (button: HTMLButtonElement) => {
      button.click();
      await harness.fixture.whenStable();
    };

    await click(newButton(element));
    expect(TestBed.inject(Location).path()).toBe(`${RESERVATIONS_URL}/${NEW_RESERVATION}`);
    expect(reservation).toHaveBeenCalledOnce();
    expect(customerOf(element)).toEqual(['Anna Neri', '3401112223', 'anna@example.com']);
    expect(element.querySelector('app-reservation-payments')).toBeNull();
    expect(element.querySelector('.reservation__detail__entrance')).toBeNull();
    expect(newButton(element).disabled).toBe(true);
    expect(element.querySelector<HTMLButtonElement>('app-button-menu button')!.disabled).toBe(true);
    expect([...saveButtons()].map(({ disabled }) => disabled)).toEqual([false, true, true, true]);

    await click(element.querySelector<HTMLButtonElement>('.reservation__spot__choose button')!);
    expect(availability).toHaveBeenCalledExactlyOnceWith({
      from: '2026-07-15T00:00:00.000Z',
      to: '2026-07-15T00:00:00.000Z',
      dayPart: DayPart.FullDay,
    });
    const spots = document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot');
    expect([...spots].map(({ disabled }) => disabled)).toEqual([true, false]);
    await click(spots[1]);
    await click(document.querySelector<HTMLButtonElement>('.map__spots__popup__buttons button')!);

    const page = harness.routeDebugElement!.componentInstance as ReservationDetail;
    expect(page.hasUnsavedChanges()).toBe(true);
    await click(element.querySelector<HTMLButtonElement>('.reservation__spot__choose button')!);
    expect(document.querySelectorAll('.configuration__grid__cell__selected')).toHaveLength(1);
  });

  it('should read the customer of a new booking again when the page is reloaded, and start without one when it is opened by its address', async () => {
    const reloaded = await setup({
      id: NEW_RESERVATION,
      source: ID_RESERVATION,
      answer: of(BOOKING),
    });

    expect(reloaded.reservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(customerOf(reloaded.element)[0]).toBe('Anna Neri');
    expect(
      [
        ...reloaded.element.querySelectorAll<HTMLInputElement | HTMLButtonElement>(
          '.reservation__customer__fields input:not([type="search"]), .reservation__customer__options app-toggle button',
        ),
      ].map(({ disabled }) => disabled),
    ).toEqual([true, true, true, true, true]);

    TestBed.resetTestingModule();
    const empty = await setup({ id: NEW_RESERVATION });

    expect(empty.reservation).not.toHaveBeenCalled();
    expect(customerOf(empty.element)).toEqual(['', '', '']);
    expect(
      empty.element.querySelector<HTMLInputElement>('.reservation__customer__fields input')!
        .disabled,
    ).toBe(false);
  });

  it('should keep Nuova prenotazione off without the write permission', async () => {
    const { element } = await setup({ answer: of(BOOKING), denied: [Permission.BookingsWrite] });

    expect(newButton(element).disabled).toBe(true);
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
            voucherAdditionals: [],
          },
        ],
        discountCode: null,
        manualDiscount: null,
        surcharge: null,
        priceOverride: null,
        note: 'Seconda fila',
        customerTags: [],
        guests: [GUEST],
        services: null,
        confirmBlacklisted: false,
        confirmCapacity: false,
      } satisfies SaveReservationRequest,
      3,
    );
    expect(harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('should never change the customer of a saved booking, and let one be entered where there is none', async () => {
    const customerFields = (element: HTMLElement) => [
      ...element.querySelectorAll<HTMLInputElement>(
        '.reservation__customer__fields input:not([type="search"])',
      ),
    ];
    const genericUser = (element: HTMLElement) =>
      element.querySelector<HTMLButtonElement>(
        '.reservation__customer__options app-toggle button',
      )!;
    const fixed = await setup({ answer: of(BOOKING) });

    expect(customerFields(fixed.element).map(({ disabled }) => disabled)).toEqual([
      true,
      true,
      true,
    ]);
    expect(genericUser(fixed.element).disabled).toBe(true);

    TestBed.resetTestingModule();
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of({ ...BOOKING, customer: null }),
      saveAnswer: of({ ...BOOKING, version: 4 }),
    });
    genericUser(element).click();
    await harness.fixture.whenStable();
    const [name] = customerFields(element);
    name.value = ' Anna Neri ';
    name.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        customer: {
          customerId: null,
          fullName: 'Anna Neri',
          email: null,
          phoneCountryCode: null,
          phone: null,
          isGeneric: false,
        },
      }),
      3,
    );
    expect(customerFields(element).every(({ disabled }) => disabled)).toBe(true);
  });

  it('should save with the booking the guests added with their name alone, changed and removed', async () => {
    const { harness, element, saveButtons, saveReservation } = await setup({ answer: of(BOOKING) });
    const guests = () =>
      [
        ...element.querySelectorAll('.reservation__customer__guest .reservation__customer__edit'),
      ].map((button) => button.querySelector('button')!);
    const fields = () =>
      document.querySelectorAll<HTMLInputElement>('.reservation__guest__popup input');
    const type = async (index: number, text: string) => {
      const field = fields()[index];
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };
    const confirm = () =>
      document.querySelector<HTMLButtonElement>('.reservation__guest__popup__confirm button')!;
    const press = async (button: HTMLButtonElement) => {
      button.click();
      await harness.fixture.whenStable();
    };
    const add = element.querySelector<HTMLButtonElement>(
      '.reservation__customer__guests__add button',
    )!;

    await press(add);
    expect(confirm().disabled).toBe(true);
    await type(0, ' Sara Blu ');
    await type(1, 'sara');
    expect(confirm().disabled).toBe(true);
    await type(1, '');
    await press(confirm());
    expect(fields()).toHaveLength(0);

    await press(guests()[0]);
    expect([...fields()].map(({ value }) => value)).toEqual([
      'Luca Neri',
      'luca@example.com',
      '3405550101',
    ]);
    await type(2, '3405550102');
    await press(confirm());
    await press(add);
    await type(0, 'Da togliere');
    await press(confirm());
    await press(guests()[5]);
    await press(saveButtons()[1]);

    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        guests: [
          { ...GUEST, phone: '3405550102' },
          { ...new ReservationGuest(), fullName: 'Sara Blu' },
        ],
      }),
      3,
    );
  });

  it('should take a spot away from the booking only with Salva, and never the last one', async () => {
    const [line] = BOOKING.lines;
    const from = '2026-07-16T00:00:00.000Z';
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of({ ...BOOKING, lines: [line, { ...line, id: 'l2', spotId: 's2', from }] }),
    });
    const bins = () => [
      ...element.querySelectorAll<HTMLButtonElement>(
        '.reservation__spot__header app-icon-button button',
      ),
    ];
    expect(bins().map(({ disabled }) => disabled)).toEqual([false, false]);

    bins()[0].click();
    await harness.fixture.whenStable();
    expect(bins().map(({ disabled }) => disabled)).toEqual([true]);
    expect(element.querySelectorAll('.reservation__summary__dates')).toHaveLength(1);
    expect(harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(true);
    expect(saveReservation).not.toHaveBeenCalled();

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ from, to: TO, spots: [expect.objectContaining({ spotId: 's2' })] }),
      3,
    );
  });

  it('should add a spot from Aggiungi postazione from today on, also on the days of the other spots, and book it only with Salva once it has a package', async () => {
    const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
    const page = await setup({
      answer: of({ ...BOOKING, lines: [{ ...BOOKING.lines[0], from: day(20), to: day(22) }] }),
    });
    const { harness, element, saveButtons, availability, saveReservation } = page;
    addSpotButton(element).click();
    await harness.fixture.whenStable();
    expect([addSpotMapButton().disabled, addSpotConfirm().disabled]).toEqual([true, true]);

    const daysFrom = (first: number) =>
      Array.from({ length: 32 - first }, (_, index) => first + index);
    expect(await chooseAddSpotDay(harness, 0, 19)).toEqual(daysFrom(15));
    expect(await chooseAddSpotDay(harness, 1, 21)).toEqual(daysFrom(19));
    await chooseAddSpotOnMap(harness);
    expect(availability).toHaveBeenCalledExactlyOnceWith({
      from: day(19),
      to: day(21),
      dayPart: DayPart.FullDay,
      excludeReservationId: ID_RESERVATION,
    });
    addSpotConfirm().click();
    await harness.fixture.whenStable();

    expect(addSpotPopup()).toBeNull();
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(2);
    expect(element.textContent).toContain('invalidate.required');
    expect(saveButtons()[1].disabled).toBe(true);

    const added = element.querySelectorAll<HTMLElement>('app-reservation-spot-box')[1];
    await choosePackage({ harness, element: added }, 0);
    expect(element.textContent).not.toContain('invalidate.required');
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        from: day(19),
        to: day(22),
        spots: [
          expect.objectContaining({ spotId: 's1', from: day(20), to: day(22) }),
          {
            ...new ReservationSpotInput(),
            spotId: 's2',
            from: day(19),
            to: day(21),
            priceListId: 'p2',
          },
        ],
      }),
      3,
    );
  });

  it('should put at once in the form a change of spot of a seasonal booking, on the days still free of the season from today, and book it only with Salva', async () => {
    const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
    const article = { ...new ReservationDetailAdditional(), priceListId: 'a1', quantity: 2 };
    const lines = [
      { ...BOOKING.lines[0], from: day(10), to: day(25), additionals: [article] },
      { ...BOOKING.lines[0], id: 'l2', spotId: 's3', from: day(14), to: day(14) },
    ];
    const page = await setup({ answer: of({ ...BOOKING, isSeasonal: true, lines }) });
    const { harness, element, saveButtons, saveReservation } = page;
    seasonLink(element).click();
    await harness.fixture.whenStable();
    expect([seasonMapButton().disabled, seasonAdd().disabled]).toEqual([true, true]);

    expect(await chooseAddSpotDay(harness, 0, 19, seasonPopup())).toEqual([
      15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
    ]);
    expect(await chooseAddSpotDay(harness, 1, 21, seasonPopup())).toEqual([
      19, 20, 21, 22, 23, 24, 25,
    ]);
    await chooseSeasonSpot(harness);
    seasonAdd().click();
    await harness.fixture.whenStable();
    expect(seasonRowButtons()).toHaveLength(2);
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(4);
    expect(saveReservation).not.toHaveBeenCalled();
    expect(await chooseAddSpotDay(harness, 0, 17, seasonPopup())).toEqual([
      15, 16, 17, 18, 22, 23, 24, 25,
    ]);
    expect(await chooseAddSpotDay(harness, 1, 18, seasonPopup())).toEqual([17, 18]);
    await closeSeason(harness);
    expect(seasonPopup()).toBeNull();

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    const terms = {
      priceListId: 'p1',
      additionals: [expect.objectContaining({ priceListId: 'a1', quantity: 2 })],
    };
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        seasonal: true,
        spots: [
          expect.objectContaining({ ...terms, spotId: 's1', from: day(10), to: day(18) }),
          expect.objectContaining({ ...terms, spotId: 's2', from: day(19), to: day(21) }),
          expect.objectContaining({ ...terms, spotId: 's1', from: day(22), to: day(25) }),
          expect.objectContaining({ spotId: 's3', from: day(14), to: day(14) }),
        ],
      }),
      3,
    );
  });

  it('should list the changes of spot of a seasonal booking already saved and change the days of one', async () => {
    const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
    const [line] = BOOKING.lines;
    const lines = [
      { ...line, from: day(10), to: day(18) },
      { ...line, id: 'l2', spotId: 's2', spotLabel: 'B2', from: day(19), to: day(21) },
      { ...line, id: 'l3', from: day(22), to: day(25) },
    ];
    const { harness, element, saveButtons, availability, saveReservation } = await setup({
      answer: of({ ...BOOKING, isSeasonal: true, lines }),
    });
    seasonLink(element).click();
    await harness.fixture.whenStable();
    seasonRowButtons()[0].click();
    await harness.fixture.whenStable();
    expect(seasonPopup().textContent).toContain('B2');
    expect(availability).not.toHaveBeenCalled();

    await chooseAddSpotDay(harness, 1, 23, seasonPopup());
    expect(availability).toHaveBeenCalledExactlyOnceWith({
      from: day(19),
      to: day(23),
      dayPart: DayPart.FullDay,
      excludeReservationId: ID_RESERVATION,
    });
    seasonAdd().click();
    await harness.fixture.whenStable();
    await closeSeason(harness);
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [
          expect.objectContaining({ spotId: 's1', from: day(10), to: day(18) }),
          expect.objectContaining({ spotId: 's2', from: day(19), to: day(23) }),
          expect.objectContaining({ spotId: 's1', from: day(24), to: day(25) }),
        ],
      }),
      3,
    );
  });

  it('should give back to the seasonal spot the days of a change removed, keeping its data as saved', async () => {
    const page = await setup({ answer: of({ ...BOOKING, isSeasonal: true }) });
    const { harness, element, saveReservation, saveButtons } = page;
    seasonLink(element).click();
    await harness.fixture.whenStable();
    await chooseAddSpotDay(harness, 0, 16, seasonPopup());
    await chooseAddSpotDay(harness, 1, 17, seasonPopup());
    await chooseSeasonSpot(harness);
    seasonAdd().click();
    await harness.fixture.whenStable();
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(3);

    seasonRowButtons()[1].click();
    await harness.fixture.whenStable();
    expect(seasonRowButtons()).toHaveLength(0);
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(1);
    expect(await TestBed.inject(UnsavedChangesBehaviour).confirmLeave()).toBe(true);
    await closeSeason(harness);
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [expect.objectContaining({ spotId: 's1', from: FROM, to: TO })],
      }),
      3,
    );
  });

  it('should book a spot free only on some days of a seasonal change on those days alone, and leave the others to the spot of the season', async () => {
    const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
    const [line] = BOOKING.lines;
    const { harness, element, saveButtons, availability, saveReservation } = await setup({
      answer: of({
        ...BOOKING,
        isSeasonal: true,
        lines: [{ ...line, from: day(15), to: day(25) }],
      }),
    });
    availability.mockReturnValue(
      of([{ spotId: 's2', status: SpotAvailabilityStatus.Occupied, busyDays: [day(18)] }]),
    );
    seasonLink(element).click();
    await harness.fixture.whenStable();
    await chooseAddSpotDay(harness, 0, 16, seasonPopup());
    await chooseAddSpotDay(harness, 1, 19, seasonPopup());
    await chooseSeasonSpot(harness);
    expect(seasonPopup().textContent).toContain('partly_free');
    seasonAdd().click();
    await harness.fixture.whenStable();
    expect(seasonRowButtons()).toHaveLength(4);

    await closeSeason(harness);
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [
          expect.objectContaining({ spotId: 's1', from: day(15), to: day(15) }),
          expect.objectContaining({ spotId: 's2', from: day(16), to: day(17) }),
          expect.objectContaining({ spotId: 's1', from: day(18), to: day(18) }),
          expect.objectContaining({ spotId: 's2', from: day(19), to: day(19) }),
          expect.objectContaining({ spotId: 's1', from: day(20), to: day(25) }),
        ],
      }),
      3,
    );
  });

  it('should empty the spot of a seasonal change when it is free on none of the days chosen after it, or when it is not known, and say why', async () => {
    const { harness, element, availability } = await setup({
      answer: of({ ...BOOKING, isSeasonal: true }),
    });
    seasonLink(element).click();
    await harness.fixture.whenStable();
    await chooseAddSpotDay(harness, 0, 16, seasonPopup());
    await chooseAddSpotDay(harness, 1, 17, seasonPopup());
    const answers: Observable<never[]>[] = [of([]), refusal(500, ApiErrorCode.ServerUnexpected)];
    for (const [index, answer] of answers.entries()) {
      await chooseSeasonSpot(harness);
      expect(seasonAdd().disabled).toBe(false);
      availability.mockReturnValueOnce(answer);
      await chooseAddSpotDay(harness, 1, 18 + index, seasonPopup());
      expect(seasonAdd().disabled).toBe(true);
      expect(
        seasonPopup().querySelector('.reservation__seasonal__popup__error')?.textContent,
      ).toContain(index ? 'error.' : 'taken');
    }
  });

  it('should keep the changes of spot off without Stagionale and when the season is over', async () => {
    const isLinkOff = async (booking: Partial<Reservation>) => {
      TestBed.resetTestingModule();
      const { element } = await setup({ answer: of({ ...BOOKING, ...booking }) });
      return seasonLink(element).disabled;
    };
    const lines = [{ ...BOOKING.lines[0], to: FROM }];
    expect(await isLinkOff({ isSeasonal: true })).toBe(false);
    expect(await isLinkOff({})).toBe(true);
    expect(await isLinkOff({ isSeasonal: true, lines })).toBe(true);
  });

  it('should not let choose nor keep in Aggiungi postazione a spot the booking already has on one of the days', async () => {
    const { harness, element, availability } = await setup({
      answer: of({ ...BOOKING, lines: [{ ...BOOKING.lines[0], to: '2026-07-22T00:00:00.000Z' }] }),
    });
    availability.mockReturnValue(
      of(
        ['s1', 's2'].map((spotId) => ({
          spotId,
          status: SpotAvailabilityStatus.Free,
          busyDays: [],
        })),
      ),
    );
    const areSpotsOff = async () => {
      addSpotMapButton().click();
      await harness.fixture.whenStable();
      return [...document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')].map(
        ({ disabled }) => disabled,
      );
    };
    addSpotButton(element).click();
    await harness.fixture.whenStable();
    await chooseAddSpotDay(harness, 0, 23);
    await chooseAddSpotDay(harness, 1, 24);
    expect(await areSpotsOff()).toEqual([false, false]);
    document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')[0].click();
    await harness.fixture.whenStable();
    document.querySelector<HTMLButtonElement>('.map__spots__popup__buttons button')!.click();
    await harness.fixture.whenStable();
    expect(addSpotConfirm().disabled).toBe(false);

    await chooseAddSpotDay(harness, 0, 22);
    expect(addSpotPopup()!.querySelector('.reservation__add__spot__popup__error')).not.toBeNull();
    expect(addSpotConfirm().disabled).toBe(true);
    expect(await areSpotsOff()).toEqual([true, false]);
  });

  it('should empty the spot of Aggiungi postazione when it is not free in the days chosen after it, or when it is not known, and say why', async () => {
    const { harness, element, availability } = await setup({ answer: of(BOOKING) });
    const error = () =>
      addSpotPopup()!.querySelector('.reservation__add__spot__popup__error')?.textContent?.trim();
    const answers: ReturnType<typeof availability>[] = [
      of([{ spotId: 's2', status: SpotAvailabilityStatus.Held, busyDays: [] }]),
      of([{ spotId: 's2', status: SpotAvailabilityStatus.Occupied, busyDays: [FROM] }]),
      refusal(500, ApiErrorCode.ServerUnexpected),
    ];
    addSpotButton(element).click();
    await harness.fixture.whenStable();
    await chooseAddSpotDay(harness, 0, 21);
    await chooseAddSpotDay(harness, 1, 22);
    await chooseAddSpotOnMap(harness);

    availability.mockImplementationOnce(() => answers[0]);
    await chooseAddSpotDay(harness, 1, 23);
    expect([error(), addSpotConfirm().disabled]).toEqual([undefined, false]);

    availability.mockImplementationOnce(() => answers[1]);
    await chooseAddSpotDay(harness, 1, 24);
    expect([error(), addSpotConfirm().disabled]).toEqual([
      'management.bookings.reservation_detail.add_spot_popup.taken',
      true,
    ]);

    await chooseAddSpotOnMap(harness);
    expect([error(), addSpotConfirm().disabled]).toEqual([undefined, false]);
    availability.mockImplementationOnce(() => answers[2]);
    await chooseAddSpotDay(harness, 1, 25);
    expect([error(), addSpotConfirm().disabled]).toEqual(['error.unknown', true]);
  });

  it('should ask a package of a spot read without one only when something of it changes', async () => {
    const { harness, element, saveButtons } = await setup({
      answer: of({ ...BOOKING, lines: [{ ...BOOKING.lines[0], priceListId: null }] }),
    });
    const seasonal = element.querySelectorAll<HTMLInputElement>(
      '.reservation__customer__options input[type="checkbox"]',
    )[0];
    expect(element.textContent).not.toContain('invalidate.required');
    expect(saveButtons()[1].disabled).toBe(false);

    seasonal.click();
    await harness.fixture.whenStable();
    expect(element.textContent).toContain('invalidate.required');
    expect(saveButtons()[1].disabled).toBe(true);
  });

  it('should book the spot from Prenotazione ripetuta on the days of the week chosen, without those occupied, and only with Salva', async () => {
    const day = (number: number) => `2026-07-${number}T00:00:00.000Z`;
    const answers = [
      refusal(404, ApiErrorCode.BookingSpotNotFound),
      of([
        { from: day(15), to: day(15), busyDays: [] },
        { from: day(18), to: day(19), busyDays: [day(18)] },
      ]),
    ];
    const listed = { ...new ReservationDetailAdditional(), priceListId: 'a1', quantity: 1 };
    const lines = [{ ...BOOKING.lines[0], additionals: [{ ...listed, dates: [day(19)] }] }];
    const { harness, element, saveButtons, repeatPlan, saveReservation } = await setup({
      answer: of({ ...BOOKING, lines }),
    });
    repeatPlan.mockImplementation(() => answers.shift()!);
    const popup = () => document.querySelector('.reservation__repeat__popup');
    const create = () =>
      popup()!.querySelector<HTMLButtonElement>('.reservation__repeat__popup__create button')!;
    element.querySelectorAll<HTMLButtonElement>('.reservation__spot__actions button')[1].click();
    await harness.fixture.whenStable();
    expect(create().disabled).toBe(true);

    const weekdays = popup()!.querySelectorAll<HTMLInputElement>('input');
    [2, 5, 6].forEach((index) => weekdays[index].click());
    await harness.fixture.whenStable();
    create().click();
    await harness.fixture.whenStable();
    expect(popup()!.querySelector('.reservation__repeat__popup__error')).not.toBeNull();

    create().click();
    await harness.fixture.whenStable();
    expect(repeatPlan).toHaveBeenLastCalledWith({
      spotId: 's1',
      from: FROM,
      to: TO,
      weekdays: [3, 6, 7],
      dayPart: DayPart.FullDay,
      excludeReservationId: ID_RESERVATION,
    });
    expect(popup()!.querySelector('.reservation__repeat__popup__error')).toBeNull();
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(1);

    create().click();
    await harness.fixture.whenStable();
    expect(popup()).toBeNull();
    expect(repeatPlan).toHaveBeenCalledTimes(2);
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(2);
    expect(element.querySelectorAll('.reservation__summary__dates')).toHaveLength(2);
    expect(saveReservation).not.toHaveBeenCalled();

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    const spot = { spotId: 's1', priceListId: 'p1' };
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        from: day(15),
        to: day(19),
        spots: [
          expect.objectContaining({ ...spot, from: day(15), to: day(15), additionals: [] }),
          expect.objectContaining({
            ...spot,
            from: day(19),
            to: day(19),
            additionals: [expect.objectContaining({ priceListId: 'a1', dates: [day(19)] })],
          }),
        ],
      }),
      3,
    );
  });

  it('should not repeat the booking when all the days are occupied nor with more spots than a booking can have', async () => {
    const answers: RepeatBlock[][] = [
      [{ from: FROM, to: FROM, busyDays: [FROM] }],
      Array.from({ length: MAX_RESERVATION_SPOTS + 1 }, () => ({
        from: FROM,
        to: FROM,
        busyDays: [],
      })),
    ];
    const { harness, element, repeatPlan } = await setup({ answer: of(BOOKING) });
    repeatPlan.mockImplementation(() => of(answers.shift()!));
    element.querySelectorAll<HTMLButtonElement>('.reservation__spot__actions button')[1].click();
    await harness.fixture.whenStable();
    const popup = document.querySelector('.reservation__repeat__popup')!;
    const create = popup.querySelector<HTMLButtonElement>(
      '.reservation__repeat__popup__create button',
    )!;

    for (const weekday of [1, 2]) {
      popup.querySelectorAll<HTMLInputElement>('input')[weekday].click();
      await harness.fixture.whenStable();
      expect(create.disabled).toBe(false);
      create.click();
      await harness.fixture.whenStable();
      expect(create.disabled).toBe(true);
      expect(popup.querySelector('.reservation__repeat__popup__error')).not.toBeNull();
    }
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(1);
  });

  it('should keep Salva and Prenotazione ripetuta off with more days than a booking can last', async () => {
    const setupUntil = (to: string) =>
      setup({ answer: of({ ...BOOKING, lines: [{ ...BOOKING.lines[0], to }] }) });
    const states = ({ element, saveButtons }: Awaited<ReturnType<typeof setupUntil>>) => [
      element.textContent?.includes('invalidate.bookings.spots.max_days'),
      saveButtons()[1].disabled,
      element.querySelectorAll<HTMLButtonElement>('.reservation__spot__actions button')[1].disabled,
    ];
    expect(states(await setupUntil('2027-07-14T00:00:00.000Z'))).toEqual([false, false, false]);
    TestBed.resetTestingModule();
    expect(states(await setupUntil('2027-07-15T00:00:00.000Z'))).toEqual([true, true, true]);
  });

  it('should keep Salva off while two periods of a spot have a day in common', async () => {
    const [line] = BOOKING.lines;
    const from = '2026-07-20T00:00:00.000Z';
    const { saveButtons } = await setup({
      answer: of({ ...BOOKING, lines: [line, { ...line, id: 'l2', from }] }),
    });
    expect(saveButtons()[1].disabled).toBe(true);
  });

  it('should give away from Aggiungi assenze programmate the days chosen together, keeping the changes not saved yet, and show the error in the popup', async () => {
    const answers = [
      refusal(409, ApiErrorCode.BookingDayAlreadyReleased, { day: '2026-07-16' }),
      of({ ...BOOKING, version: 4 }),
    ];
    const lines = [{ ...BOOKING.lines[0], freedDates: ['2026-07-19T00:00:00.000Z'] }];
    const { harness, element, releaseDays } = await setup({ answer: of({ ...BOOKING, lines }) });
    releaseDays.mockImplementation(() => answers.shift()!);
    const popup = () => document.querySelector('.reservation__absences__popup');
    const buttons = () =>
      popup()!.querySelectorAll<HTMLButtonElement>('.reservation__absences__popup__buttons button');
    element.querySelector<HTMLButtonElement>('.reservation__spot__actions button')!.click();
    await harness.fixture.whenStable();
    expect(buttons()[1].disabled).toBe(true);

    const chooseDay = async (day: number) => {
      popup()!.querySelector<HTMLInputElement>('app-filled-date-field input')!.click();
      await harness.fixture.whenStable();
      const days = [
        ...document.querySelectorAll<HTMLButtonElement>(
          '.mat-calendar-body-cell:not(.mat-calendar-body-disabled)',
        ),
      ];
      days.find(({ textContent }) => textContent?.trim() === String(day))!.click();
      await harness.fixture.whenStable();
      return days.map(({ textContent }) => Number(textContent));
    };
    // From today to the last day of the spot, without the days free already nor those chosen.
    expect(await chooseDay(18)).toEqual([15, 16, 17, 18, 20]);
    expect(await chooseDay(16)).toEqual([15, 16, 17, 20]);

    buttons()[2].click();
    await harness.fixture.whenStable();
    expect(popup()!.querySelector('.reservation__absences__popup__error')).not.toBeNull();

    buttons()[2].click();
    await harness.fixture.whenStable();
    expect(releaseDays).toHaveBeenLastCalledWith(ID_RESERVATION, {
      kind: ReleaseKind.Absence,
      lineId: 'l1',
      dates: ['2026-07-16T00:00:00.000Z', '2026-07-18T00:00:00.000Z'],
      recalculatePrice: false,
    });
    expect(popup()).toBeNull();
  });

  it('should offer in Sposta prenotazione the spots free or held in the saved days, not the one it has nor an area the booking has in those days, and choose one alone until it is clicked again', async () => {
    const area = { ...BOOKING.lines[0], id: 'l2', spotId: 's5', isArea: true };
    const { harness, element, layout, availability } = await setup({
      answer: of({ ...BOOKING, lines: [{ ...BOOKING.lines[0], dayPart: DayPart.Morning }, area] }),
    });
    layout.mockReturnValue(
      of({
        ...new MapLayout(),
        settings: { ...new MapLayout().settings, rows: 1, columns: 5 },
        spots: ['s1', 's2', 's3', 's4', 's5'].map((id, index) => ({
          ...new MapSpot(),
          id,
          row: 1,
          column: index + 1,
          isArea: id === 's5',
        })),
        sectors: [],
      }),
    );
    availability.mockReturnValue(
      of([
        { spotId: 's1', status: SpotAvailabilityStatus.Occupied, busyDays: STAY },
        { spotId: 's2', status: SpotAvailabilityStatus.Free, busyDays: [] },
        { spotId: 's3', status: SpotAvailabilityStatus.Held, busyDays: STAY },
        { spotId: 's4', status: SpotAvailabilityStatus.Occupied, busyDays: STAY },
        { spotId: 's5', status: SpotAvailabilityStatus.Free, busyDays: [] },
      ]),
    );
    const click = async (button: HTMLElement) => {
      button.click();
      await harness.fixture.whenStable();
    };

    await click(moveButton(element));
    expect(availability).toHaveBeenCalledExactlyOnceWith({
      from: FROM,
      to: TO,
      dayPart: DayPart.Morning,
    });
    const spots = [...document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')];
    expect(spots.map(({ disabled }) => disabled)).toEqual([true, false, false, true, true]);
    expect(
      spots.map((spot) => spot.querySelector('.configuration__grid__spot__current') !== null),
    ).toEqual([true, false, false, false, false]);

    const selected = () =>
      [...document.querySelectorAll('.configuration__grid__cell')].map((cell) =>
        cell.classList.contains('configuration__grid__cell__selected'),
      );
    await click(spots[1]);
    await click(spots[2]);
    expect(selected()).toEqual([false, false, true, false, false]);
    await click(spots[2]);
    expect(selected()).not.toContain(true);
  });

  it('should move from Sposta prenotazione, only once confirmed, the days from today to the last on a spot free only in those, and show the booking as it is after once the message that they are moved is closed', async () => {
    const { harness, element, availability, moveReservation, reservation } = await setup({
      answer: of(BOOKING),
    });
    availability.mockReturnValue(
      of([{ spotId: 's2', status: SpotAvailabilityStatus.Occupied, busyDays: [FROM] }]),
    );
    moveReservation.mockReturnValue(
      of({
        ...BOOKING,
        lines: [
          { ...BOOKING.lines[0], id: 'l8', to: FROM },
          { ...BOOKING.lines[0], id: 'l9', spotId: 's2', from: STAY[1] },
        ],
      }),
    );
    await openMoveDays(harness, element);
    expect(moveChoices().map(({ disabled }) => disabled)).toEqual([true, false, false, false]);

    moveChoices()[1].click();
    await harness.fixture.whenStable();
    await answerMove(harness, false);
    expect(moveReservation).not.toHaveBeenCalled();
    expect(document.querySelector('.reservation__move__days')).toBeNull();

    document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')[1].click();
    await harness.fixture.whenStable();
    moveChoices()[1].click();
    await harness.fixture.whenStable();
    await answerMove(harness, true);

    expect(moveReservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, {
      lineId: 'l1',
      toSpotId: 's2',
      from: STAY[1],
      to: TO,
    });
    const message = document.querySelector('.centered__message__popup')!;
    expect(message.textContent).toContain('move_popup.moved.text');
    expect(document.querySelector('.reservation__move__popup')).not.toBeNull();

    message.querySelector<HTMLButtonElement>('app-button button')!.click();
    await harness.fixture.whenStable();

    expect(document.querySelector('.centered__message__popup')).toBeNull();
    expect(document.querySelector('.reservation__move__popup')).toBeNull();
    expect(element.querySelectorAll('app-reservation-spot-box')).toHaveLength(2);
    expect(reservation).toHaveBeenCalledOnce();
  });

  it('should move the days chosen on the calendar with a call for each period, on the spots left by the one before, and say which are not moved and why, then read the booking again with the map still open on the days left', async () => {
    const { harness, element, availability, moveReservation, reservation } = await setup({
      answer: of(BOOKING),
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        bookings: {
          reservation_detail: { move_popup: { failure: { line: '{{days}}: {{reason}}' } } },
        },
      },
      error: { booking: { spot_unavailable: 'Occupata.' } },
    });
    translate.use('it');
    const left = (id: string, from: string) =>
      of({ ...BOOKING, lines: [{ ...BOOKING.lines[0], id, from }] });
    moveReservation
      .mockReturnValueOnce(left('l8', STAY[2]))
      .mockReturnValueOnce(
        refusal(409, ApiErrorCode.BookingSpotUnavailable, {
          conflicts: [{ spotId: 's2', label: '6', day: '2026-07-17' }],
        }),
      )
      .mockReturnValueOnce(left('l9', TO));
    await openMoveDays(harness, element);
    moveChoices()[3].click();
    await harness.fixture.whenStable();
    for (const day of [19, 14, 17, 15]) {
      await chooseMoveDay(harness, day);
    }

    document
      .querySelectorAll<HTMLButtonElement>('.reservation__move__days__buttons button')[1]
      .click();
    await harness.fixture.whenStable();
    await answerMove(harness, true);

    expect(
      moveReservation.mock.calls.map(([, { lineId, from, to }]) => [lineId, from, to]),
    ).toEqual([
      ['l1', STAY[0], STAY[1]],
      ['l8', STAY[3], STAY[3]],
      ['l8', STAY[5], STAY[5]],
    ]);
    expect(document.querySelector('.centered__message__popup')).toBeNull();
    const failure = document.querySelector('.failure__popup')!;
    expect(failure.textContent).toContain('17/07/2026: Occupata. 6: 17/07/2026');
    expect(failure.textContent).not.toContain('19/07/2026');
    expect(reservation).toHaveBeenCalledOnce();

    reservation.mockReturnValue(
      of({
        ...BOOKING,
        lines: [
          { ...BOOKING.lines[0], id: 'l7', spotId: 's2', to: STAY[1] },
          { ...BOOKING.lines[0], id: 'l9', from: STAY[2], to: STAY[4] },
        ],
      }),
    );
    failure.querySelector<HTMLButtonElement>('button')!.click();
    await harness.fixture.whenStable();
    expect(reservation).toHaveBeenCalledTimes(2);
    expect(document.querySelector('.reservation__move__days')).toBeNull();
    const [spotNow] = document.querySelectorAll('.configuration__grid__spot');
    expect(spotNow.querySelector('.configuration__grid__spot__current')).not.toBeNull();
    expect(availability).toHaveBeenLastCalledWith({
      from: STAY[2],
      to: STAY[4],
      dayPart: DayPart.FullDay,
    });
  });

  it('should ask before losing the days chosen to be moved', async () => {
    const { harness, element } = await setup({ answer: of(BOOKING) });
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);
    await openMoveDays(harness, element);
    moveChoices()[3].click();
    await harness.fixture.whenStable();
    await chooseMoveDay(harness, 16);

    document.querySelector<HTMLButtonElement>('.reservation__move__days__close button')!.click();
    await harness.fixture.whenStable();
    expect(unsaved.asking()).toBe(true);
    expect(document.querySelector('.reservation__move__days')).not.toBeNull();

    unsaved.answer(true);
    await vi.waitFor(() => expect(document.querySelector('.reservation__move__days')).toBeNull());
  });

  it('should say why the map of Sposta prenotazione could not be read and read it again with Riprova', async () => {
    const { harness, element, availability } = await setup({ answer: of(BOOKING) });
    availability.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    moveButton(element).click();
    await harness.fixture.whenStable();
    document.querySelector<HTMLButtonElement>('.reservation__move__popup__error button')!.click();
    await harness.fixture.whenStable();

    expect(availability).toHaveBeenCalledTimes(2);
    expect(document.querySelector('.reservation__move__popup__error')).toBeNull();
    expect(document.querySelectorAll('.configuration__grid__spot')).toHaveLength(2);
  });

  it.each([
    { booking: 'a new booking', options: { id: NEW_RESERVATION } },
    {
      booking: 'a cancelled booking',
      options: { answer: of({ ...BOOKING, status: ReservationStatus.Cancelled }) },
    },
    {
      booking: 'without the move permission',
      options: { answer: of(BOOKING), denied: [Permission.BookingsMove] },
    },
  ])('should keep Sposta prenotazione off for $booking', async ({ options }) => {
    const { element } = await setup(options);

    expect(moveButton(element).disabled).toBe(true);
  });

  it('should ask in the popup to save a new booking before adding its absences', async () => {
    const { harness, element, releaseDays } = await setup({ id: NEW_RESERVATION });
    const click = async (button: HTMLElement) => {
      button.click();
      await harness.fixture.whenStable();
    };
    const absences = () =>
      element.querySelector<HTMLButtonElement>('.reservation__spot__actions button')!;
    expect(absences().disabled).toBe(true);

    await click(element.querySelector<HTMLButtonElement>('.reservation__spot__choose button')!);
    await click(document.querySelectorAll<HTMLElement>('.configuration__grid__spot')[1]);
    await click(document.querySelector<HTMLElement>('.map__spots__popup__buttons button')!);
    await click(absences());
    await click(
      document.querySelector<HTMLElement>(
        '.reservation__absences__popup app-filled-date-field input',
      )!,
    );
    await click(
      document.querySelector<HTMLElement>(
        '.mat-calendar-body-cell:not(.mat-calendar-body-disabled)',
      )!,
    );
    await click(
      document.querySelectorAll<HTMLElement>('.reservation__absences__popup__buttons button')[2],
    );

    expect(document.querySelector('.reservation__absences__popup__error')).not.toBeNull();
    expect(releaseDays).not.toHaveBeenCalled();
  });

  it('should give a day back only once confirmed, never one taken by another customer', async () => {
    const day = (offerId: string, state: ResaleOfferState): ReleasedDay => ({
      ...new ReleasedDay(),
      offerId,
      date: '2026-07-16T00:00:00.000Z',
      kind: ReleaseKind.Sharing,
      state,
    });
    const { harness, element, withdrawReleasedDays } = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({
          ...line,
          releasedDays: [
            day('o1', ResaleOfferState.Available),
            day('o2', ResaleOfferState.Reassigned),
          ],
        })),
      }),
    });
    element.querySelector<HTMLButtonElement>('.reservation__spot__actions button')!.click();
    await harness.fixture.whenStable();
    const bins = () => [
      ...document.querySelectorAll<HTMLButtonElement>('.reservation__absences__popup__day button'),
    ];
    expect(bins().map(({ disabled }) => disabled)).toEqual([false, true]);

    bins()[0].click();
    await harness.fixture.whenStable();
    expect(withdrawReleasedDays).not.toHaveBeenCalled();
    [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')]
      .pop()!
      .click();
    await harness.fixture.whenStable();
    expect(withdrawReleasedDays).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, ['o1']);
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(bins()).toHaveLength(0);
  });

  it('should keep Aggiungi assenze programmate off only on an area and on a spot whose days are over', async () => {
    const [line] = BOOKING.lines;
    const isOff = ({ element }: { element: HTMLElement }) =>
      [...element.querySelectorAll<HTMLButtonElement>('.reservation__spot__actions')].map(
        (actions) => actions.querySelector('button')!.disabled,
      );
    const lines = [
      line,
      { ...line, id: 'l2', isArea: true },
      { ...line, id: 'l3', to: '2026-07-14T00:00:00.000Z' },
    ];
    expect(isOff(await setup({ answer: of({ ...BOOKING, lines }) }))).toEqual([false, true, true]);

    TestBed.resetTestingModule();
    const checkedOutAt = '2026-07-15T08:00:00.000Z';
    expect(isOff(await setup({ answer: of({ ...BOOKING, checkedOutAt }) }))).toEqual([false]);
  });

  it('should ask before losing a guest half written', async () => {
    const { harness, element } = await setup({ answer: of(BOOKING) });
    const unsaved = TestBed.inject(UnsavedChangesBehaviour);
    const popup = () => document.querySelector('.reservation__guest__popup');
    const close = async () => {
      document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
      await harness.fixture.whenStable();
    };
    element.querySelector<HTMLButtonElement>('.reservation__customer__guests__add button')!.click();
    await harness.fixture.whenStable();
    const name = document.querySelector<HTMLInputElement>('.reservation__guest__popup input')!;
    name.value = 'Sara';
    name.dispatchEvent(new Event('input'));

    await close();
    expect(unsaved.asking()).toBe(true);
    unsaved.answer(false);
    await harness.fixture.whenStable();
    expect(popup()).not.toBeNull();

    await close();
    unsaved.answer(true);
    await vi.waitFor(() => expect(popup()).toBeNull());
    expect(element.querySelectorAll('.reservation__customer__guest')).toHaveLength(2);
  });

  it('should keep as it is an additional out of the price list, leaving it out of the save', async () => {
    const listed = { ...new ReservationDetailAdditional(), priceListId: 'a1', quantity: 1 };
    const unlisted = { ...new ReservationDetailAdditional(), quantity: 1 };
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({ ...line, additionals: [unlisted, listed] })),
      }),
    });
    const [listedQuantity, unlistedQuantity] = element.querySelectorAll<HTMLInputElement>(
      '.reservation__additionals__row input',
    );
    expect([unlistedQuantity.disabled, listedQuantity.disabled]).toEqual([true, false]);

    listedQuantity.value = '2';
    listedQuantity.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    const additionals = [{ priceListId: 'a1', quantity: 2, dates: [] }];
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ spots: [expect.objectContaining({ additionals })] }),
      BOOKING.version,
    );
  });

  const packageGroup = (element: HTMLElement) =>
    element.querySelector<HTMLElement>('.reservation__spot__prices__package')!;
  /** Opens the dropdown of the package, reads its options and chooses the one at `index`. */
  const choosePackage = async (
    { harness, element }: { harness: RouterTestingHarness; element: HTMLElement },
    index: number,
  ) => {
    packageGroup(element).querySelector<HTMLElement>('mat-select')!.click();
    await harness.fixture.whenStable();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')];
    const labels = options.map((option) => option.textContent!.trim());
    options.at(index)?.click();
    await harness.fixture.whenStable();
    return labels;
  };

  it('should save the package chosen among those of the property and the one as read, also when it is no longer there', async () => {
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({ ...line, packageName: 'Ombrellone' })),
      }),
    });

    expect(await choosePackage(page, 2)).toEqual(['Ombrellone', 'Gazebo', 'Lettino singolo']);
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();

    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ spots: [expect.objectContaining({ priceListId: 'p3' })] }),
      BOOKING.version,
    );
  });

  it('should read the packages again after an error when their dropdown is opened, keeping the one of the booking', async () => {
    const page = await setup({
      answer: of(BOOKING),
      packagesAnswer: refusal(500, ApiErrorCode.ServerUnexpected),
    });
    const error = () => packageGroup(page.element).querySelector('.filled__select__error');
    expect(error()).not.toBeNull();

    page.packageCombobox.mockReturnValueOnce(of([{ id: 'p1', value: 'Ombrellone' }]));
    expect(await choosePackage(page, 0)).toHaveLength(1);
    expect(error()).toBeNull();
    expect(page.harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  /** The amounts of the summary: the package of the spot, then the total and what is left to pay. */
  const summaryAmounts = (element: HTMLElement) =>
    [
      ...element.querySelectorAll(
        '.reservation__summary__pill, .reservation__summary__card:last-child .reservation__summary__amount',
      ),
    ].map((amount) => amount.textContent!.trim().replace(/\s/g, ' '));
  it.each([
    { paid: 50, amounts: ['150,00 €', '50,00 €', '100,00 €'], label: null },
    { paid: 60, amounts: ['150,00 €', '50,00 €', '10,00 €', '90,00 €'], label: 'payments' },
    { paid: 30, amounts: ['150,00 €', '50,00 €', '-20,00 €', '120,00 €'], label: 'refunds' },
  ])(
    'should make the total, what was paid ($paid) and what is left to pay add up',
    async (example) => {
      const { element } = await setup({
        answer: of({
          ...BOOKING,
          amounts: {
            ...BOOKING.amounts!,
            deposit: 50,
            paid: example.paid,
            balanceDue: 150 - example.paid,
          },
        }),
      });
      const labels = [...element.querySelectorAll('.reservation__summary__label')].map((label) =>
        label.textContent!.trim(),
      );

      expect(summaryAmounts(element).slice(1)).toEqual(example.amounts);
      expect(
        ['payments', 'refunds'].filter((label) =>
          labels.includes(`management.bookings.reservation_detail.summary.${label}`),
        ),
      ).toEqual(example.label ? [example.label] : []);
    },
  );

  const estimateNote = (element: HTMLElement) =>
    element.querySelector(
      '.reservation__summary__card:last-child > :first-child:not(:has(.reservation__summary__amount))',
    );
  /** Makes the changes of `change` and lets the wait for the quote pass. */
  const changeAndWait = async (harness: RouterTestingHarness, change: () => Promise<unknown>) => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date(2026, 6, 15, 10, 0));
    await change();
    vi.advanceTimersByTime(QUOTE_DEBOUNCE);
    await harness.fixture.whenStable();
  };

  it('should show the price of the changes before Salva, asking it once they stop, and the one read again when they are undone', async () => {
    const page = await setup({
      answer: of({ ...BOOKING, lines: BOOKING.lines.map((line) => ({ ...line, amount: 150 })) }),
    });
    const { harness, element, quote } = page;
    expect(summaryAmounts(element)).toEqual(['150,00 €', '150,00 €', '—', '150,00 €']);
    expect(estimateNote(element)).toBeNull();

    await changeAndWait(harness, async () => {
      await choosePackage(page, 1);
      expect(summaryAmounts(element)).toEqual(['—', '—', '—', '—']);
      expect(estimateNote(element)!.querySelector('app-spinner')).not.toBeNull();
      expect(quote).not.toHaveBeenCalled();
      await choosePackage(page, 2);
    });

    expect(quote).toHaveBeenCalledOnce();
    expect(quote.mock.lastCall![0].spots[0].priceListId).toBe('p3');
    expect(summaryAmounts(element)).toEqual(['210,00 €', '210,00 €', '—', '210,00 €']);
    expect(estimateNote(element)!.querySelector('app-spinner')).toBeNull();

    await changeAndWait(harness, () => choosePackage(page, 0));
    expect(summaryAmounts(element)).toEqual(['150,00 €', '150,00 €', '—', '150,00 €']);
    expect(estimateNote(element)).toBeNull();
    expect(quote).toHaveBeenCalledOnce();
  });

  it('should say in the summary why the price of the changes is not known, with Salva off when it would be refused too, but not of a discount code that Salva may accept', async () => {
    const page = await setup({ answer: of(BOOKING) });
    const { harness, element, quote } = page;
    const error = () => element.querySelector('.reservation__summary__error');

    quote.mockReturnValueOnce(refusal(422, ApiErrorCode.PricingPackageNotForSector));
    await changeAndWait(harness, () => choosePackage(page, 1));
    expect(error()).not.toBeNull();
    expect(summaryAmounts(element)).toEqual(['—', '—', '—', '—']);
    expect(page.saveButtons()[1].disabled).toBe(true);

    quote.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await changeAndWait(harness, () => choosePackage(page, 2));
    expect(error()).not.toBeNull();
    expect(page.saveButtons()[1].disabled).toBe(false);

    await changeAndWait(harness, () => choosePackage(page, 0));
    quote.mockReturnValueOnce(refusal(422, ApiErrorCode.PricingDiscountNotValid));
    await changeAndWait(harness, () => choosePackage(page, 2));
    expect(error()).toBeNull();
    expect(page.saveButtons()[1].disabled).toBe(false);
    expect(estimateNote(element)!.textContent).toContain('price_after_save');
  });

  it('should refuse in the summary an online only package just chosen, not one the booking already has', async () => {
    const page = await setup({ answer: of(BOOKING) });
    const { harness, element, quote } = page;
    const error = () => element.querySelector('.reservation__summary__error');
    const onlineOnly = (priceListName: string) =>
      refusal(422, ApiErrorCode.PricingPackageOnlineOnly, { priceListName });

    quote.mockReturnValueOnce(onlineOnly('Gazebo'));
    await changeAndWait(harness, () => choosePackage(page, 1));
    expect(error()).not.toBeNull();

    quote.mockReturnValueOnce(onlineOnly('Lettino sul sito'));
    await changeAndWait(harness, () => choosePackage(page, 2));
    expect(error()).toBeNull();
    expect(estimateNote(element)!.textContent).toContain('price_after_save');
  });

  it('should leave to Salva the price when a spot with a package does not change, but say at once why a package is refused', async () => {
    const [line] = BOOKING.lines;
    const page = await setup({
      answer: of({ ...BOOKING, lines: [line, { ...line, id: 'l2', spotId: 's2' }] }),
    });
    const { harness, element, quote } = page;

    await changeAndWait(harness, () => choosePackage(page, 1));
    expect(summaryAmounts(element).at(-1)).toBe('—');
    expect(estimateNote(element)!.textContent).toContain('price_after_save');

    quote.mockReturnValueOnce(refusal(422, ApiErrorCode.PricingPackageNotForSector));
    await changeAndWait(harness, () => choosePackage(page, 2));
    expect(element.querySelector('.reservation__summary__error')).not.toBeNull();
    expect(page.saveButtons()[1].disabled).toBe(false);
  });

  /** Chooses the free spot and a package: what "Nuova prenotazione" lacks besides the customer. */
  const fillNewBooking = async (page: Awaited<ReturnType<typeof setup>>) => {
    const { harness, element } = page;
    const click = async (button: HTMLButtonElement) => {
      button.click();
      await harness.fixture.whenStable();
    };
    await click(element.querySelector<HTMLButtonElement>('.reservation__spot__choose button')!);
    await click(document.querySelectorAll<HTMLButtonElement>('.configuration__grid__spot')[1]);
    await click(document.querySelector<HTMLButtonElement>('.map__spots__popup__buttons button')!);
    expect(page.saveButtons()[1].disabled).toBe(true);
    await choosePackage(page, 0);
  };

  it('should create from Nuova prenotazione the booking once it has all that the backend asks, then show it at its own address without reading it', async () => {
    const page = await setup({
      id: NEW_RESERVATION,
      source: ID_RESERVATION,
      origin: ReservationDetailOrigin.Beachmap,
      answer: of(BOOKING),
    });
    const { harness, element, saveButtons, createReservation, availability } = page;
    await fillNewBooking(page);
    expect(availability).toHaveBeenCalledOnce();
    expect(saveButtons()[1].disabled).toBe(false);

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    const day = '2026-07-15T00:00:00.000Z';
    expect(createReservation).toHaveBeenCalledExactlyOnceWith({
      ...new SaveReservationRequest(),
      customer: {
        customerId: 'c1',
        fullName: 'Anna Neri',
        email: 'anna@example.com',
        phoneCountryCode: '+39',
        phone: '3401112223',
        isGeneric: false,
      },
      from: day,
      to: day,
      dayPart: DayPart.FullDay,
      spots: [
        { ...new ReservationSpotInput(), spotId: 's2', from: day, to: day, priceListId: 'p2' },
      ],
    });
    expect(TestBed.inject(Location).path()).toBe(`${RESERVATIONS_URL}/r9`);
    expect(page.reservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(document.querySelector('.message__popup')?.textContent).toContain('saved.created');
    expect(element.querySelector('app-reservation-payments')).not.toBeNull();
    expect(element.querySelector('.reservation__detail__back')?.getAttribute('href')).toBe(
      '/beachmap',
    );
    expect(harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(false);

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith('r9', expect.anything(), 1);
    expect(createReservation).toHaveBeenCalledOnce();
  });

  it('should start from Mappa a new booking with the spot clicked, in the day and part of the day shown there, and go back to Mappa', async () => {
    const day = '2026-08-03T00:00:00.000Z';
    const { harness, element, saveButtons, createReservation, availability, ...page } = await setup(
      {
        id: NEW_RESERVATION,
        origin: ReservationDetailOrigin.Beachmap,
        spot: { spotId: 's2', spotLabel: 'A2', from: day, to: day, dayPart: DayPart.Morning },
      },
    );
    expect(harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(availability).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ from: day, to: day, dayPart: DayPart.Morning }),
    );
    expect(element.querySelector('.reservation__detail__back')?.getAttribute('href')).toBe(
      '/beachmap',
    );
    element
      .querySelector<HTMLButtonElement>('.reservation__customer__options app-toggle button')!
      .click();
    await harness.fixture.whenStable();
    await choosePackage({ ...page, harness, element }, 0);
    saveButtons()[2].click();
    await harness.fixture.whenStable();
    expect(createReservation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        from: day,
        to: day,
        dayPart: DayPart.Morning,
        spots: [expect.objectContaining({ spotId: 's2', from: day, to: day })],
      }),
    );
    expect(TestBed.inject(Router).url).toBe('/beachmap');
  });

  it('should ask the seats of the area clicked on Mappa before it is in the new booking', async () => {
    const day = '2026-08-03T00:00:00.000Z';
    const { harness, element, saveButtons } = await setup({
      id: NEW_RESERVATION,
      spot: { spotId: 's2', spotLabel: 'Ticket', isArea: true, from: day, to: day },
    });
    const popup = document.querySelector<HTMLElement>('.map__spots__popup')!;
    expect(popup).not.toBeNull();
    document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
    await harness.fixture.whenStable();
    expect(element.querySelector('.reservation__spot__error')).not.toBeNull();
    expect(saveButtons()[1].disabled).toBe(true);
  });

  it('should ask a name or Utente generico for a new booking', async () => {
    const page = await setup({ id: NEW_RESERVATION });
    const { harness, element, saveButtons, createReservation } = page;
    await fillNewBooking(page);
    expect(saveButtons()[1].disabled).toBe(true);

    element
      .querySelector<HTMLButtonElement>('.reservation__customer__options app-toggle button')!
      .click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(createReservation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ customer: expect.objectContaining({ isGeneric: true }) }),
    );
  });

  it('should create a booking for a customer in the blacklist and past the limits only once both are confirmed', async () => {
    const violations = [
      { serviceId: 'b3', name: 'Caffè', date: '2026-07-15', rule: 'max_items', limit: 1 },
    ];
    const page = await setup({
      id: NEW_RESERVATION,
      source: ID_RESERVATION,
      answer: of(BOOKING),
      createAnswers: [
        refusal(409, ApiErrorCode.BookingCustomerBlacklisted),
        refusal(409, ApiErrorCode.BookingCustomerBlacklisted),
        refusal(409, ApiErrorCode.BookingServiceCapacityExceeded, { violations }),
        of(CREATED_BOOKING),
      ],
    });
    const { harness, saveButtons, createReservation } = page;
    const confirmations = () =>
      createReservation.mock.calls.map(([{ confirmBlacklisted, confirmCapacity }]) => [
        confirmBlacklisted,
        confirmCapacity,
      ]);
    await fillNewBooking(page);
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    await answerMove(harness, false);
    expect(confirmations()).toEqual([[false, false]]);

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    await answerMove(harness, true);
    await answerMove(harness, true);
    expect(confirmations()).toEqual([
      [false, false],
      [false, false],
      [true, false],
      [true, true],
    ]);
    expect(TestBed.inject(Location).path()).toBe(`${RESERVATIONS_URL}/r9`);
  });

  it.each([
    { source: undefined, place: '.reservation__customer__fields' },
    { source: ID_RESERVATION, place: '.reservation__detail__error' },
  ])('should show an error of the customer of a new booking in $place', async (customer) => {
    const page = await setup({
      id: NEW_RESERVATION,
      source: customer.source,
      answer: of(BOOKING),
      createAnswers: [
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: {
                status: 400,
                code: ApiErrorCode.ValidationFailed,
                errors: [
                  { field: 'reservation.customer.email', code: ApiErrorCode.ValidationEmail },
                ],
              },
            }),
        ),
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', { error: { validation: { email: 'Email non valida' } } }, true);
    translate.use('it');
    await fillNewBooking(page);
    if (!customer.source) {
      const name = page.element.querySelector<HTMLInputElement>(
        '.reservation__customer__fields input',
      )!;
      name.value = 'Anna Neri';
      name.dispatchEvent(new Event('input'));
      await page.harness.fixture.whenStable();
    }
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();

    expect(page.element.querySelector(customer.place)?.textContent).toContain('Email non valida');
    expect(TestBed.inject(Location).path()).toBe(`${RESERVATIONS_URL}/${NEW_RESERVATION}`);
  });

  it('should keep Salva off while the spot is not free in the days changed, asking it once, and leave it to Salva when it is not known', async () => {
    const page = await setup({ answer: of(BOOKING) });
    const { harness, element, saveButtons, availability } = page;
    const chooseLastDay = async (day: number) => {
      element
        .querySelectorAll<HTMLInputElement>(
          '.reservation__spot__dates app-filled-date-field input',
        )[1]
        .click();
      await harness.fixture.whenStable();
      [...document.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')]
        .find(({ textContent }) => textContent?.trim() === String(day))!
        .click();
      await harness.fixture.whenStable();
    };
    const isOccupied = () => element.textContent?.includes('invalidate.bookings.spots.occupied');

    await chooseLastDay(22);
    expect(availability).toHaveBeenCalledExactlyOnceWith({
      from: FROM,
      to: '2026-07-22T00:00:00.000Z',
      dayPart: DayPart.FullDay,
      excludeReservationId: ID_RESERVATION,
    });
    expect([isOccupied(), saveButtons()[1].disabled]).toEqual([true, true]);

    await choosePackage(page, 1);
    expect(availability).toHaveBeenCalledOnce();
    await choosePackage(page, 0);
    await chooseLastDay(20);
    expect(availability).toHaveBeenCalledOnce();
    expect([isOccupied(), saveButtons()[1].disabled]).toEqual([false, false]);

    availability.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await chooseLastDay(23);
    expect(availability).toHaveBeenCalledTimes(2);
    expect([isOccupied(), saveButtons()[1].disabled]).toEqual([false, false]);
  });

  it('should leave to Salva the price of a cumulative package on a spot booked again after some days', async () => {
    const [line] = BOOKING.lines;
    const later = (date: string) => new Date(Date.parse(date) + 30 * 86_400_000).toISOString();
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: [line, { ...line, id: 'l2', from: later(FROM), to: later(TO) }],
      }),
    });
    const { harness, element, quote, selectedPackage } = page;
    const boxes = [...element.querySelectorAll<HTMLElement>('app-reservation-spot-box')];
    const chooseInAll = async (index: number) => {
      for (const box of boxes) {
        await choosePackage({ harness, element: box }, index);
      }
    };

    await changeAndWait(harness, () => chooseInAll(1));
    expect(selectedPackage).toHaveBeenCalledExactlyOnceWith('p2');
    expect(quote).toHaveBeenCalledTimes(2);
    expect(estimateNote(element)!.textContent).toContain('estimated_price');

    selectedPackage.mockReturnValueOnce(of({ ...new PackageSelectedItem(), isCumulative: true }));
    await changeAndWait(harness, () => chooseInAll(2));
    expect(estimateNote(element)!.textContent).toContain('price_after_save');
    expect(summaryAmounts(element).at(-1)).toBe('—');
  });

  /** Opens the dropdown of the hotels, or of the voucher, and chooses the option at `index`. */
  const chooseIn = async (
    { harness, element }: { harness: RouterTestingHarness; element: HTMLElement },
    select: string,
    index: number,
  ) => {
    element.querySelector<HTMLElement>(`app-reservation-spot-prices ${select} mat-select`)!.click();
    await harness.fixture.whenStable();
    const options = [...document.querySelectorAll<HTMLElement>('mat-option')];
    const labels = options.map((option) => option.textContent!.trim());
    options[index].click();
    await harness.fixture.whenStable();
    return { labels, isOff: options[index].classList.contains('mdc-list-item--disabled') };
  };
  const HOTELS = 'app-filled-select';
  const VOUCHERS = '.reservation__spot__prices__voucher';
  const writeQuantity = async (
    { harness, element }: { harness: RouterTestingHarness; element: HTMLElement },
    row: number,
    quantity: string,
  ) => {
    const field = element.querySelectorAll<HTMLInputElement>(
      '.reservation__additionals__row input',
    )[row];
    field.value = quantity;
    field.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };

  it('should book with a hotel the package and the articles of its price list, to choose again', async () => {
    const page = await setup({
      answer: of(BOOKING),
      additionals: [{ id: 'a1', value: 'Sdraio', packages: [] }],
    });
    await writeQuantity(page, 0, '1');
    await chooseIn(page, HOTELS, 1);
    expect(page.saveButtons()[1].disabled).toBe(true);

    expect(await choosePackage(page, 0)).toEqual(['Pacchetto hotel']);
    await writeQuantity(page, 0, '2');
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();
    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [
          expect.objectContaining({
            priceListId: null,
            agreementPartnerId: 'h1',
            agreementPriceListId: 'hp1',
            voucherPriceListId: null,
            additionals: [{ priceListId: 'ha1', quantity: 2, dates: [] }],
          }),
        ],
      }),
      BOOKING.version,
    );
  });

  it('should keep the package of the property with a hotel without a price list, next to its voucher', async () => {
    const page = await setup({ answer: of(BOOKING) });
    const { harness, element, saveButtons, saveReservation } = page;
    await chooseIn(page, HOTELS, 2);
    toggleNamed(element, 'voucher').click();
    await harness.fixture.whenStable();
    expect(saveButtons()[1].disabled).toBe(true);

    await chooseIn(page, VOUCHERS, 0);
    await writeQuantity(page, 0, '1');
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [
          expect.objectContaining({
            priceListId: 'p1',
            agreementPartnerId: 'h2',
            agreementPriceListId: null,
            voucherPriceListId: 'hv1',
            additionals: [],
            voucherAdditionals: [{ priceListId: 'hv3', quantity: 1, dates: [] }],
          }),
        ],
      }),
      BOOKING.version,
    );
  });

  it('should let no other hotel be chosen while their price lists are not read', async () => {
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({ ...line, agreementPartnerId: 'h3' })),
      }),
      priceListsAnswer: refusal(500, ApiErrorCode.ServerUnexpected),
    });
    expect((await chooseIn(page, HOTELS, 1)).labels).toHaveLength(2);
    expect(toggleNamed(page.element, 'voucher').disabled).toBe(true);
  });

  it('should not take to another hotel the articles of the price list of the one before', async () => {
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({
          ...line,
          priceListId: null,
          agreementPartnerId: 'h1',
          voucherPriceListId: 'v1',
          additionals: [{ ...new ReservationDetailAdditional(), priceListId: 'ha1', quantity: 1 }],
        })),
      }),
    });
    await chooseIn(page, HOTELS, 3);
    await choosePackage(page, 0);
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();
    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [
          expect.objectContaining({
            agreementPartnerId: 'h3',
            voucherPriceListId: null,
            additionals: [],
          }),
        ],
      }),
      BOOKING.version,
    );
  });

  it('should book a spot with the voucher alone', async () => {
    const page = await setup({ answer: of(BOOKING) });
    await chooseIn(page, HOTELS, 2);
    toggleNamed(page.element, 'voucher').click();
    await page.harness.fixture.whenStable();
    await chooseIn(page, VOUCHERS, 0);
    await choosePackage(page, 0);
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();
    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        spots: [expect.objectContaining({ priceListId: null, voucherPriceListId: 'hv1' })],
      }),
      BOOKING.version,
    );
  });

  it('should not book a voucher for fewer days than it needs, unless the booking already has it', async () => {
    const lines = [
      {
        ...BOOKING.lines[0],
        to: '2026-07-16T00:00:00.000Z',
        agreementPartnerId: 'h2',
        voucherPriceListId: 'hv2',
      },
    ];
    const short = { ...BOOKING, to: '2026-07-16T00:00:00.000Z', lines };
    const page = await setup({ answer: of(short) });
    expect(page.saveButtons()[1].disabled).toBe(false);

    const { labels } = await chooseIn(page, VOUCHERS, 0);
    expect(labels).toEqual(['Voucher', 'Voucher settimana']);
    TestBed.resetTestingModule();
    const other = await setup({
      answer: of({ ...short, lines: [{ ...lines[0], voucherPriceListId: 'hv1' }] }),
    });
    expect((await chooseIn(other, VOUCHERS, 1)).isOff).toBe(true);
    other.saveButtons()[1].click();
    await other.harness.fixture.whenStable();
    expect(other.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ spots: [expect.objectContaining({ voucherPriceListId: 'hv1' })] }),
      BOOKING.version,
    );
  });

  it('should offer only the articles that go with the package, no more than it allows, on all its days or on some', async () => {
    const page = await setup({
      answer: of(BOOKING),
      additionals: [
        { id: 'a1', value: 'Sdraio', packages: [{ idPackage: 'p1', maxQuantity: 2 }] },
        { id: 'a2', value: 'Lettino', packages: [] },
        { id: 'a3', value: 'Tenda', packages: [{ idPackage: 'p2', maxQuantity: null }] },
      ],
    });
    const { harness, element, saveButtons, saveReservation } = page;
    const names = () =>
      [...element.querySelectorAll('.reservation__additionals__name')].map(({ textContent }) =>
        textContent!.trim(),
      );
    expect(names()).toEqual(['Sdraio', 'Lettino']);
    await writeQuantity(page, 0, '3');
    expect(saveButtons()[1].disabled).toBe(true);
    await writeQuantity(page, 0, '2');
    element.querySelector<HTMLButtonElement>('.reservation__additionals__days button')!.click();
    await harness.fixture.whenStable();
    const popup = document.querySelector('.reservation__additional__days__popup')!;
    [...popup.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')]
      .find(({ textContent }) => textContent?.trim() === '16')!
      .click();
    await harness.fixture.whenStable();
    popup.querySelectorAll<HTMLButtonElement>('app-button button')[1].click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    const additionals = [{ priceListId: 'a1', quantity: 2, dates: ['2026-07-16T00:00:00.000Z'] }];
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ spots: [expect.objectContaining({ additionals })] }),
      BOOKING.version,
    );
  });

  it('should take away with the package the articles that do not go with the new one', async () => {
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({
          ...line,
          additionals: ['a1', 'a2'].map((priceListId) => ({
            ...new ReservationDetailAdditional(),
            priceListId,
            quantity: 1,
          })),
        })),
      }),
      additionals: [
        { id: 'a1', value: 'Sdraio', packages: [{ idPackage: 'p1', maxQuantity: null }] },
        { id: 'a2', value: 'Lettino', packages: [] },
      ],
    });
    await choosePackage(page, 1);
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();
    const additionals = [{ priceListId: 'a2', quantity: 1, dates: [] }];
    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ spots: [expect.objectContaining({ additionals })] }),
      BOOKING.version,
    );
  });

  it('should keep Salva off while an article is on a day that is no longer of its spot', async () => {
    const dates = [TO];
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({
          ...line,
          additionals: [
            { ...new ReservationDetailAdditional(), priceListId: 'a1', quantity: 1, dates },
          ],
        })),
      }),
    });
    page.availability.mockReturnValue(
      of([{ spotId: 's1', status: SpotAvailabilityStatus.Free, busyDays: [] }]),
    );
    expect(page.saveButtons()[1].disabled).toBe(false);
    page.element
      .querySelectorAll<HTMLInputElement>(
        '.reservation__spot__dates app-filled-date-field input',
      )[1]
      .click();
    await page.harness.fixture.whenStable();
    [...document.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')]
      .find(({ textContent }) => textContent?.trim() === '18')!
      .click();
    await page.harness.fixture.whenStable();
    expect(page.saveButtons()[1].disabled).toBe(true);
  });

  it('should show the package of an agreement as read, and ask one of the property when the agreement is removed', async () => {
    const page = await setup({
      answer: of({
        ...BOOKING,
        lines: BOOKING.lines.map((line) => ({
          ...line,
          priceListId: null,
          packageName: 'Pacchetto di una volta',
          agreementPartnerId: 'h1',
          agreementPriceListId: 'hp0',
        })),
      }),
    });
    expect(packageGroup(page.element).textContent).toContain('Pacchetto di una volta');

    await chooseIn(page, HOTELS, 0);
    expect(await choosePackage(page, 0)).toEqual(['Gazebo', 'Lettino singolo']);
    page.saveButtons()[1].click();
    await page.harness.fixture.whenStable();

    const spot = { priceListId: 'p2', agreementPartnerId: null, agreementPriceListId: null };
    expect(page.saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ spots: [expect.objectContaining(spot)] }),
      BOOKING.version,
    );
  });

  const toggleNamed = (element: HTMLElement, name: string) =>
    [...element.querySelectorAll('app-toggle')]
      .find(({ textContent }) => textContent?.includes(name))!
      .querySelector<HTMLButtonElement>('[role="switch"]')!;
  const isOn = (toggle: HTMLButtonElement) => toggle.getAttribute('aria-checked') === 'true';

  it('should show Giornaliero on, only to read, when all the spots of a saved booking are on one day, also with a table on another', async () => {
    const day = '2026-07-14T00:00:00.000Z';
    const { element } = await setup({
      answer: of({
        ...BOOKING,
        from: day,
        to: '2026-07-15T00:00:00.000Z',
        lines: BOOKING.lines.map((line) => ({ ...line, from: day, to: day })),
      }),
    });
    const daily = toggleNamed(element, 'customer.daily');

    expect([isOn(daily), daily.disabled]).toEqual([true, true]);
  });

  it('should make a new booking with Giornaliero one of Utente generico for today, until something of it changes', async () => {
    const { harness, element } = await setup({ id: NEW_RESERVATION });
    const daily = toggleNamed(element, 'customer.daily');
    const generic = toggleNamed(element, 'customer.generic_user');
    const dates = () =>
      [
        ...element.querySelectorAll<HTMLInputElement>(
          'app-reservation-spot-box app-filled-date-field input',
        ),
      ].map(({ value }) => value);
    const chooseLastDay = async () => {
      element
        .querySelectorAll<HTMLElement>('app-reservation-spot-box app-filled-date-field input')[1]
        .click();
      await harness.fixture.whenStable();
      [...document.querySelectorAll<HTMLElement>('.mat-calendar-body-cell')].at(-1)!.click();
      await harness.fixture.whenStable();
    };
    const today = dates();
    await chooseLastDay();
    expect(dates()).not.toEqual(today);

    daily.click();
    await harness.fixture.whenStable();
    expect([isOn(daily), isOn(generic), dates()]).toEqual([true, true, today]);

    await chooseLastDay();
    expect([isOn(daily), isOn(generic)]).toEqual([false, true]);
  });

  it('should show as read only the payment method the backend takes from the payments', async () => {
    const { element } = await setup({
      answer: of({
        ...BOOKING,
        amounts: { ...BOOKING.amounts!, prevalentPaymentMode: PaymentMode.OnlineCard },
      }),
    });
    const mode = element.querySelector<HTMLInputElement>('.reservation__summary__mode input')!;

    expect(mode.value).toContain('payment_modes.online_card');
    expect(mode.readOnly).toBe(true);
  });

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

  const paidToggle = (element: HTMLElement) =>
    element.querySelector<HTMLButtonElement>('app-reservation-paid-toggle button')!;
  const paymentRows = (element: HTMLElement) =>
    element.querySelectorAll('.reservation__payments__type');
  const popupButtons = () => [
    ...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button'),
  ];

  it('should record at once from Pagato what is left to pay, with the method chosen, only once confirmed, keeping the changes not saved yet and reading the payments again', async () => {
    const { harness, element, markPaid, unmarkPaid, paymentEntries, saveReservation } = await setup(
      {
        answer: of(BOOKING),
      },
    );
    const note = element.querySelector<HTMLTextAreaElement>('textarea')!;
    note.value = 'Ombrellone vicino al mare';
    note.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();

    paidToggle(element).click();
    await harness.fixture.whenStable();
    popupButtons()[0].click();
    await harness.fixture.whenStable();
    expect(markPaid).not.toHaveBeenCalled();
    expect(paidToggle(element).getAttribute('aria-checked')).toBe('false');

    paymentEntries.mockReturnValue(of([PAYMENT]));
    paidToggle(element).click();
    await harness.fixture.whenStable();
    document
      .querySelector<HTMLElement>('.reservation__paid__mode .mat-mdc-select-trigger')!
      .click();
    await harness.fixture.whenStable();
    document.querySelectorAll<HTMLElement>('mat-option')[1].click();
    await harness.fixture.whenStable();
    popupButtons()[1].click();
    await harness.fixture.whenStable();

    expect(markPaid).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, PaymentMode.CreditCard);
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(paidToggle(element).getAttribute('aria-checked')).toBe('true');
    expect(paymentRows(element)).toHaveLength(1);
    expect(note.value).toBe('Ombrellone vicino al mare');
    expect(unmarkPaid).not.toHaveBeenCalled();
    expect(saveReservation).not.toHaveBeenCalled();
  });

  it('should void from Pagato the payment only once confirmed, keeping its error in the question', async () => {
    const { harness, element, unmarkPaid, paymentEntries } = await setup({
      answer: of(PAID_BOOKING),
    });
    unmarkPaid.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    paidToggle(element).click();
    await harness.fixture.whenStable();
    expect(unmarkPaid).not.toHaveBeenCalled();
    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();
    expect(paymentEntries).toHaveBeenCalledTimes(1);

    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(unmarkPaid).toHaveBeenLastCalledWith(ID_RESERVATION);
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(paidToggle(element).getAttribute('aria-checked')).toBe('false');
    expect(paymentEntries).toHaveBeenCalledTimes(2);
  });

  it('should say in Movimenti that the payments could not be read after Pagato, which is done, and read them again with Riprova', async () => {
    const { harness, element, markPaid, paymentEntries } = await setup({ answer: of(BOOKING) });
    paymentEntries.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    paidToggle(element).click();
    await harness.fixture.whenStable();
    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(markPaid).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, null);
    expect(paidToggle(element).getAttribute('aria-checked')).toBe('true');
    const error = () => element.querySelector('.reservation__payments__error');
    expect(error()).not.toBeNull();

    paymentEntries.mockReturnValueOnce(of([PAYMENT]));
    element
      .querySelector<HTMLButtonElement>('.reservation__payments__error + app-button button')!
      .click();
    await harness.fixture.whenStable();
    expect(error()).toBeNull();
    expect(paymentRows(element)).toHaveLength(1);
  });

  it.each([
    { booking: 'left to pay', answer: BOOKING, denied: [], isOff: false },
    {
      booking: 'left to pay, without the permission',
      answer: BOOKING,
      denied: [Permission.PaymentsRecord],
      isOff: true,
    },
    { booking: 'marked as paid', answer: PAID_BOOKING, denied: [], isOff: false },
    {
      booking: 'paid in another way',
      answer: { ...PAID_BOOKING, amounts: { ...PAID_BOOKING.amounts!, isMarkedPaid: false } },
      denied: [],
      isOff: true,
    },
    {
      booking: 'cancelled',
      answer: { ...BOOKING, status: ReservationStatus.Cancelled },
      denied: [],
      isOff: true,
    },
    {
      booking: 'without its amounts',
      answer: { ...BOOKING, amounts: null },
      denied: [],
      isOff: true,
    },
  ])('should offer Pagato only when the backend accepts it: $booking', async (example) => {
    const { element } = await setup({ answer: of(example.answer), denied: example.denied });

    expect(paidToggle(element).disabled).toBe(example.isOff);
  });

  const addExtraButton = (element: HTMLElement) =>
    element.querySelector<HTMLButtonElement>('.reservation__payments__actions button')!;
  /** The X and the pencil of the first row of Movimenti. */
  const rowButtons = (element: HTMLElement) =>
    element.querySelectorAll<HTMLButtonElement>('.reservation__payments__icon__button button');
  const extraPopup = () => document.querySelector<HTMLElement>('.reservation__extra__popup');
  const extraSave = () =>
    extraPopup()!.querySelector<HTMLButtonElement>('.reservation__extra__popup__save button')!;

  /** Writes the details and the amount of the popup of an extra. */
  async function writeExtra(
    harness: RouterTestingHarness,
    description: string,
    amount: string,
  ): Promise<void> {
    const inputs = extraPopup()!.querySelectorAll<HTMLInputElement>('input');
    [description, amount].forEach((text, index) => {
      inputs[index].value = text;
      inputs[index].dispatchEvent(new Event('input'));
    });
    await harness.fixture.whenStable();
  }

  it('should add an extra at once with the first rate, showing it in Movimenti and keeping the changes not saved yet', async () => {
    const { harness, element, addExtra, paymentEntries, saveReservation } = await setup({
      answer: of(BOOKING),
    });
    const note = element.querySelector<HTMLTextAreaElement>('textarea')!;
    note.value = 'Ombrellone vicino al mare';
    note.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();

    addExtraButton(element).click();
    await harness.fixture.whenStable();
    expect(extraSave().disabled).toBe(true);
    await writeExtra(harness, ' Telo mare ', '10');
    extraSave().click();
    await harness.fixture.whenStable();

    expect(addExtra).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, {
      description: 'Telo mare',
      amount: 10,
      vatRate: 22,
      date: '2026-07-15T00:00:00.000Z',
      note: null,
      paid: false,
      mode: null,
    });
    expect(extraPopup()).toBeNull();
    expect(paymentRows(element)[0].textContent).toContain('Telo mare');
    expect(paymentEntries).toHaveBeenCalledTimes(1);
    expect(note.value).toBe('Ombrellone vicino al mare');
    expect(saveReservation).not.toHaveBeenCalled();
  });

  it('should add an extra already paid with its method, reading the payments again', async () => {
    const { harness, element, addExtra, paymentEntries } = await setup({ answer: of(BOOKING) });
    paymentEntries.mockReturnValue(of([PAYMENT]));

    addExtraButton(element).click();
    await harness.fixture.whenStable();
    await writeExtra(harness, 'Telo mare', '10');
    extraPopup()!.querySelector<HTMLButtonElement>('app-toggle button')!.click();
    await harness.fixture.whenStable();
    [...extraPopup()!.querySelectorAll<HTMLElement>('mat-select')].pop()!.click();
    await harness.fixture.whenStable();
    document.querySelectorAll<HTMLElement>('mat-option')[1].click();
    await harness.fixture.whenStable();
    extraSave().click();
    await harness.fixture.whenStable();

    expect(addExtra).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ paid: true, mode: PaymentMode.CreditCard }),
    );
    expect(paymentEntries).toHaveBeenCalledTimes(2);
    expect(paymentRows(element)).toHaveLength(2);
  });

  it('should send the whole extra from its pencil, with the errors of the backend under its fields', async () => {
    const { harness, element, updateExtra } = await setup({ answer: of(BOOKING_WITH_EXTRA) });
    updateExtra.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              status: 400,
              code: ApiErrorCode.ValidationFailed,
              errors: [{ field: 'vatRate', code: ApiErrorCode.ValidationInvalid }],
            },
          }),
      ),
    );

    rowButtons(element)[1].click();
    await harness.fixture.whenStable();
    expect(extraPopup()!.querySelector('app-toggle')).toBeNull();
    await writeExtra(harness, 'Telo grande', '12.5');
    extraSave().click();
    await harness.fixture.whenStable();
    expect(extraPopup()!.querySelector('.filled__select__error')).not.toBeNull();
    expect(updateExtra).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, EXTRA.id, {
      description: 'Telo grande',
      amount: 12.5,
      vatRate: 10,
      date: FROM,
      note: 'Blu',
    });
  });

  it('should remove an extra from its X only once confirmed, keeping its error in the question', async () => {
    const { harness, element, deleteExtra } = await setup({ answer: of(BOOKING_WITH_EXTRA) });
    deleteExtra.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    rowButtons(element)[0].click();
    await harness.fixture.whenStable();
    expect(deleteExtra).not.toHaveBeenCalled();
    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();
    expect(paymentRows(element)).toHaveLength(1);

    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(deleteExtra).toHaveBeenLastCalledWith(ID_RESERVATION, EXTRA.id);
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(paymentRows(element)).toHaveLength(0);
  });

  it.each([
    { booking: 'confirmed', answer: BOOKING_WITH_EXTRA, denied: [], isOff: false },
    {
      booking: 'cancelled',
      answer: { ...BOOKING_WITH_EXTRA, status: ReservationStatus.Cancelled },
      denied: [],
      isOff: true,
    },
    {
      booking: 'without its amounts',
      answer: { ...BOOKING_WITH_EXTRA, amounts: null },
      denied: [],
      isOff: true,
    },
    {
      booking: 'without the permission',
      answer: BOOKING_WITH_EXTRA,
      denied: [Permission.BookingsWrite],
      isOff: true,
    },
  ])('should offer the extras only when the backend accepts them: $booking', async (example) => {
    const { element } = await setup({ answer: of(example.answer), denied: example.denied });

    expect(
      [addExtraButton(element), ...rowButtons(element)].map(({ disabled }) => disabled),
    ).toEqual([example.isOff, example.isOff, example.isOff]);
  });

  const addDepositButton = (element: HTMLElement) =>
    element.querySelectorAll<HTMLButtonElement>('.reservation__payments__actions button')[1];
  const depositPopup = () => document.querySelector<HTMLElement>('.reservation__payment__popup');
  const depositSave = () =>
    depositPopup()!.querySelector<HTMLButtonElement>('.reservation__payment__popup__save button')!;

  /** Opens the popup of a deposit, writes its amount and saves. */
  async function saveDeposit(
    harness: RouterTestingHarness,
    element: HTMLElement,
    amount: string,
  ): Promise<void> {
    addDepositButton(element).click();
    await harness.fixture.whenStable();
    const input = depositPopup()!.querySelector<HTMLInputElement>('input')!;
    input.value = amount;
    input.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    depositSave().click();
    await harness.fixture.whenStable();
  }

  it('should record a deposit at once with one method at most, reading the payments again and keeping the changes not saved yet', async () => {
    const { harness, element, recordPayment, paymentEntries, saveReservation } = await setup({
      answer: of(BOOKING),
    });
    paymentEntries.mockReturnValue(of([PAYMENT]));
    const note = element.querySelector<HTMLTextAreaElement>('textarea')!;
    note.value = 'Ombrellone vicino al mare';
    note.dispatchEvent(new Event('input'));

    addDepositButton(element).click();
    await harness.fixture.whenStable();
    expect(depositSave().disabled).toBe(true);
    for (const index of [0, 1]) {
      depositPopup()!.querySelectorAll<HTMLInputElement>('[type=checkbox]')[index].click();
      await harness.fixture.whenStable();
    }
    depositPopup()!.querySelector<HTMLInputElement>('input')!.value = '10';
    depositPopup()!.querySelector('input')!.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    depositSave().click();
    await harness.fixture.whenStable();

    expect(recordPayment).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, {
      amount: 10,
      mode: PaymentMode.CreditCard,
      isDeposit: true,
      confirmOverBalance: false,
      date: '2026-07-15T00:00:00.000Z',
      note: null,
    });
    expect(depositPopup()).toBeNull();
    expect(paymentEntries).toHaveBeenCalledTimes(2);
    expect(paymentRows(element)).toHaveLength(1);
    expect(note.value).toBe('Ombrellone vicino al mare');
    expect(saveReservation).not.toHaveBeenCalled();
  });

  it('should ask before a deposit over what is left to pay, sending it only once confirmed', async () => {
    const { harness, element, recordPayment } = await setup({ answer: of(BOOKING) });

    await saveDeposit(harness, element, '100000');
    expect(recordPayment).not.toHaveBeenCalled();
    popupButtons()[1].click();
    await harness.fixture.whenStable();

    expect(recordPayment).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ amount: 100000, confirmOverBalance: true }),
    );
    expect(depositPopup()).toBeNull();
  });

  it('should ask also when only the backend knows that the deposit is too high, without reading the booking again', async () => {
    const { harness, element, recordPayment, reservation } = await setup({ answer: of(BOOKING) });
    recordPayment.mockReturnValueOnce(refusal(409, ApiErrorCode.BookingPaymentExceedsBalance));
    const reads = reservation.mock.calls.length;

    await saveDeposit(harness, element, '10');
    expect(reservation).toHaveBeenCalledTimes(reads);
    popupButtons()[1].click();
    await harness.fixture.whenStable();

    expect(recordPayment).toHaveBeenLastCalledWith(
      ID_RESERVATION,
      expect.objectContaining({ amount: 10, confirmOverBalance: true }),
    );
  });

  it('should keep the popup of the deposit open with the error of the backend', async () => {
    const { harness, element, recordPayment } = await setup({ answer: of(BOOKING) });
    recordPayment.mockReturnValueOnce(refusal(403, ApiErrorCode.AuthForbidden));

    await saveDeposit(harness, element, '10');

    expect(depositPopup()!.querySelector('.reservation__payment__popup__error')).not.toBeNull();
    expect(depositSave().disabled).toBe(false);
  });

  it.each([
    { booking: 'confirmed', answer: BOOKING, denied: [], isOff: false },
    {
      booking: 'cancelled',
      answer: { ...BOOKING, status: ReservationStatus.Cancelled },
      denied: [],
      isOff: true,
    },
    {
      booking: 'without the permission',
      answer: BOOKING,
      denied: [Permission.PaymentsRecord],
      isOff: true,
    },
  ])('should offer the deposit only when the backend accepts it: $booking', async (example) => {
    const { element } = await setup({ answer: of(example.answer), denied: example.denied });

    expect(addDepositButton(element).disabled).toBe(example.isOff);
  });

  it('should change a payment from its pencil with all its fields, reading the booking and its payments again and keeping the changes not saved yet', async () => {
    const { harness, element, updatePaymentEntry, reservation, paymentEntries, saveReservation } =
      await setup({ answer: of(BOOKING), entries: [DEPOSIT] });
    const note = element.querySelector<HTMLTextAreaElement>('textarea')!;
    note.value = 'Ombrellone vicino al mare';
    note.dispatchEvent(new Event('input'));

    rowButtons(element)[1].click();
    await harness.fixture.whenStable();
    const amount = depositPopup()!.querySelector<HTMLInputElement>('input')!;
    amount.value = '100';
    amount.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    depositSave().click();
    await harness.fixture.whenStable();

    expect(updatePaymentEntry).toHaveBeenCalledExactlyOnceWith(DEPOSIT.id, {
      amount: 100,
      mode: PaymentMode.Cash,
      confirmOverBalance: false,
      date: '2026-07-14T00:00:00.000Z',
      note: 'Busta',
    });
    expect(depositPopup()).toBeNull();
    expect(reservation).toHaveBeenCalledTimes(2);
    expect(paymentEntries).toHaveBeenCalledTimes(2);
    expect(note.value).toBe('Ombrellone vicino al mare');
    expect(saveReservation).not.toHaveBeenCalled();
  });

  /** Opens the popup of the first payment, writes its amount and saves. */
  async function changePayment(
    harness: RouterTestingHarness,
    element: HTMLElement,
    amount: string,
  ): Promise<void> {
    rowButtons(element)[1].click();
    await harness.fixture.whenStable();
    const input = depositPopup()!.querySelector<HTMLInputElement>('input')!;
    input.value = amount;
    input.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    depositSave().click();
    await harness.fixture.whenStable();
  }

  it.each([
    { change: 'raised by what is left to pay', amount: '300', balanceDue: 150, isAsked: false },
    { change: 'raised over what is left to pay', amount: '301', balanceDue: 150, isAsked: true },
    { change: 'lowered on an overpaid booking', amount: '140', balanceDue: -10, isAsked: false },
    { change: 'raised on an overpaid booking', amount: '151', balanceDue: -10, isAsked: true },
  ])('should ask before a payment over what is left to pay: $change', async (example) => {
    const { harness, element, updatePaymentEntry } = await setup({
      answer: of({
        ...BOOKING,
        amounts: { ...BOOKING.amounts!, balanceDue: example.balanceDue },
      }),
      entries: [DEPOSIT],
    });

    await changePayment(harness, element, example.amount);
    expect(updatePaymentEntry).toHaveBeenCalledTimes(example.isAsked ? 0 : 1);
    if (example.isAsked) {
      popupButtons()[1].click();
      await harness.fixture.whenStable();
    }

    expect(updatePaymentEntry).toHaveBeenCalledExactlyOnceWith(
      DEPOSIT.id,
      expect.objectContaining({
        amount: Number(example.amount),
        confirmOverBalance: example.isAsked,
      }),
    );
    expect(depositPopup()).toBeNull();
  });

  it('should ask also when only the backend knows that the changed payment is too high, without reading the booking again', async () => {
    const { harness, element, updatePaymentEntry, reservation } = await setup({
      answer: of(BOOKING),
      entries: [DEPOSIT],
    });
    updatePaymentEntry.mockReturnValueOnce(refusal(409, ApiErrorCode.BookingPaymentExceedsBalance));

    await changePayment(harness, element, '160');
    expect(reservation).toHaveBeenCalledTimes(1);
    popupButtons()[1].click();
    await harness.fixture.whenStable();

    expect(updatePaymentEntry).toHaveBeenLastCalledWith(
      DEPOSIT.id,
      expect.objectContaining({ amount: 160, confirmOverBalance: true }),
    );
  });

  it('should not let the method of an online payment change', async () => {
    const { harness, element, updatePaymentEntry } = await setup({
      answer: of(BOOKING),
      entries: [
        { ...DEPOSIT, source: LedgerSource.OnlineGateway, online: true, mode: PaymentMode.Paypal },
      ],
    });

    rowButtons(element)[1].click();
    await harness.fixture.whenStable();
    expect(depositPopup()!.querySelector('[type=checkbox]')).toBeNull();
    depositSave().click();
    await harness.fixture.whenStable();

    expect(updatePaymentEntry).toHaveBeenCalledExactlyOnceWith(
      DEPOSIT.id,
      expect.objectContaining({ mode: null }),
    );
  });

  it('should delete a payment from its X only once confirmed, keeping its error in the question', async () => {
    const { harness, element, deletePaymentEntry, paymentEntries } = await setup({
      answer: of(BOOKING),
      entries: [DEPOSIT],
    });
    deletePaymentEntry.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    paymentEntries.mockReturnValue(of([]));

    rowButtons(element)[0].click();
    await harness.fixture.whenStable();
    expect(deletePaymentEntry).not.toHaveBeenCalled();
    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(document.querySelector('.confirm__popup__error')).not.toBeNull();
    expect(paymentRows(element)).toHaveLength(1);

    popupButtons()[1].click();
    await harness.fixture.whenStable();
    expect(deletePaymentEntry).toHaveBeenLastCalledWith(DEPOSIT.id);
    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(paymentRows(element)).toHaveLength(0);
  });

  it('should read the page again when a payment was deleted but its booking cannot be read', async () => {
    const { harness, element, reservation } = await setup({
      answer: of(BOOKING),
      entries: [DEPOSIT],
    });
    reservation.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    rowButtons(element)[0].click();
    await harness.fixture.whenStable();
    popupButtons()[1].click();
    await harness.fixture.whenStable();

    expect(document.querySelector('.confirm__popup')).toBeNull();
    expect(reservation).toHaveBeenCalledTimes(3);
  });

  it.each([
    { payment: 'a deposit', entry: DEPOSIT, off: [false, false] },
    { payment: 'a refund', entry: { ...DEPOSIT, type: LedgerEntryType.Refund }, off: [true, true] },
    {
      payment: 'moved by a split',
      entry: { ...DEPOSIT, source: LedgerSource.ReservationSplit },
      off: [true, true],
    },
    {
      payment: 'without the permission',
      entry: DEPOSIT,
      denied: [Permission.PaymentsVoid],
      off: [true, true],
    },
    {
      payment: 'of yesterday for the daily cashier',
      entry: DEPOSIT,
      role: UserRole.DailyCashOperator,
      off: [false, true],
    },
  ])('should offer X and pencil only when the backend accepts them: $payment', async (example) => {
    const { element } = await setup({
      answer: of(BOOKING),
      entries: [example.entry],
      denied: example.denied,
      role: example.role,
    });

    expect([...rowButtons(element)].map(({ disabled }) => disabled)).toEqual(example.off);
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

  it('should show the code of the booking from Vedi codice prenotazione and copy it, saying so, or how to copy it by hand', async () => {
    const { harness, chooseAction } = await setup({
      answer: of({ ...BOOKING, reservationCode: 'K7P2QXMN' }),
    });
    const copy = vi.spyOn(TestBed.inject(Clipboard), 'copy').mockReturnValueOnce(false);
    const popup = () => document.querySelector<HTMLElement>('.reservation__code__popup')!;
    const press = async () => {
      popup().querySelector<HTMLButtonElement>('button')!.click();
      await harness.fixture.whenStable();
    };
    const key = 'management.bookings.reservation_detail.booking_code_popup';

    await chooseAction(3);
    expect(popup().querySelector('.reservation__code__popup__code')?.textContent).toBe('K7P2QXMN');
    await press();
    expect(popup().textContent).toContain(`${key}.copy_failed`);
    copy.mockReturnValueOnce(true);
    await press();

    expect(copy).toHaveBeenLastCalledWith('K7P2QXMN');
    expect(popup().textContent).not.toContain(`${key}.copy_failed`);
    expect(popup().querySelector('button')?.textContent?.trim()).toBe(`${key}.copied`);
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

  it.each([
    [409, ApiErrorCode.BookingDiscountExhausted, false],
    [404, ApiErrorCode.PricingPriceListNotFound, false],
    [409, ApiErrorCode.BookingReservationCancelled, true],
    [404, ApiErrorCode.BookingReservationNotFound, true],
  ])(
    'should lose the changes not saved yet after an error of Applica codice sconto only when the booking is gone (%s %s)',
    async (status, code, isGone) => {
      const { harness, element, chooseAction, reservation } = await setup({
        answer: of({ ...BOOKING, amounts: { ...BOOKING.amounts!, discountCode: 'ESTATE10' } }),
        saveAnswer: refusal(status, code),
      });
      const note = () => element.querySelector<HTMLTextAreaElement>('textarea')!;
      note().value = 'Ombrellone vicino al mare';
      note().dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();

      await chooseAction(7);
      document
        .querySelector<HTMLButtonElement>('.reservation__discount__code__popup__buttons button')!
        .click();
      await harness.fixture.whenStable();

      expect(document.querySelector('.reservation__discount__code__popup')?.textContent).toContain(
        'error.unknown',
      );
      expect(reservation).toHaveBeenCalledTimes(isGone ? 2 : 1);
      expect(note().value).toBe(isGone ? 'Prima fila' : 'Ombrellone vicino al mare');
    },
  );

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
      isVoucher: false,
      voucherPercentageValue: null,
      idVoucher: null,
      voucherReservationIds: null,
      voucherEmails: null,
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

  it.each([
    { booking: 'two spots', spots: ['s1', 's2'], denied: [], isOff: false },
    { booking: 'one spot in two periods', spots: ['s1', 's1'], denied: [], isOff: true },
    {
      booking: 'two spots, without the write permission',
      spots: ['s1', 's2'],
      denied: [Permission.BookingsWrite],
      isOff: true,
    },
  ])('should offer Dividi conto only with at least two spots: $booking', async (example) => {
    const { chooseAction } = await setup({
      answer: of({
        ...BOOKING,
        lines: example.spots.map((spotId, index) => ({
          ...BOOKING.lines[0],
          id: `l${index}`,
          spotId,
        })),
      }),
      denied: example.denied,
    });

    expect((await chooseAction(null))[SPLIT_BILL]).toBe(example.isOff);
  });

  /** Prices 200 and 100, so two thirds and one third; 310 to pay with the services, 100 paid. */
  const TWO_SPOTS: Reservation = {
    ...BOOKING,
    amounts: { ...BOOKING.amounts!, total: 310, paid: 100 },
    lines: [
      { ...BOOKING.lines[0], amount: 200 },
      { ...BOOKING.lines[0], id: 'l2', spotId: 's2', amount: 100 },
    ],
  };
  const splitPopup = () => document.querySelector<HTMLElement>('.reservation__split__popup')!;
  const splitFields = () => [...splitPopup().querySelectorAll<HTMLInputElement>('input')];
  const splitButton = () =>
    [
      ...splitPopup().querySelectorAll<HTMLButtonElement>(
        '.reservation__split__popup__buttons button',
      ),
    ].at(-1)!;

  it('should split the bill in proportion, with the parts the backend gives each spot, then show the bookings made and read the payments again', async () => {
    const { harness, chooseAction, splitReservation, paymentEntries } = await setup({
      answer: of(TWO_SPOTS),
      splitAnswer: of([
        { ...TWO_SPOTS, bookingNumber: 'LDM-0042', lines: [TWO_SPOTS.lines[0]] },
        { ...TWO_SPOTS, id: 'r2', bookingNumber: 'LDM-0043', lines: [TWO_SPOTS.lines[1]] },
      ]),
    });

    await chooseAction(SPLIT_BILL);
    expect(splitFields()).toHaveLength(0);
    for (const amount of ['206,67', '66,67', '103,33', '33,33']) {
      expect(splitPopup().textContent).toContain(amount);
    }
    splitButton().click();
    await harness.fixture.whenStable();

    expect(splitReservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, {
      mode: SplitMode.Proportional,
      shares: null,
    });
    expect(
      [...splitPopup().querySelectorAll('strong')].map(({ textContent }) => textContent),
    ).toEqual(['LDM-0042', 'LDM-0043']);
    expect(paymentEntries).toHaveBeenCalledTimes(2);
  });

  it('should split the bill with the amounts written by hand only when they add up', async () => {
    const { harness, chooseAction, splitReservation } = await setup({ answer: of(TWO_SPOTS) });
    const write = async (index: number, value: string) => {
      const field = splitFields()[index];
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };

    await chooseAction(SPLIT_BILL);
    splitPopup()
      .querySelectorAll<HTMLButtonElement>('.reservation__split__popup__choices button')[1]
      .click();
    await harness.fixture.whenStable();
    await write(0, '300');
    expect(splitButton().disabled).toBe(true);
    await write(2, '10');
    expect(splitButton().disabled).toBe(false);
    await write(1, '100');
    expect(splitButton().disabled).toBe(true);
    await write(3, '');
    splitButton().click();
    await harness.fixture.whenStable();

    expect(splitReservation).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, {
      mode: SplitMode.Manual,
      shares: [
        { spotId: 's1', total: 300, paid: 100 },
        { spotId: 's2', total: 10, paid: 0 },
      ],
    });
  });

  it('should keep the amounts by hand off without the pricing permission and read the booking again when they changed meanwhile', async () => {
    const { harness, chooseAction, reservation } = await setup({
      answer: of(TWO_SPOTS),
      denied: [Permission.BookingsPricing],
      splitAnswer: refusal(422, ApiErrorCode.BookingSplitSharesInvalid),
    });

    await chooseAction(SPLIT_BILL);
    expect(
      [
        ...splitPopup().querySelectorAll<HTMLButtonElement>(
          '.reservation__split__popup__choices button',
        ),
      ].map(({ disabled }) => disabled),
    ).toEqual([false, true]);
    splitButton().click();
    await harness.fixture.whenStable();

    expect(splitPopup().querySelector('.reservation__split__popup__error')).not.toBeNull();
    expect(reservation).toHaveBeenCalledTimes(2);
  });

  const historyPopup = () => document.querySelector<HTMLElement>('.spot__history__popup');
  const HISTORY_PAGE: Page<SpotHistoryItem> = {
    total: 2,
    rows: [
      {
        ...new SpotHistoryItem(),
        id: 'r2',
        status: ReservationStatus.Cancelled,
        balanceDue: 50,
      },
      { ...new SpotHistoryItem(), id: ID_RESERVATION, balanceDue: 150 },
    ],
  };

  it('should show the bookings of the first spot from Storico, then those of the spot chosen, and open one in place of this', async () => {
    const { harness, chooseAction, reservation, spotHistory } = await setup({
      answer: of(TWO_SPOTS),
      origin: ReservationDetailOrigin.Beachmap,
      historyAnswer: of(HISTORY_PAGE),
    });

    await chooseAction(HISTORY);
    expect(spotHistory).toHaveBeenLastCalledWith('s1', { page: 1, pageSize: 10 });
    expect(historyPopup()!.querySelectorAll('tbody tr').length).toBe(2);

    historyPopup()!.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    await harness.fixture.whenStable();
    document.querySelectorAll<HTMLElement>('mat-option')[1].click();
    await harness.fixture.whenStable();
    expect(spotHistory).toHaveBeenLastCalledWith('s2', { page: 1, pageSize: 10 });

    historyPopup()!.querySelector<HTMLButtonElement>('tbody button')!.click();
    await harness.fixture.whenStable();
    expect(historyPopup()).toBeNull();
    expect(reservation).toHaveBeenLastCalledWith('r2');
    expect(TestBed.inject(Location).getState()).toMatchObject({
      [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Beachmap,
    });
  });

  it('should say in Storico that a booking is cancelled in place of its amount due, and offer Apri only on the other bookings', async () => {
    const { chooseAction } = await setup({
      answer: of(BOOKING),
      historyAnswer: of(HISTORY_PAGE),
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: { bookings: { spot_history: { cancelled: 'Annullata' } } },
    });
    translate.use('it');

    await chooseAction(HISTORY);
    const rows = [...historyPopup()!.querySelectorAll('tbody tr')];
    expect(rows.map((row) => row.querySelectorAll('td')[5].textContent?.trim())).toEqual([
      'Annullata',
      expect.stringMatching(/^150,00/),
    ]);
    expect(
      rows.map((row) => row.querySelector('button')!.classList.contains('table__action__hidden')),
    ).toEqual([false, true]);
  });

  it('should show the error of Storico in place of its list and read it again with Riprova', async () => {
    const { harness, chooseAction, spotHistory } = await setup({
      answer: of(BOOKING),
      historyAnswer: refusal(500, ApiErrorCode.ServerUnexpected),
    });

    await chooseAction(HISTORY);
    expect(historyPopup()).toBeNull();
    spotHistory.mockReturnValue(of(HISTORY_PAGE));
    [...document.querySelectorAll<HTMLButtonElement>('.table__error__popup button')]
      .at(-1)!
      .click();
    await harness.fixture.whenStable();
    expect(historyPopup()!.querySelectorAll('tbody tr').length).toBe(2);
    expect(historyPopup()!.querySelector('mat-select')).toBeNull();
  });

  it.each([
    { reason: 'without a spot', booking: { ...BOOKING, lines: [] }, denied: [] },
    { reason: 'without the list permission', booking: BOOKING, denied: [Permission.BookingsList] },
  ])('should keep Storico off $reason', async ({ booking, denied }) => {
    const { chooseAction } = await setup({ answer: of(booking), denied });

    expect((await chooseAction(null))[HISTORY]).toBe(true);
  });

  const linkPopup = () => document.querySelector<HTMLElement>('.reservation__payment__link__popup');
  const linkButtons = () => [
    ...linkPopup()!.querySelectorAll<HTMLButtonElement>(
      '.reservation__payment__link__popup__buttons button',
    ),
  ];
  const writeAmount = async (harness: RouterTestingHarness, amount: string) => {
    const field = linkPopup()!.querySelector<HTMLInputElement>('app-filled-number-field input')!;
    field.value = amount;
    field.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };

  it('should send the payment link until the end of tomorrow, for at most what is left to pay, with WhatsApp off', async () => {
    const { harness, chooseAction, createPaymentLink } = await setup({
      answer: of({ ...BOOKING, amounts: { ...BOOKING.amounts!, paid: 100, balanceDue: 50 } }),
    });

    await chooseAction(SEND_PAYMENT);
    expect(linkButtons().map(({ disabled }) => disabled)).toEqual([true, true]);
    await writeAmount(harness, '50.01');
    expect(linkButtons()[0].disabled).toBe(true);
    await writeAmount(harness, '50');
    expect(linkButtons().map(({ disabled }) => disabled)).toEqual([false, true]);
    linkPopup()!.querySelector<HTMLButtonElement>('app-toggle button')!.click();
    linkButtons()[0].click();
    await harness.fixture.whenStable();

    expect(createPaymentLink).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION, {
      amount: 50,
      expiresAt: new Date(2026, 6, 16, 23, 59).toISOString(),
      cancelReservationOnExpiry: true,
      sendEmail: true,
      atBookingCreation: false,
    });
    expect(linkPopup()).toBeNull();
    expect(document.querySelector('.centered__message__popup')).not.toBeNull();
  });

  const NEW_BOOKING = { id: NEW_RESERVATION, source: ID_RESERVATION, answer: of(BOOKING) };
  const saveWithLink = async (page: Awaited<ReturnType<typeof setup>>) => {
    await fillNewBooking(page);
    page.saveButtons()[3].click();
    await page.harness.fixture.whenStable();
  };

  it('should create a booking and send its payment link in one go, then leave', async () => {
    const page = await setup(NEW_BOOKING);
    const { harness, createReservation, createPaymentLink } = page;
    await saveWithLink(page);
    expect(createReservation).toHaveBeenCalledOnce();
    expect(linkPopup()!.textContent).toContain('saved.created');

    await writeAmount(harness, '50');
    linkButtons()[0].click();
    await harness.fixture.whenStable();
    expect(createPaymentLink).toHaveBeenCalledExactlyOnceWith(
      'r9',
      expect.objectContaining({ amount: 50, atBookingCreation: true }),
    );
    expect(TestBed.inject(Location).path()).toBe(`${RESERVATIONS_URL}/r9`);
    document.querySelector<HTMLButtonElement>('.centered__message__popup button')!.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe(RESERVATIONS_URL);
  });

  it('should stay on the booking created when its payment link is not sent', async () => {
    const page = await setup(NEW_BOOKING);
    await saveWithLink(page);
    document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
    await page.harness.fixture.whenStable();
    expect(linkPopup()).toBeNull();
    expect(page.createPaymentLink).not.toHaveBeenCalled();
    expect(TestBed.inject(Location).path()).toBe(`${RESERVATIONS_URL}/r9`);
  });

  it('should ask no payment link for a new booking that costs nothing', async () => {
    const amounts = { ...BOOKING.amounts!, total: 0, balanceDue: 0 };
    const page = await setup({
      ...NEW_BOOKING,
      createAnswers: [of({ ...CREATED_BOOKING, amounts })],
    });
    await saveWithLink(page);
    expect(linkPopup()).toBeNull();
    expect(document.querySelector('.message__popup')!.textContent).toContain('nothing_due');
  });

  it('should create a booking without a payment link when the customer has no email', async () => {
    const customer = { ...BOOKING.customer!, email: null };
    const page = await setup({ ...NEW_BOOKING, answer: of({ ...BOOKING, customer }) });
    await fillNewBooking(page);
    expect([...page.saveButtons()].map(({ disabled }) => disabled)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(page.element.textContent).toContain('link_needs_email');
  });

  it('should keep the payment link open when its email did not leave, to send it again', async () => {
    const { harness, chooseAction, createPaymentLink } = await setup({
      answer: of(BOOKING),
      linkAnswer: of(false),
    });

    await chooseAction(SEND_PAYMENT);
    await writeAmount(harness, '20');
    linkButtons()[0].click();
    await harness.fixture.whenStable();
    expect(linkPopup()!.querySelectorAll('.reservation__payment__link__popup__error').length).toBe(
      1,
    );
    linkButtons()[0].click();
    await harness.fixture.whenStable();
    expect(createPaymentLink).toHaveBeenCalledTimes(2);
  });

  it('should read the booking again when less is left to pay than the payment link asks', async () => {
    const { harness, chooseAction, reservation } = await setup({
      answer: of(BOOKING),
      linkAnswer: refusal(422, ApiErrorCode.PaymentLinkOverBalance),
    });

    await chooseAction(SEND_PAYMENT);
    await writeAmount(harness, '150');
    linkButtons()[0].click();
    await harness.fixture.whenStable();
    expect(linkPopup()!.querySelector('.reservation__payment__link__popup__error')).not.toBeNull();
    expect(reservation).toHaveBeenCalledTimes(2);
  });

  it('should not send the payment link of a booking without an email', async () => {
    const { harness, chooseAction } = await setup({
      answer: of({ ...BOOKING, customer: { ...BOOKING.customer!, email: null } }),
    });

    await chooseAction(SEND_PAYMENT);
    await writeAmount(harness, '50');
    expect(linkButtons()[0].disabled).toBe(true);
    expect(linkPopup()!.querySelector('.reservation__payment__link__popup__note')).not.toBeNull();
  });

  it.each([
    {
      reason: 'with nothing left to pay',
      booking: { ...BOOKING, amounts: { ...BOOKING.amounts!, balanceDue: 0 } },
      denied: [],
    },
    {
      reason: 'when it is cancelled',
      booking: { ...BOOKING, status: ReservationStatus.Cancelled },
      denied: [],
    },
    { reason: 'without its permission', booking: BOOKING, denied: [Permission.PaymentsLinks] },
  ])('should keep Invia pagamento off $reason', async ({ booking, denied }) => {
    const { chooseAction } = await setup({ answer: of(booking), denied });

    expect((await chooseAction(null))[SEND_PAYMENT]).toBe(true);
  });

  it('should show from Stampa the summary of the booking in a new tab, asking first with changes not saved, and close the tab when it fails', async () => {
    const show = vi.spyOn(FileDownloadBehaviour.prototype, 'show').mockReturnValue();
    const tab = { close: vi.fn() } as unknown as Window;
    vi.spyOn(FileDownloadBehaviour.prototype, 'openTab').mockReturnValue(tab);
    const { harness, element, chooseAction, reservationPdf } = await setup({ answer: of(BOOKING) });

    await chooseAction(PRINT);
    expect(reservationPdf).toHaveBeenCalledExactlyOnceWith(ID_RESERVATION);
    expect(show).toHaveBeenCalledExactlyOnceWith(expect.any(HttpResponse), tab);

    const note = element.querySelector('textarea')!;
    note.value = 'Seconda fila';
    note.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    await chooseAction(PRINT);
    expect(reservationPdf).toHaveBeenCalledOnce();
    // A 404 that does not say the booking is gone, e.g. a route not there yet: the changes stay.
    reservationPdf.mockReturnValue(refusal(404, ApiErrorCode.ServerUnexpected));
    [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup button')].at(-1)!.click();
    await harness.fixture.whenStable();
    expect(reservationPdf).toHaveBeenCalledTimes(2);
    expect(tab.close).toHaveBeenCalledOnce();
    expect(document.querySelector('.alert__popup')).not.toBeNull();
    expect(note.value).toBe('Seconda fila');
  });

  it('should open the summary in WhatsApp, and read the property again with Riprova', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { harness, chooseAction, bathhouseConfigurationGeneral } = await setup({
      answer: of(BOOKING),
    });
    bathhouseConfigurationGeneral.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    await chooseAction(SEND_SUMMARY);
    expect(document.querySelector('.reservation__send__summary__popup')).toBeNull();
    [...document.querySelectorAll<HTMLButtonElement>('.table__error__popup button')]
      .at(-1)!
      .click();
    await harness.fixture.whenStable();
    const [, , whatsapp] = document.querySelectorAll<HTMLButtonElement>(
      '.reservation__send__summary__popup__buttons button',
    );
    whatsapp.click();
    expect(open).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^https:\/\/wa\.me\/393401112223\?text=.*Bagno%20Riva/),
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('should choose the first template of the property, and read them again after an error when the dropdown is opened', async () => {
    const { harness, chooseAction, summaryTemplateCombobox } = await setup({ answer: of(BOOKING) });
    const select = () =>
      document.querySelector<HTMLElement>('.reservation__send__summary__popup app-filled-select')!;
    summaryTemplateCombobox.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));

    await chooseAction(SEND_SUMMARY);
    expect(select().querySelector('.filled__select__error')).not.toBeNull();
    select().querySelector<HTMLElement>('mat-select')!.click();
    await harness.fixture.whenStable();
    expect(select().querySelector('.filled__select__error')).toBeNull();
    expect(select().querySelector('.mat-mdc-select-value')!.textContent!.trim()).toBe('Preventivo');
    expect(summaryTemplateCombobox).toHaveBeenCalledTimes(2);
  });

  const printPopup = () => document.querySelector<HTMLElement>('.reservation__print__popup');
  const printButtons = (element: HTMLElement) =>
    element.querySelectorAll<HTMLButtonElement>(
      '.reservation__payments__actions:last-of-type button',
    );
  const sheetButtons = () =>
    [
      ...printPopup()!.querySelectorAll<HTMLButtonElement>(
        '.reservation__print__popup__buttons button',
      ),
    ].map(({ disabled }) => disabled);

  it('should print the bill with the data of the property, read once, and show the receipt without printing it', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { harness, element, bathhouseConfigurationGeneral } = await setup({
      answer: of(BOOKING),
    });

    printButtons(element)[0].click();
    await harness.fixture.whenStable();
    expect(printPopup()!.textContent).toContain('Bagno Riva');
    expect(sheetButtons()).toEqual([false, true, true]);
    printPopup()!
      .querySelector<HTMLButtonElement>('.reservation__print__popup__buttons button')!
      .click();
    expect(print).toHaveBeenCalledOnce();

    document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
    await harness.fixture.whenStable();
    printButtons(element)[1].click();
    await harness.fixture.whenStable();
    expect(sheetButtons()).toEqual([true, true, true]);
    expect(bathhouseConfigurationGeneral).toHaveBeenCalledOnce();
  });

  it('should say why the data of the property could not be read and read them again with Riprova', async () => {
    const { harness, element, bathhouseConfigurationGeneral } = await setup({
      answer: of(BOOKING),
      bathhouseAnswer: refusal(500, ApiErrorCode.ServerUnexpected),
    });

    printButtons(element)[0].click();
    await harness.fixture.whenStable();
    expect(printPopup()).toBeNull();
    bathhouseConfigurationGeneral.mockReturnValue(of(new BathhouseSelectedGeneralInformation()));
    [...document.querySelectorAll<HTMLButtonElement>('.table__error__popup button')]
      .at(-1)!
      .click();
    await harness.fixture.whenStable();
    expect(printPopup()).not.toBeNull();
  });

  it.each([
    { reason: 'without the amounts', booking: { ...BOOKING, amounts: null } },
    {
      reason: 'when it is cancelled',
      booking: { ...BOOKING, status: ReservationStatus.Cancelled },
    },
  ])('should not print a booking $reason', async ({ booking }) => {
    const { element } = await setup({ answer: of(booking) });

    expect([...printButtons(element)].map(({ disabled }) => disabled)).toEqual([true, true]);
  });

  it('should keep check-in and check-out off without their permission', async () => {
    const { chooseAction, checkIn } = await setup({
      answer: of(BOOKING),
      denied: [Permission.BookingsCheckIn],
    });

    expect(await chooseAction(0)).toEqual([true, true, true, ...OTHER_ACTIONS_ON.slice(1)]);
    expect(checkIn).not.toHaveBeenCalled();
  });

  it.each([
    [412, ApiErrorCode.BookingVersionConflict],
    [409, ApiErrorCode.ResourceVersionConflict],
  ])(
    'should read the booking again when someone else changed it in the meantime (%s %s)',
    async (status, code) => {
      const { harness, saveButtons, reservation } = await setup({
        answer: of(BOOKING),
        saveAnswer: refusal(status, code),
      });
      saveButtons()[1].click();
      await harness.fixture.whenStable();

      expect(reservation).toHaveBeenCalledTimes(2);
    },
  );

  it('should add from Servizi bar a line for each variant chosen in the same quantity, price them and save them with the services of the booking at what they cost', async () => {
    const [line] = BOOKING.lines;
    const { harness, element, quote, saveButtons, saveReservation, reservationBarServiceList } =
      await setup({ answer: of({ ...BOOKING_WITH_COFFEE, lines: [{ ...line, amount: 150 }] }) });
    quote.mockImplementation(({ services }) => {
      const lines = [
        { ...new QuoteLine(), kind: QuoteLineKind.Package, spotId: 's1', amount: 150 },
        ...services.map(({ quantity }) => ({
          ...new QuoteLine(),
          kind: QuoteLineKind.Service,
          amount: 2 * quantity!,
        })),
      ];
      const subtotal = lines.reduce((sum, { amount }) => sum + amount, 0);
      return of({ lines, subtotal, discountAmount: null });
    });

    await changeAndWait(harness, async () => {
      serviceKindButtons(element)[0].click();
      await harness.fixture.whenStable();
      serviceAddButtons(element)[0].click();
      await harness.fixture.whenStable();
      serviceAddButtons(element)[1].click();
      await harness.fixture.whenStable();
      const popup = document.querySelector('.reservation__variants__popup')!;
      const choices = popup.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
      const confirm = popup.querySelector<HTMLButtonElement>(
        '.reservation__variants__popup__confirm button',
      )!;
      expect(confirm.disabled).toBe(true);
      // "Nessuna variante" goes away with the first variant.
      choices[2].click();
      await harness.fixture.whenStable();
      choices[0].click();
      choices[1].click();
      popup.querySelectorAll<HTMLButtonElement>('app-quantity-stepper button')[1].click();
      await harness.fixture.whenStable();
      confirm.click();
      await harness.fixture.whenStable();
    });

    // Today, one of the days of the booking.
    expect(reservationBarServiceList).toHaveBeenCalledExactlyOnceWith(STAY[1]);
    expect(quote).toHaveBeenCalledOnce();
    // 150 + 1,10 of the coffee as read + 2 + 4 + 4.
    expect(summaryAmounts(element)).toEqual([
      '150,00 €',
      '1,10 €',
      '2,00 €',
      '4,00 €',
      '4,00 €',
      '161,10 €',
      '—',
      '161,10 €',
    ]);

    quantityButtons(element, 1)[0].click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    const added = { timeSlotId: null, startTime: null, manualPrice: null, spotId: null };
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        from: FROM,
        to: TO,
        services: [
          {
            ...added,
            serviceId: 'b3',
            quantity: 1,
            variant: null,
            date: FROM,
            manualPrice: 1.1,
            lineId: 'e1',
          },
          ...['Crema', 'Integrale'].map((variant) => ({
            ...added,
            serviceId: 'b2',
            quantity: 2,
            variant,
            date: STAY[1],
            lineId: null,
          })),
        ],
      }),
      3,
    );
  });

  it('should add from Servizi a service, change its quantity in the summary and save it, reading the list once', async () => {
    const { harness, element, saveButtons, saveReservation, reservationStandardServiceList } =
      await setup({ answer: of(BOOKING) });
    const kindButton = serviceKindButtons(element)[1];
    for (let opening = 0; opening < 3; opening++) {
      kindButton.click();
      await harness.fixture.whenStable();
    }
    serviceAddButtons(element)[0].click();
    await harness.fixture.whenStable();
    quantityButtons(element, 0)[1].click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(reservationStandardServiceList).toHaveBeenCalledExactlyOnceWith(STAY[1]);
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        services: [
          {
            serviceId: 'n1',
            quantity: 2,
            variant: null,
            date: STAY[1],
            timeSlotId: null,
            startTime: null,
            manualPrice: null,
            spotId: null,
            lineId: null,
          },
        ],
      }),
      3,
    );
  });

  it('should add from Servizi orari a line for each time chosen, once for the same time, and save them with their duration', async () => {
    const { harness, element, saveButtons, saveReservation, reservationHourlyServiceList } =
      await setup({ answer: of(BOOKING) });
    const times = () =>
      hourlyPopup().querySelectorAll<HTMLButtonElement>(
        '.reservation__hourly__popup__times button',
      );
    await openHourlyPopup(harness, element);
    await chooseDuration(harness);
    expect(hourlyConfirm().disabled).toBe(true);
    times()[1].click();
    times()[0].click();
    hourlyPopup().querySelectorAll<HTMLButtonElement>('app-quantity-stepper button')[1].click();
    await harness.fixture.whenStable();
    hourlyConfirm().click();
    await harness.fixture.whenStable();

    await openHourlyPopup(harness, element);
    await chooseDuration(harness);
    times()[0].click();
    await harness.fixture.whenStable();
    hourlyConfirm().click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    // The popup has the hours of the list: it does not read them again.
    expect(reservationHourlyServiceList).toHaveBeenCalledExactlyOnceWith(STAY[1]);
    const added = {
      serviceId: 'h1',
      variant: null,
      date: STAY[1],
      timeSlotId: 't1',
      manualPrice: null,
      spotId: null,
      lineId: null,
    };
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        services: [
          { ...added, quantity: 3, startTime: '09:00' },
          { ...added, quantity: 2, startTime: '10:00' },
        ],
      }),
      3,
    );
  });

  it('should add an hourly service on another day with the hours of that day, at any time from the first to the last', async () => {
    const { harness, element, saveButtons, saveReservation, reservationHourlyServiceList } =
      await setup({ answer: of(BOOKING) });
    await openHourlyPopup(harness, element);
    reservationHourlyServiceList.mockReturnValueOnce(of([pedalBoatOf({ idTimeSlot: 't2' })]));
    await chooseHourlyDay(harness, 16);
    expect(reservationHourlyServiceList).toHaveBeenLastCalledWith(STAY[2]);

    await chooseDuration(harness);
    const write = async (time: string) => {
      const input = hourlyPopup().querySelector<HTMLInputElement>('app-filled-time-field input')!;
      input.value = time;
      input.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };
    const canConfirm = [];
    for (const time of ['08:30', '11:30', '11:00']) {
      await write(time);
      canConfirm.push(!hourlyConfirm().disabled);
    }
    expect(canConfirm).toEqual([false, false, true]);
    hourlyConfirm().click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        services: [
          expect.objectContaining({ date: STAY[2], timeSlotId: 't2', startTime: '11:00' }),
        ],
      }),
      3,
    );
  });

  it('should say when the hours of another day cannot be read, read them again, and say when there are none', async () => {
    const { harness, element, reservationHourlyServiceList } = await setup({
      answer: of(BOOKING),
    });
    const list = () => hourlyPopup().querySelector('app-reservation-service-list')!;
    await openHourlyPopup(harness, element);
    reservationHourlyServiceList.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    await chooseHourlyDay(harness, 16);
    expect(list().textContent).toContain('error.');

    reservationHourlyServiceList.mockReturnValueOnce(
      of([{ ...pedalBoatOf({}), availabilities: [] }]),
    );
    list().querySelector('button')!.click();
    await harness.fixture.whenStable();
    expect(list().textContent).toContain('not_bookable');
    expect(hourlyConfirm().disabled).toBe(true);
  });

  it('should save past the limits of the services only once confirmed', async () => {
    const violations = [
      { serviceId: 'b3', name: 'Caffè', date: '2026-07-14', rule: 'max_items', limit: 1 },
    ];
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of(BOOKING_WITH_COFFEE),
    });
    saveReservation.mockReturnValueOnce(
      refusal(409, ApiErrorCode.BookingServiceCapacityExceeded, { violations }),
    );
    quantityButtons(element, 0)[1].click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(document.querySelector('.reservation__limits__popup__list')?.textContent).toContain(
      'Caffè',
    );
    expect(saveReservation).toHaveBeenCalledOnce();
    await answerMove(harness, true);

    expect(saveReservation).toHaveBeenLastCalledWith(
      ID_RESERVATION,
      expect.objectContaining({ confirmCapacity: true }),
      3,
    );
    expect(harness.routeDebugElement!.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it.each([
    [ReservationServiceKind.Bar, null, 'services.outside_stay'],
    [ReservationServiceKind.Hourly, 't1', 'services.hourly_outside_stay'],
  ])(
    'should keep Salva off with a service (%s) changed on a day that is not of the booking, but not with one as read',
    async (kind, timeSlotId, errorKind) => {
      const [coffee] = BOOKING_WITH_COFFEE.services;
      const { harness, element, saveButtons } = await setup({
        answer: of({
          ...BOOKING_WITH_COFFEE,
          services: [{ ...coffee, kind, timeSlotId, date: '2026-07-25T00:00:00.000Z' }],
        }),
      });
      expect(saveButtons()[1].disabled).toBe(false);

      quantityButtons(element, 0)[1].click();
      await harness.fixture.whenStable();
      expect(saveButtons()[1].disabled).toBe(true);
      expect(element.querySelector('.reservation__summary__service')?.textContent).toContain(
        errorKind,
      );
    },
  );

  it('should send the services of a booking without spots also when they do not change, and never let the last one go', async () => {
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of({ ...BOOKING_WITH_COFFEE, lines: [] }),
    });
    expect(quantityButtons(element, 0)[0].disabled).toBe(true);

    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({ services: [expect.objectContaining({ lineId: 'e1' })] }),
      3,
    );
  });

  it('should pay with the card the service of a list, asking its variants or its times first, without adding it to the form', async () => {
    const { harness, element, payServicesWithCard } = await setup({ answer: of(BOOKING) });
    const click = async (button: HTMLElement | null | undefined) => {
      button!.click();
      await harness.fixture.whenStable();
    };
    const payButton = (index: number) =>
      element.querySelectorAll<HTMLButtonElement>(
        '.reservation__service__card__actions app-button:last-child button',
      )[index];
    const paymentPopup = '.reservation__card__payment__popup';
    const confirm = () =>
      click(
        document.querySelector<HTMLElement>(
          `${paymentPopup}__buttons app-button:last-child button`,
        ),
      );
    const amounts = () =>
      [...document.querySelectorAll(`${paymentPopup}__amount`)].map(({ textContent }) =>
        textContent.trim().replace(/\s/g, ' '),
      );

    await click(serviceKindButtons(element)[0]);
    await click(payButton(1));
    const variants = document.querySelector<HTMLElement>('.reservation__variants__popup')!;
    await click(variants.querySelectorAll<HTMLElement>('input[type="checkbox"]')[0]);
    await click(variants.querySelectorAll<HTMLElement>('input[type="checkbox"]')[1]);
    await click(
      variants.querySelector<HTMLElement>('.reservation__variants__popup__confirm button'),
    );
    // 1,40 of the croissant with the 0,20 of its cream, then without a surcharge.
    expect(amounts()).toEqual(['1,60 €', '1,40 €', '3,00 €', '20,00 €']);
    await confirm();

    await click(serviceKindButtons(element)[2]);
    await click(payButton(2));
    await chooseDuration(harness);
    await click(
      hourlyPopup().querySelector<HTMLElement>('.reservation__hourly__popup__times button'),
    );
    await click(hourlyConfirm());
    expect(amounts()).toEqual(['5,00 €', '20,00 €']);
    await confirm();

    const service = {
      quantity: 1,
      variant: null,
      date: STAY[1],
      timeSlotId: null,
      startTime: null,
    };
    expect(payServicesWithCard.mock.calls).toEqual([
      [
        ID_RESERVATION,
        {
          services: ['Crema', 'Integrale'].map((variant) => ({
            ...service,
            serviceId: 'b2',
            variant,
          })),
          confirmCapacity: false,
        },
      ],
      [
        ID_RESERVATION,
        {
          services: [{ ...service, serviceId: 'h1', timeSlotId: 't1', startTime: '09:00' }],
          confirmCapacity: false,
        },
      ],
    ]);
    expect(element.querySelector('app-quantity-stepper')).toBeNull();
  });

  it('should keep in the summary the services paid with the card, never sending them with Salva', async () => {
    const [coffee] = BOOKING_WITH_COFFEE.services;
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of({
        ...BOOKING_WITH_COFFEE,
        services: [
          coffee,
          { ...coffee, id: 'e2', name: 'Pizza', serviceId: null, amount: 3, isPaidWithCard: true },
        ],
      }),
    });
    const [, paid] = element.querySelectorAll('.reservation__summary__service');
    expect(paid.textContent).toContain('Pizza');
    expect(paid.textContent).toContain('paid_with_card');
    expect(paid.querySelector('app-quantity-stepper')).toBeNull();

    quantityButtons(element, 0)[1].click();
    await harness.fixture.whenStable();
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        services: [expect.objectContaining({ lineId: 'e1', quantity: 2 })],
      }),
      3,
    );
  });

  it('should leave as they are the services of a booking that may have one no longer in the settings', async () => {
    const [coffee] = BOOKING_WITH_COFFEE.services;
    const { harness, element } = await setup({
      answer: of({
        ...BOOKING_WITH_COFFEE,
        services: [
          coffee,
          { ...coffee, id: 'e2', serviceId: 'b9', kind: ReservationServiceKind.AutomaticPrice },
        ],
      }),
    });
    serviceKindButtons(element)[0].click();
    await harness.fixture.whenStable();

    expect(element.querySelector('app-quantity-stepper')).toBeNull();
    expect(serviceAddButtons(element).map(({ disabled }) => disabled)).toEqual([true, true]);
    expect(element.querySelector('.reservation__services__text')?.textContent).toContain('fixed');
  });

  it('should keep Salva off, and say it needs a spot, in a booking without spots whose services cannot be sent back, until one is added', async () => {
    const [coffee] = BOOKING_WITH_COFFEE.services;
    const { harness, element, saveButtons, saveReservation } = await setup({
      answer: of({
        ...BOOKING_WITH_COFFEE,
        lines: [],
        services: [{ ...coffee, serviceId: null }],
      }),
    });
    expect(element.textContent).toContain('invalidate.bookings.spots.missing');
    expect(saveButtons()[1].disabled).toBe(true);

    addSpotButton(element).click();
    await harness.fixture.whenStable();
    await chooseAddSpotDay(harness, 0, 19);
    await chooseAddSpotDay(harness, 1, 21);
    await chooseAddSpotOnMap(harness);
    addSpotConfirm().click();
    await harness.fixture.whenStable();
    expect(element.textContent).not.toContain('invalidate.bookings.spots.missing');

    await choosePackage({ harness, element }, 0);
    saveButtons()[1].click();
    await harness.fixture.whenStable();
    expect(saveReservation).toHaveBeenCalledExactlyOnceWith(
      ID_RESERVATION,
      expect.objectContaining({
        dayPart: DayPart.FullDay,
        spots: [expect.objectContaining({ spotId: 's2' })],
        services: null,
      }),
      3,
    );
  });

  it('should say why the services could not be read and read them again with Riprova', async () => {
    const { harness, element, reservationBarServiceList } = await setup({ answer: of(BOOKING) });
    reservationBarServiceList.mockReturnValueOnce(refusal(500, ApiErrorCode.ServerUnexpected));
    serviceKindButtons(element)[0].click();
    await harness.fixture.whenStable();
    expect(element.querySelector('.reservation__service__list__error')).not.toBeNull();

    element
      .querySelector<HTMLButtonElement>('app-reservation-service-list > app-button button')!
      .click();
    await harness.fixture.whenStable();
    expect(serviceAddButtons(element)).toHaveLength(2);
  });

  it('should say the error of a field without its own message and leave Salva on', async () => {
    const { harness, element, saveButtons } = await setup({
      answer: of(BOOKING),
      saveAnswer: throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              status: 400,
              code: ApiErrorCode.ValidationFailed,
              errors: [{ field: 'spots', code: ApiErrorCode.ValidationInvalid }],
            },
          }),
      ),
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation(
      'it',
      { error: { validation: { invalid: 'Valore non valido' } } },
      true,
    );
    translate.use('it');
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    expect(element.querySelector('.reservation__detail__error')?.textContent?.trim()).toBe(
      'Valore non valido',
    );
    expect(saveButtons()[1].disabled).toBe(false);
  });

  it('should say which spots are taken and on which days', async () => {
    const conflicts = [
      { spotId: 'a1', label: 'A1', day: '2026-12-29' },
      { spotId: 'a1', label: 'A1', day: '2026-12-28' },
      { spotId: 'a1', label: 'A1', day: '2026-12-28' },
      { spotId: 'a1', label: 'A1', day: '2027-01-02' },
      { spotId: 'b1', label: 'B1', day: '2027-01-05' },
    ];
    const { harness, element, saveButtons } = await setup({
      answer: of(BOOKING),
      saveAnswer: throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { status: 409, code: ApiErrorCode.BookingSpotUnavailable, args: { conflicts } },
          }),
      ),
    });
    saveButtons()[1].click();
    await harness.fixture.whenStable();

    const text = element
      .querySelector('.reservation__detail__error')
      ?.textContent?.replace(/\s+/g, ' ');
    expect(text).toContain('A1: 28/12/2026 – 29/12/2026, 02/01/2027');
    expect(text).toContain('B1: 05/01/2027');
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
