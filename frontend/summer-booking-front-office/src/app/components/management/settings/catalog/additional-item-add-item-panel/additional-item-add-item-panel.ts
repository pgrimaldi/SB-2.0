import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormField, TreeValidationResult, form, required, submit } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, Subscription, finalize, firstValueFrom, forkJoin } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { VatRateBehaviour } from '../../../../../behaviours/settings/vat-rate.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
} from '../../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ComboboxItem } from '../../../../../entities/combobox/combobox-item';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { AdditionalItemAddItemRequest } from '../../../../../entities/settings/catalog/additional-item-add-item-request';
import { PackagePeriodPrice } from '../../../../../entities/settings/catalog/package-period-price';
import { PackageSectorPrice } from '../../../../../entities/settings/catalog/package-sector-price';
import { SeasonPeriodItem } from '../../../../../entities/settings/seasons/season-period-item';
import { PriceListService } from '../../../../../services/api/catalog/price-list.service';
import { SectorService } from '../../../../../services/api/catalog/sector.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { WarehouseService } from '../../../../../services/api/warehouse/warehouse.service';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { SidePanel } from '../../../../shared/ui/dialogs/side-panel/side-panel';
import { FilledMultiSelect } from '../../../../shared/ui/selects/filled-multi-select/filled-multi-select';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import {
  intermediatePricesOf,
  maxPrices,
  maxPublicHolidays,
  periodPricesOf,
  sectorPricesOf,
  vatRange,
} from '../price-limits';
import { optionsWithMissing } from '../options-with-missing';
import { PriceListTab } from '../price-list-tab/price-list-tab';
import { comparableJson } from '../../../../shared/forms/text-comparison';

interface AdditionalItemFormTexts {
  missing_article: string;
  missing_package: string;
}

