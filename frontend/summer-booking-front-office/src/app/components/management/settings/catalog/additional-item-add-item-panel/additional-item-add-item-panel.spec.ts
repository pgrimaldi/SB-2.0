import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { SectorService } from '../../../../../services/api/catalog/sector.service';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { WarehouseService } from '../../../../../services/api/warehouse/warehouse.service';
import { AdditionalItemAddItemPanel } from './additional-item-add-item-panel';

describe('AdditionalItemAddItemPanel', () => {
  const setup = async (
    sectorCombobox: () => Observable<unknown>,
    createAdditionalItem = vi.fn((): Observable<void> => of(undefined)),
  ) => {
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
        provideNativeDateAdapter(),
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: AuthBehaviour, useValue: { user: signal({ propertyId: 'p1' }) } },
        {
          provide: PriceListService,
          useValue: { packageCombobox: () => of([]), createAdditionalItem },
        },
        {
          provide: WarehouseService,
          useValue: { articleCombobox: () => of([{ id: 'r1', value: 'Lettino' }]) },
        },
        { provide: SectorService, useValue: { sectorCombobox } },
        { provide: SeasonService, useValue: { periodList: () => of([]) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        settings: {
          catalog: {
            price_list: { calculation_methods: {}, monthly_settings: {}, weekend_settings: {} },
          },
        },
      },
    });
    translate.use('it');
    const fixture = TestBed.createComponent(AdditionalItemAddItemPanel);
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    const panel = fixture.componentInstance;
    panel['draftForm'].idArticle().value.set('r1');
    const save = async () => {
      panel['save']();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    return { panel, save };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should let the item be created only once its price rows are read', async () => {
    const { panel } = await setup(() => of([{ id: 's1', value: 'Fila 1' }]));

    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should keep Crea off when the price rows cannot be read', async () => {
    const { panel } = await setup(() => throwError(() => new HttpErrorResponse({ status: 500 })));

    expect(panel['isSaveDisabled']()).toBe(true);
    expect(panel['error']()).not.toBeNull();
  });

  it('should send Fila 1 and, when it is no longer the first sector, read the rows again keeping the prices', async () => {
    const sectorCombobox = vi
      .fn()
      .mockReturnValueOnce(
        of([
          { id: 's1', value: 'Fila 1' },
          { id: 's2', value: 'Fila 2' },
        ]),
      )
      .mockReturnValueOnce(
        of([
          { id: 's2', value: 'Fila 2' },
          { id: 's1', value: 'Fila 1' },
        ]),
      );
    const createAdditionalItem = vi
      .fn()
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { status: 409, code: ApiErrorCode.PricingFirstSectorChanged },
            }),
        ),
      )
      .mockReturnValueOnce(of(undefined));
    const { panel, save } = await setup(sectorCombobox, createAdditionalItem);
    const priceOf = (idSector: string) =>
      panel['draft']().sectorPrices.find((price) => price.idSector === idSector)?.seasonalPrice;

    panel['draftForm'].sectorPrices[0].seasonalPrice().value.set(100);
    await save();
    expect(createAdditionalItem.mock.calls[0][1]).toBe('s1');
    expect(panel['error']()?.code).toBe(ApiErrorCode.PricingFirstSectorChanged);
    expect(sectorCombobox).toHaveBeenCalledTimes(2);
    expect(priceOf('s1')).toBe(100);
    expect(priceOf('s2')).toBeNull();

    await save();
    expect(createAdditionalItem.mock.calls[1][1]).toBe('s2');
  });
});
