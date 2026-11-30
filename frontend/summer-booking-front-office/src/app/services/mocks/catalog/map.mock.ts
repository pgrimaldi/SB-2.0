import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { isUploadable } from '../../../behaviours/files/uploadable-file';
import { MapBackgroundImage } from '../../../entities/enums/map-background-image';
import { MapIconCategory } from '../../../entities/enums/map-icon-category';
import { MapMixedSpotIcon } from '../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../entities/enums/map-umbrella-icon';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { MapCatalogIcon } from '../../../entities/settings/map-configuration/map-catalog-icon';
import {
  MAP_CUSTOM_ARTICLE_QUANTITY,
  MAX_MAP_ROW_ITEM_QUANTITY,
  MAX_MAP_ROW_QUANTITY,
  MAX_MAP_TILT_DEGREES,
  MIN_MAP_TILT_DEGREES,
  MapGrid,
  OCCUPIED_UMBRELLA_ICONS,
} from '../../../entities/settings/map-configuration/map-grid';
import {
  MapBackground,
  MapCustomArticleIcons,
  MapIcon,
  MapSettings,
} from '../../../entities/settings/map-configuration/map-settings';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import {
  IMAGE_UPLOAD_TYPES,
  MAX_IMAGE_UPLOAD_MEGABYTES,
  MEGABYTE,
} from '../../../entities/shared/image-upload-types';
import { MockFieldError, problem } from '../errors/problem.mock';
import { savedWithVersion, versionConflict, versionOf } from '../versions/versions.mock';

const MAX_BYTES = MAX_IMAGE_UPLOAD_MEGABYTES * MEGABYTE;
/** The image of a name of the frontend: the backend has it for the public site, the page does not use it. */
function imageOf(name: string, extension = 'svg'): string {
  return `/assets/images/MapConfiguration_${name}.${extension}`;
}

/** As the backend: a name without the spaces at the sides; none chosen is the default (`name` null). */
function icon(name: string | null): MapIcon {
  const chosen = name?.trim() || null;
  return {
    iconId: null,
    name: chosen,
    url: chosen && imageOf(chosen),
    isDefault: chosen === null,
  };
}

function background(name: string): MapBackground {
  return { iconId: null, name, url: imageOf(name, 'png'), isCustom: false };
}

function article(
  variant: number | null,
  free: string | null = null,
  occupied: string | null = null,
): MapCustomArticleIcons {
  return { variant, icons: { free: icon(free), occupied: icon(occupied) } };
}

/** Spots already on the map, invented (row and column from 1): the grid cannot get smaller than them. */
let placedSpots: readonly { row: number; column: number }[] = [
  { row: 5, column: 14 },
  { row: 2, column: 3 },
];

/** The settings as the backend keeps them: the versions are worked out for every answer. */
let settings: Omit<MapSettings, 'backgroundVersion' | 'configurationVersion'> = {
  rows: 6,
  columns: 16,
  tiltDegrees: 0,
  backgroundColor: null,
  background: background(MapBackgroundImage.BackgroundBeach),
  icons: {
    umbrella: {
      free: icon(MapUmbrellaIcon.Umbrella3),
      occupied: icon(MapMixedSpotIcon.MixedSpot4),
    },
    customArticles: [
      article(1, MapMixedSpotIcon.MixedSpot1, MapMixedSpotIcon.MixedSpot13),
      article(2, MapMixedSpotIcon.MixedSpot8),
      ...Array.from({ length: MAP_CUSTOM_ARTICLE_QUANTITY - 2 }, (_, index) => article(index + 3)),
    ],
  },
  resetDeletesBookings: false,
};

/** What `update-background` writes (also the upload and the deletion): `backgroundVersion` covers it. */
function backgroundData(): MapSettings['background'] {
  return settings.background;
}

/** What `update-configuration` writes (also the reset): `configurationVersion` covers it. */
function configurationData(): Pick<MapSettings, 'rows' | 'columns' | 'tiltDegrees' | 'icons'> {
  const { rows, columns, tiltDegrees, icons } = settings;
  return { rows, columns, tiltDegrees, icons };
}

/** Every answer with the settings has the two versions. */
function settingsAnswer(): MapSettings {
  return {
    ...structuredClone(settings),
    backgroundVersion: versionOf(backgroundData()),
    configurationVersion: versionOf(configurationData()),
  };
}

/** `null` (no icon) or one of the names, without the spaces at the sides. */
function isOneOf(value: unknown, names: readonly string[]): boolean {
  return value === null || (typeof value === 'string' && names.includes(value.trim()));
}

