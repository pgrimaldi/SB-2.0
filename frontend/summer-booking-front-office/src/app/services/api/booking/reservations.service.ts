import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DeleteReservationsRequest } from '../../../entities/bookings/delete-reservations-request';
import { ReservationItem } from '../../../entities/bookings/reservation-item';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { BulkResult } from '../../../entities/shared/bulk-result';

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/reservations`;

  readonly reservationList = (request: PageRequest): Observable<Page<ReservationItem>> =>
    this.httpClient.post<Page<ReservationItem>>(`${this.endpoint}/reservation-list`, request);

  readonly deleteReservations = (ids: string[]): Observable<BulkResult> =>
    this.httpClient.post<BulkResult>(`${this.endpoint}/bulk-delete`, {
      ...new DeleteReservationsRequest(),
      ids,
    } satisfies DeleteReservationsRequest);
}
