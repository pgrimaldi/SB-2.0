import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Quote } from '../../../entities/bookings/quote';
import { QuoteLine } from '../../../entities/bookings/quote-line';
import { AgreementPriceLists } from '../../../entities/bookings/agreement-price-lists';
import { PriceListAdditional } from '../../../entities/bookings/price-list-additional';
import { QuoteRequest } from '../../../entities/bookings/quote-request';
import { ReservationAdditionalInput } from '../../../entities/bookings/reservation-additional-input';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { AdditionalItem } from '../../../entities/settings/catalog/additional-item';
import { AdditionalItemAddItemRequest } from '../../../entities/settings/catalog/additional-item-add-item-request';
import { AdditionalItemSelectedItem } from '../../../entities/settings/catalog/additional-item-selected-item';
import { PackageAddItemRequest } from '../../../entities/settings/catalog/package-add-item-request';
import { PackageArticle } from '../../../entities/settings/catalog/package-article';
import { PackageIntermediatePrice } from '../../../entities/settings/catalog/package-intermediate-price';
import { PackageItem } from '../../../entities/settings/catalog/package-item';
import { PackageItemQuantity } from '../../../entities/settings/catalog/package-item-quantity';
import { PackagePeriodPrice } from '../../../entities/settings/catalog/package-period-price';
import { PackageReducedSeasonalPrice } from '../../../entities/settings/catalog/package-reduced-seasonal-price';
import { PackageSelectedItem } from '../../../entities/settings/catalog/package-selected-item';
import { PackageSectorPrice } from '../../../entities/settings/catalog/package-sector-price';
import { PackageTranslation } from '../../../entities/settings/catalog/package-translation';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { dayOf } from '../booking/booking-days';
import { onlyFieldsOf } from '../only-fields-of';
import { ifMatch, versionOf } from '../versions/version-headers';

