import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { MapBackgroundImage } from '../../entities/enums/map-background-image';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { MapLayout } from '../../entities/settings/map-configuration/map-layout';
import { MapService } from '../../services/api/catalog/map.service';
import { SectorService } from '../../services/api/catalog/sector.service';
import { WarehouseService } from '../../services/api/warehouse/warehouse.service';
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
};

describe('Configuration', () => {
  const setup = async (answers: Observable<MapLayout>[]) => {
    const layout = vi.fn(() => answers.shift()!);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MapService, useValue: { layout } },
        { provide: WarehouseService, useValue: { inventoryArticles: () => of([]) } },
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

    page['retryRead']();
    await fixture.whenStable();

    expect(layout).toHaveBeenCalledTimes(2);
    expect(page['readError']()).toBeNull();
    expect(element.querySelector('.configuration__grid__frame')).not.toBeNull();
  });

  it('should keep the cell of the clicked circle chosen while its panel is open', async () => {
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
    const { fixture, element } = await setup([of(LAYOUT)]);
    const selected = () =>
      [...element.querySelectorAll('.configuration__grid__cell')].findIndex((cell) =>
        cell.classList.contains('configuration__grid__cell__selected'),
      );

    element.querySelectorAll<HTMLElement>('.configuration__grid__ring')[17].click();
    await fixture.whenStable();

    expect(selected()).toBe(17);
    const close = document.querySelector<HTMLButtonElement>('.popup__frame__close')!;
    expect(close).not.toBeNull();

    close.click();
    await fixture.whenStable();

    expect(selected()).toBe(-1);
    expect(document.querySelector('.side__panel')).toBeNull();
  });
});
