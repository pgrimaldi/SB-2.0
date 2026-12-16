import { MapFreeSpotIcon } from '../../enums/map-free-spot-icon';
import { MapMixedSpotIcon } from '../../enums/map-mixed-spot-icon';
import { MapOccupiedSpotIcon } from '../../enums/map-occupied-spot-icon';
import { MapUmbrellaIcon } from '../../enums/map-umbrella-icon';

export class MapElementIcons<FreeIcon, OccupiedIcon = FreeIcon> {
  freeIcon: FreeIcon | null = null;
  occupiedIcon: OccupiedIcon | null = null;
}

export type MapArticleFreeIcon = MapMixedSpotIcon | MapFreeSpotIcon;
export type MapArticleOccupiedIcon = MapMixedSpotIcon | MapOccupiedSpotIcon;

export class MapArticleIcons extends MapElementIcons<MapArticleFreeIcon, MapArticleOccupiedIcon> {
  variant: number | null = null;
}

export class MapGrid {
  rowQuantity: number | null = null;
  maxRowItemQuantity: number | null = null;
  tiltDegrees: number | null = null;
  umbrellaIcons = new MapElementIcons<MapUmbrellaIcon, MapMixedSpotIcon>();
  customArticleIcons: MapArticleIcons[] = [];
}

export const MAX_MAP_ROW_QUANTITY = 50;
export const MAX_MAP_ROW_ITEM_QUANTITY = 80;
export const MIN_MAP_TILT_DEGREES = -45;
export const MAX_MAP_TILT_DEGREES = 45;
export const MAP_CUSTOM_ARTICLE_QUANTITY = 8;

export const OCCUPIED_UMBRELLA_ICONS: readonly MapMixedSpotIcon[] = [MapMixedSpotIcon.MixedSpot1];

export const ARTICLE_FREE_ICONS: readonly MapArticleFreeIcon[] = [
  ...Object.values(MapMixedSpotIcon),
  ...Object.values(MapFreeSpotIcon),
];

export const ARTICLE_OCCUPIED_ICONS: readonly MapArticleOccupiedIcon[] = [
  ...Object.values(MapMixedSpotIcon),
  ...Object.values(MapOccupiedSpotIcon),
];

export const DEFAULT_MAP_GRID: Readonly<MapGrid> = {
  rowQuantity: null,
  maxRowItemQuantity: null,
  tiltDegrees: 0,
  umbrellaIcons: new MapElementIcons<MapUmbrellaIcon, MapMixedSpotIcon>(),
  customArticleIcons: Array.from({ length: MAP_CUSTOM_ARTICLE_QUANTITY }, (_, index) =>
    Object.assign(new MapArticleIcons(), { variant: index + 1 }),
  ),
};
