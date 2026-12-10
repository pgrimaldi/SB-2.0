import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../../behaviours/auth/me.behaviour';
import { ManagementFiltersBehaviour } from '../../../behaviours/management/management-filters.behaviour';
import { Me } from '../../../entities/account/me';
import { UpdateMeRequest } from '../../../entities/account/update-me-request';
import { HttpMethod } from '../../../entities/enums/http-method';
import { NotificationSoundScope } from '../../../entities/enums/notification-sound-scope';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { AccountPopup, EMAIL_CODE_FIELD } from './account-popup';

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
  const opened = async (read: Me = READ) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'warehouse', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: ManagementFiltersBehaviour, useValue: { mapReload: signal(0) } },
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
    controller.expectOne(ME).flush(read);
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

  /** A new email and the right password: the backend sent the code and its popup is open. */
  const emailCodeAsked = async () => {
    const opening = await opened();
    const { fixture, controller, field, type, save, settle } = opening;
    await type(field(1), 'ada.nuova@e.it');
    await save();
    await type(
      document.querySelector<HTMLInputElement>('.account__password__popup__password input')!,
      'giusta',
    );
    document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[1].click();
    await fixture.whenStable();
    const sent = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );
    expect(sent.request.body).toEqual(
      expect.objectContaining({
        email: 'ada.nuova@e.it',
        currentPassword: 'giusta',
        emailCode: null,
      }),
    );
    sent.flush(
      { emailCodeRequired: true, expiresIn: 600 },
      { status: 202, statusText: 'Accepted' },
    );
    await settle();
    const codeField = () =>
      document.querySelector<HTMLElement>('.account__email__code__popup__code');
    expect([
      codeField() !== null,
      document.querySelector('.account__password__popup__password'),
    ]).toEqual([true, null]);
    return { ...opening, codeField };
  };

  /** "Reimposta password" open, its three fields typed. */
  const passwordsTyped = async (current: string, newPassword: string, repeated: string) => {
    const opening = await opened();
    const { fixture, popup, type } = opening;
    popup()!.querySelectorAll<HTMLButtonElement>('.account__popup__buttons button')[0].click();
    await fixture.whenStable();
    const resetPopup = () =>
      document.querySelector<HTMLElement>('.account__reset__password__popup');
    const fields = () => resetPopup()!.querySelectorAll('app-filled-text-field');
    const inputs = [...fields()].map((field) => field.querySelector('input')!);
    await type(inputs[0], current);
    await type(inputs[1], newPassword);
    await type(inputs[2], repeated);
    const saveButton = () =>
      resetPopup()!.querySelectorAll<HTMLButtonElement>(
        '.account__reset__password__popup__buttons button',
      )[1];
    const fieldError = (index: number) =>
      fields()[index].querySelector('.filled__text__field__error')?.textContent?.trim();
    return { ...opening, resetPopup, inputs, saveButton, fieldError };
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
        { provide: ManagementFiltersBehaviour, useValue: { mapReload: signal(0) } },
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
      document.querySelector<HTMLInputElement>('.account__popup app-filled-text-field input')
        ?.value;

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

  it('should save the whole account read, with the changes and the version, keep the answer, confirm it and with Ok read the map again', async () => {
    const { fixture, controller, popup, field, type, save, settle } = await opened();
    await type(field(0), ' ada.nuova ');
    document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')[0].click();
    await fixture.whenStable();

    await save();
    const sent = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );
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
      emailCode: null,
    } satisfies UpdateMeRequest);

    const saved: Me = { ...READ, username: 'ada.nuova', version: 'v2' };
    sent.flush(saved);
    await settle();
    expect(popup()).toBeNull();
    expect(TestBed.inject(MeBehaviour).me()).toEqual(saved);
    expect(document.querySelector('.message__popup__text')?.textContent?.trim()).toBe(
      'management.account.saved.text',
    );

    document.querySelector<HTMLButtonElement>('.message__popup__close button')!.click();
    await settle();
    expect(document.querySelector('.message__popup')).toBeNull();
    expect(TestBed.inject(ManagementFiltersBehaviour).mapReload()).toBe(1);
    controller.verify();
  });

  it('should ask the current password for a new email, and for a wrong one show the error in an alert, the account still open', async () => {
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
    const sent = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );
    expect(sent.request.body).toEqual(
      expect.objectContaining({ email: 'ada.nuova@e.it', currentPassword: 'sbagliata' }),
    );

    sent.flush(
      { status: 422, code: ApiErrorCode.AuthCurrentPasswordIncorrect },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await settle();
    // The message of the code (here the fallback key: the test has no translations).
    expect([
      document.querySelector('.alert__popup__text')?.textContent?.trim(),
      document.querySelector('.account__password__popup__password'),
      popup() !== null,
    ]).toEqual(['error.unknown', null, true]);
  });

  it('should save a new email, with all the rest, only with the code sent to it, a wrong code under its field', async () => {
    const { fixture, controller, popup, type, settle, codeField } = await emailCodeAsked();
    expect(TestBed.inject(MeBehaviour).me()?.email).toBe('ada@e.it');
    const confirm = async (code: string) => {
      await type(codeField()!.querySelector('input')!, code);
      document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[1].click();
      await fixture.whenStable();
      return controller.expectOne(
        (request) => request.method === HttpMethod.Put && request.url === ME,
      );
    };

    const wrong = await confirm('111111');
    expect(wrong.request.headers.get('If-Match')).toBe('"v1"');
    expect(wrong.request.body).toEqual(
      expect.objectContaining({
        email: 'ada.nuova@e.it',
        currentPassword: 'giusta',
        emailCode: '111111',
      }),
    );
    wrong.flush(
      { status: 422, code: ApiErrorCode.AuthOtpInvalid },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await settle();
    expect([
      codeField()?.querySelector('.filled__text__field__error')?.textContent?.trim(),
      popup() !== null,
    ]).toEqual(['error.unknown', true]);

    // A 400 on the code only goes under it too.
    (await confirm('222222')).flush(
      {
        status: 400,
        code: ApiErrorCode.ValidationFailed,
        errors: [
          {
            field: EMAIL_CODE_FIELD,
            code: ApiErrorCode.ValidationMaxLength,
          },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();
    expect([
      codeField()?.querySelector('.filled__text__field__error') !== null,
      popup()!.querySelector('.account__popup__error'),
    ]).toEqual([true, null]);

    const saved: Me = { ...READ, email: 'ada.nuova@e.it', version: 'v2' };
    (await confirm(' 246810 ')).flush(saved);
    await settle();
    expect([codeField(), popup(), TestBed.inject(MeBehaviour).me()]).toEqual([null, null, saved]);
    expect(document.querySelector('.message__popup__text')?.textContent?.trim()).toBe(
      'management.account.saved.text',
    );
  });

  it('should send a new code with the first step again, and save nothing closing the popup of the code', async () => {
    const { fixture, controller, popup, field, settle, codeField } = await emailCodeAsked();

    document
      .querySelector<HTMLButtonElement>('.account__email__code__popup__resend button')!
      .click();
    await fixture.whenStable();
    const again = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );
    expect(again.request.body).toEqual(
      expect.objectContaining({ currentPassword: 'giusta', emailCode: null }),
    );
    again.flush(
      { emailCodeRequired: true, expiresIn: 600 },
      { status: 202, statusText: 'Accepted' },
    );
    await settle();
    expect(
      document.querySelector('.account__email__code__popup__resend > span')?.textContent?.trim(),
    ).toBe('management.account.email_code_popup.resent');

    document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[0].click();
    await settle();
    expect([codeField(), popup() !== null, field(1).value]).toEqual([null, true, 'ada.nuova@e.it']);
    expect(TestBed.inject(MeBehaviour).me()?.email).toBe('ada@e.it');
    controller.verify();
  });

  it('should treat an email written with other capitals as the same: no password, and alone no call at all', async () => {
    const { fixture, controller, popup, field, type, save } = await opened();
    await type(field(1), ' ADA@E.it ');

    await save();
    controller.expectNone(ME);
    expect([popup(), document.querySelector('.account__password__popup__password')]).toEqual([
      null,
      null,
    ]);

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    await type(field(1), 'ADA@E.it');
    await type(field(0), 'ada.nuova');
    await save();
    const sent = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );
    expect(sent.request.body).toEqual(
      expect.objectContaining({ username: 'ada.nuova', currentPassword: null }),
    );
  });

  it('should show an email or a username already taken under its field', async () => {
    const { fixture, controller, popup, field, type, save, settle } = await opened();
    const fieldError = (index: number) =>
      popup()!
        .querySelectorAll('app-filled-text-field')
        [index].querySelector('.filled__text__field__error')
        ?.textContent?.trim();
    const taken = (code: ApiErrorCode) =>
      controller
        .expectOne((request) => request.method === HttpMethod.Put && request.url === ME)
        .flush({ status: 409, code }, { status: 409, statusText: 'Conflict' });

    await type(field(0), 'giulia.ferri');
    await save();
    taken(ApiErrorCode.AccountUsernameTaken);
    await settle();
    expect([fieldError(0), fieldError(1)]).toEqual(['error.unknown', undefined]);

    await type(field(0), 'ada.prova');
    await type(field(1), 'giulia@e.it');
    await save();
    await type(
      document.querySelector<HTMLInputElement>('.account__password__popup__password input')!,
      'giusta',
    );
    document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[1].click();
    await fixture.whenStable();
    taken(ApiErrorCode.AccountEmailTaken);
    await settle();
    expect([fieldError(0), fieldError(1), popup() !== null]).toEqual([
      undefined,
      'error.unknown',
      true,
    ]);
  });

  it('should leave closed the popup of the code closed while a new code was being asked', async () => {
    const { fixture, controller, popup, settle, codeField } = await emailCodeAsked();
    document
      .querySelector<HTMLButtonElement>('.account__email__code__popup__resend button')!
      .click();
    await fixture.whenStable();
    const again = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );

    document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')[0].click();
    await settle();
    again.flush(
      { emailCodeRequired: true, expiresIn: 600 },
      { status: 202, statusText: 'Accepted' },
    );
    await settle();

    expect([codeField(), popup() !== null]).toEqual([null, true]);
  });

  it('should close with everything it shows when the page changes, as with Back of the browser', async () => {
    const { settle, popup, resetPopup } = await passwordsTyped('Vecchia-1', 'Nuova-1', 'Nuova-1');

    await TestBed.inject(Router).navigateByUrl('/warehouse');
    await settle();

    expect([popup(), resetPopup()]).toEqual([null, null]);
  });

  it('should show an error of the backend on a switch under it', async () => {
    const { controller, popup, field, type, save, settle } = await opened();
    await type(field(0), 'ada.nuova');

    await save();
    controller
      .expectOne((request) => request.method === HttpMethod.Put && request.url === ME)
      .flush(
        {
          status: 400,
          code: ApiErrorCode.ValidationFailed,
          errors: [
            {
              field: 'dateBarShown' satisfies keyof UpdateMeRequest,
              code: ApiErrorCode.ValidationRequired,
            },
          ],
        },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();

    expect([
      popup()!.querySelectorAll('.toggle__error').length,
      popup()!.querySelector('.account__popup__error'),
    ]).toEqual([1, null]);
  });

  it('should keep the edits when the user is read again, and save over what it shows', async () => {
    const { fixture, controller, field, type, save } = await opened();
    await type(field(0), 'ada.nuova');

    TestBed.inject(MeBehaviour).reload();
    await fixture.whenStable();
    controller
      .expectOne((request) => request.method === HttpMethod.Get && request.url === ME)
      .flush({ ...READ, firstName: 'Altra', version: 'v2' });
    await fixture.whenStable();
    expect(field(0).value).toBe('ada.nuova');

    await save();
    const sent = controller.expectOne(
      (request) => request.method === HttpMethod.Put && request.url === ME,
    );
    expect([
      sent.request.headers.get('If-Match'),
      sent.request.body.username,
      sent.request.body.firstName,
    ]).toEqual(['"v1"', 'ada.nuova', 'Ada']);
  });

  it('should ask the current password also for a new mobile number', async () => {
    const { controller, field, type, save } = await opened();
    await type(field(2), '333 999 0000');

    await save();
    controller.expectNone(ME);
    expect(document.querySelector('.account__password__popup__password')).not.toBeNull();
  });

  it('should ask the current password also turning the two-factor authentication on', async () => {
    const { fixture, controller } = await opened({ ...READ, accountTwoFactorEnabled: false });
    document.querySelectorAll<HTMLButtonElement>('button[role="switch"]')[6].click();
    await fixture.whenStable();

    document.querySelectorAll<HTMLButtonElement>('.account__popup__buttons button')[2].click();
    await fixture.whenStable();
    controller.expectNone(ME);
    expect(document.querySelector('.account__password__popup__password')).not.toBeNull();
  });

  it('should keep Salva off, saying why, with no contact method enabled', async () => {
    const { fixture, popup, field, type } = await opened();
    const saveButton = () =>
      popup()!.querySelectorAll<HTMLButtonElement>('.account__popup__buttons button')[2];
    const [phoneBox, emailBox] = popup()!.querySelectorAll<HTMLInputElement>(
      'app-form-row input[type="checkbox"]',
    );
    expect(saveButton().disabled).toBe(false);

    emailBox.click();
    await fixture.whenStable();
    expect([
      saveButton().disabled,
      popup()!.querySelector('.account__popup__contacts__error')?.textContent?.trim(),
    ]).toEqual([true, 'invalidate.account.contact_method_required']);

    phoneBox.click();
    await fixture.whenStable();
    expect(saveButton().disabled).toBe(false);

    // With its "Abilita" on, the mobile number is required, and the error goes under it.
    await type(field(2), ' ');
    expect([
      saveButton().disabled,
      popup()!
        .querySelectorAll('app-filled-text-field')[2]
        .querySelector('.filled__text__field__error')
        ?.textContent?.trim(),
      popup()!.querySelector('.account__popup__contacts__error'),
    ]).toEqual([true, 'invalidate.account.contact_phone_required', null]);
  });

  it('should warn of a save over newer data, close and read the user again', async () => {
    const { fixture, controller, popup, field, type, save, settle } = await opened();
    await type(field(0), 'ada.nuova');

    await save();
    controller
      .expectOne((request) => request.method === HttpMethod.Put && request.url === ME)
      .flush(
        { status: 409, code: ApiErrorCode.ResourceVersionConflict },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    expect(popup()).toBeNull();
    expect(document.querySelector('.table__error__popup')).not.toBeNull();
    const reading = controller.expectOne(
      (request) => request.method === HttpMethod.Get && request.url === ME,
    );

    // Opened again before the answer, without the edits left: then with the user read again.
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    expect(field(0).value).toBe('');
    reading.flush({ ...READ, version: 'v2' });
    await fixture.whenStable();
    expect(field(0).value).toBe('ada.prova');
  });

  it('should change the password as typed, go on with the new session and say so, the account still open', async () => {
    const { fixture, controller, popup, type, settle, resetPopup, inputs, saveButton, fieldError } =
      await passwordsTyped(' Vecchia-1', 'Nuova-Password1 ', 'Nuova-Password1');
    expect([saveButton().disabled, fieldError(2)]).toEqual([
      true,
      'invalidate.account.password_mismatch',
    ]);

    await type(inputs[2], 'Nuova-Password1 ');
    saveButton().click();
    await fixture.whenStable();
    const sent = controller.expectOne(`${ME}/password`);
    expect(sent.request.body).toEqual({
      currentPassword: ' Vecchia-1',
      newPassword: 'Nuova-Password1 ',
    });
    sent.flush({
      accessToken: 'token-2',
      expiresIn: 900,
      user: { id: 'user-1', email: 'ada@e.it', role: 'manager', propertyId: 'property-1' },
    });
    await settle();
    expect([
      TestBed.inject(AuthBehaviour).token(),
      resetPopup(),
      popup() !== null,
      document.querySelector('.message__popup__text')?.textContent?.trim(),
    ]).toEqual(['token-2', null, true, 'management.account.reset_password_popup.changed.text']);
  });

  it('should show a wrong current password under its field, the popup open with what was typed', async () => {
    const { fixture, controller, settle, resetPopup, inputs, saveButton, fieldError } =
      await passwordsTyped('Sbagliata-1', 'Nuova-Password1', 'Nuova-Password1');
    saveButton().click();
    await fixture.whenStable();

    controller
      .expectOne(`${ME}/password`)
      .flush(
        { status: 422, code: ApiErrorCode.AuthCurrentPasswordIncorrect },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    await settle();
    // The message of the code (here the fallback key: the test has no translations).
    expect([
      fieldError(0),
      resetPopup() !== null,
      inputs.map((input) => input.value),
      TestBed.inject(AuthBehaviour).token(),
    ]).toEqual([
      'error.unknown',
      true,
      ['Sbagliata-1', 'Nuova-Password1', 'Nuova-Password1'],
      'token',
    ]);
  });
});
