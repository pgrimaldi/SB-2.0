import { HttpStatusCode } from '@angular/common/http';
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
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  MAX_LENGTH,
  TreeValidationResult,
  applyEach,
  applyWhen,
  disabled,
  form,
  max,
  metadata,
  readonly,
  required,
  submit,
} from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, Subscription, finalize, firstValueFrom, forkJoin } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { LanguageBehaviour } from '../../../../../behaviours/i18n/language.behaviour';
import {
  apiFieldErrorsOrGeneral,
  clearApiFieldErrors,
} from '../../../../../behaviours/validation/api-field-errors';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { StandardServiceIcon } from '../../../../../entities/enums/standard-service-icon';
import { SeasonPeriodItem } from '../../../../../entities/settings/seasons/season-period-item';
import { StandardServiceAddItemRequest } from '../../../../../entities/settings/services/standard-service-add-item-request';
import { StandardServiceSelectedBookingOptions } from '../../../../../entities/settings/services/standard-service-selected-booking-options';
import { StandardServiceSelectedGeneralInfo } from '../../../../../entities/settings/services/standard-service-selected-general-info';
import { StandardServiceSelectedPrices } from '../../../../../entities/settings/services/standard-service-selected-prices';
import { StandardServiceUpdateBookingRequest } from '../../../../../entities/settings/services/standard-service-update-booking-request';
import { StandardServiceUpdateGeneralRequest } from '../../../../../entities/settings/services/standard-service-update-general-request';
import { StandardServiceUpdatePricesRequest } from '../../../../../entities/settings/services/standard-service-update-prices-request';
import { ServiceBookingOption } from '../../../../../entities/settings/services/service-booking-option';
import { ServicePeriodPrice } from '../../../../../entities/settings/services/service-period-price';
import { MAX_SERVICE_PRICE } from '../../../../../entities/settings/services/service-price';
import {
  MAX_SERVICE_DESCRIPTION_LENGTH,
  MAX_SERVICE_NAME_LENGTH,
  ServiceTranslation,
} from '../../../../../entities/settings/services/service-translation';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { SeasonService } from '../../../../../services/api/seasons/season.service';
import { requiredText } from '../../../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { SidePanel } from '../../../../shared/ui/dialogs/side-panel/side-panel';
import { SidePanelButtons } from '../../../../shared/ui/dialogs/side-panel/side-panel-buttons';
import { PageSpinner } from '../../../../shared/ui/spinners/page-spinner/page-spinner';
import { TabGroup, TabGroupTab } from '../../../../shared/ui/tabs/tab-group/tab-group';
import { GeneralServiceBookingsTab } from '../general-service-bookings-tab/general-service-bookings-tab';
import { GeneralServicePricesTab } from '../general-service-prices-tab/general-service-prices-tab';
import { HIDDEN_SERVICE_FIELDS, serviceFieldError } from '../service-field-errors';
import { otherTranslationRules, serviceBookingOptionRules } from '../service-form-rules';
import { GeneralServiceGeneralInfoTab } from '../general-service-general-info-tab/general-service-general-info-tab';
import { ServiceImageErrorPopup } from '../service-image-error-popup/service-image-error-popup';
import { SERVICE_LANGUAGES } from '../shared/services-translations/services-translations';
import { comparableJson } from '../../../../shared/forms/text-comparison';
import { ReadErrorPopup } from '../../../read-error-popup/read-error-popup';
import { VersionConflictPopup } from '../../../version-conflict-popup/version-conflict-popup';

interface ServiceFormTexts {
  tabs: {
    general_info: string;
    prices: string;
    bookings: string;
  };
}

/** The tabs of the panel, in their order. */
enum PanelTab {
  GeneralInfo,
  Prices,
  Bookings,
}

