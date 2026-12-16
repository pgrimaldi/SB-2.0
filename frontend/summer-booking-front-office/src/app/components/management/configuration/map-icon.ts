import { MapFreeSpotIcon } from '../../../entities/enums/map-free-spot-icon';
import { MapOccupiedSpotIcon } from '../../../entities/enums/map-occupied-spot-icon';

const PNG_ICONS: readonly string[] = [
  ...Object.values(MapFreeSpotIcon),
  ...Object.values(MapOccupiedSpotIcon),
];

/** The image of an icon of the map by its name: the free and occupied spots are PNG, the other icons SVG. */
export function mapIconUrl(name: string): string {
  return `/assets/images/MapConfiguration_${name}.${PNG_ICONS.includes(name) ? 'png' : 'svg'}`;
}
