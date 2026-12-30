import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { Router } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../behaviours/auth/me.behaviour';
import { DATE_FORMATS, DateLanguageBehaviour } from '../../behaviours/i18n/date-language.behaviour';
import { ManagementFiltersBehaviour } from '../../behaviours/management/management-filters.behaviour';
import { Me } from '../../entities/account/me';
import { MapDay } from '../../entities/beachmap/map-day';
import { MapOccupant } from '../../entities/beachmap/map-occupant';
import { MapReleased } from '../../entities/beachmap/map-released';
import { ReservationDetailOrigin } from '../../entities/enums/reservation-detail-origin';
import {
  NEW_RESERVATION,
  RESERVATION_ORIGIN_STATE,
  RESERVATION_SPOT_STATE,
  reservationDetailUrl,
} from '../bookings/bookings-pages';
import { Permission } from '../../entities/auth/permission';
import { Sector } from '../../entities/settings/rows-and-sectors/sector';
import { MapReservation } from '../../entities/beachmap/map-reservation';
import { ReservationLine } from '../../entities/beachmap/reservation-line';
import { BookingChannel } from '../../entities/enums/booking-channel';
import { BookingDayType } from '../../entities/enums/booking-day-type';
import { DayPart } from '../../entities/enums/day-part';
import { MapOccupantKind } from '../../entities/enums/map-occupant-kind';
import { PaymentStatus } from '../../entities/enums/payment-status';
import { ReleaseKind } from '../../entities/enums/release-kind';
import { ResaleOfferState } from '../../entities/enums/resale-offer-state';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../entities/configuration/beach-element-spot-type';
import { MapBeachElement } from '../../entities/configuration/map-beach-element';
import { MapSpot } from '../../entities/configuration/map-spot';
import { MapBeachElementCode } from '../../entities/enums/map-beach-element-code';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { MapLayout } from '../../entities/settings/map-configuration/map-layout';
import { MapIcon } from '../../entities/settings/map-configuration/map-settings';
import { Reservation } from '../../entities/bookings/reservation';
import { BookingMapService } from '../../services/api/booking/booking-map.service';
import { ReservationsService } from '../../services/api/booking/reservations.service';
import { MapService } from '../../services/api/catalog/map.service';
import { Beachmap } from './beachmap';
import { NO_VALUE } from '../../components/shared/ui/texts/no-value';

const LAYOUT: MapLayout = {
  ...new MapLayout(),
  settings: { ...new MapLayout().settings, rows: 2, columns: 3 },
  spots: [
    { ...new MapSpot(), id: 's1', row: 1, column: 2, spotType: 'umbrella', label: 'A1' },
    {
      ...new MapSpot(),
      id: 's2',
      row: 2,
      column: 1,
      spotType: BEACH_ELEMENT_SPOT_TYPE,
      beachElementId: 'b1',
    },
  ],
  beachElements: [{ ...new MapBeachElement(), id: 'b1', code: MapBeachElementCode.Walkway1 }],
};
const DAY: MapDay = { ...new MapDay(), occupants: [{ ...new MapOccupant(), spotId: 's1' }] };

function setUp(
  layout: MapLayout,
  day: MapDay,
  period = signal(BookingDayType.FullDay),
  me = signal<Me | null | undefined>(undefined),
) {
  TestBed.configureTestingModule({
    providers: [
      provideTranslateService(),
      provideNativeDateAdapter(DATE_FORMATS),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: MapService, useValue: { layout: vi.fn(() => of(layout)) } },
      { provide: BookingMapService, useValue: { day: vi.fn(() => of(day)) } },
      {
        provide: ReservationsService,
        useValue: { reportEntrance: vi.fn(() => of(new Reservation())) },
      },
      { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      { provide: DateLanguageBehaviour, useValue: { locale: signal('it-IT') } },
      {
        provide: ManagementFiltersBehaviour,
        useValue: { period, day: signal(new Date()), mapReload: signal(0) },
      },
      { provide: MeBehaviour, useValue: { me } },
    ],
  });
  return TestBed.createComponent(Beachmap);
}

