import {
  HttpContextToken,
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { isApiUrl } from './api-url';

/**
 * Requests that work with the refresh cookie, not with the access token: they never carry it and a
 * 401 there is never followed by a refresh (on logout it could reopen the session being closed).
 */
const COOKIE_ENDPOINTS = [
  `${environment.apiBaseUrl}/identity/auth/login`,
  `${environment.apiBaseUrl}/identity/auth/refresh`,
  `${environment.apiBaseUrl}/identity/auth/logout`,
];

/**
 * A request that also writes the refresh cookie (the change of the password), sent through
 * `AuthBehaviour.renew` while the other calls on the cookie wait: its 401 is not renewed here, where
 * the refresh would wait for that same turn, but by `renew`.
 */
export const RENEWS_SESSION = new HttpContextToken(() => false);

/**
 * Sends the access token (`Authorization: Bearer`) to our API only, never to other hosts. When the
 * API answers 401 (token expired), gets a new one from the refresh cookie and repeats the request
 * once; if the session is over, `refresh` signs the user out, and if the server cannot be reached the
 * request fails with that error, the user still signed in. A request of a session that has changed hands
 * since it was sent (sign-out, another user) is never renewed nor repeated: it would run under a
 * session that did not ask for it.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiUrl(request.url) || COOKIE_ENDPOINTS.includes(request.url)) {
    return next(request);
  }
  const auth = inject(AuthBehaviour);
  const token = auth.token();
  if (!token) {
    return next(request);
  }
  if (request.context.get(RENEWS_SESSION)) {
    return send(request, token, next);
  }
  const generation = auth.sessionGeneration();

  return send(request, token, next).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof HttpErrorResponse) ||
        error.status !== 401 ||
        auth.sessionGeneration() !== generation
      ) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        switchMap((fresh) => {
          if (!fresh) {
            return throwError(() => error);
          }
          return send(request, fresh, next);
        }),
      );
    }),
  );
};

function send(request: HttpRequest<unknown>, token: string, next: HttpHandlerFn) {
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
}
