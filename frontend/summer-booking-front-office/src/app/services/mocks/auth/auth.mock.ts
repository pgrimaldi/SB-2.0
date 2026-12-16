import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, from, of, switchMap } from 'rxjs';
import {
  AuthSession,
  AuthUser,
  LoginRequest,
  TwoFactorRequired,
} from '../../../entities/auth/credentials';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { RETRY_AFTER_SECONDS_ARG } from '../../../entities/errors/api-problem';
import { UserRole } from '../../../entities/enums/user-role';
import { problem } from '../errors/problem.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { sameTextIgnoringCase } from '../../../components/shared/forms/text-comparison';

// Test account of the mock. Only the SHA-256 of the password is kept: the readable password
// never appears in the repository nor in the published JavaScript.
const MOCK_ACCOUNT = {
  id: '0f3c2a1b-7d6e-4f5a-9b8c-1d2e3f4a5b6c',
  email: 'summertest465@gmail.com',
  propertyId: DEMO_PROPERTY.publicId,
  role: UserRole.Admin,
  passwordSha256: '42862e8e5e2e0915ad980297cc224059dcc424323ea325a9754839c79bca93f5',
};

/** With any password: two-step verification, as the backend answers it (no real account behind it). */
const TWO_FACTOR_EMAIL = 'duepassaggi@example.com';
/** As the backend's second-step ticket. */
const MFA_TOKEN_SECONDS = 300;
/** With any password: 429 as after too many wrong passwords. */
const LOCKED_EMAIL = 'bloccato@example.com';
/** With any password: 429 as after too many wrong or asked codes of the second step. */
const CODES_LOCKED_EMAIL = 'codicibloccati@example.com';
/** The wait of both, in seconds (the backend's grows with each failure). */
const LOCKED_SECONDS = 40;

/** The test account as a user of its property, e.g. a row of the users mock. */
export const MOCK_SIGNED_IN_USER = {
  id: MOCK_ACCOUNT.id,
  email: MOCK_ACCOUNT.email,
  role: MOCK_ACCOUNT.role,
} as const;

/** As in the backend configuration (`Auth:*`). */
const ACCESS_TOKEN_SECONDS = 10080 * 60;
const REFRESH_TOKEN_DAYS = 30;
const REFRESH_TOKEN_REMEMBER_ME_DAYS = 90;

/**
 * MOCK ONLY. The real server keeps the refresh token in an HttpOnly cookie that no script can read or
 * write; an interceptor cannot create such a cookie, so the mock simulates it (and the server's
 * registry of refresh tokens) in browser storage: sessionStorage for a standard session (ends with
 * the browser), localStorage with "remember me". Never used with mocks off (production).
 */
const SIMULATED_COOKIE_KEY = 'sb.mock.sb_rt';

interface SimulatedCookie {
  refreshToken: string;
  remember: boolean;
  expiresAt: number;
}

/** Expiry of each issued access token; the real server validates the JWT instead. */
const accessTokens = new Map<string, number>();

/**
 * `POST /api/identity/auth/login`: session and refresh cookie for the test account; with
 * `TWO_FACTOR_EMAIL` `twoFactorRequired`, without a session nor a cookie; 429 with the seconds to
 * wait for `LOCKED_EMAIL` and `CODES_LOCKED_EMAIL`; 401 otherwise.
 */
export const loginMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  const { email, password, remember = false } = (request.body ?? {}) as Partial<LoginRequest>;

  return from(sha256(password ?? '')).pipe(
    delay(400),
    switchMap((passwordSha256) => {
      if (sameTextIgnoringCase(email, LOCKED_EMAIL)) {
        return problem(request, 429, ApiErrorCode.AuthTooManyAttempts, {
          args: { [RETRY_AFTER_SECONDS_ARG]: LOCKED_SECONDS },
        });
      }
      if (sameTextIgnoringCase(email, CODES_LOCKED_EMAIL)) {
        return problem(request, 429, ApiErrorCode.AuthOtpLocked, {
          args: { [RETRY_AFTER_SECONDS_ARG]: LOCKED_SECONDS },
        });
      }
      if (sameTextIgnoringCase(email, TWO_FACTOR_EMAIL)) {
        const answer: TwoFactorRequired = {
          twoFactorRequired: true,
          mfaToken: randomToken(),
          expiresIn: MFA_TOKEN_SECONDS,
        };
        return of(new HttpResponse({ status: 200, url: request.url, body: answer })).pipe(
          delay(150),
        );
      }
      const valid =
        sameTextIgnoringCase(email, MOCK_ACCOUNT.email) &&
        passwordSha256 === MOCK_ACCOUNT.passwordSha256;
      if (!valid) {
        return unauthorized(request, ApiErrorCode.AuthInvalidCredentials);
      }
      writeCookie(remember);
      return ok(request, newSession());
    }),
  );
};

