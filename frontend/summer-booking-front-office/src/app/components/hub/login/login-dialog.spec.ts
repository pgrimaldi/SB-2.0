import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { RETRY_AFTER_SECONDS_ARG } from '../../../entities/errors/api-problem';
import { LoginDialog } from './login-dialog';

@Component({
  imports: [LoginDialog],
  template: `<app-login-dialog [(open)]="open" />`,
})
class LoginDialogHost {
  readonly open = signal(false);
}

describe('LoginDialog', () => {
  const setup = async (mobile: boolean) => {
    // jsdom has no matchMedia: one answering the phone breakpoint, removed after each test by
    // src/test-setup.ts. Complete, old listener methods included: Material uses them too.
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: mobile,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      } as unknown as MediaQueryList),
    );
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        // Closing waits for the exit animation, which jsdom never plays.
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open');
    const fixture = TestBed.createComponent(LoginDialogHost);
    await fixture.whenStable();
    return { fixture, open };
  };

  /** Email and password are required: without them Accedi sends nothing. */
  const loginWithCredentials = async (fixture: ComponentFixture<unknown>) => {
    const [email, password] = document.querySelectorAll<HTMLInputElement>(
      'mat-dialog-container input:not([type="checkbox"])',
    );
    for (const [input, text] of [
      [email, 'utente@example.com'],
      [password, 'password-di-prova'],
    ] as const) {
      input.value = text;
      input.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    document.querySelector<HTMLFormElement>('mat-dialog-container form')!.requestSubmit();
    await fixture.whenStable();
  };

  const loginError = async (answer: () => Observable<boolean>) => {
    TestBed.overrideProvider(AuthBehaviour, { useValue: { login: answer } });
    const { fixture } = await setup(false);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      error: {
        unknown: 'Si è verificato un errore. Riprova.',
        network: { unavailable: 'Connessione assente. Controlla la rete e riprova.' },
        client: {
          two_factor_unsupported: 'Verifica in due passaggi non ancora disponibile',
          login_wait: 'Riprova tra {{seconds}} s',
        },
        auth: {
          invalid_credentials: 'Credenziali non valide',
          too_many_attempts: 'Troppi tentativi. Riprova più tardi.',
        },
        validation: { failed: 'Richiesta non valida', max_length: 'Al massimo {{max}} caratteri.' },
      },
    });
    translate.use('it');
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    await loginWithCredentials(fixture);
    return document.querySelector('.login__dialog__error')?.textContent?.trim();
  };

  it('should show the message of the error code the API answers', async () => {
    const wrongCredentials = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            error: {
              status: 401,
              code: ApiErrorCode.AuthInvalidCredentials,
              title: 'Invalid credentials',
            },
          }),
      );

    expect(await loginError(wrongCredentials)).toBe('Credenziali non valide');
  });

  const tooManyAttempts = (args?: Readonly<Record<string, number>>) => () =>
    throwError(
      () =>
        new HttpErrorResponse({
          status: 429,
          error: {
            status: 429,
            code: ApiErrorCode.AuthTooManyAttempts,
            title: ApiErrorCode.AuthTooManyAttempts,
            args,
          },
        }),
    );
  const submitButton = () =>
    document.querySelector<HTMLButtonElement>('mat-dialog-container button[type="submit"]');

  it('should count the wait of a 429 down with Accedi off, then let the user try again', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });

    expect(await loginError(tooManyAttempts({ [RETRY_AFTER_SECONDS_ARG]: 2 }))).toBe(
      'Riprova tra 2 s',
    );
    expect(submitButton()?.disabled).toBe(true);

    vi.advanceTimersByTime(1000);
    TestBed.tick();
    expect(document.querySelector('.login__dialog__error')?.textContent?.trim()).toBe(
      'Riprova tra 1 s',
    );

    vi.advanceTimersByTime(1000);
    TestBed.tick();
    expect(document.querySelector('.login__dialog__error')).toBeNull();
    expect(submitButton()?.disabled).toBe(false);
  });

  it('should show the general message of a 429 without the seconds to wait, Accedi still on', async () => {
    expect(await loginError(tooManyAttempts())).toBe('Troppi tentativi. Riprova più tardi.');
    expect(submitButton()?.disabled).toBe(false);
  });

  it('should stay open with its message when the account asks for two-step verification', async () => {
    expect(await loginError(() => of(false))).toBe(
      'Verifica in due passaggi non ancora disponibile',
    );
    expect(document.querySelector('mat-dialog-container')).not.toBeNull();
  });

  it('should show an error of the backend on a field under that field, not as a general message', async () => {
    const tooLong = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              status: 400,
              code: ApiErrorCode.ValidationFailed,
              title: ApiErrorCode.ValidationFailed,
              errors: [
                { field: 'username', code: ApiErrorCode.ValidationMaxLength, args: { max: 255 } },
              ],
            },
          }),
      );

    expect(await loginError(tooLong)).toBeUndefined();
    expect(document.querySelector('mat-dialog-container app-text-field')?.textContent).toContain(
      'Al massimo 255 caratteri.',
    );
  });

  it('should show its own message when there is no connection, and a generic one for unknown codes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const offline = () => throwError(() => new HttpErrorResponse({ status: 0 }));

    expect(await loginError(offline)).toBe('Connessione assente. Controlla la rete e riprova.');
    TestBed.resetTestingModule();
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove());

    const brandNew = () =>
      throwError(
        () => new HttpErrorResponse({ status: 423, error: { code: 'auth.account_locked' } }),
      );
    expect(await loginError(brandNew)).toBe('Si è verificato un errore. Riprova.');
  });

  it('should keep the spinner when closed and opened again during a sign-in, without the error of that attempt', async () => {
    const answer = new Subject<void>();
    TestBed.overrideProvider(AuthBehaviour, { useValue: { login: () => answer } });
    const { fixture } = await setup(false);
    const host = fixture.componentInstance;
    const submit = () =>
      document.querySelector<HTMLButtonElement>('mat-dialog-container button[type="submit"]')!;
    host.open.set(true);
    await fixture.whenStable();
    await loginWithCredentials(fixture);

    host.open.set(false); // closed while the server has not answered yet
    await fixture.whenStable();
    host.open.set(true);
    await fixture.whenStable();
    expect(submit().disabled).toBe(true); // no second sign-in meanwhile
    expect(submit().querySelector('mat-progress-spinner')).not.toBeNull();
    expect(
      document.querySelector('mat-dialog-container app-text-field')?.hasAttribute('inert'),
    ).toBe(true);

    answer.error(new HttpErrorResponse({ status: 401 }));
    await Promise.resolve();
    await fixture.whenStable();
    expect(document.querySelector('.login__dialog__error')).toBeNull();
    expect(submit().disabled).toBe(false);
  });

  it('should open only when open becomes true', async () => {
    const { fixture, open } = await setup(false);
    expect(open).not.toHaveBeenCalled();

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    expect(open).toHaveBeenCalledTimes(1);
  });

  it('should stop following the screen size and close the popup when destroyed', async () => {
    const { fixture } = await setup(false);
    const query = window.matchMedia('');
    const add = vi.spyOn(query, 'addEventListener');
    const remove = vi.spyOn(query, 'removeEventListener');
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    const [, listener] = add.mock.calls[0];

    fixture.destroy();
    await new Promise((resolve) => setTimeout(resolve));

    expect(remove).toHaveBeenCalledWith('change', listener);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
  });

  it('should set open back to false when the popup is closed', async () => {
    const { fixture } = await setup(false);
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    TestBed.inject(MatDialog).closeAll();
    await fixture.whenStable();

    expect(fixture.componentInstance.open()).toBe(false);
  });
});
