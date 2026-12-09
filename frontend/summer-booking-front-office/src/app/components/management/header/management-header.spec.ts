import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { DATE_FORMATS } from '../../../behaviours/i18n/date-language.behaviour';
import { ManagementFiltersBehaviour } from '../../../behaviours/management/management-filters.behaviour';
import { Me } from '../../../entities/account/me';
import { BookingDayType } from '../../../entities/enums/booking-day-type';
import { NotificationSoundScope } from '../../../entities/enums/notification-sound-scope';
import { ManagementHeader } from './management-header';

describe('ManagementHeader', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should open the configuration and the settings with their buttons', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideNativeDateAdapter(DATE_FORMATS),
        ManagementFiltersBehaviour,
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ManagementHeader);
    await fixture.whenStable();
    const buttons = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        'app-icon-button button',
      ),
    ];

    buttons[0].click();
    expect(navigate).toHaveBeenLastCalledWith('/configuration');

    buttons[1].click(); // the gear
    expect(navigate).toHaveBeenLastCalledWith('/settings');
  });

  it('should let choose only on the Mappa the part of the day, from the full day, and go back to today with "Non oggi"', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'beachmap', children: [] },
          { path: 'warehouse', children: [] },
        ]),
        provideTranslateService(),
        provideNativeDateAdapter(DATE_FORMATS),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        ManagementFiltersBehaviour,
      ],
    });
    const router = TestBed.inject(Router);
    const filters = TestBed.inject(ManagementFiltersBehaviour);
    const fixture = TestBed.createComponent(ManagementHeader);
    const element: HTMLElement = fixture.nativeElement;

    const today = () => element.querySelector<HTMLButtonElement>('.management__header__today');

    await router.navigateByUrl('/warehouse');
    await fixture.whenStable();
    expect([element.querySelector('app-select'), today()]).toEqual([null, null]);

    await router.navigateByUrl('/beachmap');
    await fixture.whenStable();
    expect(filters.period()).toBe(BookingDayType.FullDay);

    element.querySelector<HTMLElement>('.mat-mdc-select-trigger')!.click();
    await fixture.whenStable();
    document.querySelectorAll<HTMLElement>('mat-option')[1].click(); // Mattina
    await fixture.whenStable();
    expect(filters.period()).toBe(BookingDayType.Morning);
    expect(today()?.disabled).toBe(true);

    filters.day.set(new Date(2027, 6, 15));
    await fixture.whenStable();
    expect(today()?.classList).toContain('management__header__today__away');

    today()?.click();
    await fixture.whenStable();
    expect([filters.day().toDateString(), today()?.disabled]).toEqual([
      new Date().toDateString(),
      true,
    ]);
  });

  it('should move the day of the Mappa with the datepicker, "dal" and "al" together', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'beachmap', children: [] },
          { path: 'warehouse', children: [] },
        ]),
        provideTranslateService(),
        provideNativeDateAdapter(DATE_FORMATS),
        ManagementFiltersBehaviour,
      ],
    });
    const router = TestBed.inject(Router);
    const filters = TestBed.inject(ManagementFiltersBehaviour);
    const fixture = TestBed.createComponent(ManagementHeader);
    const element: HTMLElement = fixture.nativeElement;
    const day = (offset: number) =>
      new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + offset);
    const inputs = () => element.querySelectorAll<HTMLInputElement>('.datepicker__input');
    const shown = () => [
      filters.day().toDateString(),
      ...[...inputs()].map((input) => input.value),
    ];

    await router.navigateByUrl('/warehouse');
    await fixture.whenStable();
    expect(element.querySelector('app-datepicker')).toBeNull();

    await router.navigateByUrl('/beachmap');
    await fixture.whenStable();
    const [startBack, startForward, endBack] =
      element.querySelectorAll<HTMLButtonElement>('.datepicker__arrow');

    startForward.click();
    await fixture.whenStable();
    const tomorrow = inputs()[0].value;
    expect(shown()).toEqual([day(1).toDateString(), tomorrow, tomorrow]);

    endBack.click();
    endBack.click();
    await fixture.whenStable();
    const yesterday = inputs()[1].value;
    expect(shown()).toEqual([day(-1).toDateString(), yesterday, yesterday]);

    startBack.click();
    await fixture.whenStable();
    expect(filters.day().toDateString()).toBe(day(-2).toDateString());
  });

  it('should open from the user icon the Account popup with the user read when the session opened, and go back to the Mappa with "Torna alla mappa"', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        provideNativeDateAdapter(DATE_FORMATS),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        ManagementFiltersBehaviour,
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const controller = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthBehaviour).start(
      {
        accessToken: 'token',
        expiresIn: 900,
        user: { id: 'user-1', email: 'ada@e.it', role: 'manager', propertyId: 'property-1' },
      },
      false,
    );
    const fixture = TestBed.createComponent(ManagementHeader);
    await fixture.whenStable();
    controller.expectOne(`${environment.apiBaseUrl}/identity/me`).flush({
      ...new Me(),
      email: 'ada@e.it',
      username: 'ada.prova',
      notificationSounds: [NotificationSoundScope.OnlineBooking],
    });
    const popup = () => document.querySelector('.account__popup');

    [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        'app-icon-button button',
      ),
    ]
      .at(-1)
      ?.click(); // the user
    await fixture.whenStable();
    expect([
      document.querySelector<HTMLInputElement>('.account__popup app-filled-text-field input')
        ?.value,
      [...document.querySelectorAll('.account__popup button[role="switch"]')].map((toggle) =>
        toggle.getAttribute('aria-checked'),
      ),
    ]).toEqual([
      'ada.prova',
      ['false', 'true', 'false', 'false', 'true', 'false', 'false', 'false'],
    ]);
    controller.verify();

    document.querySelectorAll<HTMLButtonElement>('.account__popup__buttons button')[1].click();
    await fixture.whenStable();
    expect([navigate.mock.lastCall, popup()]).toEqual([['/beachmap'], null]);
  });
});
