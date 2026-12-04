import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { MapDay } from '../../../entities/beachmap/map-day';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReleased } from '../../../entities/beachmap/map-released';
import { MapReservation } from '../../../entities/beachmap/map-reservation';
import { ReservationAdditional } from '../../../entities/beachmap/reservation-additional';
import { ReservationAmounts } from '../../../entities/beachmap/reservation-amounts';
import { ReservationCustomer } from '../../../entities/beachmap/reservation-customer';
import { ReservationGroup } from '../../../entities/beachmap/reservation-group';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { onlyFieldsOf } from '../only-fields-of';

@Injectable({ providedIn: 'root' })
export class BookingMapService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/map`;

  /**
   * The spots taken and given up on a day, given at UTC midnight (the backend wants the day alone),
   * with the bookings that take them: their days at UTC midnight, their times as `14:00`.
   */
  readonly day = (date: string): Observable<MapDay> =>
    this.httpClient
      .get<MapDay>(this.endpoint, { params: { date: dayOf(date) } })
      .pipe(map(mapDayOf));
}

function mapDayOf(answer: MapDay): MapDay {
  return {
    date: utcMidnightOf(answer.date),
    occupants: answer.occupants.map((occupant) => ({
      ...onlyFieldsOf(MapOccupant, occupant),
      from: utcMidnightOf(occupant.from),
      to: utcMidnightOf(occupant.to),
    })),
    released: answer.released.map((released) => onlyFieldsOf(MapReleased, released)),
    // Until the backend gives them, no booking has its panel.
    reservations: (answer.reservations ?? []).map(mapReservationOf),
  };
}

function mapReservationOf(answer: MapReservation): MapReservation {
  return {
    ...onlyFieldsOf(MapReservation, answer),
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
function utcMidnightOf(date: string | null | undefined): string | null {
  return date ? `${dayOf(date)}T00:00:00.000Z` : null;
}

function dayOf(date: string): string {
  return date.slice(0, 10);
}

/** The backend's times (`14:00:00`) without the seconds. */
function timeOf(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}
