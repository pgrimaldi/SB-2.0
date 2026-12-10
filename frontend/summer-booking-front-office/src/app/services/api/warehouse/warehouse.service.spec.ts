import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { HttpMethod } from '../../../entities/enums/http-method';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { WarehouseArticle } from '../../../entities/warehouse/warehouse-article';
import { WarehouseItem } from '../../../entities/warehouse/warehouse-item';
import { WarehouseItemAddRequest } from '../../../entities/warehouse/warehouse-item-add-request';
import { WarehouseSelectedItem } from '../../../entities/warehouse/warehouse-selected-item';
import { WarehouseSettingItem } from '../../../entities/warehouse/warehouse-setting-item';
import { WarehouseService } from './warehouse.service';

describe('WarehouseService', () => {
  it('should ask a page of articles with the request of the table', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);
    const request: PageRequest = {
      page: 2,
      pageSize: 10,
      search: 'lett',
      filters: [],
      sortField: 'lowStockThreshold',
      sortDirection: 'descending',
    };
    const page: Page<WarehouseSettingItem> = {
      total: 11,
      rows: [
        {
          idArticle: 'a11',
          name: 'Lettino',
          totalQuantity: 120,
          lowStockThreshold: null,
        },
      ],
    };
    let answer: Page<WarehouseSettingItem> | undefined;

    warehouse.inventoryItemsList(request).subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/inventory-items/inventory-items-list`,
    );
    expect(call.request.body).toEqual(request);
    call.flush(page);
    expect(answer).toEqual(page);
    controller.verify();
  });

  it('should ask the page of the Magazzino table with today availability', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);
    const request: PageRequest = {
      page: 1,
      pageSize: 10,
      search: '',
      filters: [],
      sortField: 'availableQuantity',
      sortDirection: 'ascending',
    };
    const page: Page<WarehouseItem> = {
      total: 1,
      rows: [
        {
          idArticle: 'a1',
          name: 'Lettino',
          totalQuantity: 20,
          availableQuantity: -3,
          thresholdQuantity: null,
          isThresholdWarningActive: false,
        },
      ],
    };
    let answer: Page<WarehouseItem> | undefined;

    warehouse.list(request).subscribe((read) => (answer = read));

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/inventory-items/warehouse-list`,
    );
    expect(call.request.body).toEqual(request);
    call.flush(page);
    expect(answer).toEqual(page);
    controller.verify();
  });

  it('should add pieces to an article with only the fields of the request', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);
    const request = Object.assign(new WarehouseItemAddRequest(), {
      idArticle: 'a1',
      totalQuantity: 10,
      unexpectedFlag: 'extra-field',
    });

    warehouse.addWarehouseItem(request).subscribe();

    const call = controller.expectOne(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/inventory-items/add-warehouse-item`,
    );
    expect(call.request.body).toEqual({
      idArticle: 'a1',
      totalQuantity: 10,
      lowStockThreshold: null,
      lowStockAlertEnabled: null,
    });
    controller.verify();
  });

  it('should read an article and put it back whole, with only the fields of the request', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);
    const url = `${environment.apiBaseUrl}/catalog/inventory-items/a%2F1`;
    const putUrl = `${environment.apiBaseUrl}/catalog/inventory-items/edit-warehouse-item/a%2F1`;
    // The article read, with more than the request: its id and mapPlaceable stay out.
    const article = Object.assign(new WarehouseSelectedItem(), {
      id: 'a/1',
      articleCode: 'sunbed',
      name: 'Lettino',
      totalQuantity: 120,
      lowStockThreshold: 5,
      lowStockAlertEnabled: true,
      mapPlaceable: true,
      version: 'v1',
    });
    let version: string | null | undefined;

    warehouse.selectedArticle('a/1').subscribe();
    warehouse
      .updateArticle('a/1', { ...article, totalQuantity: 100 }, article.version)
      .subscribe((saved) => (version = saved));

    expect(
      controller.expectOne(
        ({ method, urlWithParams }) => method === HttpMethod.Get && urlWithParams === url,
      ),
    ).toBeTruthy();
    const put = controller.expectOne(
      ({ method, urlWithParams }) => method === HttpMethod.Put && urlWithParams === putUrl,
    );
    expect(put.request.body).toEqual({
      articleCode: 'sunbed',
      name: 'Lettino',
      totalQuantity: 100,
      lowStockThreshold: 5,
      lowStockAlertEnabled: true,
    });
    expect(put.request.headers.get('If-Match')).toBe('"v1"');
    put.flush(null, { headers: { ETag: '"v2"' } });
    expect(version).toBe('v2');

    warehouse.updateArticle('a/1', { ...article, totalQuantity: 10 }, 'v2', true).subscribe();
    const forced = controller.expectOne(
      ({ method, urlWithParams }) =>
        method === HttpMethod.Put && urlWithParams === `${putUrl}?force=true`,
    );
    expect(forced.request.headers.get('If-Match')).toBe('"v2"');
    controller.verify();
  });

  it('should delete one article or more with the same API', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);

    warehouse.deleteArticles(['a1']).subscribe();
    warehouse.deleteArticles(['a1', 'a2']).subscribe();
    warehouse.deleteArticles(['a1'], true).subscribe();

    const calls = controller.match(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/inventory-items/delete-warehouse-item`,
    );
    expect(calls.map((call) => call.request.body)).toEqual([
      { idItems: ['a1'], force: false },
      { idItems: ['a1', 'a2'], force: false },
      { idItems: ['a1'], force: true },
    ]);
    controller.verify();
  });

  it('should give the price lists of an article in use as one usedIn list', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);
    const errors: unknown[] = [];

    warehouse.deleteArticles(['a1']).subscribe({ error: (error: unknown) => errors.push(error) });
    warehouse.deleteArticles(['a2']).subscribe({ error: (error: unknown) => errors.push(error) });
    const [inUse, notFound] = controller.match(
      `${environment.apiBaseUrl}/catalog/inventory-items/delete-warehouse-item`,
    );
    inUse.flush(
      {
        code: ApiErrorCode.InventoryItemInUse,
        args: {
          articleName: 'Lettino',
          priceLists: ['Estate'],
          agreementPriceLists: ['Hotel Mare'],
        },
      },
      { status: 409, statusText: 'Conflict' },
    );
    notFound.flush(
      { code: ApiErrorCode.InventoryItemNotFound },
      { status: 404, statusText: 'Not Found' },
    );

    const [inUseError, notFoundError] = errors as HttpErrorResponse[];
    expect(inUseError.status).toBe(409);
    expect(inUseError.error).toEqual({
      code: ApiErrorCode.InventoryItemInUse,
      args: {
        articleName: 'Lettino',
        priceLists: ['Estate'],
        agreementPriceLists: ['Hotel Mare'],
        usedIn: ['Estate', 'Hotel Mare'],
      },
    });
    expect(notFoundError.error).toEqual({ code: ApiErrorCode.InventoryItemNotFound });
    controller.verify();
  });

  it('should duplicate one article or more with the same API', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);

    warehouse.duplicateWarehouseItems(['a1']).subscribe();
    warehouse.duplicateWarehouseItems(['a1', 'a2']).subscribe();

    const calls = controller.match(
      ({ method, url }) =>
        method === HttpMethod.Post &&
        url === `${environment.apiBaseUrl}/catalog/inventory-items/duplicate-warehouse-item`,
    );
    expect(calls.map((call) => call.request.body)).toEqual([
      { idItems: ['a1'] },
      { idItems: ['a1', 'a2'] },
    ]);
    controller.verify();
  });

  it('should ask the articles of the combobox without a body', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);

    warehouse.articleCombobox().subscribe();

    const request = controller.expectOne(
      `${environment.apiBaseUrl}/catalog/inventory-items/article-combobox`,
    ).request;
    expect(request.method).toBe(HttpMethod.Post);
    expect(request.body).toBeNull();
    controller.verify();
  });

  it('should read the fixed list of the articles without parameters', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const warehouse = TestBed.inject(WarehouseService);
    const controller = TestBed.inject(HttpTestingController);
    const articles: WarehouseArticle[] = [
      { code: 'sunbed', mapPlaceable: true, isArea: false },
      { code: 'gazebo', mapPlaceable: false, isArea: false },
      { code: 'sunbed_area', mapPlaceable: true, isArea: true },
    ];
    let answer: WarehouseArticle[] | undefined;

    warehouse.inventoryArticles().subscribe((read) => (answer = read));

    const request = controller.expectOne(`${environment.apiBaseUrl}/catalog/inventory-articles`);
    expect(request.request.method).toBe(HttpMethod.Get);
    expect(request.request.params.keys()).toEqual([]);
    request.flush(articles);
    expect(answer).toEqual(articles);
    controller.verify();
  });
});
