import { HttpInterceptorFn } from '@angular/common/http';
import { isApiUrl } from './api-url';

const NO_STORE: RequestCache = 'no-store';

/**
 * The answers of our API (never the other files) are never written to the browser's HTTP cache: personal
 * data, such as the notes of the bookings, stays only where the app keeps it. It needs `withFetch()`:
 * XMLHttpRequest ignores `cache`.
 */
export const noStoreInterceptor: HttpInterceptorFn = (request, next) =>
  next(isApiUrl(request.url) ? request.clone({ cache: NO_STORE }) : request);