@Injectable({ providedIn: 'root' })
export class PriceListService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/catalog`;

  readonly packageList = (request: PageRequest): Observable<Page<PackageItem>> =>
    this.httpClient.post<Page<PackageItem>>(`${this.endpoint}/price-lists/packages-list`, request);

  /** All or nothing: one id that cannot be deleted and none is. Answers 204 with no body. */
  readonly deletePackageItems = (idPackages: string[]): Observable<void> =>
    this.httpClient.post<void>(`${this.endpoint}/price-lists/delete-package-item`, { idPackages });

  /** All or nothing, like the delete. The backend names the copies. Answers 204 with no body. */
  readonly duplicatePackageItems = (idPackages: string[]): Observable<void> =>
    this.httpClient.post<void>(`${this.endpoint}/price-lists/duplicate-package-item`, {
      idPackages,
    });

  /** Every package of the property, in its order: `id` is the idPackage, `value` the name. */
  readonly packageCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(`${this.endpoint}/price-lists/package-combobox`, null);

  /** Every additional item of the property that can be booked by hand, with the packages it goes with. */
  readonly additionalItemCombobox = (): Observable<PriceListAdditional[]> =>
    this.httpClient.post<PriceListAdditional[]>(
      `${this.endpoint}/price-lists/additional-item-combobox`,
      null,
    );

  /** The price lists and the vouchers of the hotels with an agreement. */
  readonly agreementPriceListCombobox = (): Observable<AgreementPriceLists[]> =>
    this.httpClient.post<AgreementPriceLists[]>(
      `${this.endpoint}/agreement-partners/agreement-price-list-combobox`,
      null,
    );

  /** What the spots of a booking cost in a stretch of days: nothing is saved. */
  readonly quote = (request: QuoteRequest): Observable<Quote> =>
    this.httpClient
      .post<Omit<Quote, 'discountAmount'> & { discount: { amount: number } | null }>(
        `${this.endpoint}/quotes`,
        sentQuoteOf(request),
      )
      .pipe(
        map(({ lines, subtotal, discount }) => ({
          lines: lines.map((line) => onlyFieldsOf(QuoteLine, line)),
          subtotal,
          discountAmount: discount?.amount ?? null,
        })),
      );

  readonly additionalItemList = (request: PageRequest): Observable<Page<AdditionalItem>> =>
    this.httpClient.post<Page<AdditionalItem>>(
      `${this.endpoint}/price-lists/additional-services-articles-list`,
      request,
    );

  /** All or nothing: one id that cannot be deleted and none is. Answers 204 with no body. */
  readonly deleteAdditionalItems = (idAdditionalItems: string[]): Observable<void> =>
    this.httpClient.post<void>(
      `${this.endpoint}/price-lists/delete-additional-services-article-item`,
      {
        idAdditionalItems,
      },
    );

  /** All or nothing, like the delete. The backend names the copies. Answers 204 with no body. */
  readonly duplicateAdditionalItems = (idAdditionalItems: string[]): Observable<void> =>
    this.httpClient.post<void>(
      `${this.endpoint}/price-lists/duplicate-additional-services-article-item`,
      {
        idAdditionalItems,
      },
    );

  /**
   * The whole package of the add panel; the property comes from the access token. `idFirstSector`
   * is the sector the panel used as Fila 1, the first of `sector-combobox` (null before the rows
   * are read). Answers 204 with no body.
   */
  readonly createPackage = (
    request: PackageAddItemRequest,
    idFirstSector: string | null,
  ): Observable<void> =>
    this.httpClient.post<void>(`${this.endpoint}/price-lists/create-package`, {
      ...packageBody(request),
      idFirstSector,
    });

  /**
   * The whole form of the add panel of the additional items, with `idFirstSector` as in
   * `createPackage`. Answers 204 with no body.
   */
  readonly createAdditionalItem = (
    request: AdditionalItemAddItemRequest,
    idFirstSector: string | null,
  ): Observable<void> =>
    this.httpClient.post<void>(
      `${this.endpoint}/price-lists/create-additional-services-article-item`,
      { ...additionalItemBody(request), idFirstSector },
    );

  /** Everything the edit panel of an additional item shows. */
  readonly selectedAdditionalItem = (
    idAdditionalItem: string,
  ): Observable<AdditionalItemSelectedItem> =>
    this.httpClient.get<AdditionalItemSelectedItem>(
      `${this.endpoint}/price-lists/get-additional-services-article-item`,
      { params: { idAdditionalItem } },
    );

  /**
   * The whole form, as in `createAdditionalItem`, with its id and the version read. Answers 204 with
   * no body and the new version.
   */
  readonly updateAdditionalItem = (
    idAdditionalItem: string,
    request: AdditionalItemAddItemRequest,
    version: string | null,
    idFirstSector: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .post<void>(
        `${this.endpoint}/price-lists/update-additional-services-article-item`,
        { ...additionalItemBody(request), idAdditionalItem, idFirstSector },
        { headers: ifMatch(version), observe: 'response' },
      )
      .pipe(map(versionOf));

  /** The articles of the backend, always all, each with its items in the warehouse, if any. */
  readonly packageArticles = (): Observable<PackageArticle[]> =>
    this.httpClient.get<PackageArticle[]>(`${this.endpoint}/price-lists/get-package-articles`);

  /** Everything the edit panel shows; the property comes from the access token. */
  readonly selectedPackage = (idPackage: string): Observable<PackageSelectedItem> =>
    this.httpClient.get<PackageSelectedItem>(`${this.endpoint}/price-lists/get-package`, {
      params: { idPackage },
    });

  /**
   * The whole package, as in `createPackage`, with its id and the version read. Answers 204 with no
   * body and the new version.
   */
  readonly updatePackage = (
    idPackage: string,
    request: PackageAddItemRequest,
    version: string | null,
    idFirstSector: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .post<void>(
        `${this.endpoint}/price-lists/update-package`,
        { ...packageBody(request), idPackage, idFirstSector },
        { headers: ifMatch(version), observe: 'response' },
      )
      .pipe(map(versionOf));
}

/** Only the fields of the package, also inside its lists. */
function packageBody(request: PackageAddItemRequest): PackageAddItemRequest {
  return {
    ...onlyFieldsOf(PackageAddItemRequest, request),
    translations: request.translations.map((translation) => ({
      ...onlyFieldsOf(PackageTranslation, translation),
      packageName: textOrNull(translation.packageName),
    })),
    includedServices: textOrNull(request.includedServices),
    items: request.items.map((item) => onlyFieldsOf(PackageItemQuantity, item)),
    sectorPrices: request.sectorPrices.map((sectorPrice) =>
      onlyFieldsOf(PackageSectorPrice, sectorPrice),
    ),
    periodPrices: request.periodPrices.map((periodPrice) =>
      onlyFieldsOf(PackagePeriodPrice, periodPrice),
    ),
    reducedSeasonalPrices: request.reducedSeasonalPrices.map((price) => ({
      ...onlyFieldsOf(PackageReducedSeasonalPrice, price),
      sectorPrices: price.sectorPrices.map((sectorPrice) =>
        onlyFieldsOf(PackageSectorPrice, sectorPrice),
      ),
    })),
    intermediatePrices: request.intermediatePrices.map((price) =>
      onlyFieldsOf(PackageIntermediatePrice, price),
    ),
  };
}

/** The days as the backend writes them. */
function sentQuoteOf(request: QuoteRequest): QuoteRequest {
  return {
    ...request,
    from: request.from && dayOf(request.from),
    to: request.to && dayOf(request.to),
    spots: request.spots.map((spot) => ({
      ...spot,
      absences: spot.absences.map(dayOf),
      additionals: spot.additionals.map(sentAdditionalOf),
      voucherAdditionals: spot.voucherAdditionals.map(sentAdditionalOf),
    })),
    services: request.services.map((service) => ({
      ...service,
      date: service.date && dayOf(service.date),
    })),
  };
}

function sentAdditionalOf(additional: ReservationAdditionalInput): ReservationAdditionalInput {
  return { ...additional, dates: additional.dates.map(dayOf) };
}

/** A text made only of spaces is not a text. */
function textOrNull(text: string | null): string | null {
  return text?.trim() ? text : null;
}

/** Only the fields of the additional item, also inside its price rows. */
function additionalItemBody(request: AdditionalItemAddItemRequest): AdditionalItemAddItemRequest {
  return {
    ...onlyFieldsOf(AdditionalItemAddItemRequest, request),
    sectorPrices: request.sectorPrices.map((sectorPrice) =>
      onlyFieldsOf(PackageSectorPrice, sectorPrice),
    ),
    periodPrices: request.periodPrices.map((periodPrice) =>
      onlyFieldsOf(PackagePeriodPrice, periodPrice),
    ),
    intermediatePrices: request.intermediatePrices.map((price) =>
      onlyFieldsOf(PackageIntermediatePrice, price),
    ),
  };
}