function rangeError(field: string, value: unknown, from: number, to: number): MockFieldError[] {
  if (value === null || value === undefined) {
    return [{ field, code: ApiErrorCode.ValidationRequired }];
  }
  return Number.isInteger(value) && (value as number) >= from && (value as number) <= to
    ? []
    : [{ field, code: ApiErrorCode.ValidationOutOfRange, args: { from, to } }];
}

function answer(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
  return of(new HttpResponse({ status: 200, url: request.url, body: settingsAnswer() })).pipe(
    delay(300),
  );
}

const CATALOG_ICONS: readonly MapCatalogIcon[] = [
  catalogIcon(0, MapIconCategory.Template, MapBackgroundImage.BackgroundBeach, 'png'),
  ...Object.values(MapUmbrellaIcon).map((name, index) =>
    catalogIcon(index + 1, MapIconCategory.Umbrella, name),
  ),
];

function catalogIcon(
  number: number,
  category: MapIconCategory,
  name: string,
  extension = 'svg',
): MapCatalogIcon {
  return {
    id: `2e9d4c10-6b7a-4f8e-9d0c-1b2a3f4e5d${String(number).padStart(2, '0')}`,
    category,
    state: 'free',
    name,
    url: imageOf(name, extension),
    isDefault: number === 1,
  };
}

/** The icon of the catalogue with this number or id; without a url when there is none. */
export function mapCatalogIcon(icon: number | string): MapCatalogIcon {
  return (
    CATALOG_ICONS.find(({ id }, number) => number === icon || id === icon) ?? new MapCatalogIcon()
  );
}

/**
 * `GET /api/catalog/map/icon-catalog`: the icons of the catalogue, backgrounds included. 401 without
 * a valid access token.
 */
export const mapIconCatalogMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? of(new HttpResponse({ status: 200, url: request.url, body: CATALOG_ICONS })).pipe(delay(300))
    : unauthorized(request);

/**
 * `GET /api/catalog/map/settings`: everything the page shows, icons and backgrounds as names of the
 * frontend, with `backgroundVersion` and `configurationVersion`. 401 without a valid access token.
 */
export const mapSettingsMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> =>
  isAuthorized(request) ? answer(request) : unauthorized(request);

/**
 * `GET /api/catalog/map`: the whole map, settings as `GET /api/catalog/map/settings` and no spots.
 * 401 without a valid access token.
 */
export const mapLayoutMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? of(
        new HttpResponse({
          status: 200,
          url: request.url,
          body: { settings: settingsAnswer(), spots: [], sectors: [], beachElements: [] },
        }),
      ).pipe(delay(300))
    : unauthorized(request);

/**
 * `POST /api/catalog/map/background` with the image in the multipart field `file`: it becomes the
 * custom background (an object URL stands for the address of the backend's storage). 422
 * map.invalid_image for a type other than png, jpeg or webp, an empty file or one over 5 MB; 401 without a
 * valid access token.
 */
export const uploadMapBackgroundMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const image = request.body instanceof FormData ? request.body.get('file') : null;
  if (
    !(image instanceof File) ||
    !isUploadable(image, IMAGE_UPLOAD_TYPES, MAX_IMAGE_UPLOAD_MEGABYTES)
  ) {
    return problem(request, 422, ApiErrorCode.MapInvalidImage, {
      args: { maxBytes: MAX_BYTES, contentTypes: IMAGE_UPLOAD_TYPES },
    });
  }
  settings = {
    ...settings,
    background: { iconId: null, name: null, url: URL.createObjectURL(image), isCustom: true },
  };
  return answer(request);
};

/** `DELETE /api/catalog/map/background`: no background any more. 401 without a valid access token. */
export const removeMapBackgroundMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  settings = { ...settings, background: null };
  return answer(request);
};

/**
 * `PUT /api/catalog/map/update-background` with `backgroundName`, one of the frontend's backgrounds:
 * it replaces the uploaded one. 204 with the new `backgroundVersion` in `ETag`; 400
 * validation.required without a name, validation.invalid for another name; 409
 * `resource.version_conflict` when `If-Match` is not `backgroundVersion`; 401 without a valid access
 * token.
 */
