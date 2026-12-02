import { fileLinkOf } from '../../../behaviours/files/file-link';
import { MapBeachElement } from '../../../entities/configuration/map-beach-element';
import { MapBeachElementCode } from '../../../entities/enums/map-beach-element-code';

/** Translation group `management.configuration.panel.beach_elements`. */
export interface BeachElementNames {
  readonly [code: string]: string;
}

const ICONS = new Map<string, string>([
  [MapBeachElementCode.Walkway1, '/assets/images/Configuration_Walkway1.svg'],
  [MapBeachElementCode.Walkway2, '/assets/images/Configuration_Walkway2.svg'],
  [MapBeachElementCode.Walkway3, '/assets/images/Configuration_Walkway3.svg'],
  [MapBeachElementCode.Lawn, '/assets/images/Configuration_Lawn.svg'],
  [MapBeachElementCode.Shower, '/assets/images/Configuration_Shower.svg'],
  [MapBeachElementCode.Lifeguard, '/assets/images/Configuration_Lifeguard.svg'],
  [MapBeachElementCode.Plant, '/assets/images/Configuration_Plant.svg'],
]);
/** Pictures that, side by side, make one: they fill their cell on Mappa. */
const SURFACES: ReadonlySet<string> = new Set([
  MapBeachElementCode.Walkway1,
  MapBeachElementCode.Walkway2,
  MapBeachElementCode.Walkway3,
  MapBeachElementCode.Lawn,
]);

/** The uploaded picture only from https or our own domain (`fileLinkOf`). */
export function beachElementIconOf(element: MapBeachElement, origin: string): string | null {
  return (element.code && ICONS.get(element.code)) || fileLinkOf(element.iconUrl, origin);
}

export function isBeachElementSurface(element: MapBeachElement): boolean {
  return element.code !== null && SURFACES.has(element.code);
}

/** A code without a translation, or no code, keeps the name of the catalogue. */
export function beachElementNameOf(element: MapBeachElement, names: BeachElementNames): string {
  return (element.code && names[element.code]) || (element.name ?? '');
}
