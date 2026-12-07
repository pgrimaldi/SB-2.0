import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../../behaviours/auth/me.behaviour';
import { Me } from '../../../entities/account/me';
import { UpdateMeRequest } from '../../../entities/account/update-me-request';
import { NotificationSoundScope } from '../../../entities/enums/notification-sound-scope';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { AccountPopup } from './account-popup';

@Component({
  imports: [AccountPopup],
  template: `<app-account-popup [pathIcon]="closeIcon" [(open)]="open" />`,
})
class AccountPopupHost {
  readonly open = signal(false);
  readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'];
}

describe('AccountPopup', () => {
  const ME = `${environment.apiBaseUrl}/identity/me`;
  const READ: Me = {
    ...new Me(),
    email: 'ada@e.it',
    username: 'ada.prova',
    firstName: 'Ada',
    lastName: 'Prova',
    phoneCountryCode: '44',
    phone: '333 123 4567',
    emailIsContact: true,
    notificationSounds: [NotificationSoundScope.OnlineBooking],
    accountTwoFactorEnabled: true,
    newsSectionEnabled: true,
    version: 'v1',
  };

  /** Signed in, the user read, the popup open. */
  const opened = async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    const controller = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthBehaviour).start(
      {
        accessToken: 'token',
        expiresIn: 900,
        user: { id: 'user-1', email: 'ada@e.it', role: 'manager', propertyId: 'property-1' },
      },
      false,
    );
    const fixture = TestBed.createComponent(AccountPopupHost);
    await fixture.whenStable();
    controller.expectOne(ME).flush(READ);
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const popup = () => document.querySelector<HTMLElement>('.account__popup');
    /** Username, Email, Cellulare. */
    const field = (index: number) =>
      popup()!.querySelectorAll<HTMLInputElement>('app-filled-text-field input')[index];
    const type = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const save = async () => {
      popup()!.querySelectorAll<HTMLButtonElement>('.account__popup__buttons button')[2].click();
      await fixture.whenStable();
    };
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    return { fixture, controller, popup, field, type, save, settle };
  };

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    document.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  it('should show the read error when the user could not be read, and with Riprova read it again and open', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    const controller = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthBehaviour).start(
      {
        accessToken: 'token',
        expiresIn: 900,
        user: { id: 'user-1', email: 'ada@e.it', role: 'manager', propertyId: 'property-1' },
      },
      false,
    );
    const fixture = TestBed.createComponent(AccountPopupHost);
    await fixture.whenStable();
    controller.expectOne(ME).flush(null, { status: 500, statusText: 'Server Error' });
    const username = () =>
      document.querySelector<HTMLInputElement>('.account__popup__username input')?.value;

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const actions = [
      ...document.querySelectorAll<HTMLButtonElement>('.table__error__popup__actions button'),
    ];
    expect([username(), actions.length]).toEqual([undefined, 2]);

    actions[1].click(); // Riprova
    await fixture.whenStable();
    controller.expectOne(ME).flush({ ...new Me(), email: 'ada@e.it', username: 'ada.prova' });
    await fixture.whenStable();
    expect(username()).toBe('ada.prova');
  });

  it('should save the whole account read, with the changes and the version, and keep the answer', async () => {
    const { fixture, controller, popup, field, type, save, settle } = await opened();
    await type(field(0), ' ada.nuova ');
    document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')[0].click();
    await fixture.whenStable();

    await save();
    const sent = controller.expectOne((request) => request.method === 'PUT' && request.url === ME);
    expect(sent.request.headers.get('If-Match')).toBe('"v1"');
    expect(sent.request.body).toEqual({
      username: 'ada.nuova',
      email: 'ada@e.it',
      firstName: 'Ada',
      lastName: 'Prova',
      phoneCountryCode: '44',
      phone: '333 123 4567',
      emailIsContact: true,
      phoneIsContact: false,
      notificationSounds: [
        NotificationSoundScope.ManagementBooking,
        NotificationSoundScope.OnlineBooking,
      ],
      dateBarShown: true,
      futureOccupationDateHidden: false,
      accountTwoFactorEnabled: true,
      newsSectionEnabled: true,
      currentPassword: null,
    } satisfies UpdateMeRequest);

    const saved: Me = { ...READ, username: 'ada.nuova', version: 'v2' };
    sent.flush(saved);
    await settle();
    expect(popup()).toBeNull();
    expect(TestBed.inject(MeBehaviour).me()).toEqual(saved);
    controller.verify();
  });

  it('should ask the current password for a new email, and show a wrong one under its field', async () => {
    const { fixture, controller, popup, field, type, save, settle } = await opened();
    await type(field(1), 'ada.nuova@e.it');

    await save();
    controller.expectNone(ME);
    await type(
      document.querySelector<HTMLInputElement>('.account__password__popup__password input')!,
      'sbagliata',
    );
    document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[1].click();
    await fixture.whenStable();
    const sent = controller.expectOne((request) => request.method === 'PUT' && request.url === ME);
    expect(sent.request.body).toEqual(
      expect.objectContaining({ email: 'ada.nuova@e.it', currentPassword: 'sbagliata' }),
    );

    sent.flush(
      { status: 422, code: ApiErrorCode.AuthCurrentPasswordIncorrect },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await settle();
    // The message of the code (here the fallback key: the test has no translations).
    expect(
      document
        .querySelector('.account__password__popup__password .filled__text__field__error')
        ?.textContent?.trim(),
    ).toBe('error.unknown');
    expect(popup()).not.toBeNull();
  });

  it('should warn of a save over newer data, close and read the user again', async () => {
    const { controller, popup, field, type, save, settle } = await opened();
    await type(field(0), 'ada.nuova');

    await save();
    controller
      .expectOne((request) => request.method === 'PUT' && request.url === ME)
      .flush(
        { status: 409, code: ApiErrorCode.ResourceVersionConflict },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(popup()).toBeNull();
    expect(document.querySelector('.table__error__popup')).not.toBeNull();
    controller.expectOne((request) => request.method === 'GET' && request.url === ME);
  });
});
