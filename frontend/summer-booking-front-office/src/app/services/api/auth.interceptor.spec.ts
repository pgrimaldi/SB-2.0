import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { AuthSession } from '../../entities/auth/credentials';
import { RENEWS_SESSION, authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const api = environment.apiBaseUrl;
  const unauthorized = { status: 401, statusText: 'Unauthorized' };
  const session = (accessToken: string, email = 'anna@example.com'): AuthSession => ({
    accessToken,
    expiresIn: 900,
    user: {
      email,
      id: `id-of-${email}`,
      role: 'manager',
      propertyId: `property-of-${email}`,
    },
  });

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const auth = TestBed.inject(AuthBehaviour);
    auth.start(session('first'), false);
    return {
      auth,
      http: TestBed.inject(HttpClient),
      controller: TestBed.inject(HttpTestingController),
    };
  };

  afterEach(() => sessionStorage.clear());

  /** The refresh starts once the lock of the cookie is free, after the current task. */
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it('should send the access token to our API only', () => {
    const { http, controller } = setup();

    http.get(`${api}/catalog/inventory-items/warehouse-list`).subscribe();
    http.get('https://example.com/other').subscribe();

    const ours = controller.expectOne(`${api}/catalog/inventory-items/warehouse-list`);
    const other = controller.expectOne('https://example.com/other');
    expect(ours.request.headers.get('Authorization')).toBe('Bearer first');
    expect(other.request.headers.has('Authorization')).toBe(false);
  });

  it('should renew an expired token with the refresh cookie and repeat the request once', async () => {
    const { http, controller } = setup();
    let answer: unknown;

    http.get(`${api}/catalog/inventory-items/warehouse-list`).subscribe((body) => (answer = body));
    controller.expectOne(`${api}/catalog/inventory-items/warehouse-list`).flush(null, unauthorized);
    await settle();
    const refresh = controller.expectOne(`${api}/identity/auth/refresh`);
    expect(refresh.request.headers.has('Authorization')).toBe(false); // the cookie is enough
    refresh.flush(session('second'));
    const repeated = controller.expectOne(`${api}/catalog/inventory-items/warehouse-list`);
    repeated.flush({ total: 0, rows: [] });

    expect(repeated.request.headers.get('Authorization')).toBe('Bearer second');
    expect(answer).toEqual({ total: 0, rows: [] });
  });

  it('should sign out and go back to the home when the session is over', async () => {
    const { auth, http, controller } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    let status = 0;

    http
      .get(`${api}/catalog/inventory-items/warehouse-list`)
      .subscribe({ error: (error) => (status = error.status) });
    controller.expectOne(`${api}/catalog/inventory-items/warehouse-list`).flush(null, unauthorized);
    await settle();
    controller.expectOne(`${api}/identity/auth/refresh`).flush(null, unauthorized);

    expect(status).toBe(401);
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('should leave the 401 to a request that renews the session itself, with no refresh', async () => {
    const { auth, http, controller } = setup();
    let status = 0;

    http
      .post(
        `${api}/identity/me/password`,
        {},
        {
          context: new HttpContext().set(RENEWS_SESSION, true),
        },
      )
      .subscribe({ error: (error) => (status = error.status) });
    const sent = controller.expectOne(`${api}/identity/me/password`);
    expect(sent.request.headers.get('Authorization')).toBe('Bearer first');
    sent.flush(null, unauthorized);
    await settle();

    expect([status, auth.isAuthenticated()]).toEqual([401, true]);
    controller.expectNone(`${api}/identity/auth/refresh`);
  });

  it('should not renew nor repeat for the new user a request sent by the previous one', () => {
    const { auth, http, controller } = setup();
    let status = 0;

    http.post(`${api}/warehouse/delete-warehouse-item`, {}).subscribe({
      error: (error) => (status = error.status),
    });
    auth.start(session('bea-token', 'bea@example.com'), false);
    controller.expectOne(`${api}/warehouse/delete-warehouse-item`).flush(null, unauthorized);

    expect(status).toBe(401);
    controller.expectNone(`${api}/identity/auth/refresh`);
    controller.expectNone(`${api}/warehouse/delete-warehouse-item`);
    expect(auth.token()).toBe('bea-token');
  });

  it('should not repeat the request nor sign out the new user when the session changes during the refresh', async () => {
    const { auth, http, controller } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    let status = 0;

    http
      .get(`${api}/catalog/inventory-items/warehouse-list`)
      .subscribe({ error: (error) => (status = error.status) });
    controller.expectOne(`${api}/catalog/inventory-items/warehouse-list`).flush(null, unauthorized);
    await settle();
    const refresh = controller.expectOne(`${api}/identity/auth/refresh`);
    auth.start(session('bea-token', 'bea@example.com'), false);
    refresh.flush(session('anna-late'));

    expect(status).toBe(401);
    controller.expectNone(`${api}/catalog/inventory-items/warehouse-list`);
    expect(auth.token()).toBe('bea-token');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('should log out with the cookie only, and never renew the session while logging out', () => {
    const { http, controller } = setup();

    http.post(`${api}/identity/auth/logout`, null).subscribe({ error: () => undefined });
    const logout = controller.expectOne(`${api}/identity/auth/logout`);
    expect(logout.request.headers.has('Authorization')).toBe(false);
    logout.flush(null, unauthorized);

    controller.expectNone(`${api}/identity/auth/refresh`);
  });
});
