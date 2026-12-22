import { MapBeachElement } from '../../configuration/map-beach-element';
import { MapSpot } from '../../configuration/map-spot';
import { Sector } from '../rows-and-sectors/sector';
import { MapSettings } from './map-settings';

export class MapLayout {
  settings = new MapSettings();
  /** The articles and the beach elements placed on the map. */
  spots: MapSpot[] = [];
  /** The sectors of the property, for the names of those of the spots. */
  sectors: Sector[] = [];
  /** The beach elements of the spots, for their pictures. */
  beachElements: MapBeachElement[] = [];
}
