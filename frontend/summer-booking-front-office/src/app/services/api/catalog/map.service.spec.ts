import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { FillMapCellsRequest } from '../../../entities/configuration/fill-map-cells-request';
import { UpdateMapSpotRequest } from '../../../entities/configuration/update-map-spot-request';
import { HttpMethod } from '../../../entities/enums/http-method';
import { MapBackgroundImage } from '../../../entities/enums/map-background-image';
import { MapMixedSpotIcon } from '../../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../../entities/enums/map-umbrella-icon';
import { DEFAULT_MAP_GRID, MapGrid } from '../../../entities/settings/map-configuration/map-grid';
import { MapLayout } from '../../../entities/settings/map-configuration/map-layout';
import { MapSettings } from '../../../entities/settings/map-configuration/map-settings';
import { MapService } from './map.service';

describe('MapService', () => {
  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return {
      map: TestBed.inject(MapService),
      controller: TestBed.inject(HttpTestingController),
    };
  };

  it('should read the whole map without parameters', () => {
    const { map, controller } = setup();
    const layout: MapLayout = {
      settings: { ...new MapSettings(), rows: 6, columns: 16, tiltDegrees: 8 },
      spots: [],
      sectors: [],
      beachElements: [],
    };
    let answer: MapLayout | undefined;

    map.layout().subscribe((read) => (answer = read));

    const request = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/catalog/map`,
    );
    expect(request.request.params.keys()).toEqual([]);
    request.flush(layout);
    expect(answer).toEqual(layout);
    controller.verify();
  });

  it('should send only the fields of the request to put an article in the cells', () => {
    const { map, controller } = setup();
    const request: FillMapCellsRequest = {
      cells: [{ row: 2, column: 3 }],
      spotType: 'sunbed_area',
      firstLabel: 'A1',
      sectorId: 'f1',
      areaSeatCount: 30,
      isAgreementOnly: true,
      beachElementId: null,
      numbering: { vertical: false, leftToRight: false, seaToInland: true },
    };

    map.fillCells({ ...request, extra: true } as FillMapCellsRequest).subscribe();

    const sent = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post && url === `${environment.apiBaseUrl}/catalog/map/spots`,
    );
    expect(sent.request.body).toEqual(request);
    controller.verify();
  });

  it('should send the change of a spot with its id in the path, only the fields of the request and its version', () => {
    const { map, controller } = setup();
    const request: UpdateMapSpotRequest = {
      spotType: 'tent',
      label: 'A1',
      sectorId: 'f1',
      areaSeatCount: null,
      isAgreementOnly: false,
      beachElementId: null,
    };

    map.updateSpot('s/1', { ...request, extra: true } as UpdateMapSpotRequest, 'v1').subscribe();

    const sent = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Put && url === `${environment.apiBaseUrl}/catalog/map/spots/s%2F1`,
    );
    expect(sent.request.body).toEqual(request);
    expect(sent.request.headers.get('If-Match')).toBe('"v1"');
    controller.verify();
  });

  it('should delete a spot with its id in the path', () => {
    const { map, controller } = setup();

    map.deleteSpot('s1').subscribe();

    controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Delete && url === `${environment.apiBaseUrl}/catalog/map/spots/s1`,
    );
    controller.verify();
  });

  it('should read the beach elements without parameters', () => {
    const { map, controller } = setup();

    map.beachElements().subscribe();

    const { request } = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/catalog/map/beach-elements`,
    );
    expect(request.params.keys()).toEqual([]);
    controller.verify();
  });

  it('should read the settings without parameters', () => {
    const { map, controller } = setup();
    const settings: MapSettings = { ...new MapSettings(), rows: 6, columns: 16, tiltDegrees: 8 };
    let answer: MapSettings | undefined;

    map.settings().subscribe((read) => (answer = read));

    const request = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/catalog/map/settings`,
    );
    expect(request.request.params.keys()).toEqual([]);
    request.flush(settings);
    expect(answer).toEqual(settings);
    controller.verify();
  });

  it('should read the icons of the catalogue without parameters', () => {
    const { map, controller } = setup();

    map.iconCatalog().subscribe();

    const { request } = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get && url === `${environment.apiBaseUrl}/catalog/map/icon-catalog`,
    );
    expect(request.params.keys()).toEqual([]);
    controller.verify();
  });

  it('should send the custom background as the file field of a multipart form', () => {
    const { map, controller } = setup();
    const image = new File(['png'], 'sfondo.png', { type: 'image/png' });

    map.uploadBackground(image).subscribe();

    const request = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post && url === `${environment.apiBaseUrl}/catalog/map/background`,
    ).request;
    expect(request.body).toBeInstanceOf(FormData);
    expect((request.body as FormData).get('file')).toBe(image);
    controller.verify();
  });

  it('should remove the custom background without a body', () => {
    const { map, controller } = setup();

    map.removeBackground().subscribe();

    const request = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Delete && url === `${environment.apiBaseUrl}/catalog/map/background`,
    ).request;
    expect(request.body).toBeNull();
    controller.verify();
  });

  it('should send the name of the chosen background with the version of the background', () => {
    const { map, controller } = setup();
    let version: string | null | undefined;

    map
      .updateBackground(MapBackgroundImage.BackgroundBoardwalk, 'b1')
      .subscribe((saved) => (version = saved));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Put &&
        url === `${environment.apiBaseUrl}/catalog/map/update-background`,
    );
    expect(call.request.body).toEqual({ backgroundName: MapBackgroundImage.BackgroundBoardwalk });
    expect(call.request.headers.get('If-Match')).toBe('"b1"');
    call.flush(null, { status: 204, statusText: 'No Content', headers: { ETag: '"b2"' } });
    expect(version).toBe('b2');
    controller.verify();
  });

  it('should send every value of the grid, icons included, and nothing else, with the version of the configuration', () => {
    const { map, controller } = setup();
    const grid: MapGrid = {
      ...DEFAULT_MAP_GRID,
      rowQuantity: 6,
      maxRowItemQuantity: 16,
      tiltDegrees: 8,
      umbrellaIcons: {
        freeIcon: MapUmbrellaIcon.Umbrella1,
        occupiedIcon: MapMixedSpotIcon.MixedSpot1,
      },
    };

    let version: string | null | undefined;

    map
      .updateConfiguration({ ...grid, extraField: 'not sent' } as MapGrid, 'c1')
      .subscribe((saved) => (version = saved));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Put &&
        url === `${environment.apiBaseUrl}/catalog/map/update-configuration`,
    );
    expect(call.request.body).toEqual(grid);
    expect(call.request.headers.get('If-Match')).toBe('"c1"');
    call.flush(null, { status: 204, statusText: 'No Content', headers: { ETag: '"c2"' } });
    expect(version).toBe('c2');
    controller.verify();
  });

  it('should reset the map without a body', () => {
    const { map, controller } = setup();

    map.reset().subscribe();

    const request = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post && url === `${environment.apiBaseUrl}/catalog/map/reset`,
    ).request;
    expect(request.body).toBeNull();
    controller.verify();
  });
});
