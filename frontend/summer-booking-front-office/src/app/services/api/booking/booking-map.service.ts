import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { MapDay } from '../../../entities/beachmap/map-day';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReleased } from '../../../entities/beachmap/map-released';
import { onlyFieldsOf } from '../only-fields-of';

@Injectable({ providedIn: 'root' })
export class BookingMapService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/map`;

  /** The spots taken and given up on a day, given at UTC midnight: the backend wants the day alone. */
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
  };
}

/** The backend's days (`2027-07-15`) as the app keeps them, at UTC midnight. */
function utcMidnightOf(date: string | null | undefined): string | null {
  return date ? `${dayOf(date)}T00:00:00.000Z` : null;
}

function dayOf(date: string): string {
  return date.slice(0, 10);
}
