import { MapOccupant } from './map-occupant';
import { MapReleased } from './map-released';

export class MapDay {
  /** UTC midnight of the day, as the app keeps days. */
  date: string | null = null;
  occupants: MapOccupant[] = [];
  released: MapReleased[] = [];
}
