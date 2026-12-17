import { MapFreeSpot } from './map-free-spot';
import { MapOccupant } from './map-occupant';
import { MapReleased } from './map-released';
import { MapReservation } from './map-reservation';

export class MapDay {
  /** UTC midnight of the day, as the app keeps days. */
  date: string | null = null;
  occupants: MapOccupant[] = [];
  released: MapReleased[] = [];
  freeSpots: MapFreeSpot[] = [];
  /** One for each booking of `occupants`, with the data of its panel: `GET /api/booking/map/reservations`. */
  reservations: MapReservation[] = [];
}
