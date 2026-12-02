import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Reservation } from '../../../entities/beachmap/reservation';
import { ReservationAdditional } from '../../../entities/beachmap/reservation-additional';
import { ReservationAmounts } from '../../../entities/beachmap/reservation-amounts';
import { ReservationCustomer } from '../../../entities/beachmap/reservation-customer';
import { ReservationGroup } from '../../../entities/beachmap/reservation-group';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { onlyFieldsOf } from '../only-fields-of';

@Injectable({ providedIn: 'root' })
export class BookingReservationService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/reservations`;

  /** A booking with its spots, services and amounts; its days at UTC midnight, its times as `14:00`. */
  readonly reservation = (idReservation: string): Observable<Reservation> =>
    this.httpClient
      .get<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}`)
      .pipe(map(reservationOf));
}

function reservationOf(answer: Reservation): Reservation {
  return {
    ...onlyFieldsOf(Reservation, answer),
    customer: answer.customer && onlyFieldsOf(ReservationCustomer, answer.customer),
    amounts: answer.amounts && onlyFieldsOf(ReservationAmounts, answer.amounts),
    customerTags: [...answer.customerTags],
    lines: answer.lines.map((line) => ({
      ...onlyFieldsOf(ReservationLine, line),
      from: utcMidnightOf(line.from),
      to: utcMidnightOf(line.to),
      additionals: line.additionals.map((additional) =>
        onlyFieldsOf(ReservationAdditional, additional),
      ),
    })),
    services: answer.services.map((service) => ({
      ...onlyFieldsOf(ReservationService, service),
      date: utcMidnightOf(service.date),
      slotStart: timeOf(service.slotStart),
      slotEnd: timeOf(service.slotEnd),
    })),
    group: answer.group && onlyFieldsOf(ReservationGroup, answer.group),
  };
}

/** The backend's days (`2027-07-15`) as the app keeps them, at UTC midnight. */
function utcMidnightOf(date: string | null): string | null {
  return date ? `${date.slice(0, 10)}T00:00:00.000Z` : null;
}

/** The backend's times (`14:00:00`) without the seconds. */
function timeOf(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}
