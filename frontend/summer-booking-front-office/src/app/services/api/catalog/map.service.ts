import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { FillMapCellsRequest } from '../../../entities/configuration/fill-map-cells-request';
import { MapBeachElement } from '../../../entities/configuration/map-beach-element';
import { MapSpot } from '../../../entities/configuration/map-spot';
import { UpdateMapSpotRequest } from '../../../entities/configuration/update-map-spot-request';
import { MapBackgroundImage } from '../../../entities/enums/map-background-image';
import { MapCatalogIcon } from '../../../entities/settings/map-configuration/map-catalog-icon';
import { MapGrid } from '../../../entities/settings/map-configuration/map-grid';
import { MapLayout } from '../../../entities/settings/map-configuration/map-layout';
import { MapSettings } from '../../../entities/settings/map-configuration/map-settings';
import { onlyFieldsOf } from '../only-fields-of';
import { ifMatch, versionOf } from '../versions/version-headers';

@Injectable({ providedIn: 'root' })
export class MapService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/catalog/map`;

  /** The whole map: grid settings and the spots placed on it. */
  readonly layout = (): Observable<MapLayout> => this.httpClient.get<MapLayout>(this.endpoint);

  /** The beach elements of the catalogue that can go on the map, in its order. */
  readonly beachElements = (): Observable<MapBeachElement[]> =>
    this.httpClient.get<MapBeachElement[]>(`${this.endpoint}/beach-elements`);

  readonly settings = (): Observable<MapSettings> =>
    this.httpClient.get<MapSettings>(`${this.endpoint}/settings`);

  /** The active icons of the catalogue of the map, backgrounds included. */
  readonly iconCatalog = (): Observable<MapCatalogIcon[]> =>
    this.httpClient.get<MapCatalogIcon[]>(`${this.endpoint}/icon-catalog`);

  /** The image goes as the `file` field of a multipart form. */
  readonly uploadBackground = (image: File): Observable<MapSettings> => {
    const form = new FormData();
    form.append('file', image);
    return this.httpClient.post<MapSettings>(`${this.endpoint}/background`, form);
  };

  readonly removeBackground = (): Observable<MapSettings> =>
    this.httpClient.delete<MapSettings>(`${this.endpoint}/background`);

  /**
   * One of the frontend's backgrounds, with `backgroundVersion`: it replaces the uploaded one.
   * Answers 204 with no body and the new `backgroundVersion`.
   */
  readonly updateBackground = (
    backgroundName: MapBackgroundImage,
    version: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .put<void>(
        `${this.endpoint}/update-background`,
        { backgroundName },
        { headers: ifMatch(version), observe: 'response' },
      )
      .pipe(map(versionOf));

  /**
   * Every value of Imposta reticolo, icons included, with `configurationVersion`. Answers 204 with no
   * body and the new `configurationVersion`.
   */
  readonly updateConfiguration = (
    grid: MapGrid,
    version: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .put<void>(`${this.endpoint}/update-configuration`, onlyFieldsOf(MapGrid, grid), {
        headers: ifMatch(version),
        observe: 'response',
      })
      .pipe(map(versionOf));

  /**
   * Puts an article in the cells, one spot each, numbered from `firstLabel`. Answers 201 with the spots
   * created.
   */
  readonly fillCells = (request: FillMapCellsRequest): Observable<MapSpot[]> =>
    this.httpClient.post<MapSpot[]>(
      `${this.endpoint}/spots`,
      onlyFieldsOf(FillMapCellsRequest, request),
    );

  /** Changes a spot already on the map: article, number or name, row, maximum, partner structures. */
  readonly updateSpot = (idSpot: string, request: UpdateMapSpotRequest): Observable<MapSpot> =>
    this.httpClient.put<MapSpot>(
      `${this.endpoint}/spots/${encodeURIComponent(idSpot)}`,
      onlyFieldsOf(UpdateMapSpotRequest, request),
    );

  /** Takes a spot away from the map: its cell is empty again. Answers 204 with no body. */
  readonly deleteSpot = (idSpot: string): Observable<void> =>
    this.httpClient.delete<void>(`${this.endpoint}/spots/${encodeURIComponent(idSpot)}`);

  /** Deletes the spots on the map and empties the grid (0 × 0); background, icons and tilt stay. */
  readonly reset = (): Observable<MapLayout> =>
    this.httpClient.post<MapLayout>(`${this.endpoint}/reset`, null);
}
