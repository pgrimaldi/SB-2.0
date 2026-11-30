import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthSession, LoginRequest, TwoFactorRequired } from '../../../entities/auth/credentials';
import { onlyFieldsOf } from '../only-fields-of';

/**
 * Authentication API. The refresh token travels only in the HttpOnly cookie the server sets on
 * login and refresh (same origin: the browser sends it by itself) and clears on logout.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/identity/auth`;

  login(request: LoginRequest): Observable<AuthSession | TwoFactorRequired> {
    return this.httpClient.post<AuthSession | TwoFactorRequired>(`${this.endpoint}/login`, {
      ...onlyFieldsOf(LoginRequest, request),
      app: environment.authApp,
    });
  }

  /** New access token (and rotated refresh cookie); fails with 401 when there is no valid session. */
  refresh(): Observable<AuthSession> {
    return this.httpClient.post<AuthSession>(`${this.endpoint}/refresh`, null);
  }

  /**
   * Revokes the session of the refresh cookie on the server, if there is one, and clears the cookie:
   * always 204, also when the session was already closed.
   */
  logout(): Observable<void> {
    return this.httpClient.post<void>(`${this.endpoint}/logout`, null);
  }
}
