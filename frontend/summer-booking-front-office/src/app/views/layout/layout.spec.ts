import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { routes } from '../../app.routes';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { mockApiInterceptor } from '../../services/mocks/mock-api.interceptor';

describe('Layout', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should not keep in the browser tab the title of the public page left', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideTranslateService({ fallbackLang: 'it' }),
        provideNativeDateAdapter(),
        provideHttpClient(withInterceptors([mockApiInterceptor])),
      ],
    });
    TestBed.inject(AuthBehaviour).start(
      {
        accessToken: 'token',
        expiresIn: 900,
        user: { email: 'u@e.it', id: 'user-1', role: 'manager', propertyId: 'property-1' },
      },
      false,
    );
    const title = TestBed.inject(Title);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/missing-page');
    expect(title.getTitle()).toBe('not_found.page.title');

    await harness.navigateByUrl('/warehouse');
    expect(title.getTitle()).toBe('Summer Booking');
  });
});