/** `POST /api/identity/auth/refresh`: new access token and rotated refresh cookie, 401 without a valid one. */
export const refreshMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  const cookie = readCookie();
  if (!cookie || cookie.expiresAt <= Date.now()) {
    removeCookie();
    return unauthorized(request, ApiErrorCode.AuthSessionExpired);
  }
  writeCookie(cookie.remember);
  return ok(request, newSession());
};

/**
 * `POST /api/identity/auth/logout`: revokes the session of the refresh cookie, if there is one, and
 * clears the cookie; always 204, also when the session was already closed, as the backend.
 */
export const logoutMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  removeCookie();
  accessTokens.clear(); // the one test account: its access tokens stop working with the session
  return of(new HttpResponse<void>({ status: 204, url: request.url })).pipe(delay(150));
};

/**
 * After a change of the password, of the email or of the two-factor authentication: every session of
 * the test account closes (its access tokens stop working) and this browser gets a new one, with the
 * same "remember me", as the backend.
 */
export function renewedSession(): AuthSession {
  const remember = readCookie()?.remember ?? false;
  accessTokens.clear();
  writeCookie(remember);
  return newSession();
}

export function renewedSessionMock(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
  return ok(request, renewedSession());
}

export function isAuthorized(request: HttpRequest<unknown>): boolean {
  const expiresAt = accessTokens.get(bearer(request) ?? '');
  return expiresAt !== undefined && expiresAt > Date.now();
}

export function unauthorized(
  request: HttpRequest<unknown>,
  code: UnauthorizedCode = ApiErrorCode.AuthUnauthenticated,
): Observable<never> {
  return problem(request, 401, code);
}

type UnauthorizedCode = Extract<ApiErrorCode, `auth.${string}`>;

function newSession(): AuthSession {
  const accessToken = `mock-access-${randomToken()}`;
  accessTokens.set(accessToken, Date.now() + ACCESS_TOKEN_SECONDS * 1000);
  const user: AuthUser = {
    id: MOCK_ACCOUNT.id,
    email: MOCK_ACCOUNT.email,
    role: MOCK_ACCOUNT.role,
    propertyId: MOCK_ACCOUNT.propertyId,
  };
  return { accessToken, expiresIn: ACCESS_TOKEN_SECONDS, user };
}

function ok(request: HttpRequest<unknown>, body: AuthSession): Observable<HttpEvent<unknown>> {
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(150));
}

function bearer(request: HttpRequest<unknown>): string | null {
  return request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? null;
}

/** Rotation: the previous refresh token is no longer valid. */
function writeCookie(remember: boolean): void {
  removeCookie();
  const days = remember ? REFRESH_TOKEN_REMEMBER_ME_DAYS : REFRESH_TOKEN_DAYS;
  const cookie: SimulatedCookie = {
    refreshToken: randomToken(),
    remember,
    expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
  };
  storage(remember)?.setItem(SIMULATED_COOKIE_KEY, JSON.stringify(cookie));
}

function readCookie(): SimulatedCookie | null {
  const stored =
    storage(false)?.getItem(SIMULATED_COOKIE_KEY) ?? storage(true)?.getItem(SIMULATED_COOKIE_KEY);
  try {
    return stored ? (JSON.parse(stored) as SimulatedCookie) : null;
  } catch {
    return null;
  }
}

function removeCookie(): void {
  storage(false)?.removeItem(SIMULATED_COOKIE_KEY);
  storage(true)?.removeItem(SIMULATED_COOKIE_KEY);
}

function storage(remember: boolean): Storage | undefined {
  try {
    return remember ? localStorage : sessionStorage;
  } catch {
    return;
  }
}

function randomToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** The password of the signed-in test account, as the server would check it for an operation. */
export async function isMockPassword(password: unknown): Promise<boolean> {
  return typeof password === 'string' && (await sha256(password)) === MOCK_ACCOUNT.passwordSha256;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
