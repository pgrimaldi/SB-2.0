import { MapBeachElement } from '../../configuration/map-beach-element';
import { MapSpot } from '../../configuration/map-spot';
import { MapSettings } from './map-settings';

export class MapLayout {
  settings = new MapSettings();
  /** The articles and the beach elements placed on the map. */
  spots: MapSpot[] = [];
  /** The beach elements of the spots, for their pictures. */
  beachElements: MapBeachElement[] = [];
}
