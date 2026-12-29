import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { MapDay } from '../../../entities/beachmap/map-day';
import { MapFreeSpot } from '../../../entities/beachmap/map-free-spot';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReleased } from '../../../entities/beachmap/map-released';
import { MapReservation } from '../../../entities/beachmap/map-reservation';
import { ReservationAdditional } from '../../../entities/beachmap/reservation-additional';
import { ReservationAmounts } from '../../../entities/beachmap/reservation-amounts';
import { ReservationCustomer } from '../../../entities/beachmap/reservation-customer';
import { ReservationGroup } from '../../../entities/beachmap/reservation-group';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { SpotAvailability } from '../../../entities/beachmap/spot-availability';
import { SpotStay } from '../../../entities/beachmap/spot-stay';
import { onlyFieldsOf } from '../only-fields-of';
import { dayOf, timeOf, utcMidnightOf } from './booking-days';

@Injectable({ providedIn: 'root' })
export class BookingMapService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/map`;

  /**
   * The spots taken, given up and free on a day, given at UTC midnight (the backend wants the day
   * alone), and at the same time the bookings that take them: their days at UTC midnight, their
   * times as `14:00`.
   */
  readonly day = (date: string): Observable<MapDay> => {
    const options = { params: { date: dayOf(date) } };
    return forkJoin([
      this.httpClient.get<Omit<MapDay, 'reservations'>>(this.endpoint, options),
      this.httpClient.get<MapReservation[]>(`${this.endpoint}/reservations`, options),
    ]).pipe(map(([answer, reservations]) => mapDayOf(answer, reservations)));
  };

  /** Which spots are free in the days asked (at most 366), in that part of the day, and when not. */
  readonly availability = ({
    from,
    to,
    dayPart,
    excludeReservationId,
  }: SpotStay): Observable<SpotAvailability[]> =>
    this.httpClient
      .get<SpotAvailability[]>(`${environment.apiBaseUrl}/booking/availability`, {
        params: {
          from: dayOf(from),
          to: dayOf(to),
          dayPart,
          ...(excludeReservationId ? { excludeReservationId } : {}),
        },
      })
      .pipe(
        map((answers) =>
          answers.map((answer) => ({
            ...onlyFieldsOf(SpotAvailability, answer),
            busyDays: answer.busyDays.flatMap((day) => utcMidnightOf(day) ?? []),
          })),
        ),
      );
}

function mapDayOf(
  answer: Omit<MapDay, 'reservations'>,
  reservations: readonly MapReservation[],
): MapDay {
  return {
    date: utcMidnightOf(answer.date),
    occupants: answer.occupants.map((occupant) => ({
      ...onlyFieldsOf(MapOccupant, occupant),
      from: utcMidnightOf(occupant.from),
      to: utcMidnightOf(occupant.to),
    })),
    released: answer.released.map((released) => onlyFieldsOf(MapReleased, released)),
    freeSpots: answer.freeSpots.map((freeSpot) => ({
      ...onlyFieldsOf(MapFreeSpot, freeSpot),
      nextOccupiedDate: utcMidnightOf(freeSpot.nextOccupiedDate),
    })),
    reservations: reservations.map(mapReservationOf),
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
