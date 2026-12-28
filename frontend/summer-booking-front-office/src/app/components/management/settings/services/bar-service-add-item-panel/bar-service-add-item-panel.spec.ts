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
import { ServiceBookingOption } from '../../../../../entities/settings/services/service-booking-option';
import { ServiceVariant } from '../../../../../entities/settings/services/service-variant';
import { Language } from '../../../../../entities/shared/language';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { SectorService } from '../../../../../services/api/catalog/sector.service';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { MAX_LENGTH_KIND } from '../../../../shared/forms/validators';
import { VARIANT_NAME_TAKEN_KIND } from '../service-form-rules';
import { ServicesImages } from '../shared/services-images/services-images';
import { BarServiceAddItemPanel } from './bar-service-add-item-panel';

const IMAGE = new File(['image'], 'caffe.png', { type: 'image/png' });

describe('BarServiceAddItemPanel', () => {
  const setup = async ({
    createBarService = vi.fn((): Observable<string> => of('b9')),
    uploadServiceImage = vi.fn((): Observable<void> => of(undefined)),
    firstVatRate = null as number | null,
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
        { provide: VatRateBehaviour, useValue: { firstRate: () => of(firstVatRate) } },
        { provide: CatalogService, useValue: { createBarService, uploadServiceImage } },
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
            bar_services: { categories: {} },
          },
        },
      },
    });
    translate.use('it');
    const fixture = TestBed.createComponent(BarServiceAddItemPanel);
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
      form.translations[0].serviceName().value.set('Caffè');
      form.translations[0].description().value.set('Espresso');
      form.price().value.set(1);
      await fixture.whenStable();
    };
    return { fixture, panel, images, form, fill, save, created: () => created };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should start from the first VAT rate of the country, with nothing to lose yet', async () => {
    const { panel, form } = await setup({ firstVatRate: 22 });

    expect(form.vatRate().value()).toBe(22);
    expect(panel.hasUnsavedChanges()).toBe(false);
    form.vatRate().value.set(null);
    expect(panel.hasUnsavedChanges()).toBe(true);
  });

  it('should keep Salva off until the price and every variant are filled', async () => {
    const { fixture, panel, form, fill } = await setup();

    await fill();
    expect(panel['isSaveDisabled']()).toBe(false);
    form.price().value.set(null);
    expect(panel['isSaveDisabled']()).toBe(true);
    form.price().value.set(100_001);
    expect(panel['isSaveDisabled']()).toBe(true);
    form.price().value.set(0);
    expect(panel['isSaveDisabled']()).toBe(false);

    form.variants().value.set([new ServiceVariant()]);
    await fixture.whenStable();
    expect(panel['isSaveDisabled']()).toBe(true);
    form.variants[0].variantName().value.set('Doppio');
    expect(panel['isSaveDisabled']()).toBe(true);
    form.variants[0].price().value.set(1.8);
    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should want variant names Booking can take: at most 100 characters, none used twice', async () => {
    const { fixture, panel, form, fill } = await setup();

    await fill();
    form
      .variants()
      .value.set([
        Object.assign(new ServiceVariant(), { variantName: 'Doppio', price: 1 }),
        Object.assign(new ServiceVariant(), { variantName: ' doppio ', price: 2 }),
      ]);
    await fixture.whenStable();
    const second = form.variants[1].variantName;
    expect(form.variants[0].variantName().errors()).toEqual([]);
    expect(second().errors()).toEqual([expect.objectContaining({ kind: VARIANT_NAME_TAKEN_KIND })]);
    expect(panel['isSaveDisabled']()).toBe(true);
    second().value.set('x'.repeat(101));
    expect(second().errors()).toEqual([
      expect.objectContaining({ kind: MAX_LENGTH_KIND, max: 100 }),
    ]);
    second().value.set('Triplo');
    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should not want a minimum of items over the maximum: each has its error', async () => {
    const { panel, form, fill } = await setup();

    await fill();
    form.bookingOptions().value.set([new ServiceBookingOption()]);
    const { minItemPerBookingQuantity: minimum, maxItemPerBookingQuantity: maximum } =
      form.bookingOptions[0];
    minimum().value.set(3);
    expect(panel['isSaveDisabled']()).toBe(false);
    maximum().value.set(2);
    expect(panel['isSaveDisabled']()).toBe(true);
    expect(minimum().errors()).toHaveLength(1);
    expect(maximum().errors()).toHaveLength(1);
    minimum().value.set(2);
    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should want the name in every language that has a description', async () => {
    const { panel, form, fill } = await setup();

    await fill();
    form.translations[1].description().value.set('Espresso in a small cup');
    expect(panel['isSaveDisabled']()).toBe(true);
    expect(form.translations[1].description().errors()).toHaveLength(1);
    form.translations[1].serviceName().value.set('Coffee');
    expect(panel['isSaveDisabled']()).toBe(false);
    form.translations[1].description().value.set('');
    form.translations[1].serviceName().value.set('');
    expect(panel['isSaveDisabled']()).toBe(false);
  });

  it('should upload the image chosen to the service just created, also from another tab', async () => {
    const uploadServiceImage = vi.fn((): Observable<void> => of(undefined));
    const { fixture, panel, images, fill, save, created } = await setup({ uploadServiceImage });

    await fill();
    images()['chooseImage']([IMAGE]);
    panel['selectedTab'].set(1);
    await fixture.whenStable();
    await save();

    expect(uploadServiceImage).toHaveBeenCalledExactlyOnceWith('b9', IMAGE);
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
      createBarService: vi.fn(() =>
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