@Component({
  selector: 'app-additional-item-add-item-panel',
  imports: [
    Checkbox,
    FilledMultiSelect,
    FilledSelect,
    FormField,
    PriceListTab,
    SectionTitle,
    SidePanel,
    TranslatePipe,
  ],
  templateUrl: './additional-item-add-item-panel.html',
  styleUrl: './additional-item-add-item-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdditionalItemAddItemPanel implements UnsavedChanges, OnDestroy {
  readonly open = model(false);
  /** Icons as image paths: [X]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly created = output<void>();

  private readonly auth = inject(AuthBehaviour);
  private readonly priceLists = inject(PriceListService);
  private readonly warehouse = inject(WarehouseService);
  private readonly sectorService = inject(SectorService);
  private readonly seasons = inject(SeasonService);
  private readonly vatRate = inject(VatRateBehaviour);
  /** The VAT the item starts from (`VatRateBehaviour`), null until it is read. */
  private startVatRate: number | null = null;
  private readonly translateService = inject(TranslateService);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  protected readonly validationText = inject(ValidationTextBehaviour);

  private readonly draft = signal(new AdditionalItemAddItemRequest());
  protected readonly draftForm = form(this.draft, (path) => {
    required(path.idArticle);
    vatRange(path.vatRate);
    maxPublicHolidays(path.publicHolidayDates);
    maxPrices(path.sectorPrices, sectorPricesOf);
    maxPrices(path.periodPrices, periodPricesOf);
    maxPrices(path.intermediatePrices, intermediatePricesOf);
  });
  /** The form with nothing chosen: with an empty price for every row once the rows are read. */
  private readonly pristine = signal(comparableJson(new AdditionalItemAddItemRequest()));
  private readonly texts = toSignal(
    this.translateService.stream(
      'management.settings.catalog.additional_items.form',
    ) as Observable<AdditionalItemFormTexts>,
    { initialValue: null },
  );
  protected readonly articles = new DropdownList(
    () => this.warehouse.articleCombobox(),
    this.errorText,
  );
  /** The name of the chosen article, in the rows of the intermediate prices. */
  protected readonly articleName = computed(
    () => this.articles.items().find(({ id }) => id === this.draft().idArticle)?.value ?? '',
  );
  /** Also the chosen one when it is no longer there, for the user to choose another. */
  protected readonly articleOptions = computed<readonly SelectOption[]>(() => {
    const { idArticle } = this.draft();
    return optionsWithMissing(
      this.articles,
      idArticle === null ? [] : [idArticle],
      this.texts()?.missing_article ?? '',
    );
  });
  protected readonly packages = new DropdownList(
    () => this.priceLists.packageCombobox(),
    this.errorText,
  );
  /** Also the chosen ones that are no longer there, for the user to take away. */
  protected readonly packageOptions = computed<readonly SelectOption[]>(() =>
    optionsWithMissing(this.packages, this.draft().idPackages, this.texts()?.missing_package ?? ''),
  );
  protected readonly sectors = signal<readonly ComboboxItem[]>([]);
  /** The sector of Fila 1 for the backend: the first of the sectors read. */
  private readonly idFirstSector = computed(() => this.sectors().at(0)?.id ?? null);
  protected readonly periods = signal<readonly SeasonPeriodItem[]>([]);
  protected readonly isPriceListLoaded = signal(false);
  protected readonly isFetching = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly isSaveDisabled = computed(
    () => this.isFetching() || !this.isPriceListLoaded() || this.draftForm().invalid(),
  );
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  private loadings = new Subscription();

  constructor() {
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => this.reset());
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && comparableJson(this.draft()) !== this.pristine();
  }

  protected save(): void {
    if (this.isSaving() || !this.auth.user()?.propertyId) {
      return;
    }

    void submit(this.draftForm, async (): Promise<TreeValidationResult> => {
      this.isSaving.set(true);
      this.error.set(null);
      try {
        await firstValueFrom(
          this.priceLists.createAdditionalItem(this.draft(), this.idFirstSector()),
        );
        this.isSaving.set(false);
        this.open.set(false);
        this.created.emit();
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (problem.code === ApiErrorCode.InventoryItemNotFound) {
          this.articles.load();
          return apiFieldError(this.draftForm.idArticle, problem.code);
        }
        if (problem.code === ApiErrorCode.PricingPackageNotFound) {
          this.packages.load();
          return apiFieldError(this.draftForm.idPackages, problem.code);
        }
        if (problem.code === ApiErrorCode.PricingFirstSectorChanged) {
          this.readPriceRows();
        }
        if (problem.code === ApiErrorCode.PricingCalculationMethodNotFound) {
          return apiFieldError(this.draftForm.calculationMethod, problem.code);
        }
        if (problem.code === ApiErrorCode.CatalogVatRateNotAllowed) {
          return apiFieldError(this.draftForm.vatRate, problem.code, problem.args);
        }
        return apiFieldErrorsOrGeneral(problem, this.draftForm, (general) =>
          this.error.set(general),
        );
      } finally {
        this.isSaving.set(false);
      }
    });
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.open.set(false);
    }
  }

  private reset(): void {
    this.loadings.unsubscribe();
    this.loadings = new Subscription();
    this.isFetching.set(false);
    this.isSaving.set(false);
    this.error.set(null);
    this.startVatRate = null;
    this.draft.set(new AdditionalItemAddItemRequest());
    this.draftForm().reset();
    this.pristine.set(comparableJson(new AdditionalItemAddItemRequest()));
    this.articles.clear();
    this.packages.clear();
    this.sectors.set([]);
    this.periods.set([]);
    this.isPriceListLoaded.set(false);
    this.load();
  }

  /** The articles and the packages of the dropdowns, the sectors and the periods of the price rows. */
  private load(): void {
    if (!this.auth.user()?.propertyId) {
      return;
    }
    this.articles.load();
    this.packages.load();
    this.isFetching.set(true);
    this.loadings.add(
      forkJoin([
        this.sectorService.sectorCombobox(),
        this.seasons.periodList(false),
        this.vatRate.firstRate(),
      ])
        .pipe(finalize(() => this.isFetching.set(false)))
        .subscribe({
          next: ([sectors, periods, vatRate]) => {
            this.setStartVatRate(vatRate);
            this.setPriceRows(sectors, periods);
            this.isPriceListLoaded.set(true);
          },
          error: (error: unknown) => this.error.set(toApiProblem(error)),
        }),
    );
  }

  /** The sectors and the periods again, for the rows: the prices written stay. */
  private readPriceRows(): void {
    this.isFetching.set(true);
    this.loadings.add(
      forkJoin([this.sectorService.sectorCombobox(), this.seasons.periodList(false)])
        .pipe(finalize(() => this.isFetching.set(false)))
        .subscribe({
          next: ([sectors, periods]) => this.setPriceRows(sectors, periods),
          error: (error: unknown) => this.error.set(toApiProblem(error)),
        }),
    );
  }

  /**
   * A price for every sector, and for every sector in every period: empty, or the one already
   * written when the rows are read again.
   */
  private setPriceRows(
    sectors: readonly ComboboxItem[],
    periods: readonly SeasonPeriodItem[],
  ): void {
    const rowsOf = ({ sectorPrices, periodPrices }: AdditionalItemAddItemRequest) => ({
      sectorPrices: sectors.map(({ id }) =>
        Object.assign(
          new PackageSectorPrice(),
          sectorPrices.find(({ idSector }) => idSector === id),
          { idSector: id },
        ),
      ),
      periodPrices: sectors.flatMap(({ id }) =>
        periods.map(({ key }) =>
          Object.assign(
            new PackagePeriodPrice(),
            periodPrices.find(({ idSector, idPeriod }) => idSector === id && idPeriod === key),
            { idSector: id, idPeriod: key },
          ),
        ),
      ),
    });
    const rows = rowsOf(this.draft());
    this.sectors.set(sectors);
    this.periods.set(periods);
    this.draftForm.sectorPrices().value.set(rows.sectorPrices);
    this.draftForm.periodPrices().value.set(rows.periodPrices);
    this.pristine.set(
      comparableJson(
        Object.assign(new AdditionalItemAddItemRequest(), {
          vatRate: this.startVatRate,
          ...rowsOf(new AdditionalItemAddItemRequest()),
        }),
      ),
    );
  }

  /** The VAT the form starts from, unless one is written already. */
  private setStartVatRate(rate: number | null): void {
    this.startVatRate = rate;
    if (this.draftForm.vatRate().value() === null) {
      this.draftForm.vatRate().value.set(rate);
    }
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.loadings.unsubscribe();
    this.articles.destroy();
    this.packages.destroy();
  }
}
