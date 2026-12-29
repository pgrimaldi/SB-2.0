import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { isUploadable } from '../../../behaviours/files/uploadable-file';
import { InventoryArticle } from '../../../entities/enums/inventory-article';
import { MapBackgroundImage } from '../../../entities/enums/map-background-image';
import { MapBeachElementCode } from '../../../entities/enums/map-beach-element-code';
import { MapIconCategory } from '../../../entities/enums/map-icon-category';
import { MapMixedSpotIcon } from '../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../entities/enums/map-umbrella-icon';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../../entities/configuration/beach-element-spot-type';
import { FillMapCellsRequest } from '../../../entities/configuration/fill-map-cells-request';
import { MapBeachElement } from '../../../entities/configuration/map-beach-element';
import { MAX_MAP_SPOT_LABEL_LENGTH } from '../../../entities/configuration/map-spot-limits';
import { MapSpot } from '../../../entities/configuration/map-spot';
import { UpdateMapSpotRequest } from '../../../entities/configuration/update-map-spot-request';
import { MapCatalogIcon } from '../../../entities/settings/map-configuration/map-catalog-icon';
import {
  ARTICLE_FREE_ICONS,
  ARTICLE_OCCUPIED_ICONS,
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
import { mapBackgroundUrl } from '../../../components/management/configuration/map-background';
import { mapIconUrl } from '../../../components/management/configuration/map-icon';
import { DEMO_PROPERTY } from '../properties/properties.mock';
import { INVENTORY_ARTICLES } from '../warehouse/warehouse.mock';
import { SECTORS } from './sectors-data.mock';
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
    url: chosen && mapIconUrl(chosen),
    isDefault: chosen === null,
  };
}

function background(name: string): MapBackground {
  return { iconId: null, name, url: mapBackgroundUrl(name), isCustom: false };
}

function article(
  variant: number | null,
  free: string | null = null,
  occupied: string | null = null,
): MapCustomArticleIcons {
  return { variant, icons: { free: icon(free), occupied: icon(occupied) } };
}

function spot(
  id: string,
  row: number,
  column: number,
  spotType: string,
  label: string,
  sectorId: string | null = null,
): MapSpot {
  return {
    id,
    row,
    column,
    rowSpan: 1,
    columnSpan: 1,
    spotType,
    label,
    sectorId,
    isArea: false,
    areaSeatCount: null,
    isAgreementOnly: false,
    rotationDegrees: 0,
    offsetX: 0,
    offsetY: 0,
    beachElementId: null,
    version: null,
  };
}

/**
 * The catalogue of the beach elements, with invented ids: the ten elements of the backend, with their
 * `code` and no picture.
 */
const BEACH_ELEMENTS: readonly MapBeachElement[] = (
  [
    [MapBeachElementCode.Walkway1, 'Passerella 1'],
    [MapBeachElementCode.Walkway2, 'Passerella 2'],
    [MapBeachElementCode.Walkway3, 'Passerella 3'],
    [MapBeachElementCode.Lawn, 'Prato'],
    [MapBeachElementCode.Shower, 'Doccia'],
    [MapBeachElementCode.Lifeguard, 'Guarda spiaggia'],
    [MapBeachElementCode.Plant, 'Pianta'],
    [MapBeachElementCode.Bar, 'Bar'],
    [MapBeachElementCode.Entrance, 'Ingresso'],
    [MapBeachElementCode.Tower, 'Torretta'],
  ] as const
).map(([code, name], index) => ({
  id: `3b9e6c40-2d1f-4a8b-9c7e-5f4a3b2c1d${String(index).padStart(2, '0')}`,
  code,
  name,
  iconUrl: null,
}));

const FIRST_SECTOR = SECTORS[0].idSector;

function placedSpotId(index: number): string {
  return `7d1e5a20-4c3b-4a9f-8e2d-1b0c9a8f7e${String(index).padStart(2, '0')}`;
}

function placedBeachElement(
  index: number,
  row: number,
  column: number,
  code: MapBeachElementCode,
): MapSpot {
  return {
    ...spot(placedSpotId(index), row, column, BEACH_ELEMENT_SPOT_TYPE, ''),
    label: null,
    beachElementId: BEACH_ELEMENTS.find((element) => element.code === code)?.id ?? null,
  };
}

