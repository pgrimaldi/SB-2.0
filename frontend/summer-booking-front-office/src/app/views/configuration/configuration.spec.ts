import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { ConfigurationPanel } from '../../components/management/configuration/configuration-panel/configuration-panel';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../entities/configuration/beach-element-spot-type';
import { MapSpot } from '../../entities/configuration/map-spot';
import { MapBeachElementCode } from '../../entities/enums/map-beach-element-code';
import { MapBackgroundImage } from '../../entities/enums/map-background-image';
import { MapIconSpotType } from '../../entities/enums/map-icon-spot-type';
import { MapMixedSpotIcon } from '../../entities/enums/map-mixed-spot-icon';
import { MapUmbrellaIcon } from '../../entities/enums/map-umbrella-icon';
import { MapIcon } from '../../entities/settings/map-configuration/map-settings';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { MapLayout } from '../../entities/settings/map-configuration/map-layout';
import { MapService } from '../../services/api/catalog/map.service';
import { SectorService } from '../../services/api/catalog/sector.service';
import { WarehouseService } from '../../services/api/warehouse/warehouse.service';
import { WarehouseArticle } from '../../entities/warehouse/warehouse-article';
import { Configuration } from './configuration';

const LAYOUT: MapLayout = {
  settings: {
    ...new MapLayout().settings,
    rows: 6,
    columns: 16,
    tiltDegrees: -8,
    background: {
      iconId: null,
      name: MapBackgroundImage.BackgroundBeach,
      url: null,
      isCustom: false,
    },
  },
  spots: [],
  beachElements: [],
};

