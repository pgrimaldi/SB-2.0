import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { MapBeachElementCode } from '../../../../entities/enums/map-beach-element-code';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ComboboxItem } from '../../../../entities/combobox/combobox-item';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../../../entities/configuration/beach-element-spot-type';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { UpdateMapSpotRequest } from '../../../../entities/configuration/update-map-spot-request';
import { ApiFieldError, ApiProblemArgs } from '../../../../entities/errors/api-problem';
import { WarehouseArticle } from '../../../../entities/warehouse/warehouse-article';
import { MapService } from '../../../../services/api/catalog/map.service';
import { SectorService } from '../../../../services/api/catalog/sector.service';
import { WarehouseService } from '../../../../services/api/warehouse/warehouse.service';
import { ConfigurationPanel } from './configuration-panel';

const ARTICLES: WarehouseArticle[] = [
  { code: 'umbrella', mapPlaceable: true, isArea: false },
  { code: 'gazebo', mapPlaceable: false, isArea: false },
  { code: 'sunbed_area', mapPlaceable: true, isArea: true },
  { code: 'custom_article1', mapPlaceable: true, isArea: false },
];

const SECTORS: ComboboxItem[] = [
  { id: 'f1', value: 'Fila 1' },
  { id: 'f2', value: 'Altre file' },
];

const BEACH_ELEMENTS: MapBeachElement[] = [
  { id: 'b1', code: MapBeachElementCode.Shower, name: 'Doccia', iconUrl: null },
  { id: 'b2', code: null, name: 'Ombrellone gigante', iconUrl: 'https://cdn.example/umbrella.png' },
  { id: 'b3', code: MapBeachElementCode.Bar, name: 'Bar', iconUrl: null },
];

/** An umbrella already on the map, in the cell 2-3. */
const SPOT: MapSpot = {
  ...new MapSpot(),
  id: 's1',
  row: 2,
  column: 3,
  spotType: 'umbrella',
  label: 'A1',
  sectorId: 'f1',
  isAgreementOnly: true,
  version: 'v1',
};

const refusal = (
  status: number,
  code: string,
  args?: ApiProblemArgs,
  errors?: readonly ApiFieldError[],
) => throwError(() => new HttpErrorResponse({ status, error: { status, code, args, errors } }));