/**
 * Spots already on the map, invented (row and column from 1): the grid cannot get smaller than them.
 * Umbrellas E14, without a sector, and in the first sector A1-A9 in the first row, B1-B5, C4-C6 and
 * D10-D11; Ticket, an area of 20 seats without a sector; beach elements: a walkway down column 12, plants, a lawn of 2 x 2 cells, a shower and a lifeguard.
 */
let placedSpots: readonly MapSpot[] = [
  spot(placedSpotId(1), 5, 14, 'umbrella', 'E14'),
  spot(placedSpotId(2), 2, 3, 'umbrella', 'B3', FIRST_SECTOR),
  ...Array.from({ length: 8 }, (_, index) =>
    spot(placedSpotId(3 + index), 1, 2 + index, 'umbrella', `A${2 + index}`, FIRST_SECTOR),
  ),
  ...[4, 5, 6].map((column, index) =>
    spot(placedSpotId(11 + index), 3, column, 'umbrella', `C${column}`, FIRST_SECTOR),
  ),
  ...[10, 11].map((column, index) =>
    spot(placedSpotId(14 + index), 4, column, 'umbrella', `D${column}`, FIRST_SECTOR),
  ),
  ...Array.from({ length: 6 }, (_, index) =>
    placedBeachElement(16 + index, 1 + index, 12, MapBeachElementCode.Walkway1),
  ),
  placedBeachElement(22, 3, 1, MapBeachElementCode.Plant),
  placedBeachElement(23, 4, 1, MapBeachElementCode.Plant),
  placedBeachElement(24, 6, 16, MapBeachElementCode.Plant),
  placedBeachElement(25, 3, 13, MapBeachElementCode.Shower),
  placedBeachElement(26, 1, 16, MapBeachElementCode.Lifeguard),
  ...[
    [5, 1],
    [5, 2],
    [6, 1],
    [6, 2],
  ].map(([row, column], index) =>
    placedBeachElement(27 + index, row, column, MapBeachElementCode.Lawn),
  ),
  spot(placedSpotId(31), 1, 1, 'umbrella', 'A1', FIRST_SECTOR),
  ...[1, 2, 4, 5].map((column, index) =>
    spot(placedSpotId(32 + index), 2, column, 'umbrella', `B${column}`, FIRST_SECTOR),
  ),
  {
    ...spot(placedSpotId(36), 5, 10, InventoryArticle.Ticket, 'Ticket'),
    isArea: true,
    areaSeatCount: 20,
  },
];
/** The spots on the map now that can be booked (not the beach elements), for the other mocks. */
export function mapSpotIds(): readonly string[] {
  return placedSpots.flatMap(({ id, beachElementId }) =>
    id !== null && beachElementId === null ? [id] : [],
  );
}

/** A spot on the map, for the other mocks. */
export function mapSpotOf(id: string): MapSpot | undefined {
  return placedSpots.find((placed) => placed.id === id);
}

/** The spot on the map with that name, for the bookings of the other mocks. */
export function mapSpotIdNamed(name: string): string | undefined {
  return placedSpots.find(({ label }) => label === name)?.id ?? undefined;
}

/** What the change of a spot writes: its version covers these data only. */
function spotData({
  spotType,
  label,
  sectorId,
  areaSeatCount,
  isAgreementOnly,
  beachElementId,
}: MapSpot): unknown {
  return { spotType, label, sectorId, areaSeatCount, isAgreementOnly, beachElementId };
}

function withVersion(placed: MapSpot): MapSpot {
  return { ...placed, version: versionOf(spotData(placed)) };
}

/** Spots with bookings from today on (invented: B3, A3, A4, A6, A8, C5, D10): their article cannot change. */
export const BOOKED_SPOT_IDS: readonly string[] = [2, 4, 5, 7, 9, 12, 14].map(placedSpotId);