describe('Configuration', () => {
  const setup = async (answers: Observable<MapLayout>[], articles: WarehouseArticle[] = []) => {
    const layout = vi.fn(() => answers.shift()!);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
        { provide: WarehouseService, useValue: { inventoryArticles: () => of(articles) } },
        { provide: SectorService, useValue: { sectorCombobox: () => of([]) } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const fixture = TestBed.createComponent(Configuration);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    return { fixture, element, layout };
  };

  it('should draw the grid of the map read at the opening, tilted, on the chosen background', async () => {
    const { element, layout } = await setup([of(LAYOUT)]);
    const frame = element.querySelector<HTMLElement>('.configuration__grid__frame')!;

    expect(layout).toHaveBeenCalledTimes(1);
    expect(frame.style.getPropertyValue('--map-rows')).toBe('6');
    expect(frame.style.getPropertyValue('--map-columns')).toBe('16');
    expect(frame.style.getPropertyValue('--map-tilt')).toBe('-8deg');
    expect(frame.style.getPropertyValue('--map-angle')).toBe('8deg');
    expect(element.querySelector<HTMLElement>('.configuration')!.style.backgroundImage).toContain(
      '/assets/images/MapConfiguration_BackgroundBeach.png',
    );
  });

  it('should draw the icon of a spot in place of the circle of its cell, and open its panel on a click', async () => {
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
    const spot: MapSpot = {
      ...new MapSpot(),
      id: 's1',
      row: 2,
      column: 3,
      rowSpan: 1,
      columnSpan: 2,
      label: 'A1',
    };
    const { fixture, element } = await setup([of({ ...LAYOUT, spots: [spot] })]);
    const cells = [...element.querySelectorAll('.configuration__grid__cell')];
    const content = (cell: number) =>
      [...cells[cell].children].map(({ className }) => className).join();

    expect(content(18)).toBe('configuration__grid__spot');
    expect(cells[18].querySelector('.configuration__grid__spot__label')?.textContent?.trim()).toBe(
      'A1',
    );
    expect(content(19)).toBe('');
    expect(content(20)).toBe('configuration__grid__ring');
    expect(element.querySelectorAll('.configuration__grid__ring')).toHaveLength(6 * 16 - 2);

    element.querySelector<HTMLElement>('.configuration__grid__spot')!.click();
    await fixture.whenStable();

    expect(cells[18].classList).toContain('configuration__grid__cell__selected');
    expect(
      fixture.debugElement.query(By.directive(ConfigurationPanel)).componentInstance.spot(),
    ).toEqual(spot);
    document.querySelector<HTMLButtonElement>('.popup__frame__close')!.click();
    await fixture.whenStable();
  });

  it('should show the icon chosen in Configura mappa for the umbrella and the custom articles, the one of a beach element by its code, MixedSpot1 for the others', async () => {
    const icon = (name: string): MapIcon => ({ ...new MapIcon(), name });
    const spot = (column: number, spotType: string) => ({
      ...new MapSpot(),
      row: 1,
      column,
      spotType,
    });
    const { element } = await setup([
      of({
        settings: {
          ...LAYOUT.settings,
          icons: {
            umbrella: { free: icon(MapUmbrellaIcon.Umbrella3), occupied: new MapIcon() },
            customArticles: [
              {
                variant: 2,
                icons: { free: icon(MapMixedSpotIcon.MixedSpot8), occupied: new MapIcon() },
              },
              {
                variant: 3,
                icons: { free: icon(MapUmbrellaIcon.Umbrella5), occupied: new MapIcon() },
              },
            ],
          },
        },
        spots: [
          spot(1, MapIconSpotType.Umbrella),
          spot(2, MapIconSpotType.CustomArticle2),
          spot(3, MapIconSpotType.CustomArticle3),
          spot(4, MapIconSpotType.CustomArticle4),
          spot(5, 'sunbed'),
          { ...spot(6, BEACH_ELEMENT_SPOT_TYPE), beachElementId: 'b1' },
        ],
        beachElements: [
          { id: 'b1', code: MapBeachElementCode.Shower, name: 'Doccia', iconUrl: null },
        ],
      }),
    ]);

    expect(
      [...element.querySelectorAll('.configuration__grid__spot__icon')].map((image) =>
        image.getAttribute('src'),
      ),
    ).toEqual([
      `/assets/images/MapConfiguration_${MapUmbrellaIcon.Umbrella3}.svg`,
      `/assets/images/MapConfiguration_${MapMixedSpotIcon.MixedSpot8}.svg`,
      `/assets/images/MapConfiguration_${MapMixedSpotIcon.MixedSpot1}.svg`,
      `/assets/images/MapConfiguration_${MapMixedSpotIcon.MixedSpot1}.svg`,
      `/assets/images/MapConfiguration_${MapMixedSpotIcon.MixedSpot1}.svg`,
      '/assets/images/Configuration_Shower.svg',
    ]);
  });

  it('should read the map again after a save', async () => {
    const { fixture, element, layout } = await setup([
      of(LAYOUT),
      of({ ...LAYOUT, spots: [{ ...new MapSpot(), row: 1, column: 1 }] }),
    ]);

    fixture.debugElement
      .query(By.directive(ConfigurationPanel))
      .injector.get(ConfigurationPanel)
      .saved.emit();
    await fixture.whenStable();

    expect(layout).toHaveBeenCalledTimes(2);
    expect(element.querySelectorAll('.configuration__grid__spot')).toHaveLength(1);
  });

  it('should show the read error and read again with Riprova', async () => {
    const status = 500;
    const { fixture, element, layout } = await setup([
      throwError(
        () =>
          new HttpErrorResponse({ status, error: { status, code: ApiErrorCode.ServerUnexpected } }),
      ),
      of(LAYOUT),
    ]);
    const page = fixture.componentInstance;

    expect(page['readError']()?.status).toBe(status);
    expect(element.querySelector('.configuration__grid__frame')).toBeNull();

    page['readAgain']();
    await fixture.whenStable();

    expect(layout).toHaveBeenCalledTimes(2);
    expect(page['readError']()).toBeNull();
    expect(element.querySelector('.configuration__grid__frame')).not.toBeNull();
  });

  it('should choose more empty cells together, and a cell with a spot only on its own', async () => {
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
    const spot: MapSpot = { ...new MapSpot(), id: 's1', row: 3, column: 1, label: 'C1' };
    const { fixture, element } = await setup([of({ ...LAYOUT, spots: [spot] })]);
    const cells = () => [...element.querySelectorAll<HTMLElement>('.configuration__grid__cell')];
    const selected = () =>
      cells().flatMap((cell, index) =>
        cell.classList.contains('configuration__grid__cell__selected') ? [index] : [],
      );
    const click = async (target: HTMLElement) => {
      target.click();
      await fixture.whenStable();
    };
    const ring = (cell: number) =>
      cells()[cell].querySelector<HTMLElement>('.configuration__grid__ring')!;
    const spotIcon = () => element.querySelector<HTMLElement>('.configuration__grid__spot')!;
    const close = () => click(document.querySelector<HTMLButtonElement>('.popup__frame__close')!);
    const panel = () =>
      fixture.debugElement.query(By.directive(ConfigurationPanel)).componentInstance;

    await click(ring(17));
    await click(ring(18));
    expect(selected()).toEqual([17, 18]);
    expect(panel().cells()).toEqual([
      { row: 2, column: 2 },
      { row: 2, column: 3 },
    ]);

    await click(spotIcon());
    expect(selected()).toEqual([17, 18]);

    await click(ring(17));
    expect(selected()).toEqual([18]);
    await click(ring(18));
    expect(selected()).toEqual([18]);

    await close();
    expect(selected()).toEqual([]);
    expect(document.querySelector('.side__panel')).toBeNull();

    await click(spotIcon());
    await click(ring(0));
    expect(selected()).toEqual([32]);
    expect(panel().spot()).toEqual(spot);
    await close();
  });

  it('should add no other cell while the chosen one gets an area', async () => {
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
    const { fixture, element } = await setup(
      [of(LAYOUT)],
      [{ code: 'sunbed_area', mapPlaceable: true, isArea: true }],
    );
    const cells = () => [...element.querySelectorAll<HTMLElement>('.configuration__grid__cell')];
    const selected = () =>
      cells().flatMap((cell, index) =>
        cell.classList.contains('configuration__grid__cell__selected') ? [index] : [],
      );
    const click = async (target: HTMLElement) => {
      target.click();
      await fixture.whenStable();
    };
    const ring = (cell: number) =>
      cells()[cell].querySelector<HTMLElement>('.configuration__grid__ring')!;
    const area = () =>
      document.querySelector<HTMLInputElement>('.configuration__article__tab__area input')!;

    await click(ring(0));
    await click(document.querySelector<HTMLButtonElement>('.side__panel__buttons button')!);
    await click(area());
    await click(ring(1));
    expect(selected()).toEqual([0]);

    await click(area());
    await click(ring(1));
    expect(selected()).toEqual([0, 1]);
    await click(document.querySelector<HTMLButtonElement>('.popup__frame__close')!);
  });
});
