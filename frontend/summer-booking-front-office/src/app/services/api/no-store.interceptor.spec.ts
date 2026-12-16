import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { noStoreInterceptor } from './no-store.interceptor';

describe('noStoreInterceptor', () => {
  it('should keep the answers of our API only out of the browser cache', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([noStoreInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const httpClient = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);
    const api = `${environment.apiBaseUrl}/booking/map/reservations`;
    const translations = '/assets/i18n/it.json';

    httpClient.get(api).subscribe();
    httpClient.get(translations).subscribe();

    expect(controller.expectOne(api).request.cache).toBe('no-store');
    expect(controller.expectOne(translations).request.cache).not.toBe('no-store');
    controller.verify();
  });
});
