import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DeleteReservationsRequest } from '../../../entities/bookings/delete-reservations-request';
import { ReservationItem } from '../../../entities/bookings/reservation-item';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { BulkResult } from '../../../entities/shared/bulk-result';

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/reservations`;

  readonly bookingList = (request: PageRequest): Observable<Page<ReservationItem>> =>
    this.httpClient.post<Page<ReservationItem>>(`${this.endpoint}/booking-list`, request);

  readonly deleteReservations = ({
    ids,
    refund,
    voidReceipts,
    voucherPercentage,
  }: DeleteReservationsRequest): Observable<BulkResult> =>
    this.httpClient.post<BulkResult>(`${this.endpoint}/bulk-delete`, {
      ids,
      refund,
      voidReceipts,
      voucherPercentage,
    } satisfies DeleteReservationsRequest);

  readonly groupCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(
      `${environment.apiBaseUrl}/booking/groups/group-combobox`,
      null,
    );

  readonly agreementPartnerCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(
      `${environment.apiBaseUrl}/catalog/agreement-partners/agreement-partner-combobox`,
      null,
    );
}
