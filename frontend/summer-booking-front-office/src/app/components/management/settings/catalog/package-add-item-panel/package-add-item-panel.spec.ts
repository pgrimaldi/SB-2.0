import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Subject, of } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { LanguageBehaviour } from '../../../../../behaviours/i18n/language.behaviour';
import { VatRateBehaviour } from '../../../../../behaviours/settings/vat-rate.behaviour';
import { Language } from '../../../../../entities/shared/language';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { SectorService } from '../../../../../services/api/catalog/sector.service';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { PackageAddItemPanel } from './package-add-item-panel';

describe('PackageAddItemPanel', () => {
  it('should start from the first VAT rate already in the first tab, keeping Crea off until it is read', async () => {
    const firstRate = new Subject<number | null>();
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
        { provide: PriceListService, useValue: { packageArticles: () => of([]) } },
        { provide: SeasonService, useValue: { periodList: () => of([]) } },
        {
          provide: SectorService,
          useValue: { sectorCombobox: () => of([]), sectorAreaCombobox: () => of([]) },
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
});
