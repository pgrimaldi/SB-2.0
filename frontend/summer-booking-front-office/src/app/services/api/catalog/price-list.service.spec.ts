import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { QuoteRequest } from '../../../entities/bookings/quote-request';
import { QuoteServiceRequest } from '../../../entities/bookings/quote-service-request';
import { QuoteSpotRequest } from '../../../entities/bookings/quote-spot-request';
import { QuoteLineKind } from '../../../entities/enums/quote-line-kind';
import { HttpMethod } from '../../../entities/enums/http-method';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { AdditionalItem } from '../../../entities/settings/catalog/additional-item';
import { AdditionalItemAddItemRequest } from '../../../entities/settings/catalog/additional-item-add-item-request';
import { PackageAddItemRequest } from '../../../entities/settings/catalog/package-add-item-request';
import { PackageItem } from '../../../entities/settings/catalog/package-item';
import { Language } from '../../../entities/shared/language';
import { PriceListService } from './price-list.service';

describe('PriceListService', () => {
  it('should ask a page of packages with the request of the table', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const request: PageRequest = {
      page: 2,
      pageSize: 10,
      search: 'ombrellone',
      filters: [],
      sortField: 'packageName',
      sortDirection: 'descending',
    };
    const page: Page<PackageItem> = {
      total: 11,
      rows: [{ idPackage: 'k11', packageName: 'Ombrellone e lettino' }],
    };
    let answer: Page<PackageItem> | undefined;

    priceLists.packageList(request).subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/packages-list`,
    );
    expect(call.request.body).toEqual(request);
    call.flush(page);
    expect(answer).toEqual(page);
    controller.verify();
  });

  it('should delete the chosen packages in one call', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);

    priceLists.deletePackageItems(['k1', 'k2']).subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/delete-package-item`,
    );
    expect(call.request.body).toEqual({ idPackages: ['k1', 'k2'] });
    controller.verify();
  });

  it('should duplicate the chosen packages in one call', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);

    priceLists.duplicatePackageItems(['k1', 'k2']).subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/duplicate-package-item`,
    );
    expect(call.request.body).toEqual({ idPackages: ['k1', 'k2'] });
    controller.verify();
  });

  it('should ask the packages of the dropdowns without a body', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    let answer: unknown;

    priceLists.packageCombobox().subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/package-combobox`,
    );
    expect(call.request.body).toBeNull();
    call.flush([{ id: 'k1', value: 'Ombrellone e 2 lettini' }]);
    expect(answer).toEqual([{ id: 'k1', value: 'Ombrellone e 2 lettini' }]);
    controller.verify();
  });

  it('should ask the price of the spots of a booking with the days as the backend writes them', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const FROM = '2026-07-14T00:00:00.000Z';
    const line = { kind: QuoteLineKind.Package, refId: 'p1', spotId: 's1', amount: 90 };
    let answer: unknown;

    priceLists
      .quote({
        ...new QuoteRequest(),
        from: FROM,
        to: FROM,
        spots: [
          {
            ...new QuoteSpotRequest(),
            absences: [FROM],
            additionals: [{ priceListId: 'a1', quantity: 2, dates: [FROM] }],
            voucherAdditionals: [{ priceListId: 'v1', quantity: 1, dates: [FROM] }],
          },
        ],
        services: [{ ...new QuoteServiceRequest(), serviceId: 'b1', quantity: 1, date: FROM }],
      })
      .subscribe((read) => (answer = read));

    const call = controller.expectOne(`${environment.apiBaseUrl}/catalog/quotes`);
    expect(call.request.body).toMatchObject({
      from: '2026-07-14',
      to: '2026-07-14',
      spots: [
        {
          absences: ['2026-07-14'],
          additionals: [{ dates: ['2026-07-14'] }],
          voucherAdditionals: [{ dates: ['2026-07-14'] }],
        },
      ],
      services: [{ serviceId: 'b1', quantity: 1, date: '2026-07-14' }],
    });
    call.flush({
      lines: [{ ...line, vatRate: 22 }],
      subtotal: 90,
      discount: { code: 'ESTATE', amount: 9 },
      total: 81,
    });
    expect(answer).toEqual({ lines: [line], subtotal: 90, discountAmount: 9 });
    controller.verify();
  });

  it('should create the additional item sending the whole form, without the property', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const intermediatePrice = { idPeriod: 1, isFirstRow: false, dayQuantity: 3, price: 40 };
    const request: AdditionalItemAddItemRequest = Object.assign(
      new AdditionalItemAddItemRequest(),
      {
        idArticle: 'r1',
        idPackages: ['k1'],
        isMapAssignable: true,
        sectorPrices: [{ idSector: 's1', seasonalHalfDayPrice: 50, seasonalPrice: 90 }],
        isPublicHolidaysIncluded: true,
        publicHolidayDates: ['2026-06-02T00:00:00.000Z', '2026-08-15T00:00:00.000Z'],
        isIntermediatePricesIncluded: true,
        intermediatePrices: [intermediatePrice],
      },
    );

    const sent = Object.assign(new AdditionalItemAddItemRequest(), request, {
      intermediatePrices: [{ ...intermediatePrice, extra: 'not sent' }],
      extra: 'not sent',
    });

    priceLists.createAdditionalItem(sent, 's1').subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url ===
          `${environment.apiBaseUrl}/catalog/price-lists/create-additional-services-article-item`,
    );
    expect(call.request.body).toEqual({ ...request, idFirstSector: 's1' });
    controller.verify();
  });

  it('should read the additional item to edit by its id', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    let answer: unknown;

    priceLists.selectedAdditionalItem('a1').subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get &&
        url ===
          `${environment.apiBaseUrl}/catalog/price-lists/get-additional-services-article-item`,
    );
    expect(call.request.params.get('idAdditionalItem')).toBe('a1');
    call.flush({ idAdditionalItem: 'a1', idArticle: 'r1' });
    expect(answer).toEqual({ idAdditionalItem: 'a1', idArticle: 'r1' });
    controller.verify();
  });

  it('should update the additional item sending the whole form, its id and the version read, without the property', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const request: AdditionalItemAddItemRequest = Object.assign(
      new AdditionalItemAddItemRequest(),
      {
        idArticle: 'r1',
        isOnlineOnly: true,
        publicHolidayDates: ['2026-08-15T00:00:00.000Z'],
      },
    );

    let version: string | null | undefined;

    priceLists
      .updateAdditionalItem(
        'a1',
        {
          ...request,
          extra: 'not sent',
        } as AdditionalItemAddItemRequest,
        'v1',
        's1',
      )
      .subscribe((saved) => (version = saved));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url ===
          `${environment.apiBaseUrl}/catalog/price-lists/update-additional-services-article-item`,
    );
    expect(call.request.body).toEqual({ ...request, idAdditionalItem: 'a1', idFirstSector: 's1' });
    expect(call.request.headers.get('If-Match')).toBe('"v1"');
    call.flush(null, { status: 204, statusText: 'No Content', headers: { ETag: '"v2"' } });
    expect(version).toBe('v2');
    controller.verify();
  });

  it('should ask a page of additional items with the request of the table', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const request: PageRequest = {
      page: 1,
      pageSize: 10,
      search: 'lettino',
      filters: [],
      sortField: 'additionalItemName',
      sortDirection: 'ascending',
    };
    const page: Page<AdditionalItem> = {
      total: 1,
      rows: [{ idAdditionalItem: 'a1', additionalItemName: 'Lettino' }],
    };
    let answer: Page<AdditionalItem> | undefined;

    priceLists.additionalItemList(request).subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/additional-services-articles-list`,
    );
    expect(call.request.body).toEqual(request);
    call.flush(page);
    expect(answer).toEqual(page);
    controller.verify();
  });

  it('should delete the chosen additional items in one call', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);

    priceLists.deleteAdditionalItems(['a1', 'a2']).subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url ===
          `${environment.apiBaseUrl}/catalog/price-lists/delete-additional-services-article-item`,
    );
    expect(call.request.body).toEqual({ idAdditionalItems: ['a1', 'a2'] });
    controller.verify();
  });

  it('should duplicate the chosen additional items in one call', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);

    priceLists.duplicateAdditionalItems(['a1', 'a2']).subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url ===
          `${environment.apiBaseUrl}/catalog/price-lists/duplicate-additional-services-article-item`,
    );
    expect(call.request.body).toEqual({ idAdditionalItems: ['a1', 'a2'] });
    controller.verify();
  });

  it('should send as null the texts made only of spaces', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);

    priceLists
      .createPackage(
        Object.assign(new PackageAddItemRequest(), {
          translations: [{ language: Language.It, packageName: '  ' }],
          includedServices: ' ',
        }),
        null,
      )
      .subscribe();

    const call = controller.expectOne(
      `${environment.apiBaseUrl}/catalog/price-lists/create-package`,
    );
    expect(call.request.body).toMatchObject({
      translations: [{ language: Language.It, packageName: null }],
      includedServices: null,
    });
    controller.verify();
  });

  it('should create the package sending the whole form without the property', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const intermediatePrice = { idPeriod: 1, isFirstRow: true, dayQuantity: 2, price: 35 };
    const reducedSeasonalPrice = {
      startsOn: '2026-06-01T00:00:00.000Z',
      endsOn: '2026-06-30T00:00:00.000Z',
      reducedSeasonalPriceName: 'Giugno',
      sectorPrices: [{ idSector: 's1', seasonalHalfDayPrice: 400, seasonalPrice: 700 }],
    };
    const request: PackageAddItemRequest = Object.assign(new PackageAddItemRequest(), {
      translations: [{ language: Language.It, packageName: 'Ombrellone e 2 lettini' }],
      maxPeopleQuantity: 4,
      items: [{ idInventoryItem: 'i1', quantity: 1 }],
      vatRate: 22,
      idSectors: ['s1'],
      sectorPrices: [{ idSector: 's1', seasonalHalfDayPrice: 500, seasonalPrice: 900 }],
      isPublicHolidaysIncluded: true,
      publicHolidayDates: ['2026-06-02T00:00:00.000Z', '2026-08-15T00:00:00.000Z'],
      isIntermediatePricesIncluded: true,
      intermediatePrices: [{ ...intermediatePrice, extra: 'not sent' }],
      reducedSeasonalPrices: [
        {
          ...reducedSeasonalPrice,
          sectorPrices: [{ ...reducedSeasonalPrice.sectorPrices[0], extra: 'not sent' }],
          extra: 'not sent',
        },
      ],
    });

    priceLists.createPackage(request, 's1').subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/create-package`,
    );
    expect(call.request.body).toEqual({
      ...request,
      reducedSeasonalPrices: [reducedSeasonalPrice],
      intermediatePrices: [intermediatePrice],
      idFirstSector: 's1',
    });
    expect(call.request.body).not.toHaveProperty('idProperty');
    controller.verify();
  });

  it('should read the package to edit by its id', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    let answer: unknown;

    priceLists.selectedPackage('k1').subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Get &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/get-package`,
    );
    expect(call.request.params.get('idPackage')).toBe('k1');
    call.flush({ idPackage: 'k1', maxPeopleQuantity: 4 });
    expect(answer).toEqual({ idPackage: 'k1', maxPeopleQuantity: 4 });
    controller.verify();
  });

  it('should ask the articles of the packages', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const articles = [
      {
        article: 'umbrella',
        items: [{ idInventoryItem: 'i1', itemName: 'Ombrellone', totalQuantity: 60 }],
      },
      { article: 'sunbed_maxi', items: [] },
    ];
    let answer: unknown;

    priceLists.packageArticles().subscribe((read) => (answer = read));

    controller
      .expectOne(
        ({ method, url }) =>
          method === HttpMethod.Get &&
          url === `${environment.apiBaseUrl}/catalog/price-lists/get-package-articles`,
      )
      .flush(articles);
    expect(answer).toEqual(articles);
    controller.verify();
  });

  it('should update the package sending the whole form with its id and the version read', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const priceLists = TestBed.inject(PriceListService);
    const controller = TestBed.inject(HttpTestingController);
    const reducedSeasonalPrice = {
      startsOn: '2026-06-01T00:00:00.000Z',
      endsOn: '2026-06-30T00:00:00.000Z',
      reducedSeasonalPriceName: 'Giugno',
      sectorPrices: [{ idSector: 's1', seasonalHalfDayPrice: 400, seasonalPrice: 700 }],
    };
    const request: PackageAddItemRequest = Object.assign(new PackageAddItemRequest(), {
      translations: [{ language: Language.It, packageName: 'Ombrellone e 3 lettini' }],
      items: [{ idInventoryItem: 'i2', quantity: 3 }],
      reducedSeasonalPrices: [reducedSeasonalPrice],
      publicHolidayDates: ['2026-08-15T00:00:00.000Z'],
    });

    const sent = Object.assign(new PackageAddItemRequest(), request, {
      reducedSeasonalPrices: [
        {
          ...reducedSeasonalPrice,
          sectorPrices: [{ ...reducedSeasonalPrice.sectorPrices[0], extra: 'not sent' }],
          extra: 'not sent',
        },
      ],
      extra: 'not sent',
    });

    let version: string | null | undefined;

    priceLists.updatePackage('k1', sent, 'v1', 's1').subscribe((saved) => (version = saved));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/price-lists/update-package`,
    );
    expect(call.request.body).toEqual({ ...request, idPackage: 'k1', idFirstSector: 's1' });
    expect(call.request.headers.get('If-Match')).toBe('"v1"');
    call.flush(null, { status: 204, statusText: 'No Content', headers: { ETag: '"v2"' } });
    expect(version).toBe('v2');
    controller.verify();
  });
});