/** The fields of the form each tab shows, reads and saves. */
const TAB_FIELDS: Readonly<Record<PanelTab, readonly (keyof StandardServiceAddItemRequest)[]>> = {
  [PanelTab.GeneralInfo]: ['defaultLanguage', 'translations', 'icon', 'isHighlighted'],
  [PanelTab.Prices]: [
    'price',
    'vatRate',
    'isPeriodPricingEnabled',
    'periodPrices',
    'idSectors',
    'isOnlinePurchaseEnabled',
  ],
  [PanelTab.Bookings]: ['bookingOptions'],
};

@Component({
  selector: 'app-general-service-edit-item-panel',
  imports: [
    Button,
    ConfirmPopup,
    GeneralServiceBookingsTab,
    GeneralServiceGeneralInfoTab,
    GeneralServicePricesTab,
    PageSpinner,
    ReadErrorPopup,
    ServiceImageErrorPopup,
    SidePanel,
    SidePanelButtons,
    TabGroup,
    TranslatePipe,
    VersionConflictPopup,
  ],
  templateUrl: './general-service-edit-item-panel.html',
  styleUrl: './general-service-edit-item-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneralServiceEditItemPanel implements UnsavedChanges, OnDestroy {
  readonly open = model(false);
  readonly idStandardService = input<string | null>(null);
  /** Icons as image paths: [X]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly updated = output<void>();
  readonly failed = output<ApiProblem>();

  private readonly auth = inject(AuthBehaviour);
  private readonly catalog = inject(CatalogService);
  private readonly seasons = inject(SeasonService);
  private readonly language = inject(LanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly PanelTab = PanelTab;
  /** The service's: the user's until it has been read. */
  protected readonly mainLanguage = computed(
    () => this.draft().defaultLanguage ?? this.language.current(),
  );
  protected readonly selectedTab = signal<number>(PanelTab.GeneralInfo);
  /** The tab marked in the bar: back to `selectedTab` when the user stays on the tab being edited. */
  protected readonly tabIndex = signal<number>(PanelTab.GeneralInfo);
  /** Modifica pressed: the fields of the tab can be changed, until Annulla or Salva. */
  protected readonly isEditing = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly isRemovingImage = signal(false);
  protected readonly isImageDeletionAsked = signal(false);
  protected readonly isLocked = computed(
    () => !this.isEditing() || this.isSaving() || this.isRemovingImage(),
  );
  private readonly texts = toSignal(
    this.translateService.stream(
      'management.settings.services.form',
    ) as Observable<ServiceFormTexts>,
    { initialValue: null },
  );
  protected readonly tabs = computed<readonly TabGroupTab[]>(() => [
    { label: this.texts()?.tabs.general_info ?? '', widthPercent: 34 },
    { label: this.texts()?.tabs.prices ?? '', widthPercent: 33 },
    { label: this.texts()?.tabs.bookings ?? '', widthPercent: 33 },
  ]);
  private readonly draft = signal(newDraft());
  protected readonly draftForm = form(this.draft, (path) => {
    readonly(path, () => this.isLocked());
    disabled(path.isHighlighted, () => this.isLocked());
    disabled(path.isPeriodPricingEnabled, () => this.isLocked());
    disabled(path.idSectors, () => this.isLocked());
    disabled(path.isOnlinePurchaseEnabled, () => this.isLocked());
    applyEach(path.translations, (translation) => {
      metadata(translation.serviceName, MAX_LENGTH, () => MAX_SERVICE_NAME_LENGTH);
      metadata(translation.description, MAX_LENGTH, () => MAX_SERVICE_DESCRIPTION_LENGTH);
      applyWhen(
        translation,
        ({ valueOf }) =>
          this.selectedTab() === PanelTab.GeneralInfo &&
          valueOf(translation.language) === this.mainLanguage(),
        (main) => {
          requiredText(main.serviceName);
          requiredText(main.description);
        },
      );
      applyWhen(
        translation,
        ({ valueOf }) =>
          this.selectedTab() === PanelTab.GeneralInfo &&
          valueOf(translation.language) !== this.mainLanguage(),
        otherTranslationRules,
      );
    });
    applyWhen(
      path,
      () => this.selectedTab() === PanelTab.Prices,
      (prices) => {
        required(prices.price);
        max(prices.price, MAX_SERVICE_PRICE);
        applyEach(prices.periodPrices, (periodPrice) => max(periodPrice.price, MAX_SERVICE_PRICE));
      },
    );
    applyWhen(
      path.bookingOptions,
      () => this.selectedTab() === PanelTab.Bookings,
      (options) => applyEach(options, serviceBookingOptionRules),
    );
  });
  /** The values as the APIs gave them, tab by tab: the form is compared with them. */
  private readonly pristine = signal(newDraft());
  protected readonly periods = signal<readonly SeasonPeriodItem[]>([]);
  /** Prices read for periods the tab does not show (e.g. of no current period): sent back as read. */
  private readonly hiddenPeriodPrices = signal<readonly ServicePeriodPrice[]>([]);
  protected readonly sectorsVersion = signal(0);
  /** The tabs read (or being read) since the panel opened: changing tab keeps their data. */
  private readonly loadedTabs = signal<ReadonlySet<PanelTab>>(new Set());
  /** The tabs whose data are being read: their fields cannot be used meanwhile. */
  private readonly loadingTabs = signal<ReadonlySet<PanelTab>>(new Set());
  /** The version of each tab read: its save sends it back. */
  private readonly versions = new Map<PanelTab, string | null>();
  private readonly isReadOnly = inject(PermissionBehaviour).isDenied(Permission.CatalogSettings);
  protected readonly isEditDisabled = computed(() => {
    const tab = this.selectedTab() as PanelTab;
    return this.isReadOnly() || this.loadingTabs().has(tab) || !this.loadedTabs().has(tab);
  });
  protected readonly isSaveDisabled = computed(
    () =>
      this.loadingTabs().has(this.selectedTab()) ||
      !this.loadedTabs().has(this.selectedTab()) ||
      this.draftForm().invalid(),
  );
  /** The image chosen from the computer, instead of an icon of the list. */
  private readonly image = signal<File | null>(null);
  private readonly chosenImageUrl = signal<string | null>(null);
  /** The icon read when it is not one of the list: sent back as read until another is chosen. */
  private readonly otherIcon = signal<string | null>(null);
  /** The image the service has, until an icon or another image is chosen. */
  private readonly savedImageUrl = signal<string | null>(null);
  protected readonly imagePreviewUrl = computed(
    () => this.chosenImageUrl() ?? (this.draft().icon === null ? this.savedImageUrl() : null),
  );
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly imageError = signal<ApiProblem | null>(null);
  private readonly imageRemovalError = signal<ApiProblem | null>(null);
  protected readonly imageRemovalMessage = this.errorText.message(this.imageRemovalError);
  protected readonly readError = signal<ApiProblem | null>(null);
  protected readonly isConflictShown = signal(false);
  private readonly tabErrors = signal<ReadonlyMap<PanelTab, ApiProblem>>(new Map());
  private readonly tabError = computed(
    () => this.tabErrors().get(this.selectedTab() as PanelTab) ?? null,
  );
  protected readonly tabErrorMessage = this.errorText.message(this.tabError);
  protected readonly isTabRetryUseless = computed(
    () => this.tabError()?.status === HttpStatusCode.Forbidden,
  );
  protected readonly errorMessage = this.errorText.message(this.error);
  private readonly loadings = new Map<PanelTab, Subscription>();
  /** Changed by someone else: the user is told once the tab has been read again. */
  private isConflictPending = false;
  private imageRemoval?: Subscription;

  constructor() {
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => this.reset());
      } else {
        untracked(() => this.stopLoadings());
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return (
      this.open() &&
      (this.image() !== null || comparable(this.draft()) !== comparable(this.pristine()))
    );
  }

  protected isLoading(tab: PanelTab): boolean {
    return this.loadingTabs().has(tab);
  }

  protected chooseIcon(icon: StandardServiceIcon): void {
    this.draftForm.icon().value.set(icon);
    this.imageRemovalError.set(null);
    this.setImage(null);
  }

  protected chooseImage(image: File): void {
    this.draftForm.icon().value.set(null);
    this.imageRemovalError.set(null);
    this.setImage(image);
  }

  /** The X of the image: one not saved yet just goes away, the saved one once confirmed. */
  protected removeImage(): void {
    if (this.isLocked()) {
      return;
    }
    if (this.image()) {
      this.setImage(null);
      this.draftForm.icon().value.set(this.pristine().icon);
    } else {
      this.isImageDeletionAsked.set(true);
    }
  }

  protected confirmImageDeletion(): void {
    this.isImageDeletionAsked.set(false);
    const idStandardService = this.idStandardService();
    if (this.isLocked() || !idStandardService) {
      return;
    }
    this.imageRemovalError.set(null);
    this.isRemovingImage.set(true);
    this.imageRemoval = this.catalog
      .deleteServiceImage(idStandardService)
      .pipe(finalize(() => this.isRemovingImage.set(false)))
      .subscribe({
        next: () => this.savedImageUrl.set(null),
        error: (error: unknown) => {
          const problem = toApiProblem(error);
          this.imageRemovalError.set(problem);
          this.failed.emit(problem);
        },
      });
  }

  protected startEdit(): void {
    if (this.isEditDisabled()) {
      return;
    }
    this.error.set(null);
    this.isEditing.set(true);
    // What was read already wrong shows at once: it keeps Salva off.
    this.draftForm().markAsTouched();
  }

  /** Annulla: the tab goes back to the values read, only to look at. */
  protected async requestCancel(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.cancelEdit();
    }
  }

  protected cancelEdit(): void {
    const tab = this.selectedTab() as PanelTab;
    const pristine = structuredClone(this.pristine());
    this.draft.update((draft) => ({ ...draft, ...pick(pristine, tab) }));
    if (tab === PanelTab.GeneralInfo) {
      this.setImage(null);
      this.imageRemovalError.set(null);
    }
    clearApiFieldErrors(this.draftForm);
    this.draftForm().reset();
    this.error.set(null);
    this.isEditing.set(false);
  }

  /**
   * Another tab while editing: with changes, first the question about losing them; staying, the bar
   * marks the tab being edited again.
   */
  protected async requestTab(index: number): Promise<void> {
    const current = this.selectedTab();
    if (index === current) {
      return;
    }
    if (this.isEditing()) {
      if (!(await this.unsaved.confirmDiscard(this))) {
        this.tabIndex.set(current);
        return;
      }
      this.cancelEdit();
    }
    this.selectedTab.set(index);
    this.tabIndex.set(index);
    this.loadTab(index);
  }

  /** Salva: only the tab being edited, with its API. */
  protected save(): void {
    const idStandardService = this.idStandardService();
    if (
      this.isSaving() ||
      this.isSaveDisabled() ||
      !this.auth.user()?.propertyId ||
      !idStandardService
    ) {
      return;
    }
    const tab = this.selectedTab() as PanelTab;
    void submit(this.draftForm, async (): Promise<TreeValidationResult> => {
      this.isSaving.set(true);
      this.error.set(null);
      try {
        await firstValueFrom(this.update(tab, idStandardService));
        const imageError = await this.uploadImage(idStandardService);
        this.isSaving.set(false);
        this.open.set(false);
        this.updated.emit();
        this.imageError.set(imageError);
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        this.failed.emit(problem);
        if (problem.code === ApiErrorCode.ResourceVersionConflict) {
          this.isConflictPending = true;
          this.reloadTab(tab);
          return undefined;
        }
        if (problem.code === ApiErrorCode.CatalogSectorNotFound) {
          this.sectorsVersion.update((version) => version + 1);
        }
        if (problem.code === ApiErrorCode.PricingPeriodNotFound) {
          this.refreshPeriods();
        }
        return (
          serviceFieldError(problem, this.draftForm) ??
          apiFieldErrorsOrGeneral(
            problem,
            this.draftForm,
            (general) => this.error.set(general),
            HIDDEN_SERVICE_FIELDS,
          )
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

  /** The data of a tab, read from its API the first time the tab is opened. */
  private loadTab(tab: PanelTab): void {
    const idStandardService = this.idStandardService();
    if (!idStandardService || !this.auth.user()?.propertyId || this.loadedTabs().has(tab)) {
      return;
    }
    this.loadedTabs.update((tabs) => new Set(tabs).add(tab));
    this.error.set(null);
    this.tabErrors.update((errors) => {
      const next = new Map(errors);
      next.delete(tab);
      return next;
    });
    this.setLoading(tab, true);
    if (tab === PanelTab.GeneralInfo) {
      this.loadings.set(
        tab,
        this.catalog
          .standardServiceGeneralInfo(idStandardService)
          .pipe(finalize(() => this.setLoading(tab, false)))
          .subscribe({
            next: (info) => this.setGeneralInfo(info),
            error: (error: unknown) => this.loadFailed(tab, error),
          }),
      );
    } else if (tab === PanelTab.Prices) {
      this.loadings.set(
        tab,
        forkJoin({
          prices: this.catalog.standardServicePrices(idStandardService),
          periods: this.seasons.periodList(false),
        })
          .pipe(finalize(() => this.setLoading(tab, false)))
          .subscribe({
            next: ({ prices, periods }) => this.setPrices(prices, periods),
            error: (error: unknown) => this.loadFailed(tab, error),
          }),
      );
    } else {
      this.loadings.set(
        tab,
        this.catalog
          .standardServiceBookingOptions(idStandardService)
          .pipe(finalize(() => this.setLoading(tab, false)))
          .subscribe({
            next: (answer) => this.setBookingOptions(answer),
            error: (error: unknown) => this.loadFailed(tab, error),
          }),
      );
    }
  }

  /**
   * At the opening (no tab read yet) or when the item is gone (404) the panel closes for the
   * read-error popup; otherwise the error stays in the tab, with Riprova unless it is a 403.
   */
  private loadFailed(tab: PanelTab, error: unknown): void {
    this.loadedTabs.update((tabs) => {
      const next = new Set(tabs);
      next.delete(tab);
      return next;
    });
    this.isConflictPending = false;
    const problem = toApiProblem(error);
    this.failed.emit(problem);
    if (this.loadedTabs().size === 0 || problem.status === HttpStatusCode.NotFound) {
      this.readError.set(problem);
      this.open.set(false);
      return;
    }
    this.tabErrors.update((errors) => new Map(errors).set(tab, problem));
  }

  private reloadTab(tab: PanelTab): void {
    this.cancelEdit();
    this.loadedTabs.update((tabs) => {
      const next = new Set(tabs);
      next.delete(tab);
      return next;
    });
    this.loadTab(tab);
  }

  /** The update API of the tab, with the fields of that tab only, and the version read. */
  private update(tab: PanelTab, idStandardService: string): Observable<string | null> {
    const draft = this.draft();
    const version = this.versions.get(tab) ?? null;
    if (tab === PanelTab.GeneralInfo) {
      return this.catalog.updateStandardServiceGeneral(
        Object.assign(new StandardServiceUpdateGeneralRequest(), {
          idStandardService,
          ...pick(draft, tab),
          // The upload itself takes the icon away: without it, the icon stays.
          icon: draft.icon ?? (this.image() ? this.pristine().icon : null) ?? this.otherIcon(),
        }),
        version,
      );
    }
    if (tab === PanelTab.Prices) {
      return this.catalog.updateStandardServicePrices(
        Object.assign(new StandardServiceUpdatePricesRequest(), {
          idStandardService,
          ...pick(draft, tab),
          periodPrices: [...draft.periodPrices, ...this.hiddenPeriodPrices()],
        }),
        version,
      );
    }
    return this.catalog.updateStandardServiceBooking(
      Object.assign(new StandardServiceUpdateBookingRequest(), {
        idStandardService,
        ...pick(draft, tab),
      }),
      version,
    );
  }

  /** The image goes after the data of its tab, which stay saved also without it. */
  private async uploadImage(idStandardService: string): Promise<ApiProblem | null> {
    const image = this.image();
    if (!image) {
      return null;
    }
    try {
      await firstValueFrom(this.catalog.uploadServiceImage(idStandardService, image));
      return null;
    } catch (error: unknown) {
      return toApiProblem(error);
    }
  }

  protected retryRead(): void {
    this.open.set(true);
  }

  protected retryTab(): void {
    this.loadTab(this.selectedTab());
  }

  /** Closed while a tab is being read: its answer, or its error, is not wanted any more. */
  private stopLoadings(): void {
    this.loadings.forEach((loading) => loading.unsubscribe());
    this.loadings.clear();
  }

  private reset(): void {
    this.tabErrors.set(new Map());
    this.stopLoadings();
    this.isConflictPending = false;
    this.versions.clear();
    this.loadedTabs.set(new Set());
    this.loadingTabs.set(new Set());
    this.error.set(null);
    this.isEditing.set(false);
    this.isSaving.set(false);
    this.draft.set(newDraft());
    this.hiddenPeriodPrices.set([]);
    this.pristine.set(newDraft());
    this.draftForm().reset();
    this.periods.set([]);
    this.setImage(null);
    this.savedImageUrl.set(null);
    this.otherIcon.set(null);
    this.imageRemoval?.unsubscribe();
    this.imageRemovalError.set(null);
    this.isImageDeletionAsked.set(false);
    this.selectedTab.set(PanelTab.GeneralInfo);
    this.tabIndex.set(PanelTab.GeneralInfo);
    this.loadTab(PanelTab.GeneralInfo);
  }

  /** Name and description in every language, also those the API leaves out (empty). */
  private setGeneralInfo(info: StandardServiceSelectedGeneralInfo): void {
    this.versions.set(PanelTab.GeneralInfo, info.version);
    this.savedImageUrl.set(info.imageUrl);
    const icon = Object.values(StandardServiceIcon).find((value) => value === info.icon) ?? null;
    this.otherIcon.set(icon ? null : info.icon);
    this.applyLoaded({
      defaultLanguage: info.defaultLanguage,
      translations: SERVICE_LANGUAGES.map((language) => {
        const translation = info.translations.find((item) => item.language === language);
        return Object.assign(new ServiceTranslation(), {
          language,
          serviceName: translation?.serviceName ?? null,
          description: translation?.description ?? null,
        });
      }),
      icon,
      isHighlighted: info.isHighlighted ?? false,
    });
  }

  /** A price for each period of the current season: the saved one, or empty. */
  private setPrices(
    prices: StandardServiceSelectedPrices,
    periods: readonly SeasonPeriodItem[],
  ): void {
    this.versions.set(PanelTab.Prices, prices.version);
    this.periods.set(periods);
    this.hiddenPeriodPrices.set(hiddenOf(prices.periodPrices, periods));
    this.applyLoaded({
      price: prices.price,
      vatRate: prices.vatRate,
      isPeriodPricingEnabled: prices.isPeriodPricingEnabled ?? false,
      periodPrices: periods.map(({ key: idPeriod }) =>
        Object.assign(new ServicePeriodPrice(), {
          idPeriod,
          price: prices.periodPrices.find((item) => item.idPeriod === idPeriod)?.price ?? null,
        }),
      ),
      idSectors: [...prices.idSectors],
      isOnlinePurchaseEnabled: prices.isOnlinePurchaseEnabled ?? false,
    });
  }

  /**
   * A period refused is no longer of the season: the periods are read again, with the prices written.
   * The saved prices of those no longer there are sent back as read.
   */
  private refreshPeriods(): void {
    this.setLoading(PanelTab.Prices, true);
    this.loadings.set(
      PanelTab.Prices,
      this.seasons
        .periodList(false)
        .pipe(finalize(() => this.setLoading(PanelTab.Prices, false)))
        .subscribe({
          next: (periods) => {
            const rowsOf = (rows: readonly ServicePeriodPrice[]): ServicePeriodPrice[] =>
              periods.map(
                ({ key }) =>
                  rows.find(({ idPeriod }) => idPeriod === key) ??
                  Object.assign(new ServicePeriodPrice(), { idPeriod: key }),
              );
            const gone = hiddenOf(this.pristine().periodPrices, periods);
            this.hiddenPeriodPrices.update((hidden) => [
              ...hidden,
              ...gone.filter(({ price }) => price !== null),
            ]);
            this.periods.set(periods);
            this.draft.update((draft) => ({ ...draft, periodPrices: rowsOf(draft.periodPrices) }));
            this.pristine.update((pristine) => ({
              ...pristine,
              periodPrices: rowsOf(pristine.periodPrices),
            }));
          },
          error: (error: unknown) => this.error.set(toApiProblem(error)),
        }),
    );
  }

  private setBookingOptions(answer: StandardServiceSelectedBookingOptions): void {
    this.versions.set(PanelTab.Bookings, answer.version);
    this.applyLoaded({
      bookingOptions: answer.bookingOptions.map((option) =>
        Object.assign(new ServiceBookingOption(), option),
      ),
    });
  }

  /** Values read from an API: into the form, and into what the form is compared with. */
  private applyLoaded(values: Partial<StandardServiceAddItemRequest>): void {
    this.draft.update((draft) => ({ ...draft, ...values }));
    this.pristine.update((pristine) => ({ ...pristine, ...structuredClone(values) }));
    if (this.isConflictPending) {
      this.isConflictPending = false;
      this.isConflictShown.set(true);
    }
  }

  private setLoading(tab: PanelTab, isLoading: boolean): void {
    this.loadingTabs.update((tabs) => {
      const next = new Set(tabs);
      if (isLoading) {
        next.add(tab);
      } else {
        next.delete(tab);
      }
      return next;
    });
  }

  private setImage(image: File | null): void {
    const chosenImageUrl = this.chosenImageUrl();
    if (chosenImageUrl) {
      URL.revokeObjectURL(chosenImageUrl);
    }
    this.image.set(image);
    this.chosenImageUrl.set(image ? URL.createObjectURL(image) : null);
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.stopLoadings();
    this.imageRemoval?.unsubscribe();
    this.setImage(null);
  }
}

/** Empty, with a name and a description for every language. */
function newDraft(): StandardServiceAddItemRequest {
  return Object.assign(new StandardServiceAddItemRequest(), {
    translations: SERVICE_LANGUAGES.map((language) =>
      Object.assign(new ServiceTranslation(), { language }),
    ),
  });
}

/** The rows read for a period the tab does not show. */
function hiddenOf<T extends { idPeriod: number | null }>(
  rows: readonly T[],
  periods: readonly SeasonPeriodItem[],
): T[] {
  const idPeriods = new Set(periods.map(({ key }) => key));
  return rows.filter(({ idPeriod }) => idPeriod === null || !idPeriods.has(idPeriod));
}

/** The order of the sectors is not a change. */
function comparable(values: StandardServiceAddItemRequest): string {
  return comparableJson({ ...values, idSectors: [...values.idSectors].sort() });
}

/** The values of the fields of one tab. */
function pick(
  values: StandardServiceAddItemRequest,
  tab: PanelTab,
): Partial<StandardServiceAddItemRequest> {
  return Object.fromEntries(TAB_FIELDS[tab].map((field) => [field, values[field]]));
}