export const updateMapBackgroundMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const name = (request.body as { backgroundName?: unknown } | null)?.backgroundName;
  const isMissing =
    name === undefined || name === null || (typeof name === 'string' && !name.trim());
  if (isMissing || typeof name !== 'string' || !isOneOf(name, Object.values(MapBackgroundImage))) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [
        {
          field: 'backgroundName',
          code: isMissing ? ApiErrorCode.ValidationRequired : ApiErrorCode.ValidationInvalid,
        },
      ],
    });
  }
  const conflict = versionConflict(request, backgroundData());
  if (conflict) {
    return conflict;
  }
  settings = { ...settings, background: background(name.trim()) };
  return savedWithVersion(request, backgroundData());
};

/**
 * `POST /api/catalog/map/reset`: the spots are deleted and the grid is emptied (0 rows, 0 items per
 * row), as the backend's `MapLayout.ClearGrid`; background, icons and tilt stay. 200 with the whole
 * map; 401 without a valid access token.
 */
export const resetMapMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  settings = { ...settings, rows: 0, columns: 0 };
  placedSpots = [];
  return of(
    new HttpResponse({
      status: 200,
      url: request.url,
      body: { settings: settingsAnswer(), spots: [], sectors: [], beachElements: [] },
    }),
  ).pipe(delay(300));
};

/**
 * `PUT /api/catalog/map/update-configuration` with every value of Imposta reticolo (MapGrid): rows,
 * items per row, tilt and the icons of the umbrella and of the 8 custom articles. 204 with the new
 * `configurationVersion` in `ETag`; 400 with validation.required / validation.out_of_range on a
 * number or validation.invalid on an unknown icon name; 409 `resource.version_conflict` when
 * `If-Match` is not `configurationVersion`; 409 `map.spots_outside_grid` with `args.rows` and
 * `args.columns`, the smallest grid, when a spot on the map would stay outside; 401 without a valid
 * access token.
 */
export const updateMapConfigurationMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const grid = (request.body ?? {}) as MapGrid;
  const articles = Array.isArray(grid.customArticleIcons) ? grid.customArticleIcons : [];
  const errors = [
    ...rangeError('rowQuantity', grid.rowQuantity, 1, MAX_MAP_ROW_QUANTITY),
    ...rangeError('maxRowItemQuantity', grid.maxRowItemQuantity, 1, MAX_MAP_ROW_ITEM_QUANTITY),
    ...rangeError('tiltDegrees', grid.tiltDegrees, MIN_MAP_TILT_DEGREES, MAX_MAP_TILT_DEGREES),
  ];
  if (
    !grid.umbrellaIcons ||
    !isOneOf(grid.umbrellaIcons.freeIcon, Object.values(MapUmbrellaIcon)) ||
    !isOneOf(grid.umbrellaIcons.occupiedIcon, OCCUPIED_UMBRELLA_ICONS)
  ) {
    errors.push({ field: 'umbrellaIcons', code: ApiErrorCode.ValidationInvalid });
  }
  const variants = new Set(articles.map((article) => article.variant));
  if (
    articles.length !== MAP_CUSTOM_ARTICLE_QUANTITY ||
    variants.size !== MAP_CUSTOM_ARTICLE_QUANTITY ||
    articles.some(
      (article) =>
        !Number.isInteger(article.variant) ||
        (article.variant as number) < 1 ||
        (article.variant as number) > MAP_CUSTOM_ARTICLE_QUANTITY ||
        !isOneOf(article.freeIcon, Object.values(MapMixedSpotIcon)) ||
        !isOneOf(article.occupiedIcon, Object.values(MapMixedSpotIcon)),
    )
  ) {
    errors.push({ field: 'customArticleIcons', code: ApiErrorCode.ValidationInvalid });
  }
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors,
    });
  }
  const conflict = versionConflict(request, configurationData());
  if (conflict) {
    return conflict;
  }
  const rows = Math.max(0, ...placedSpots.map(({ row }) => row));
  const columns = Math.max(0, ...placedSpots.map(({ column }) => column));
  if ((grid.rowQuantity ?? 0) < rows || (grid.maxRowItemQuantity ?? 0) < columns) {
    return problem(request, 409, ApiErrorCode.MapSpotsOutsideGrid, { args: { rows, columns } });
  }
  settings = {
    ...settings,
    rows: grid.rowQuantity,
    columns: grid.maxRowItemQuantity,
    tiltDegrees: grid.tiltDegrees,
    icons: {
      umbrella: {
        free: icon(grid.umbrellaIcons.freeIcon),
        occupied: icon(grid.umbrellaIcons.occupiedIcon),
      },
      customArticles: articles.map(({ variant, freeIcon, occupiedIcon }) =>
        article(variant, freeIcon, occupiedIcon),
      ),
    },
  };
  return savedWithVersion(request, configurationData());
};