describe('Beachmap', () => {
  it('should show the map of Configurazione with the bookings of today, only the spots answering the mouse, with the read error and Riprova reading again only what failed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 18, 30));
    const status = 500;
    const answers = [
      throwError(
        () =>
          new HttpErrorResponse({ status, error: { status, code: ApiErrorCode.ServerUnexpected } }),
      ),
      of(LAYOUT),
    ];
    const layout = vi.fn(() => answers.shift()!);
    const day = vi.fn(() => of(DAY));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        provideNativeDateAdapter(DATE_FORMATS),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
        { provide: BookingMapService, useValue: { day } },
        { provide: ReservationsService, useValue: {} },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
        { provide: DateLanguageBehaviour, useValue: { locale: signal('it-IT') } },
        {
          provide: ManagementFiltersBehaviour,
          useValue: {
            period: signal(BookingDayType.FullDay),
            day: signal(new Date()),
            mapReload: signal(0),
          },
        },
        { provide: MeBehaviour, useValue: { me: signal(undefined) } },
      ],
    });
    const fixture = TestBed.createComponent(Beachmap);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const page = fixture.componentInstance;

    expect(page['readError']()?.status).toBe(status);
    expect(element.querySelector('.configuration__grid__frame')).toBeNull();

    page['readAgain']();
    await fixture.whenStable();

    expect(layout).toHaveBeenCalledTimes(2);
    expect(day).toHaveBeenCalledExactlyOnceWith('2027-07-15T00:00:00.000Z');
    expect(page['day']()).toEqual(DAY);
    expect(element.querySelectorAll('.configuration__grid__cell')).toHaveLength(6);
    expect(element.querySelector('.configuration__grid__spot__label')?.textContent).toBe('A1');
    expect(
      [...element.querySelectorAll<HTMLButtonElement>('.configuration__grid__cell button')].map(
        (button) => button.disabled,
      ),
    ).toEqual([true, false, true, true, true, true]);
  });

  it('should show the day bar as "Visualizza barra delle date" of the account says, also while the user is being read, keeping the eye and the tools', async () => {
    const me = signal<Me | null | undefined>(undefined);
    const fixture = setUp(LAYOUT, DAY, undefined, me);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const shown = () => [
      !!element.querySelector('app-day-bar'),
      element.querySelectorAll('.beachmap__days__row app-icon-button').length,
    ];
    expect(shown()).toEqual([true, 5]);

    me.set({ ...new Me(), dateBarShown: false });
    await fixture.whenStable();
    expect(shown()).toEqual([false, 5]);

    me.set({ ...new Me(), dateBarShown: true });
    await fixture.whenStable();
    expect(shown()).toEqual([true, 5]);
  });

  it('should open the map at its size, the farthest out, and draw it a quarter bigger at each Zoom avanti up to four times, Zoom indietro going back, also after another day', async () => {
    const fixture = setUp(LAYOUT, DAY);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const [zoomIn, zoomOut] = [
      ...element.querySelectorAll<HTMLButtonElement>('.beachmap__tools button'),
    ].slice(2);
    const zoom = () => [
      element.querySelector<HTMLElement>('.configuration__grid__frame')!.style.zoom,
      zoomIn.disabled,
      zoomOut.disabled,
    ];
    expect(zoom()).toEqual(['1', false, true]);

    for (const shown of ['1.25', '1.5', '1.75']) {
      zoomIn.click();
      await fixture.whenStable();
      expect(zoom()).toEqual([shown, false, false]);
    }
    zoomIn.click();
    await fixture.whenStable();
    expect(zoom()).toEqual(['2', true, false]);

    TestBed.inject(ManagementFiltersBehaviour).day.set(new Date(2026, 6, 1));
    await fixture.whenStable();
    expect(zoom()).toEqual(['2', true, false]);

    zoomOut.click();
    await fixture.whenStable();
    expect(zoom()).toEqual(['1.75', false, false]);
  });

  it('should read the bookings of the day chosen in the day bar, hiding the map when that read fails, with the month moving only within this year, "Non oggi" going back to today, the day kept when coming back to the page and followed, with its month, when it changes elsewhere ("Non oggi" of the header)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 10, 0));
    const fixture = setUp(LAYOUT, DAY);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const { layout } = TestBed.inject(MapService);
    const { day } = TestBed.inject(BookingMapService);
    const days = () => element.querySelectorAll<HTMLButtonElement>('.day__bar__day');
    const [previous, next] = element.querySelectorAll<HTMLButtonElement>('.day__bar__arrow');
    const move = async (arrow: HTMLButtonElement, times: number) => {
      for (let time = 0; time < times; time++) {
        arrow.click();
        await fixture.whenStable();
      }
    };

    expect(days()).toHaveLength(31);
    expect(element.querySelector('.day__bar__day__chosen')?.textContent).toContain('15');
    expect(day).toHaveBeenCalledExactlyOnceWith('2027-07-15T00:00:00.000Z');

    days()[19].click();
    await fixture.whenStable();

    expect(day).toHaveBeenLastCalledWith('2027-07-20T00:00:00.000Z');
    expect(element.querySelector('.day__bar__day__chosen')?.textContent).toContain('20');
    expect(layout).toHaveBeenCalledTimes(1);

    const status = 500;
    vi.mocked(day).mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({ status, error: { status, code: ApiErrorCode.ServerUnexpected } }),
      ),
    );
    days()[20].click();
    await fixture.whenStable();

    expect(day).toHaveBeenLastCalledWith('2027-07-21T00:00:00.000Z');
    expect(element.querySelector('.configuration__grid__frame')).toBeNull();

    await move(next, 5);
    expect([days().length, next.disabled, previous.disabled]).toEqual([31, true, false]);
    expect(element.querySelector('.day__bar__day__chosen')).toBeNull();

    await move(previous, 11);
    expect([days().length, next.disabled, previous.disabled]).toEqual([31, false, true]);
    await move(next, 1);
    expect(days()).toHaveLength(28);
    expect(day).toHaveBeenCalledTimes(3);

    const today = element.querySelector<HTMLButtonElement>('.day__bar__today')!;
    const todayState = () => [today.disabled, today.classList.contains('day__bar__today__away')];
    expect(todayState()).toEqual([false, true]);
    today.click();
    await fixture.whenStable();

    expect(day).toHaveBeenLastCalledWith('2027-07-15T00:00:00.000Z');
    expect(days()).toHaveLength(31);
    expect(element.querySelector('.day__bar__day__chosen')?.textContent).toContain('15');
    expect(todayState()).toEqual([true, false]);

    days()[19].click();
    await fixture.whenStable();
    fixture.destroy();
    const again = TestBed.createComponent(Beachmap);
    await again.whenStable();

    expect(day).toHaveBeenCalledTimes(6);
    expect(day).toHaveBeenLastCalledWith('2027-07-20T00:00:00.000Z');
    expect(again.nativeElement.querySelector('.day__bar__day__chosen')?.textContent).toContain(
      '20',
    );

    again.nativeElement.querySelector('.day__bar__arrow').click(); // June
    await again.whenStable();
    TestBed.inject(ManagementFiltersBehaviour).day.set(new Date(2027, 6, 15));
    await again.whenStable();

    expect(day).toHaveBeenLastCalledWith('2027-07-15T00:00:00.000Z');
    expect(again.nativeElement.querySelector('.day__bar__day__chosen')?.textContent).toContain(
      '15',
    );
  });

  it('should write under each free spot, in a box with its name, the next day a booking takes it, with the year only when it is not the year of the day shown, and nothing once the account hides those days', async () => {
    const me = signal<Me | null | undefined>(undefined);
    const layout: MapLayout = {
      ...LAYOUT,
      spots: [
        ...LAYOUT.spots,
        { ...new MapSpot(), id: 's3', row: 1, column: 3, spotType: 'umbrella', label: 'A2' },
        { ...new MapSpot(), id: 's4', row: 2, column: 2, spotType: 'umbrella', label: 'A3' },
      ],
    };
    const fixture = setUp(
      layout,
      {
        ...DAY,
        date: '2026-12-17T00:00:00.000Z',
        freeSpots: [
          { spotId: 's1', nextOccupiedDate: '2026-12-20T00:00:00.000Z' },
          { spotId: 's3', nextOccupiedDate: '2026-12-28T00:00:00.000Z' },
          { spotId: 's4', nextOccupiedDate: '2027-06-10T00:00:00.000Z' },
        ],
      },
      undefined,
      me,
    );
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const boxes = () =>
      [...element.querySelectorAll('.configuration__grid__spot__days')].map((box) =>
        [...box.children].map((text) => text.textContent?.trim()).join(' '),
      );
    expect(boxes()).toEqual(['A1 20/12', 'A2 28/12', 'A3 10/06/27']);

    me.set({ ...new Me(), futureOccupationDateHidden: true });
    await fixture.whenStable();
    expect(boxes()).toEqual([]);
    expect(element.querySelectorAll('.configuration__grid__spot__label').length).toBe(3);

    me.set({ ...new Me(), futureOccupationDateHidden: false });
    await fixture.whenStable();
    expect(boxes()).toEqual(['A1 20/12', 'A2 28/12', 'A3 10/06/27']);
  });

  it('should read the map again, configuration and day, when the management asks it', async () => {
    const fixture = setUp(LAYOUT, DAY);
    await fixture.whenStable();
    const calls = () => [
      vi.mocked(TestBed.inject(MapService).layout).mock.calls.length,
      vi.mocked(TestBed.inject(BookingMapService).day).mock.calls.length,
    ];
    expect(calls()).toEqual([1, 1]);

    TestBed.inject(ManagementFiltersBehaviour).mapReload.update((reload) => reload + 1);
    await fixture.whenStable();
    expect(calls()).toEqual([2, 2]);
  });

  it('should open on a click the menu of the spot: on a booked one, with the panel of its booking, the actions of a booking, closed first by Esc; on a free one its actions, closing the panel', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 10, 0));
    // jsdom has no matchMedia: a computer screen.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const layout: MapLayout = {
      ...new MapLayout(),
      settings: { ...new MapLayout().settings, rows: 1, columns: 2 },
      spots: ['A1', 'A2'].map((label, index) => ({
        ...new MapSpot(),
        id: label,
        row: 1,
        column: index + 1,
        spotType: 'umbrella',
        label,
      })),
    };
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 'A2',
          dayPart: DayPart.FullDay,
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l1',
        },
      ],
      reservations: [
        {
          ...new MapReservation(),
          id: 'r1',
          lines: [{ ...new ReservationLine(), id: 'l1', spotLabel: 'A2' }],
        },
      ],
    };
    const fixture = setUp(layout, day);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        beachmap: {
          spot_menu: {
            new_booking: 'Nuova prenotazione',
            book_now: 'Prenota subito',
            hold: 'Riserva',
            history: 'Storico',
            miniplanner: 'Miniplanner',
          },
          booked_spot_menu: {
            open_booking: 'Apri prenotazione',
            add_scheduled_absence: 'Aggiungi assenza programmata',
            miniplanner: 'Miniplanner',
            history: 'Storico',
          },
        },
      },
    });
    translate.use('it');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const menus = element.querySelectorAll('app-action-menu');
    const items = () =>
      [...document.querySelectorAll('.action__menu__panel [mat-menu-item]')].map((item) =>
        item.textContent?.trim(),
      );
    const escape = async () => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
      );
      await fixture.whenStable();
    };

    expect(menus).toHaveLength(2);
    expect(menus[0].textContent?.trim()).toBe('A1');

    menus[1].querySelector('button')?.click();
    await fixture.whenStable();

    expect(items()).toEqual([
      'Apri prenotazione',
      'Aggiungi assenza programmata',
      'Miniplanner',
      'Storico',
    ]);

    await escape();

    expect([items(), !!document.querySelector('.booking__panel')]).toEqual([[], true]);

    menus[0].querySelector('button')?.click();
    await fixture.whenStable();

    expect(document.querySelector('.booking__panel')).toBeNull();
    expect(items()).toEqual([
      'Nuova prenotazione',
      'Prenota subito',
      'Riserva',
      'Storico',
      'Miniplanner',
    ]);
  });

  it('should open, where the booking panel is a popup, only the menu of a booked spot, whose first item opens the panel', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 's1',
          dayPart: DayPart.FullDay,
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l1',
        },
      ],
      reservations: [
        {
          ...new MapReservation(),
          id: 'r1',
          lines: [{ ...new ReservationLine(), id: 'l1', spotLabel: 'A1' }],
        },
      ],
    };
    const fixture = setUp(LAYOUT, day);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        beachmap: {
          booked_spot_menu: {
            short_info: 'Info brevi prenotazione',
            open_booking: 'Apri prenotazione',
            add_scheduled_absence: 'Aggiungi assenza programmata',
            miniplanner: 'Miniplanner',
            history: 'Storico',
          },
        },
      },
    });
    translate.use('it');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const items = () => [
      ...document.querySelectorAll<HTMLElement>('.action__menu__panel [mat-menu-item]'),
    ];

    element.querySelector<HTMLElement>('app-action-menu button')?.click();
    await fixture.whenStable();

    expect(document.querySelector('.booking__panel')).toBeNull();
    expect(items().map((item) => item.textContent?.trim())).toEqual([
      'Info brevi prenotazione',
      'Apri prenotazione',
      'Aggiungi assenza programmata',
      'Miniplanner',
      'Storico',
    ]);

    items()[0].click();
    await fixture.whenStable();

    expect(document.querySelector('.booking__panel')).not.toBeNull();
  });

  it('should show on the spots booked in the part of the day chosen in the header their number, the letter of a half day, customer and dates, seasonal, of one day only (all its spots, or its spot without them) or neither, online or not, with a note or not, with an agreement or not and checked in or not, with the first day framed when it arrives that day and the last day when it leaves, red and blinking if not all paid, and the free icon on the others', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 10, 0));
    const settings = new MapLayout().settings;
    const layout: MapLayout = {
      ...new MapLayout(),
      settings: {
        ...settings,
        rows: 1,
        columns: 6,
        icons: {
          ...settings.icons,
          umbrella: { free: { ...new MapIcon(), name: 'Umbrella1' }, occupied: new MapIcon() },
        },
      },
      spots: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].map((label, index) => ({
        ...new MapSpot(),
        id: label,
        row: 1,
        column: index + 1,
        spotType: 'umbrella',
        label,
      })),
    };
    const booked = (
      spotId: string,
      dayPart: DayPart,
      kind: MapOccupantKind,
      customerName: string | null,
      from: string | null,
      to: string | null,
    ) => ({ ...new MapOccupant(), spotId, dayPart, kind, customerName, from, to });
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...booked(
            'A1',
            DayPart.FullDay,
            MapOccupantKind.Reservation,
            'Giulia Ferri',
            '2027-07-01T00:00:00.000Z',
            '2027-07-31T00:00:00.000Z',
          ),
          isSeasonal: true,
          channel: BookingChannel.Customer,
          hasNote: true,
          isCheckedIn: true,
          isLastDay: true,
          paymentStatus: PaymentStatus.Paid,
        },
        {
          ...booked(
            'A2',
            DayPart.Morning,
            MapOccupantKind.Reservation,
            'Marco Bassi',
            '2027-07-15T00:00:00.000Z',
            '2027-07-16T00:00:00.000Z',
          ),
          lineId: 'l2',
          channel: BookingChannel.Customer,
          isFirstDay: true,
        },
        {
          ...booked(
            'A3',
            DayPart.Afternoon,
            MapOccupantKind.Reservation,
            'Elena Russo',
            '2027-07-14T00:00:00.000Z',
            '2027-07-15T00:00:00.000Z',
          ),
          isSeasonal: true,
          channel: BookingChannel.Manager,
          isLastDay: true,
          paymentStatus: PaymentStatus.Partial,
        },
        booked('A4', DayPart.Morning, MapOccupantKind.Hold, null, null, null),
        {
          ...booked('A5', DayPart.FullDay, MapOccupantKind.Reservation, null, null, null),
          reservationId: 'r5',
          isFirstDay: true,
          isLastDay: true,
        },
        booked('A6', DayPart.Afternoon, MapOccupantKind.Reservation, 'Sara Conti', null, null),
        {
          ...booked('A6', DayPart.Morning, MapOccupantKind.Reservation, 'Luca Neri', null, null),
          reservationId: 'r6',
        },
      ],
      reservations: [
        {
          ...new MapReservation(),
          id: 'r2',
          lines: [{ ...new ReservationLine(), id: 'l2', agreementPartnerId: 'p1' }],
        },
        {
          ...new MapReservation(),
          id: 'r5',
          lines: ['2027-07-14T00:00:00.000Z', '2027-07-15T00:00:00.000Z'].map((day) => ({
            ...new ReservationLine(),
            from: day,
            to: day,
          })),
        },
        {
          ...new MapReservation(),
          id: 'r6',
          lines: [
            {
              ...new ReservationLine(),
              from: '2027-07-15T00:00:00.000Z',
              to: '2027-07-15T00:00:00.000Z',
            },
          ],
        },
      ],
    };
    const period = signal(BookingDayType.FullDay);
    const fixture = setUp(layout, day, period);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        beachmap: { day_part: { morning: 'M', afternoon: 'P' }, agreement: 'Hotel' },
      },
    });
    translate.use('it');
    const element: HTMLElement = fixture.nativeElement;
    const shown = async (dayType: BookingDayType) => {
      period.set(dayType);
      await fixture.whenStable();
      return {
        bookings: [...element.querySelectorAll('.booking__box')].map((booking) =>
          [
            '.booking__box__label',
            '.booking__box__day__part',
            '.booking__box__customer',
            '.booking__box__dates',
          ].map((line) => booking.querySelector(line)?.textContent ?? null),
        ),
        freeIcons: [...element.querySelectorAll('.configuration__grid__spot__icon')].map((icon) =>
          icon.getAttribute('src'),
        ),
      };
    };
    const free = '/assets/images/MapConfiguration_Umbrella1.svg';

    expect(await shown(BookingDayType.FullDay)).toEqual({
      bookings: [
        ['A1', null, 'Giulia Ferri', '01/07-31/07'],
        ['A2', 'M', 'Marco Bassi', '15/07 - 16/07'],
        ['A3', 'P', 'Elena Russo', '14/07-15/07'],
        ['A5', null, NO_VALUE, ''],
        ['A6', 'M', 'Luca Neri', ''],
      ],
      freeIcons: [free],
    });
    expect(
      [...element.querySelectorAll('.booking__box')].map((booking) => [
        booking.classList.contains('booking__box__daily'),
        booking.classList.contains('booking__box__seasonal'),
        booking.classList.contains('booking__box__online'),
        booking.querySelector('.booking__box__note') !== null,
        booking.querySelector('.booking__box__agreement')?.textContent ?? null,
        booking.querySelector('.booking__box__check__in') !== null,
        booking.querySelector('.booking__box__arrival')?.textContent ?? null,
        booking.querySelector('.booking__box__departure')?.textContent ?? null,
        booking.querySelector('.booking__box__departure__unpaid') !== null,
      ]),
    ).toEqual([
      [false, true, true, true, null, false, null, '31/07', false],
      [false, false, true, false, 'Hotel', true, '15/07', null, false],
      [false, true, false, false, null, false, null, '15/07', true],
      [false, false, false, false, null, true, null, null, false],
      [true, false, false, false, null, false, null, null, false],
    ]);
    expect(await shown(BookingDayType.Morning)).toEqual({
      bookings: [
        ['A1', null, 'Giulia Ferri', '01/07-31/07'],
        ['A2', 'M', 'Marco Bassi', '15/07 - 16/07'],
        ['A5', null, NO_VALUE, ''],
        ['A6', 'M', 'Luca Neri', ''],
      ],
      freeIcons: [free, free],
    });
    expect(await shown(BookingDayType.Afternoon)).toEqual({
      bookings: [
        ['A1', null, 'Giulia Ferri', '01/07-31/07'],
        ['A3', 'P', 'Elena Russo', '14/07-15/07'],
        ['A5', null, NO_VALUE, ''],
        ['A6', 'P', 'Sara Conti', ''],
      ],
      freeIcons: [free, free],
    });
  });

  it('should show, once the eye hides the bookings, the booked spots as their occupied icon (the free one without it) with the dot of the kind (one day only or seasonal), the orange one if online, the red dot without check-in, the letter of a half day (the afternoon apart) and the number red while not paid in full, a spot given up to Sharing for the part of the day shown as its free icon with only the yellow dot, and the boxes again at the next click', async () => {
    const settings = new MapLayout().settings;
    const icon = (name: string | null) => ({ ...new MapIcon(), name });
    const layout: MapLayout = {
      ...new MapLayout(),
      settings: {
        ...settings,
        rows: 1,
        columns: 6,
        icons: {
          umbrella: { free: icon('Umbrella1'), occupied: icon('MixedSpot1') },
          customArticles: [
            { variant: 1, icons: { free: icon('MixedSpot2'), occupied: icon('OccupiedSpot44') } },
            { variant: 2, icons: { free: icon('FreeSpot13'), occupied: icon(null) } },
          ],
        },
      },
      spots: [
        ['A1', 'umbrella'],
        ['A2', 'umbrella'],
        ['L1', 'custom_article1'],
        ['L2', 'custom_article2'],
        ['A3', 'umbrella'],
        ['A4', 'umbrella'],
      ].map(([label, spotType], index) => ({
        ...new MapSpot(),
        id: label,
        row: 1,
        column: index + 1,
        spotType,
        label,
      })),
    };
    const booked = (spotId: string, paymentStatus: PaymentStatus | null) => ({
      ...new MapOccupant(),
      spotId,
      kind: MapOccupantKind.Reservation,
      reservationId: `r-${spotId}`,
      dayPart: DayPart.FullDay,
      paymentStatus,
    });
    const released = (spotId: string, dayPart: DayPart, kind: ReleaseKind) => ({
      ...new MapReleased(),
      spotId,
      reservationId: `r-${spotId}`,
      dayPart,
      kind,
      state: ResaleOfferState.Available,
    });
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...booked('A1', PaymentStatus.Paid),
          isSeasonal: true,
          channel: BookingChannel.Customer,
          isCheckedIn: true,
        },
        {
          ...booked('A2', PaymentStatus.Unpaid),
          dayPart: DayPart.Morning,
          isFirstDay: true,
          isLastDay: true,
        },
        { ...booked('L1', PaymentStatus.Partial), channel: BookingChannel.Customer },
        { ...booked('L2', null), isSeasonal: true, dayPart: DayPart.Afternoon },
        booked('A4', PaymentStatus.Unpaid),
      ],
      released: [
        released('A2', DayPart.FullDay, ReleaseKind.Absence),
        released('L1', DayPart.Morning, ReleaseKind.Sharing),
        released('A4', DayPart.FullDay, ReleaseKind.Sharing),
      ],
    };
    const fixture = setUp(layout, day);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: { beachmap: { day_part: { morning: 'M', afternoon: 'P' } } },
    });
    translate.use('it');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const eye = element.querySelector<HTMLButtonElement>('.beachmap__eye button')!;
    const shown = () => ({
      boxes: element.querySelectorAll('.booking__box').length,
      bookedSpots: [...element.querySelectorAll('.booked__spot')].map((spot) => [
        spot.querySelector('.booked__spot__icon')!.getAttribute('src'),
        spot.querySelector('.booked__spot__kind')?.classList.contains('booked__spot__seasonal') ??
          null,
        spot.querySelector('.booked__spot__online') !== null,
        spot.querySelector('.booked__spot__check__in') !== null,
        spot.querySelector('.booked__spot__day__part')?.textContent ?? null,
        spot.querySelector('.booked__spot__afternoon') !== null,
        spot.nextElementSibling!.textContent,
        spot.nextElementSibling!.classList.contains('booked__spot__unpaid'),
        spot.querySelector('.booked__spot__shared') !== null,
      ]),
      freeIcons: [...element.querySelectorAll('.configuration__grid__spot__icon')].map((free) =>
        free.getAttribute('src'),
      ),
    });
    const path = (name: string) => `/assets/images/MapConfiguration_${name}.svg`;

    expect(shown()).toEqual({ boxes: 5, bookedSpots: [], freeIcons: [path('Umbrella1')] });

    eye.click();
    await fixture.whenStable();

    expect(shown()).toEqual({
      boxes: 0,
      bookedSpots: [
        [path('MixedSpot1'), true, true, false, null, false, 'A1', false, false],
        [path('MixedSpot1'), false, false, true, 'M', false, 'A2', true, false],
        [
          '/assets/images/MapConfiguration_OccupiedSpot44.png',
          null,
          true,
          false,
          null,
          false,
          'L1',
          true,
          false,
        ],
        [
          '/assets/images/MapConfiguration_FreeSpot13.png',
          true,
          false,
          false,
          'P',
          true,
          'L2',
          false,
          false,
        ],
        [path('Umbrella1'), null, false, false, null, false, 'A4', false, true],
      ],
      freeIcons: [path('Umbrella1')],
    });

    eye.click();
    await fixture.whenStable();

    expect(shown()).toEqual({ boxes: 5, bookedSpots: [], freeIcons: [path('Umbrella1')] });
  });

  it('should open only the menu of a booked spot whose booking the read of the day does not give', async () => {
    // jsdom has no matchMedia: a computer screen.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 's1',
          dayPart: DayPart.FullDay,
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l1',
        },
      ],
    };
    const fixture = setUp(LAYOUT, day);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    element.querySelector<HTMLElement>('app-action-menu button')?.click();
    await fixture.whenStable();

    expect(document.querySelectorAll('.action__menu__panel [mat-menu-item]')).toHaveLength(4);
    expect(document.querySelector('.booking__panel')).toBeNull();
  });

  it('should open from Nuova prenotazione of a free spot a new booking with that spot, in the day and part of the day shown, only for who can write bookings', async () => {
    const layout: MapLayout = {
      ...LAYOUT,
      spots: [{ ...LAYOUT.spots[0], sectorId: 'f1', isArea: false }],
      sectors: [{ ...new Sector(), id: 'f1', name: 'Fila 1' }],
    };
    const me = signal<Me | null | undefined>({ ...new Me(), permissions: [] });
    const fixture = setUp(layout, new MapDay(), signal(BookingDayType.Morning), me);
    TestBed.inject(ManagementFiltersBehaviour).day.set(new Date(2027, 7, 3));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('app-action-menu button').click();
    await fixture.whenStable();
    const newBooking = () =>
      document.querySelector<HTMLButtonElement>('.action__menu__panel [mat-menu-item]')!;
    expect(newBooking().disabled).toBe(true);

    me.set({ ...new Me(), permissions: [Permission.BookingsWrite] });
    await fixture.whenStable();
    newBooking().click();
    const day = '2027-08-03T00:00:00.000Z';
    expect(navigate).toHaveBeenCalledExactlyOnceWith(reservationDetailUrl(NEW_RESERVATION), {
      state: {
        [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Beachmap,
        [RESERVATION_SPOT_STATE]: {
          spotId: 's1',
          spotLabel: 'A1',
          spotType: 'umbrella',
          sectorId: 'f1',
          sectorName: 'Fila 1',
          isArea: false,
          seats: null,
          from: day,
          to: day,
          dayPart: DayPart.Morning,
        },
      },
    });
  });

  it('should open the page of the booking from Apri prenotazione of the panel and of the menu of the spot, telling it the map opened it', async () => {
    // jsdom has no matchMedia: a computer screen.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 's1',
          dayPart: DayPart.FullDay,
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l1',
        },
      ],
      reservations: [
        { ...new MapReservation(), id: 'r1', lines: [{ ...new ReservationLine(), id: 'l1' }] },
      ],
    };
    const fixture = setUp(LAYOUT, day);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    element.querySelector<HTMLButtonElement>('.configuration__grid__spot')!.click();
    await fixture.whenStable();
    [...document.querySelectorAll<HTMLButtonElement>('.booking__panel button')]
      .find((button) => button.textContent?.includes('booking_panel.open_booking'))!
      .click();
    element.querySelector<HTMLElement>('app-action-menu button')!.click();
    await fixture.whenStable();
    document.querySelector<HTMLElement>('.action__menu__panel [mat-menu-item]')!.click();

    const page = [
      reservationDetailUrl('r1'),
      { state: { [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Beachmap } },
    ];
    expect(navigate.mock.calls).toEqual([page, page]);
  });

  it('should report from Segnala ingresso of the panel the entrance of today on the spot clicked, once, saying why it failed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 10, 0));
    // jsdom has no matchMedia: a computer screen.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 's1',
          dayPart: DayPart.FullDay,
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l1',
        },
      ],
      reservations: [
        {
          ...new MapReservation(),
          id: 'r1',
          lines: [
            {
              ...new ReservationLine(),
              id: 'l1',
              from: '2027-07-14T00:00:00.000Z',
              to: '2027-07-16T00:00:00.000Z',
            },
          ],
        },
      ],
    };
    const fixture = setUp(LAYOUT, day);
    const reportEntrance = vi.mocked(TestBed.inject(ReservationsService).reportEntrance);
    reportEntrance.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500, error: { status: 500 } })),
    );
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const entrance = () =>
      [...document.querySelectorAll<HTMLButtonElement>('.booking__panel button')].find((button) =>
        button.textContent?.includes('booking_panel.entrance'),
      )!;

    element.querySelector<HTMLButtonElement>('.configuration__grid__spot')!.click();
    await fixture.whenStable();
    entrance().click();
    await fixture.whenStable();

    expect(document.querySelector('.alert__popup')).not.toBeNull();
    expect(entrance().disabled).toBe(false);

    entrance().click();
    await fixture.whenStable();

    expect(reportEntrance.mock.calls).toEqual([
      ['r1', 'l1'],
      ['r1', 'l1'],
    ]);
    expect(entrance().disabled).toBe(true);
  });

  it('should open beside the narrowed map the booking of a booked spot, and close it with the X', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 6, 15, 10, 0));
    // jsdom has no matchMedia: a computer screen.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const line: ReservationLine = {
      ...new ReservationLine(),
      sectorName: 'Fila 4',
      from: '2027-07-15T00:00:00.000Z',
      to: '2027-07-17T00:00:00.000Z',
    };
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 's1',
          dayPart: DayPart.FullDay,
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l2',
        },
      ],
      reservations: [
        {
          ...new MapReservation(),
          id: 'r1',
          customer: { id: 'c1', fullName: 'Mario Rossi' },
          paymentStatus: PaymentStatus.Unpaid,
          amounts: { total: 76.1, deposit: 20, balanceDue: 50 },
          lines: [
            { ...line, id: 'l1', spotLabel: 'A2' },
            {
              ...line,
              id: 'l2',
              spotLabel: 'A1',
              agreementPartnerName: 'Hotel Miramare',
              amount: 61.1,
              additionals: [{ name: 'sdraio', quantity: 1, amount: 15 }],
            },
          ],
        },
      ],
    };
    const fixture = setUp(LAYOUT, day);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const map = element.querySelector<HTMLElement>('.beachmap')!;
    const textOf = (selector: string) =>
      document.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
    const agreements = () =>
      [...document.querySelectorAll<HTMLInputElement>('.booking__panel__line input')].map(
        (input) => input.value,
      );

    element.querySelector<HTMLButtonElement>('.configuration__grid__spot')!.click();
    await fixture.whenStable();

    expect(agreements()).toEqual(['-', 'Hotel Miramare']);
    expect(map.style.getPropertyValue('--beachmap-panel-width')).toBe('max(25vw, 24rem)');
    expect(textOf('.booking__panel__title')).toBe('Fila 4 - A1');
    expect(
      [
        ...document.querySelectorAll(
          '.booking__panel__line:last-of-type .booking__panel__item .booking__panel__amount',
        ),
      ].map((amount) => amount.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual(['61,10 €', '15,00 €']);
    expect(textOf('.booking__panel__customer__name')).toBe('Mario Rossi');
    expect(
      [...document.querySelectorAll('.booking__panel__totals .booking__panel__amount')].map(
        (amount) => amount.textContent?.replace(/\s+/g, ' ').trim(),
      ),
    ).toEqual(['76,10 €', '20,00 €', '6,10 €', '50,00 €']);

    document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
    await fixture.whenStable();

    expect(document.querySelector('.booking__panel')).toBeNull();
    expect(map.style.getPropertyValue('--beachmap-panel-width')).toBe('');
  });

  it('should open from Legenda, beside the narrowed map and in place of the booking panel, the legend of the boxes with the letter of the language, the signs of the spots once the eye hides the bookings, and close it with the X', async () => {
    // jsdom has no matchMedia: a computer screen.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    const day: MapDay = {
      ...new MapDay(),
      occupants: [
        {
          ...new MapOccupant(),
          spotId: 's1',
          kind: MapOccupantKind.Reservation,
          reservationId: 'r1',
          lineId: 'l1',
        },
      ],
      reservations: [
        {
          ...new MapReservation(),
          id: 'r1',
          lines: [{ ...new ReservationLine(), id: 'l1', spotLabel: 'A1' }],
        },
      ],
    };
    const fixture = setUp(LAYOUT, day);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        beachmap: {
          tools: { legend: 'Legenda' },
          day_part: { morning: 'M', afternoon: 'P' },
          legend: {
            kind: {
              morning: 'Le prenotazioni **mattutine** presentano la lettera “{{letter}}”',
            },
            hidden_bookings: { shared: 'Ombrellone libero con lo Sharing' },
          },
        },
      },
    });
    translate.use('it');
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const map = element.querySelector<HTMLElement>('.beachmap')!;
    const legendButton = element.querySelectorAll<HTMLButtonElement>('.beachmap__tools button')[1];

    element.querySelector<HTMLButtonElement>('.configuration__grid__spot')!.click();
    await fixture.whenStable();
    legendButton.click();
    await fixture.whenStable();

    expect(document.querySelector('.booking__panel')).toBeNull();
    expect(map.style.getPropertyValue('--beachmap-panel-width')).toBe('max(25vw, 24rem)');
    expect(document.querySelector('.legend__panel__title')?.textContent?.trim()).toBe('Legenda');
    expect(
      [...document.querySelectorAll('.legend__panel__section')].map(
        (section) => section.querySelectorAll('.legend__panel__row').length,
      ),
    ).toEqual([3, 11]);
    const morning = document.querySelectorAll('.legend__panel__row')[6];
    expect(morning.querySelector('.legend__panel__text')?.textContent).toBe(
      'Le prenotazioni mattutine presentano la lettera “M”',
    );
    expect(morning.querySelector('strong')?.textContent).toBe('mattutine');
    expect(morning.querySelector('.booking__box__day__part')?.textContent).toBe('M');

    element.querySelector<HTMLButtonElement>('.beachmap__eye button')!.click();
    await fixture.whenStable();

    expect(
      [...document.querySelectorAll('.legend__panel__section')].map(
        (section) => section.querySelectorAll('.legend__panel__row').length,
      ),
    ).toEqual([1, 7]);
    expect(document.querySelector('.legend__panel__number')?.textContent).toBe('123');
    expect(
      [...document.querySelectorAll('.legend__panel__dot')].map(({ className }) => className),
    ).toEqual([
      'legend__panel__dot',
      'legend__panel__dot legend__panel__dot__shared',
      'legend__panel__dot legend__panel__dot__seasonal',
      'legend__panel__dot legend__panel__dot__online',
      'legend__panel__dot legend__panel__dot__check__in',
    ]);
    expect(
      [...document.querySelectorAll('.legend__panel__letter')].map((letter) => letter.textContent),
    ).toEqual(['M', 'P']);
    expect(document.querySelectorAll('.legend__panel__text')[2].textContent).toBe(
      'Ombrellone libero con lo Sharing',
    );

    document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
    await fixture.whenStable();

    expect(document.querySelector('.legend__panel__section')).toBeNull();
    expect(map.style.getPropertyValue('--beachmap-panel-width')).toBe('');
  });
});
