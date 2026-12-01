import { fileLinkOf } from '../../../behaviours/files/file-link';
import { MapBeachElement } from '../../../entities/configuration/map-beach-element';
import { MapBeachElementCode } from '../../../entities/enums/map-beach-element-code';

/** The icons of the frontend, by code: the elements without one use the picture of the backend. */
const ICONS = new Map<string, string>([
  [MapBeachElementCode.Walkway1, '/assets/images/Configuration_Walkway1.svg'],
  [MapBeachElementCode.Walkway2, '/assets/images/Configuration_Walkway2.svg'],
  [MapBeachElementCode.Walkway3, '/assets/images/Configuration_Walkway3.svg'],
  [MapBeachElementCode.Lawn, '/assets/images/Configuration_Lawn.svg'],
  [MapBeachElementCode.Shower, '/assets/images/Configuration_Shower.svg'],
  [MapBeachElementCode.Lifeguard, '/assets/images/Configuration_Lifeguard.svg'],
  [MapBeachElementCode.Plant, '/assets/images/Configuration_Plant.svg'],
]);

/**
 * The picture of a beach element, in its tile and on the map: the icon of the frontend for its code,
 * otherwise the one uploaded to the backend (only https or our own domain); null without either.
 */
export function beachElementIconOf(element: MapBeachElement, origin: string): string | null {
  return (element.code && ICONS.get(element.code.trim())) || fileLinkOf(element.iconUrl, origin);
}