/** Invented: every area has this many seats booked, in `AREA_BOOKED_IN_DAYS` days from today. */
const AREA_BOOKED_SEATS = 3;
const AREA_BOOKED_IN_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The settings as the backend keeps them: the versions are worked out for every answer. */
let settings: Omit<MapSettings, 'backgroundVersion' | 'configurationVersion'> = {
  rows: 6,
  columns: 16,
  tiltDegrees: 0,
  backgroundColor: null,
  background: background(MapBackgroundImage.BackgroundBeach),
  icons: {
    umbrella: {
      free: icon(MapUmbrellaIcon.Umbrella1),
      occupied: icon(MapMixedSpotIcon.MixedSpot1),
    },
    customArticles: [
      article(1, MapMixedSpotIcon.MixedSpot2, MapMixedSpotIcon.MixedSpot3),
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
 * `GET /api/catalog/map`: settings as `GET /api/catalog/map/settings`, the spots placed, each with its
 * version, and the beach elements they use. 401 without a valid access token.
 */
export const mapLayoutMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? of(
        new HttpResponse({
          status: 200,
          url: request.url,
          body: {
            settings: settingsAnswer(),
            spots: placedSpots.map(withVersion),
            sectors: SECTORS.map(({ idSector, sectorName, sortOrder }) => ({
              id: idSector,
              name: sectorName,
              sortOrder,
            })),
            beachElements: BEACH_ELEMENTS.filter(({ id }) =>
              placedSpots.some(({ beachElementId }) => beachElementId === id),
            ),
          },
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
        !isOneOf(article.freeIcon, ARTICLE_FREE_ICONS) ||
        !isOneOf(article.occupiedIcon, ARTICLE_OCCUPIED_ICONS),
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
  const rows = Math.max(0, ...placedSpots.map(({ row }) => row ?? 0));
  const columns = Math.max(0, ...placedSpots.map(({ column }) => column ?? 0));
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

function isCell(cell: unknown): cell is { row: number; column: number } {
  const { row, column } = (cell ?? {}) as Record<string, unknown>;
  return Number.isInteger(row) && Number.isInteger(column);
}

/** As the backend's validator: some cells, at most the whole biggest grid, none twice. */
function cellsErrorOf(cells: unknown[]): MockFieldError | null {
  if (cells.length === 0) {
    return { field: 'cells', code: ApiErrorCode.ValidationRequired };
  }
  const keys = new Set(cells.filter(isCell).map(({ row, column }) => `${row}-${column}`));
  return cells.length > MAX_MAP_ROW_QUANTITY * MAX_MAP_ROW_ITEM_QUANTITY ||
    !cells.every(isCell) ||
    keys.size !== cells.length
    ? { field: 'cells', code: ApiErrorCode.ValidationInvalid }
    : null;
}

/** The cell is under the spot, also one of the cells a beach element covers. */
function covers(
  { row, column, rowSpan, columnSpan }: MapSpot,
  cell: { row: number; column: number },
): boolean {
  return (
    row !== null &&
    column !== null &&
    cell.row >= row &&
    cell.row < row + (rowSpan ?? 1) &&
    cell.column >= column &&
    cell.column < column + (columnSpan ?? 1)
  );
}

/**
 * The numbers or names of `count` spots from the first, as the backend's `MapLabelSequence`: A1 gives
 * A1, A2…, A01 gives A01, A02…, A gives A1, A2…; one spot keeps the first as it is.
 */
function labelSequence(first: string, count: number): string[] {
  if (count === 1) {
    return [first];
  }
  const match = /^(.*?)(\d{1,9})$/.exec(first);
  const prefix = match ? match[1] : first;
  const start = match ? Number(match[2]) : 1;
  const width = match?.[2].startsWith('0') ? match[2].length : 1;
  return Array.from({ length: count }, (_, i) => prefix + String(start + i).padStart(width, '0'));
}

/**
 * `POST /api/catalog/map/spots`: an article in the chosen cells, one spot each, as the backend's
 * `MapEditorService.FillAsync` (a beach element goes to `fillWithBeachElementMock`). With one cell the
 * spot takes `firstLabel` as it is, with more the numbers follow it (`labelSequence`) in the order of
 * `numbering`. 400 validation.failed on the fields (`cells`, `spotType`,
 * `firstLabel`, `areaSeatCount` of an area), 422 map.cell_outside_grid, 409 map.cell_occupied, 409
 * map.label_taken with `{ label }` (without telling capitals from small letters), 404
 * catalog.sector_not_found, 401 without a valid access token. 201 with the spots created.
 */
export const fillMapCellsMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<FillMapCellsRequest>;
  const cells: unknown[] = Array.isArray(body.cells) ? body.cells : [];
  if (body.spotType === BEACH_ELEMENT_SPOT_TYPE) {
    return fillWithBeachElementMock(request, body, cells);
  }
  const article = INVENTORY_ARTICLES.find(
    ({ code, mapPlaceable }) => mapPlaceable && code === body.spotType,
  );
  const label = typeof body.firstLabel === 'string' ? body.firstLabel.trim() : '';
  const errors: MockFieldError[] = [];
  const cellsError = cellsErrorOf(cells);
  if (cellsError) {
    errors.push(cellsError);
  }
  if (!article) {
    errors.push({ field: 'spotType', code: ApiErrorCode.ValidationInvalid });
  }
  if (!label) {
    errors.push({ field: 'firstLabel', code: ApiErrorCode.ValidationRequired });
  } else if ((body.firstLabel ?? '').length > MAX_MAP_SPOT_LABEL_LENGTH) {
    errors.push({
      field: 'firstLabel',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: MAX_MAP_SPOT_LABEL_LENGTH },
    });
  }
  const areaSeatCount = body.areaSeatCount ?? null;
  if (article?.isArea && areaSeatCount !== null) {
    if (!Number.isInteger(areaSeatCount) || areaSeatCount <= 0) {
      errors.push({
        field: 'areaSeatCount',
        code: ApiErrorCode.ValidationOutOfRange,
        args: { value: 0 },
      });
    }
  }
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  for (const cell of cells.filter(isCell)) {
    if (
      cell.row < 1 ||
      cell.row > (settings.rows ?? 0) ||
      cell.column < 1 ||
      cell.column > (settings.columns ?? 0)
    ) {
      return problem(request, 422, ApiErrorCode.MapCellOutsideGrid, { args: { ...cell } });
    }
    if (placedSpots.some((placed) => covers(placed, cell))) {
      return problem(request, 409, ApiErrorCode.MapCellOccupied, { args: { ...cell } });
    }
  }
  const sectorId = body.sectorId ?? null;
  if (
    sectorId !== null &&
    !SECTORS.some(
      ({ idSector, propertyId }) => idSector === sectorId && propertyId === DEMO_PROPERTY.id,
    )
  ) {
    return problem(request, 404, ApiErrorCode.CatalogSectorNotFound);
  }
  // As the backend's `Order`: row by row (or column by column with `vertical`), the rows from the sea
  // or from inland, each from the left or from the right; without `numbering` row by row, sea, left.
  const { vertical = false, leftToRight = true, seaToInland = true } = body.numbering ?? {};
  const rowKey = ({ row }: { row: number }) => (seaToInland ? row : -row);
  const columnKey = ({ column }: { column: number }) => (leftToRight ? column : -column);
  const ordered = cells
    .filter(isCell)
    .sort((a, b) =>
      vertical
        ? columnKey(a) - columnKey(b) || rowKey(a) - rowKey(b)
        : rowKey(a) - rowKey(b) || columnKey(a) - columnKey(b),
    );
  const labels = labelSequence(label, ordered.length);
  if (labels.some(({ length }) => length > MAX_MAP_SPOT_LABEL_LENGTH)) {
    return problem(request, 400, ApiErrorCode.ValidationInvalid);
  }
  const taken = labels.find((generated) =>
    placedSpots.some((placed) => placed.label?.toLowerCase() === generated.toLowerCase()),
  );
  if (taken !== undefined) {
    return problem(request, 409, ApiErrorCode.MapLabelTaken, { args: { label: taken } });
  }
  const created = ordered.map((cell, index): MapSpot => ({
    ...spot(crypto.randomUUID(), cell.row, cell.column, article?.code ?? '', labels[index]),
    sectorId,
    isArea: !!article?.isArea,
    areaSeatCount: article?.isArea ? areaSeatCount : null,
    isAgreementOnly: body.isAgreementOnly === true,
  }));
  placedSpots = [...placedSpots, ...created];
  return of(
    new HttpResponse({ status: 201, url: request.url, body: created.map(withVersion) }),
  ).pipe(delay(300));
};

/**
 * `POST /api/catalog/map/spots` with a beach element, as the backend's `BeachElementAsync`: one spot
 * that covers all the chosen cells, which must form a rectangle. 400 validation.failed on `cells` and
 * `beachElementId`, 422 map.cell_outside_grid, 409 map.cell_occupied, 404
 * map.beach_element_not_found, 422 map.selection_not_rectangular. 201 with the spot created.
 */
function fillWithBeachElementMock(
  request: HttpRequest<unknown>,
  body: Partial<FillMapCellsRequest>,
  cells: unknown[],
): Observable<HttpEvent<unknown>> {
  const errors: MockFieldError[] = [];
  const cellsError = cellsErrorOf(cells);
  if (cellsError) {
    errors.push(cellsError);
  }
  if (!body.beachElementId) {
    errors.push({ field: 'beachElementId', code: ApiErrorCode.ValidationRequired });
  }
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const chosen = cells.filter(isCell);
  for (const cell of chosen) {
    if (
      cell.row < 1 ||
      cell.row > (settings.rows ?? 0) ||
      cell.column < 1 ||
      cell.column > (settings.columns ?? 0)
    ) {
      return problem(request, 422, ApiErrorCode.MapCellOutsideGrid, { args: { ...cell } });
    }
    if (placedSpots.some((placed) => covers(placed, cell))) {
      return problem(request, 409, ApiErrorCode.MapCellOccupied, { args: { ...cell } });
    }
  }
  const element = BEACH_ELEMENTS.find(({ id }) => id === body.beachElementId);
  if (!element) {
    return problem(request, 404, ApiErrorCode.MapBeachElementNotFound);
  }
  const top = Math.min(...chosen.map(({ row }) => row));
  const left = Math.min(...chosen.map(({ column }) => column));
  const rowSpan = Math.max(...chosen.map(({ row }) => row)) - top + 1;
  const columnSpan = Math.max(...chosen.map(({ column }) => column)) - left + 1;
  if (rowSpan * columnSpan !== chosen.length) {
    return problem(request, 422, ApiErrorCode.MapSelectionNotRectangular);
  }
  const created: MapSpot = {
    ...spot(crypto.randomUUID(), top, left, BEACH_ELEMENT_SPOT_TYPE, ''),
    rowSpan,
    columnSpan,
    label: null,
    beachElementId: element.id,
  };
  placedSpots = [...placedSpots, created];
  return of(new HttpResponse({ status: 201, url: request.url, body: [withVersion(created)] })).pipe(
    delay(300),
  );
}

/**
 * `GET /api/catalog/map/beach-elements`: the elements of the catalogue, in its order. 401 without a
 * valid access token.
 */
export const beachElementsMock = (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> =>
  isAuthorized(request)
    ? of(
        new HttpResponse({ status: 200, url: request.url, body: structuredClone(BEACH_ELEMENTS) }),
      ).pipe(delay(300))
    : unauthorized(request);

/**
 * `PUT /api/catalog/map/spots/{id}`: the spot keeps its id and cells and takes the article or the
 * beach element of the body, with the version of the spot in `If-Match` (409
 * resource.version_conflict after 404 map.spot_not_found, `ETag` on success). An article: 400
 * validation.failed on `spotType`, `label` and `areaSeatCount`, 422 map.spot_spans_cells on an element
 * that covers more cells, 409 map.label_taken with `{ label }` (other spots, without telling capitals
 * from small letters), 404 catalog.sector_not_found, 409 map.area_overbooked with `{ day, seats }`
 * when the maximum of an area goes below `AREA_BOOKED_SEATS`, unless `force=true`. A beach element:
 * `changeToBeachElementMock`. 401 without a valid access token. 200 with the spot.
 */
export const updateMapSpotMock = (
  request: HttpRequest<unknown>,
  idSpot: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const body = (request.body ?? {}) as Partial<UpdateMapSpotRequest>;
  if (body.spotType === BEACH_ELEMENT_SPOT_TYPE) {
    return changeToBeachElementMock(request, idSpot, body);
  }
  const article = INVENTORY_ARTICLES.find(
    ({ code, mapPlaceable }) => mapPlaceable && code === body.spotType,
  );
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  const seats = body.areaSeatCount ?? null;
  const errors: MockFieldError[] = [];
  if (!article) {
    errors.push({ field: 'spotType', code: ApiErrorCode.ValidationInvalid });
  }
  if (!label) {
    errors.push({ field: 'label', code: ApiErrorCode.ValidationRequired });
  } else if ((body.label ?? '').length > MAX_MAP_SPOT_LABEL_LENGTH) {
    errors.push({
      field: 'label',
      code: ApiErrorCode.ValidationMaxLength,
      args: { max: MAX_MAP_SPOT_LABEL_LENGTH },
    });
  }
  if (seats !== null && (!Number.isInteger(seats) || seats <= 0)) {
    errors.push({
      field: 'areaSeatCount',
      code: ApiErrorCode.ValidationOutOfRange,
      args: { value: 0 },
    });
  }
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const spot = placedSpots.find(({ id }) => id === idSpot);
  if (!spot) {
    return problem(request, 404, ApiErrorCode.MapSpotNotFound);
  }
  const conflict = versionConflict(request, spotData(spot));
  if (conflict) {
    return conflict;
  }
  if (article?.code !== spot.spotType && spot.id !== null && BOOKED_SPOT_IDS.includes(spot.id)) {
    return problem(request, 409, ApiErrorCode.MapSpotBooked);
  }
  if ((spot.rowSpan ?? 1) > 1 || (spot.columnSpan ?? 1) > 1) {
    return problem(request, 422, ApiErrorCode.MapSpotSpansCells);
  }
  if (
    placedSpots.some(
      (placed) => placed.id !== idSpot && placed.label?.toLowerCase() === label.toLowerCase(),
    )
  ) {
    return problem(request, 409, ApiErrorCode.MapLabelTaken, { args: { label } });
  }
  const sectorId = body.sectorId ?? null;
  if (
    sectorId !== null &&
    !SECTORS.some(
      ({ idSector, propertyId }) => idSector === sectorId && propertyId === DEMO_PROPERTY.id,
    )
  ) {
    return problem(request, 404, ApiErrorCode.CatalogSectorNotFound);
  }
  if (
    request.params.get('force') !== 'true' &&
    article?.code === spot.spotType &&
    spot.isArea &&
    seats !== null &&
    (spot.areaSeatCount === null || seats < spot.areaSeatCount) &&
    seats < AREA_BOOKED_SEATS
  ) {
    return problem(request, 409, ApiErrorCode.MapAreaOverbooked, {
      args: {
        day: new Date(Date.now() + AREA_BOOKED_IN_DAYS * DAY_MS).toISOString().slice(0, 10),
        seats: AREA_BOOKED_SEATS,
      },
    });
  }
  return changedSpot(request, {
    ...spot,
    spotType: article?.code ?? spot.spotType,
    label,
    sectorId,
    isArea: !!article?.isArea,
    areaSeatCount: article?.isArea ? seats : null,
    isAgreementOnly: body.isAgreementOnly === true,
    beachElementId: null,
  });
};

/**
 * `PUT /api/catalog/map/spots/{id}` with `spotType` `beach_element`: the spot becomes the element,
 * without number, row, seats and partner structures (those of the body are ignored). 400
 * validation.failed on `beachElementId`, 404 map.spot_not_found, 404 map.beach_element_not_found.
 */
function changeToBeachElementMock(
  request: HttpRequest<unknown>,
  idSpot: string,
  body: Partial<UpdateMapSpotRequest>,
): Observable<HttpEvent<unknown>> {
  if (!body.beachElementId) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, {
      errors: [{ field: 'beachElementId', code: ApiErrorCode.ValidationRequired }],
    });
  }
  const spot = placedSpots.find(({ id }) => id === idSpot);
  if (!spot) {
    return problem(request, 404, ApiErrorCode.MapSpotNotFound);
  }
  const conflict = versionConflict(request, spotData(spot));
  if (conflict) {
    return conflict;
  }
  if (spot.id !== null && BOOKED_SPOT_IDS.includes(spot.id)) {
    return problem(request, 409, ApiErrorCode.MapSpotBooked);
  }
  const element = BEACH_ELEMENTS.find(({ id }) => id === body.beachElementId);
  if (!element) {
    return problem(request, 404, ApiErrorCode.MapBeachElementNotFound);
  }
  return changedSpot(request, {
    ...spot,
    spotType: BEACH_ELEMENT_SPOT_TYPE,
    label: null,
    sectorId: null,
    isArea: false,
    areaSeatCount: null,
    isAgreementOnly: false,
    beachElementId: element.id,
  });
}

/** The spot takes the place of the one with its id: 200 with it. */
function changedSpot(
  request: HttpRequest<unknown>,
  changed: MapSpot,
): Observable<HttpEvent<unknown>> {
  placedSpots = placedSpots.map((placed) => (placed.id === changed.id ? changed : placed));
  return savedWithVersion(request, spotData(changed), withVersion(changed), 200);
}

/**
 * `DELETE /api/catalog/map/spots/{id}`: the spot goes away and its cell is empty again. 404
 * map.spot_not_found, 401 without a valid access token. 204 with no body.
 */
export const deleteMapSpotMock = (
  request: HttpRequest<unknown>,
  idSpot: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  if (!placedSpots.some(({ id }) => id === idSpot)) {
    return problem(request, 404, ApiErrorCode.MapSpotNotFound);
  }
  placedSpots = placedSpots.filter(({ id }) => id !== idSpot);
  return of(new HttpResponse({ status: 204, url: request.url })).pipe(delay(300));
};