describe('ConfigurationPanel', () => {
  const setup = async (
    answers: Observable<WarehouseArticle[]>[],
    sectorAnswers: Observable<ComboboxItem[]>[] = [of(SECTORS)],
    isWriteDenied = false,
    saveAnswers: Observable<MapSpot[]>[] = [],
    changeAnswers: Observable<MapSpot>[] = [],
    deleteAnswers: Observable<void>[] = [],
  ) => {
    const inventoryArticles = vi.fn(() => answers.shift()!);
    const sectorCombobox = vi.fn(() => sectorAnswers.shift() ?? of(SECTORS));
    const fillCells = vi.fn((_request: FillMapCellsRequest) => saveAnswers.shift()!);
    const updateSpot = vi.fn(
      (
        _idSpot: string,
        _request: UpdateMapSpotRequest,
        _version: string | null,
        _force?: boolean,
      ) => changeAnswers.shift()!,
    );
    const deleteSpot = vi.fn((_idSpot: string) => deleteAnswers.shift()!);
    const beachElements = vi.fn(() => of(BEACH_ELEMENTS));
    // jsdom has no matchMedia.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      })),
    );
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: WarehouseService, useValue: { inventoryArticles } },
        { provide: MapService, useValue: { fillCells, updateSpot, deleteSpot, beachElements } },
        { provide: SectorService, useValue: { sectorCombobox } },
        { provide: PermissionBehaviour, useValue: { isDenied: () => signal(isWriteDenied) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const fixture = TestBed.createComponent(ConfigurationPanel);
    const open = async (isOpen: boolean) => {
      fixture.componentRef.setInput('open', isOpen);
      await fixture.whenStable();
    };
    const articles = () =>
      [
        ...document.querySelectorAll(
          'app-configuration-article-tab .configuration__article__tab__articles app-checkbox',
        ),
      ].map((box) => box.textContent?.trim());
    const areas = () =>
      [
        ...document.querySelectorAll(
          'app-configuration-article-tab .configuration__article__tab__area app-checkbox',
        ),
      ].map((box) => box.textContent?.trim());
    const retry = () => [
      ...document.querySelectorAll<HTMLButtonElement>('.configuration__panel__error button'),
    ];
    const buttons = () => [
      ...document.querySelectorAll<HTMLButtonElement>('.side__panel__buttons app-button button'),
    ];
    const click = async (button: HTMLElement) => {
      button.click();
      await fixture.whenStable();
    };
    const tab = () => document.querySelector<HTMLElement>('app-configuration-article-tab')!;
    const tick = (name: string) =>
      click(
        [...tab().querySelectorAll<HTMLElement>('app-checkbox')]
          .find((box) => box.textContent?.trim() === name)!
          .querySelector<HTMLInputElement>('input')!,
      );
    const type = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const isOff = (name: string) =>
      [...tab().querySelectorAll<HTMLElement>('app-checkbox')]
        .find((box) => box.textContent?.trim() === name)!
        .querySelector<HTMLInputElement>('input')!.disabled;
    const labelField = () => tab().querySelector<HTMLElement>('app-filled-text-field')!;
    const typeLabel = (text: string) => type(labelField().querySelector('input')!, text);
    const chooseSector = async () => {
      await click(tab().querySelector<HTMLElement>('app-filled-select mat-select')!);
      await click(document.querySelector<HTMLElement>('mat-option')!);
    };
    return {
      fixture,
      open,
      articles,
      areas,
      retry,
      buttons,
      click,
      tab,
      tick,
      isOff,
      type,
      labelField,
      typeLabel,
      chooseSector,
      inventoryArticles,
      sectorCombobox,
      fillCells,
      updateSpot,
      deleteSpot,
      beachElements,
    };
  };

  it('should read the articles once, at the first opening', async () => {
    const { open, inventoryArticles } = await setup([of(ARTICLES)]);

    await open(true);
    await open(false);
    await open(true);
    expect(inventoryArticles).toHaveBeenCalledTimes(1);
    await open(false);
  });

  it('should show the error of the read with Riprova, which reads again', async () => {
    const { open, articles, retry, inventoryArticles } = await setup([
      refusal(500, ApiErrorCode.ServerUnexpected),
      of(ARTICLES),
    ]);

    await open(true);
    expect(articles()).toEqual([]);
    expect(retry()).toHaveLength(1);

    retry()[0].click();
    await open(true);
    expect(inventoryArticles).toHaveBeenCalledTimes(2);
    expect(articles()).toEqual(['Ombrellone', 'Articolo personalizzato 1']);
    await open(false);
  });

  it('should give no Riprova to who may not read the articles', async () => {
    const { open, retry } = await setup([refusal(403, ApiErrorCode.AuthForbidden)]);

    await open(true);
    expect(document.querySelector('.configuration__panel__error__text')).not.toBeNull();
    expect(retry()).toHaveLength(0);
    await open(false);
  });

  it('should read the rows and sectors at every opening, and again on the field after an error', async () => {
    const { fixture, open, buttons, click, sectorCombobox } = await setup(
      [of(ARTICLES)],
      [refusal(500, ApiErrorCode.ServerUnexpected), of(SECTORS), of(SECTORS)],
    );
    const sectorField = () =>
      document.querySelector<HTMLElement>('app-configuration-article-tab app-filled-select')!;

    await open(true);
    expect(sectorCombobox).toHaveBeenCalledTimes(1);
    expect(sectorField().querySelector('.filled__select__error')).not.toBeNull();

    await click(buttons()[0]);
    sectorField().querySelector<HTMLElement>('mat-select')!.click();
    await fixture.whenStable();
    expect(sectorCombobox).toHaveBeenCalledTimes(2);
    expect(sectorField().querySelector('.filled__select__error')).toBeNull();

    await open(false);
    await open(true);
    expect(sectorCombobox).toHaveBeenCalledTimes(3);
    await open(false);
  });

  it('should open only to look at: Modifica lets the fields be changed, Annulla goes back', async () => {
    const { open, buttons, click } = await setup([of(ARTICLES)]);
    const boxes = () => [
      ...document.querySelectorAll<HTMLInputElement>(
        'app-configuration-article-tab input[type="checkbox"]',
      ),
    ];
    const label = () =>
      document.querySelector<HTMLInputElement>(
        'app-configuration-article-tab app-filled-text-field input',
      )!;

    await open(true);
    expect(boxes().every((box) => box.disabled)).toBe(true);
    expect(label().readOnly).toBe(true);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Modifica']);

    await click(buttons()[0]);
    expect(boxes().some((box) => box.disabled)).toBe(false);
    expect(label().readOnly).toBe(false);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Annulla', 'Salva']);

    await click(buttons()[0]);
    expect(boxes().every((box) => box.disabled)).toBe(true);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Modifica']);
    await open(false);
  });

  it('should keep Modifica off for who may not change the map', async () => {
    const { open, buttons } = await setup([of(ARTICLES)], [of(SECTORS)], true);

    await open(true);
    expect(buttons().map((button) => button.disabled)).toEqual([true]);
    await open(false);
  });

  it('should turn Salva on with an article, the number or name of the spot and its row; the maximum of an area, if written, above 0', async () => {
    const { fixture, open, buttons, click, tab, tick, type, typeLabel, chooseSector } = await setup(
      [of(ARTICLES)],
    );
    fixture.componentRef.setInput('cells', [{ row: 1, column: 1 }]);
    const isSaveOff = () => buttons()[1].disabled;

    await open(true);
    await click(buttons()[0]);
    expect(isSaveOff()).toBe(true);

    await tick('Ombrellone');
    await typeLabel('A1');
    expect(isSaveOff()).toBe(true);

    await chooseSector();
    expect(isSaveOff()).toBe(false);

    await tick('Area lettini');
    expect(isSaveOff()).toBe(false);

    const max = () =>
      tab().querySelector<HTMLInputElement>(
        '.configuration__article__tab__area app-filled-number-field input:not([disabled])',
      )!;
    await type(max(), '0');
    expect(tab().querySelector('.configuration__article__tab__error')?.textContent?.trim()).toBe(
      'Il valore del massimo deve essere superiore a 0',
    );
    expect(isSaveOff()).toBe(true);

    await type(
      tab().querySelector<HTMLInputElement>(
        '.configuration__article__tab__area app-filled-number-field input:not([disabled])',
      )!,
      '30',
    );
    expect(isSaveOff()).toBe(false);

    await typeLabel('   ');
    expect(isSaveOff()).toBe(true);
    await open(false);
  });

  it('should save the whole form with the chosen cells and their order, close the panel and say so', async () => {
    const { fixture, open, buttons, click, tick, typeLabel, chooseSector, fillCells } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [of([new MapSpot()])],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    const orders = () => [
      ...document.querySelectorAll<HTMLElement>('.configuration__article__tab__buttons app-button'),
    ];
    const isOrderOff = () => orders().map((order) => order.querySelector('button')!.disabled);

    await open(true);
    await click(buttons()[0]);
    await tick('Ombrellone');
    await typeLabel('A1');
    await chooseSector();
    expect(isOrderOff()).toEqual([true, true, true, true]);

    fixture.componentRef.setInput('cells', [
      { row: 2, column: 3 },
      { row: 2, column: 4 },
    ]);
    await fixture.whenStable();
    expect(isOrderOff()).toEqual([false, false, false, false]);

    await click(orders()[1].querySelector('button')!);
    await click(orders()[3].querySelector('button')!);
    await click(orders()[3].querySelector('button')!);
    await click(buttons()[1]);

    expect(saved).toHaveBeenCalledTimes(1);
    expect(fillCells).toHaveBeenCalledExactlyOnceWith({
      cells: [
        { row: 2, column: 3 },
        { row: 2, column: 4 },
      ],
      spotType: 'umbrella',
      firstLabel: 'A1',
      sectorId: 'f1',
      areaSeatCount: null,
      isAgreementOnly: false,
      beachElementId: null,
      numbering: { vertical: false, leftToRight: false, seaToInland: false },
    });
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('should show the spot of the cell and send its change with the whole model', async () => {
    const { fixture, open, articles, buttons, click, tick, typeLabel, labelField, updateSpot } =
      await setup([of(ARTICLES)], [of(SECTORS)], false, [], [of(SPOT)]);
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    await open(true);
    expect(articles()).toEqual(['Libero', 'Ombrellone', 'Articolo personalizzato 1']);
    expect(labelField().querySelector('input')!.value).toBe('A1');

    await click(buttons()[0]);
    await click(buttons()[1]);
    expect(updateSpot).not.toHaveBeenCalled();
    expect(fixture.componentInstance.open()).toBe(false);

    await open(false);
    await open(true);
    await click(buttons()[0]);
    await tick('Articolo personalizzato 1');
    await typeLabel('B1');
    await click(buttons()[1]);

    expect(updateSpot).toHaveBeenCalledExactlyOnceWith(
      's1',
      {
        spotType: 'custom_article1',
        label: 'B1',
        sectorId: 'f1',
        areaSeatCount: null,
        isAgreementOnly: true,
        beachElementId: null,
      },
      'v1',
      false,
    );
    expect(saved).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('should put a beach element in the chosen cells, which must form a rectangle, chosen among the tiles with a picture', async () => {
    const { fixture, open, buttons, click, fillCells, beachElements } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [of([new MapSpot()])],
    );
    fixture.componentRef.setInput('cells', [
      { row: 1, column: 4 },
      { row: 3, column: 2 },
    ]);
    const tiles = () => [
      ...document.querySelectorAll<HTMLButtonElement>(
        'app-configuration-beach-element-tab .configuration__beach__element__tab__tile',
      ),
    ];

    await open(true);
    await click(buttons()[0]);
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[1]);
    expect(beachElements).toHaveBeenCalledTimes(1);
    expect(tiles().map((tile) => tile.textContent?.trim())).toEqual([
      'Doccia',
      'Ombrellone gigante',
    ]);
    expect(buttons()[1].disabled).toBe(true);

    await click(tiles()[0]);
    expect([
      buttons()[1].disabled,
      document.querySelector('.configuration__panel__error__text')?.textContent?.trim(),
    ]).toEqual([true, 'Le caselle scelte devono formare un rettangolo.']);

    fixture.componentRef.setInput('cells', [
      { row: 1, column: 4 },
      { row: 2, column: 4 },
    ]);
    await fixture.whenStable();
    expect(document.querySelector('.configuration__panel__error__text')).toBeNull();
    await click(buttons()[1]);

    expect(fillCells).toHaveBeenCalledExactlyOnceWith({
      ...new FillMapCellsRequest(),
      cells: [
        { row: 1, column: 4 },
        { row: 2, column: 4 },
      ],
      spotType: BEACH_ELEMENT_SPOT_TYPE,
      beachElementId: 'b1',
    });
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('should put a beach element in place of the article of a spot, and another in place of it', async () => {
    const element: MapSpot = {
      ...SPOT,
      spotType: BEACH_ELEMENT_SPOT_TYPE,
      label: null,
      sectorId: null,
      isAgreementOnly: false,
      beachElementId: 'b1',
    };
    const { fixture, open, buttons, click, updateSpot } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [of(element), of({ ...element, beachElementId: 'b2' })],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const tiles = () => [
      ...document.querySelectorAll<HTMLButtonElement>(
        'app-configuration-beach-element-tab .configuration__beach__element__tab__tile',
      ),
    ];

    await open(true);
    await click(buttons()[0]);
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[1]);
    await click(tiles()[0]);
    await click(buttons()[1]);

    expect(updateSpot).toHaveBeenLastCalledWith(
      's1',
      {
        spotType: BEACH_ELEMENT_SPOT_TYPE,
        label: null,
        sectorId: null,
        areaSeatCount: null,
        isAgreementOnly: true,
        beachElementId: 'b1',
      },
      'v1',
      false,
    );
    expect(fixture.componentInstance.open()).toBe(false);

    fixture.componentRef.setInput('spot', element);
    await open(false);
    await open(true);
    await click(buttons()[0]);
    await click(tiles()[1]);
    await click(buttons()[1]);

    expect(updateSpot).toHaveBeenLastCalledWith(
      's1',
      {
        spotType: BEACH_ELEMENT_SPOT_TYPE,
        label: null,
        sectorId: null,
        areaSeatCount: null,
        isAgreementOnly: false,
        beachElementId: 'b2',
      },
      'v1',
      false,
    );
  });

  it('should show under the tabs the errors of the emptied fields when a beach element is chosen', async () => {
    const { fixture, open, buttons, click, labelField } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [
        refusal(400, ApiErrorCode.ValidationFailed, undefined, [
          { field: 'label', code: ApiErrorCode.ValidationRequired },
        ]),
      ],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);

    await open(true);
    await click(buttons()[0]);
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[1]);
    await click(
      document.querySelector<HTMLElement>(
        'app-configuration-beach-element-tab .configuration__beach__element__tab__tile',
      )!,
    );
    await click(buttons()[1]);

    expect(document.querySelector('.configuration__panel__error__text')?.textContent).toBeTruthy();
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[0]);
    expect(labelField().textContent).not.toContain('obbligatorio');
    await open(false);
  });

  it('should leave only Libero among the articles of a beach element on more cells', async () => {
    const { fixture, open, buttons, click, isOff } = await setup([of(ARTICLES)]);
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', {
      ...SPOT,
      spotType: BEACH_ELEMENT_SPOT_TYPE,
      label: null,
      beachElementId: 'b1',
      rowSpan: 1,
      columnSpan: 2,
    });

    await open(true);
    await click(buttons()[0]);
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[0]);

    expect(isOff('Libero')).toBe(false);
    expect(isOff('Ombrellone')).toBe(true);
    expect(isOff('Area lettini')).toBe(true);
    await open(false);
  });

  it('should put an area in every chosen cell, as an article, with its maximum', async () => {
    const { fixture, open, buttons, click, tick, type, typeLabel, chooseSector, fillCells } =
      await setup([of(ARTICLES)], [of(SECTORS)], false, [of([new MapSpot()])]);
    fixture.componentRef.setInput('cells', [
      { row: 1, column: 1 },
      { row: 1, column: 2 },
    ]);

    await open(true);
    await click(buttons()[0]);
    await tick('Area lettini');
    await type(
      document.querySelector<HTMLInputElement>(
        '.configuration__article__tab__area app-filled-number-field input:not([disabled])',
      )!,
      '10',
    );
    await typeLabel('L1');
    await chooseSector();
    await click(buttons()[1]);

    expect(fillCells).toHaveBeenCalledExactlyOnceWith({
      ...new FillMapCellsRequest(),
      cells: [
        { row: 1, column: 1 },
        { row: 1, column: 2 },
      ],
      spotType: 'sunbed_area',
      firstLabel: 'L1',
      sectorId: 'f1',
      areaSeatCount: 10,
    });
  });

  it('should take the spot away with Libero, after asking', async () => {
    const { fixture, open, buttons, click, tick, labelField, deleteSpot } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [],
      [of(undefined)],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    const confirm = () =>
      [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.textContent?.trim() === 'Libera',
      );

    await open(true);
    await click(buttons()[0]);
    await tick('Libero');
    expect(labelField().querySelector('input')!.readOnly).toBe(true);
    expect(buttons()[1].disabled).toBe(false);

    await click(buttons()[1]);
    expect(deleteSpot).not.toHaveBeenCalled();
    await click(confirm()!);

    expect(deleteSpot).toHaveBeenCalledExactlyOnceWith('s1');
    expect(saved).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('should close and have the map read again when the spot is no longer there', async () => {
    const { fixture, open, buttons, click, typeLabel } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [refusal(404, ApiErrorCode.MapSpotNotFound)],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    await open(true);
    await click(buttons()[0]);
    await typeLabel('A2');
    await click(buttons()[1]);

    expect(fixture.componentInstance.open()).toBe(false);
    expect(saved).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).toContain("Una postazione o un'area della mappa non c'è più");
  });

  it('should close, have the map read again and say so when a cell was taken meanwhile', async () => {
    const { fixture, open, buttons, click, tick, typeLabel, chooseSector } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [refusal(409, ApiErrorCode.MapCellOccupied, { row: 1, column: 1 })],
    );
    fixture.componentRef.setInput('cells', [{ row: 1, column: 1 }]);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    await open(true);
    await click(buttons()[0]);
    await tick('Ombrellone');
    await typeLabel('A1');
    await chooseSector();
    await click(buttons()[1]);

    expect(fixture.componentInstance.open()).toBe(false);
    expect(saved).toHaveBeenCalledTimes(1);
    expect(document.querySelector('app-alert-popup')).not.toBeNull();
    expect(document.body.textContent).toContain(
      'La casella è già occupata: la mappa è stata aggiornata.',
    );
  });

  it('should close, have the map read again and say so when someone changed the spot meanwhile', async () => {
    const { fixture, open, buttons, click, typeLabel } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [refusal(409, ApiErrorCode.ResourceVersionConflict)],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    await open(true);
    await click(buttons()[0]);
    await typeLabel('A2');
    await click(buttons()[1]);

    expect(fixture.componentInstance.open()).toBe(false);
    expect(saved).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).toContain('Nel frattempo un altro utente ha modificato');
  });

  it('should keep the chosen cells while saving, and stop the save when the page goes away', async () => {
    const answer = new Subject<MapSpot[]>();
    const { fixture, open, buttons, click, tick, typeLabel, chooseSector } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [answer],
    );
    fixture.componentRef.setInput('cells', [{ row: 1, column: 1 }]);

    await open(true);
    await click(buttons()[0]);
    await tick('Ombrellone');
    await typeLabel('A1');
    await chooseSector();
    expect(fixture.componentInstance.keepsCells()).toBe(false);
    await click(buttons()[1]);

    expect(fixture.componentInstance.keepsCells()).toBe(true);
    fixture.destroy();
    expect(answer.observed).toBe(false);
  });

  it('should give back what a beach element emptied when it is taken away', async () => {
    const { fixture, open, buttons, click, labelField, updateSpot } = await setup([of(ARTICLES)]);
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const tile = () =>
      document.querySelector<HTMLButtonElement>(
        'app-configuration-beach-element-tab .configuration__beach__element__tab__tile',
      )!;

    await open(true);
    await click(buttons()[0]);
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[1]);
    await click(tile());
    await click(tile());
    await click(document.querySelectorAll<HTMLElement>('[role="tab"]')[0]);

    expect(labelField().querySelector('input')!.value).toBe('A1');
    await click(buttons()[1]);
    expect(updateSpot).not.toHaveBeenCalled();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('should keep the panel open and say so in a popup when the spot has bookings', async () => {
    const { fixture, open, buttons, click, tick } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [refusal(409, ApiErrorCode.MapSpotBooked)],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', SPOT);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);

    await open(true);
    await click(buttons()[0]);
    await tick('Articolo personalizzato 1');
    await click(buttons()[1]);

    expect(fixture.componentInstance.open()).toBe(true);
    expect(saved).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('La postazione ha prenotazioni da oggi in poi');
    await open(false);
  });

  it('should ask before taking the maximum of an area below the seats booked, and then save it anyway', async () => {
    const { fixture, open, buttons, click, updateSpot } = await setup(
      [of(ARTICLES)],
      [of(SECTORS)],
      false,
      [],
      [
        refusal(409, ApiErrorCode.MapAreaOverbooked, { day: '2027-07-15', seats: 6 }),
        of(new MapSpot()),
      ],
    );
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);
    fixture.componentRef.setInput('spot', {
      ...SPOT,
      spotType: 'sunbed_area',
      isArea: true,
      areaSeatCount: 10,
    });
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    const confirm = () =>
      [...document.querySelectorAll<HTMLButtonElement>('.confirm__popup__actions button')].at(-1);

    await open(true);
    await click(buttons()[0]);
    const max = document.querySelector<HTMLInputElement>(
      '.configuration__article__tab__area app-filled-number-field input:not([disabled])',
    )!;
    max.value = '4';
    max.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await click(buttons()[1]);

    expect(updateSpot).toHaveBeenLastCalledWith(
      's1',
      expect.objectContaining({ areaSeatCount: 4 }),
      'v1',
      false,
    );
    expect(document.body.textContent).toContain('Area già prenotata');
    expect([fixture.componentInstance.open(), saved.mock.calls.length]).toEqual([true, 0]);

    await click(confirm()!);
    expect(updateSpot).toHaveBeenLastCalledWith(
      's1',
      expect.objectContaining({ areaSeatCount: 4 }),
      'v1',
      true,
    );
    expect([fixture.componentInstance.open(), saved.mock.calls.length]).toEqual([false, 1]);
  });

  it('should show a number or name already used under its field, the other errors under the form', async () => {
    const { fixture, open, buttons, click, tick, labelField, typeLabel, chooseSector } =
      await setup([of(ARTICLES)], [of(SECTORS)], false, [
        refusal(409, ApiErrorCode.MapLabelTaken, { label: 'A1' }),
        refusal(500, ApiErrorCode.ServerUnexpected),
      ]);
    fixture.componentRef.setInput('cells', [{ row: 2, column: 3 }]);

    await open(true);
    await click(buttons()[0]);
    await tick('Ombrellone');
    await typeLabel('A1');
    await chooseSector();
    await click(buttons()[1]);
    expect(labelField().querySelector('.filled__text__field__error')?.textContent?.trim()).toBe(
      "Il numero/nome A1 è già usato da un'altra postazione.",
    );
    expect(buttons()[1].disabled).toBe(true);

    await typeLabel('A2');
    await click(buttons()[1]);
    expect(labelField().querySelector('.filled__text__field__error')).toBeNull();
    expect(
      document.querySelector('.configuration__panel__error__text')?.textContent?.trim(),
    ).toBeTruthy();
    expect(fixture.componentInstance.open()).toBe(true);
    await open(false);
  });
});
