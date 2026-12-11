import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { LanguageBehaviour } from '../../../../../behaviours/i18n/language.behaviour';
import { VatRateBehaviour } from '../../../../../behaviours/settings/vat-rate.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { Language } from '../../../../../entities/shared/language';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { SectorService } from '../../../../../services/api/catalog/sector.service';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { PanelTab } from '../package-panel-tabs';
import { PackageAddItemPanel } from './package-add-item-panel';

describe('PackageAddItemPanel', () => {
  const setup = async ({
    firstRate = of(22) as Observable<number | null>,
    sectorCombobox = vi.fn((): Observable<unknown> => of([])),
    createPackage = vi.fn((): Observable<void> => of(undefined)),
  } = {}) => {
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
        { provide: VatRateBehaviour, useValue: { firstRate: () => firstRate } },
        { provide: LanguageBehaviour, useValue: { current: signal(Language.It) } },
        {
          provide: PriceListService,
          useValue: { packageArticles: () => of([]), createPackage },
        },
        { provide: SeasonService, useValue: { periodList: () => of([]) } },
        {
          provide: SectorService,
          useValue: { sectorCombobox, sectorAreaCombobox: () => of([]) },
        },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    const texts = await import('../../../../../../assets/i18n/it.json');
    translate.setTranslation('it', texts.default);
    translate.use('it');
    const fixture = TestBed.createComponent(PackageAddItemPanel);
    const panel = fixture.componentInstance;
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    const save = async () => {
      panel['save']();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    return { fixture, panel, save };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should start from the first VAT rate already in the first tab, keeping Crea off until it is read', async () => {
    const firstRate = new Subject<number | null>();
    const { fixture, panel } = await setup({ firstRate });
    expect(panel['isReadingVatRate']()).toBe(true);
    expect(panel['isSaveDisabled']()).toBe(true);

    firstRate.next(22);
    firstRate.complete();
    await fixture.whenStable();

    expect(panel['selectedTab']()).toBe(panel['PanelTab'].GeneralInfo);
    expect(panel['isReadingVatRate']()).toBe(false);
    expect(panel['draftForm'].vatRate().value()).toBe(22);
    expect(panel.hasUnsavedChanges()).toBe(false);
  });

  it('should send the language of the user, the sectors chosen and Fila 1, and read the sectors again when Fila 1 changed, keeping the prices', async () => {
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
    const createPackage = vi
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
    const { fixture, panel, save } = await setup({ sectorCombobox, createPackage });
    const form = panel['draftForm'];
    const priceOf = (idSector: string) =>
      panel['draft']().sectorPrices.find((price) => price.idSector === idSector)?.seasonalPrice;

    [...form.translations]
      .find((translation) => translation.language().value() === Language.It)!
      .packageName()
      .value.set('Ombrellone');
    form.idSectors().value.set(['s1']);
    panel['selectedTab'].set(PanelTab.PriceList);
    await fixture.whenStable();
    form.sectorPrices[0].seasonalPrice().value.set(100);
    await save();
    expect(createPackage).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultLanguage: Language.It,
        isSectorRestricted: true,
        idSectors: ['s1'],
      }),
      's1',
    );
    expect(panel['error']()?.code).toBe(ApiErrorCode.PricingFirstSectorChanged);
    expect(sectorCombobox).toHaveBeenCalledTimes(2);
    expect(priceOf('s1')).toBe(100);
    expect(priceOf('s2')).toBeNull();

    await save();
    expect(createPackage.mock.calls[1][1]).toBe('s2');
  });
});
