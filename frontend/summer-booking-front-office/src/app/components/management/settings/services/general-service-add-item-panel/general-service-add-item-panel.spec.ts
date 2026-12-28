import { HttpErrorResponse } from '@angular/common/http';
import { getDebugNode, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { VatRateBehaviour } from '../../../../../behaviours/settings/vat-rate.behaviour';
import { LanguageBehaviour } from '../../../../../behaviours/i18n/language.behaviour';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { Language } from '../../../../../entities/shared/language';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { SectorService } from '../../../../../services/api/catalog/sector.service';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { ServicesImages } from '../shared/services-images/services-images';
import { GeneralServiceAddItemPanel } from './general-service-add-item-panel';

const IMAGE = new File(['image'], 'doccia.png', { type: 'image/png' });

describe('GeneralServiceAddItemPanel', () => {
  const setup = async ({
    createStandardService = vi.fn((): Observable<string> => of('s9')),
    uploadServiceImage = vi.fn((): Observable<void> => of(undefined)),
  } = {}) => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:image');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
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
        { provide: VatRateBehaviour, useValue: { firstRate: () => of(null) } },
        { provide: CatalogService, useValue: { createStandardService, uploadServiceImage } },
        { provide: LanguageBehaviour, useValue: { current: signal(Language.It) } },
        { provide: SeasonService, useValue: { periodList: () => of([]) } },
        { provide: SectorService, useValue: { sectorCombobox: () => of([]) } },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      management: {
        settings: {
          services: {
            form: {
              tabs: { general_info: 'Info Generali', prices: 'Prezzi', bookings: 'Prenotazioni' },
              bookings: { time_intervals: {} },
            },
            standard_services: { categories: {} },
          },
        },
      },
    });
    translate.use('it');
    const fixture = TestBed.createComponent(GeneralServiceAddItemPanel);
    const panel = fixture.componentInstance;
    let created = 0;
    panel.created.subscribe(() => created++);
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    const images = (): ServicesImages =>
      getDebugNode(document.querySelector('app-services-images'))?.componentInstance;
    const save = async () => {
      panel['save']();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const form = panel['draftForm'];
    const fill = async () => {
      form.translations[0].serviceName().value.set('Doccia');
      form.translations[0].description().value.set('Calda');
      form.price().value.set(1);
      await fixture.whenStable();
    };
    return { fixture, panel, images, form, fill, save, created: () => created };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should keep Salva off until the price is filled', async () => {
    const { panel, form, fill } = await setup();

    await fill();
    expect(panel['isSaveDisabled']()).toBe(false);
    form.price().value.set(null);
    expect(panel['isSaveDisabled']()).toBe(true);
    form.price().value.set(100_001);
    expect(panel['isSaveDisabled']()).toBe(true);
    form.price().value.set(0);
    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should want the name in every language that has a description', async () => {
    const { panel, form, fill } = await setup();

    await fill();
    form.translations[1].description().value.set('Hot shower');
    expect(panel['isSaveDisabled']()).toBe(true);
    expect(form.translations[1].description().errors()).toHaveLength(1);
    form.translations[1].serviceName().value.set('Shower');
    expect(panel['isSaveDisabled']()).toBe(false);
    form.translations[1].description().value.set('');
    form.translations[1].serviceName().value.set('');
    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should upload the image chosen to the service just created', async () => {
    const uploadServiceImage = vi.fn((): Observable<void> => of(undefined));
    const { panel, images, fill, save, created } = await setup({ uploadServiceImage });

    await fill();
    images()['chooseImage']([IMAGE]);
    await save();

    expect(uploadServiceImage).toHaveBeenCalledExactlyOnceWith('s9', IMAGE);
    expect(panel.open()).toBe(false);
    expect(created()).toBe(1);
    expect(document.querySelector('.table__error__popup')).toBeNull();
  });

  it('should close and say it when the service is created but its image is refused', async () => {
    const { panel, images, fill, save, created } = await setup({
      uploadServiceImage: vi.fn(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: { status: 422, code: ApiErrorCode.CatalogInvalidImage },
            }),
        ),
      ),
    });

    await fill();
    images()['chooseImage']([IMAGE]);
    await save();

    expect(panel.open()).toBe(false);
    expect(created()).toBe(1);
    expect(document.querySelector('.table__error__popup')).not.toBeNull();
  });

  it('should show a VAT rate that is not allowed under its field, in its tab', async () => {
    const { panel, form, fill, save } = await setup({
      createStandardService: vi.fn(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: {
                status: 422,
                code: ApiErrorCode.CatalogVatRateNotAllowed,
                args: { rates: [4, 10, 22] },
              },
            }),
        ),
      ),
    });

    await fill();
    form.vatRate().value.set(7);
    await save();

    expect(panel.open()).toBe(true);
    expect(panel['selectedTab']()).toBe(1);
    expect(form.vatRate().errors()).toEqual([
      expect.objectContaining({
        code: ApiErrorCode.CatalogVatRateNotAllowed,
        args: { rates: '4, 10, 22' },
      }),
    ]);
    form.vatRate().value.set(10);
    expect(panel['isSaveDisabled']()).toBe(false);
  });
});
