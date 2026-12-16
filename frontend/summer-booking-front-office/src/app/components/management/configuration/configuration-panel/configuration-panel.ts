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
import { toSignal } from '@angular/core/rxjs-interop';
import {
  MAX_LENGTH,
  TreeValidationResult,
  applyWhen,
  disabled,
  form,
  max,
  metadata,
  readonly,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, Subscription } from 'rxjs';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../behaviours/forms/unsaved-changes.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
  clearApiFieldErrors,
} from '../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { BEACH_ELEMENT_SPOT_TYPE } from '../../../../entities/configuration/beach-element-spot-type';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import { MapBeachElement } from '../../../../entities/configuration/map-beach-element';
import { MapCell } from '../../../../entities/configuration/map-cell';
import { MapSpot } from '../../../../entities/configuration/map-spot';
import { UpdateMapSpotRequest } from '../../../../entities/configuration/update-map-spot-request';
import {
  MAX_MAP_AREA_SEAT_COUNT,
  MAX_MAP_SPOT_LABEL_LENGTH,
} from '../../../../entities/configuration/map-spot-limits';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem, ApiProblemArgs } from '../../../../entities/errors/api-problem';
import { WarehouseArticle } from '../../../../entities/warehouse/warehouse-article';
import { MapService } from '../../../../services/api/catalog/map.service';
import { SectorService } from '../../../../services/api/catalog/sector.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { WarehouseService } from '../../../../services/api/warehouse/warehouse.service';
import { comparableJson } from '../../../shared/forms/text-comparison';
import { greaterThan, requiredText } from '../../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { AlertPopup } from '../../../shared/ui/dialogs/alert-popup/alert-popup';
import { ConfirmPopup } from '../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { SidePanel } from '../../../shared/ui/dialogs/side-panel/side-panel';
import { SidePanelButtons } from '../../../shared/ui/dialogs/side-panel/side-panel-buttons';
import { SelectOption } from '../../../shared/ui/selects/select/select';
import { Spinner } from '../../../shared/ui/spinners/spinner/spinner';
import { TabGroup, TabGroupTab } from '../../../shared/ui/tabs/tab-group/tab-group';
import { VersionConflictPopup } from '../../version-conflict-popup/version-conflict-popup';
import { ConfigurationArticleTab } from '../configuration-article-tab/configuration-article-tab';
import { ConfigurationBeachElementTab } from '../configuration-beach-element-tab/configuration-beach-element-tab';
import { beachElementNameOf } from '../beach-element-icon';

enum PanelTab {
  Article,
  BeachElement,
}

enum ConfigurationErrorKind {
  SelectionNotRectangular = 'configuration.selection_not_rectangular',
}

/** Never narrower than 30rem: its two tabs must fit. */
export const PANEL_WIDTH_PERCENT = 25;
export const PANEL_MIN_WIDTH_REM = 30;

/** Fields of the request with no place for their error under them: it goes to the general message. */
const HIDDEN_FIELDS: readonly (keyof FillMapCellsRequest)[] = [
  'cells',
  'spotType',
  'isAgreementOnly',
  'beachElementId',
];
/** The number or name is `label` in the change of a spot, `firstLabel` in the form. */
const LABEL_FIELD = 'label' satisfies keyof UpdateMapSpotRequest;
const FIRST_LABEL_FIELD = 'firstLabel' satisfies keyof FillMapCellsRequest;
/** With a beach element or Libero these fields are empty or read-only. */
const CHOICE_ONLY_HIDDEN_FIELDS: readonly (keyof FillMapCellsRequest)[] = [
  ...HIDDEN_FIELDS,
  FIRST_LABEL_FIELD,
  'sectorId',
  'areaSeatCount',
];

type ArticleChoice = Pick<
  FillMapCellsRequest,
  'spotType' | 'firstLabel' | 'sectorId' | 'areaSeatCount'
>;

interface ConfigurationPanelTexts {
  tabs: {
    article: string;
    beach_element: string;
  };
  beach_elements: { readonly [code: string]: string };
}

@Component({
  selector: 'app-configuration-panel',
  imports: [
    AlertPopup,
    Button,
    ConfigurationArticleTab,
    ConfigurationBeachElementTab,
    ConfirmPopup,
    SidePanel,
    SidePanelButtons,
    Spinner,
    TabGroup,
    TranslatePipe,
    VersionConflictPopup,
  ],
  templateUrl: './configuration-panel.html',
  styleUrl: './configuration-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationPanel implements UnsavedChanges, OnDestroy {
  readonly open = model(false);
  /** Icons as image paths: [X]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly cells = input<readonly MapCell[]>([]);
  readonly spot = input<MapSpot | null>(null);
  readonly saved = output<void>();

  private readonly translateService = inject(TranslateService);
  private readonly mapService = inject(MapService);
  private readonly warehouse = inject(WarehouseService);
  private readonly sectorService = inject(SectorService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly isReadOnly = inject(PermissionBehaviour).isDenied(Permission.CatalogSettings);

  protected readonly PanelTab = PanelTab;
  protected readonly PANEL_WIDTH_PERCENT = PANEL_WIDTH_PERCENT;
  protected readonly PANEL_MIN_WIDTH_REM = PANEL_MIN_WIDTH_REM;
  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly isEditing = signal(false);
  protected readonly isSaving = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly isFreeing = signal(false);
  protected readonly isDeletionAsked = signal(false);
  private readonly deletionError = signal<ApiProblem | null>(null);
  protected readonly deletionErrorMessage = this.errorText.message(this.deletionError);
  private readonly alertError = signal<ApiProblem | null>(null);
  protected readonly alertMessage = this.errorText.message(this.alertError);
  protected readonly isAlertShown = signal(false);
  protected readonly isConflictShown = signal(false);
  protected readonly isOverbookedAsked = signal(false);
  protected readonly overbookedArgs = signal<ApiProblemArgs>({});
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  protected readonly selectedTab = signal<number>(PanelTab.Article);
  protected readonly sectors = new DropdownList(
    () => this.sectorService.sectorCombobox(),
    this.errorText,
  );
  protected readonly sectorOptions = computed<readonly SelectOption[]>(() =>
    this.sectors.items().map(({ id, value }) => ({ value: id, label: value })),
  );
  protected readonly articles = signal<readonly WarehouseArticle[] | null>(null);
  private readonly isReadingArticles = signal(false);
  private readonly articlesError = signal<ApiProblem | null>(null);
  protected readonly articlesErrorMessage = this.errorText.message(this.articlesError);
  protected readonly isArticlesRetryUseless = computed(
    () => this.articlesError()?.status === HttpStatusCode.Forbidden,
  );
  protected readonly beachElements = signal<readonly MapBeachElement[] | null>(null);
  private readonly isReadingBeachElements = signal(false);
  private readonly beachElementsError = signal<ApiProblem | null>(null);
  protected readonly beachElementsErrorMessage = this.errorText.message(this.beachElementsError);
  protected readonly isBeachElementsRetryUseless = computed(
    () => this.beachElementsError()?.status === HttpStatusCode.Forbidden,
  );
  private readonly texts = toSignal(
    this.translateService.stream(
      'management.configuration.panel',
    ) as Observable<ConfigurationPanelTexts>,
    { initialValue: null },
  );
  protected readonly tabs = computed<readonly TabGroupTab[]>(() => [
    { label: this.texts()?.tabs.article ?? '', widthPercent: 50 },
    { label: this.texts()?.tabs.beach_element ?? '', widthPercent: 50 },
  ]);
  protected readonly isEditDisabled = computed(() => this.isReadOnly() || this.articles() === null);
  private readonly isBeachElementChosen = computed(
    () => this.draft().spotType === BEACH_ELEMENT_SPOT_TYPE,
  );
  private readonly isChoiceOnly = computed(() => this.isFreeing() || this.isBeachElementChosen());
  private readonly isBeachElementSpot = computed(
    () => this.spot()?.spotType === BEACH_ELEMENT_SPOT_TYPE,
  );
  /** An article takes one cell: an element on more changes only into another element. */
  protected readonly canChooseArticle = computed(() => {
    const spot = this.spot();
    return (
      !this.isBeachElementSpot() || ((spot?.rowSpan ?? 1) <= 1 && (spot?.columnSpan ?? 1) <= 1)
    );
  });
  protected readonly spotName = computed(() => {
    const spot = this.spot();
    const element = this.beachElements()?.find(({ id }) => id === spot?.beachElementId);
    return (
      spot?.label ??
      (element ? beachElementNameOf(element, this.texts()?.beach_elements ?? {}) : '')
    );
  });
  protected readonly canOrder = computed(() => this.cells().length > 1 && !this.isChoiceOnly());
  private readonly isAreaChosen = computed(() => {
    const spotType = this.draft().spotType;
    return !!this.articles()?.some(({ code, isArea }) => isArea && code === spotType);
  });
  readonly keepsCells = computed(() => this.isSaving());
  private readonly draft = signal(new FillMapCellsRequest());
  private readonly pristine = signal(comparableJson(new FillMapCellsRequest()));
  protected readonly draftForm = form(this.draft, (path) => {
    readonly(path, () => !this.isEditing() || this.isSaving());
    readonly(path.firstLabel, () => this.isChoiceOnly());
    readonly(path.sectorId, () => this.isChoiceOnly());
    // A checkbox has no read-only state: it is off instead.
    disabled(
      path.isAgreementOnly,
      () => !this.isEditing() || this.isSaving() || this.isChoiceOnly(),
    );
    metadata(path.firstLabel, MAX_LENGTH, () => MAX_MAP_SPOT_LABEL_LENGTH);
    applyWhen(
      path,
      () => !this.isChoiceOnly(),
      (article) => {
        required(article.spotType);
        requiredText(article.firstLabel);
        required(article.sectorId);
      },
    );
    applyWhen(
      path,
      () => this.isBeachElementChosen(),
      (element) => {
        required(element.beachElementId);
        // As the backend: on more cells the element is one, as large as their rectangle.
        validate(element.beachElementId, () =>
          isRectangle(this.cells())
            ? undefined
            : { kind: ConfigurationErrorKind.SelectionNotRectangular },
        );
      },
    );
    applyWhen(
      path,
      () => this.isAreaChosen(),
      (area) => {
        max(area.areaSeatCount, MAX_MAP_AREA_SEAT_COUNT);
        // Empty: an area without a maximum of seats.
        applyWhen(
          area,
          ({ valueOf }) => valueOf(area.areaSeatCount) !== null,
          (written) => greaterThan(written.areaSeatCount, 0),
        );
      },
    );
  });
  protected readonly selectionError = this.validationText.message(this.draftForm.beachElementId);
  protected readonly isSaveDisabled = computed(
    () => this.cells().length === 0 || this.draftForm().invalid(),
  );
  private reading?: Subscription;
  private beachReading?: Subscription;
  private deletion?: Subscription;
  private saving?: Subscription;
  private articleChoice: ArticleChoice | null = null;
  private wasChoiceOnly = false;

  constructor() {
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.showSpot();
          if (this.isBeachElementSpot()) {
            this.selectedTab.set(PanelTab.BeachElement);
          }
          if (this.articles() === null && !this.isReadingArticles()) {
            this.readArticles();
          }
          this.sectors.load();
        });
      }
    });
    effect(() => {
      const { spotType, firstLabel, sectorId, areaSeatCount } = this.draft();
      const isChoiceOnly = this.isChoiceOnly();
      untracked(() =>
        this.keepArticle({ spotType, firstLabel, sectorId, areaSeatCount }, isChoiceOnly),
      );
    });
    effect(() => {
      if (this.open() && this.selectedTab() === PanelTab.BeachElement) {
        untracked(() => {
          if (this.beachElements() === null && !this.isReadingBeachElements()) {
            this.readBeachElements();
          }
        });
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return (
      this.isEditing() && (this.isFreeing() || comparableJson(this.draft()) !== this.pristine())
    );
  }

  protected startEdit(): void {
    if (!this.isEditDisabled()) {
      this.isEditing.set(true);
    }
  }

  protected save(force = false): void {
    const cells = this.cells();
    const idSpot = this.spot()?.id ?? null;
    if (this.isSaving() || cells.length === 0) {
      return;
    }
    if (idSpot !== null && this.isFreeing()) {
      this.deletionError.set(null);
      this.isDeletionAsked.set(true);
      return;
    }
    if (idSpot !== null && !this.hasUnsavedChanges()) {
      this.close();
      return;
    }

    void submit(this.draftForm, async (): Promise<TreeValidationResult> => {
      this.isSaving.set(true);
      this.error.set(null);
      const { spotType, firstLabel, sectorId, areaSeatCount, isAgreementOnly, beachElementId } =
        this.draft();
      try {
        await this.answerOf(
          idSpot === null
            ? this.mapService.fillCells({ ...this.draft(), cells: [...cells] })
            : this.mapService.updateSpot(
                idSpot,
                {
                  spotType,
                  label: firstLabel,
                  sectorId,
                  areaSeatCount,
                  isAgreementOnly,
                  beachElementId,
                },
                this.spot()?.version ?? null,
                force,
              ),
        );
        this.isSaving.set(false);
        this.close();
        this.saved.emit();
        return undefined;
      } catch (error: unknown) {
        return this.saveErrors(toApiProblem(error), force);
      } finally {
        this.isSaving.set(false);
      }
    });
  }

  protected saveAnyway(): void {
    this.isOverbookedAsked.set(false);
    this.save(true);
  }

  protected closeDeletion(isOpen: boolean): void {
    if (!isOpen && !this.isSaving()) {
      this.isDeletionAsked.set(false);
    }
  }

  protected confirmDeletion(): void {
    const idSpot = this.spot()?.id ?? null;
    if (idSpot === null || this.isSaving()) {
      return;
    }
    this.isSaving.set(true);
    this.deletionError.set(null);
    this.deletion = this.mapService.deleteSpot(idSpot).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.isDeletionAsked.set(false);
        this.close();
        this.saved.emit();
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        const problem = toApiProblem(error);
        if (problem.code === ApiErrorCode.MapSpotNotFound) {
          this.isDeletionAsked.set(false);
          this.closeAndReadAgain(problem);
        } else {
          this.deletionError.set(problem);
        }
      },
    });
  }

  protected async requestCancel(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.clearChoices();
    }
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  /** The same for every property: read once. */
  protected readArticles(): void {
    this.isReadingArticles.set(true);
    this.articlesError.set(null);
    this.reading = this.warehouse.inventoryArticles().subscribe({
      next: (articles) => {
        this.articles.set(articles);
        this.isReadingArticles.set(false);
      },
      error: (error: unknown) => {
        this.articlesError.set(toApiProblem(error));
        this.isReadingArticles.set(false);
      },
    });
  }

  /** The same for every property: read once. */
  protected readBeachElements(): void {
    this.isReadingBeachElements.set(true);
    this.beachElementsError.set(null);
    this.beachReading = this.mapService.beachElements().subscribe({
      next: (elements) => {
        this.beachElements.set(elements);
        this.isReadingBeachElements.set(false);
      },
      error: (error: unknown) => {
        this.beachElementsError.set(toApiProblem(error));
        this.isReadingBeachElements.set(false);
      },
    });
  }

  private saveErrors(problem: ApiProblem, force: boolean): TreeValidationResult {
    if (
      problem.code === ApiErrorCode.MapSpotNotFound ||
      problem.code === ApiErrorCode.MapCellOccupied ||
      problem.code === ApiErrorCode.MapCellOutsideGrid
    ) {
      this.closeAndReadAgain(problem);
      return undefined;
    }
    if (problem.code === ApiErrorCode.MapSpotBooked) {
      this.showAlert(problem);
      return undefined;
    }
    if (!force && problem.code === ApiErrorCode.MapAreaOverbooked) {
      this.overbookedArgs.set(problem.args ?? {});
      this.isOverbookedAsked.set(true);
      return undefined;
    }
    if (problem.code === ApiErrorCode.ResourceVersionConflict) {
      this.close();
      this.saved.emit();
      this.isConflictShown.set(true);
      return undefined;
    }
    if (problem.code === ApiErrorCode.MapBeachElementNotFound) {
      this.draftForm.spotType().value.set(null);
      this.draftForm.beachElementId().value.set(null);
      this.beachElements.set(null);
      this.readBeachElements();
      this.error.set(problem);
      return undefined;
    }
    if (problem.code === ApiErrorCode.MapLabelTaken) {
      return apiFieldError(this.draftForm.firstLabel, problem.code, problem.args);
    }
    if (problem.code === ApiErrorCode.CatalogSectorNotFound) {
      this.sectors.load();
      return apiFieldError(this.draftForm.sectorId, problem.code);
    }
    const errors = problem.errors?.map((error) =>
      error.field === LABEL_FIELD ? { ...error, field: FIRST_LABEL_FIELD } : error,
    );
    return apiFieldErrorsOrGeneral(
      { ...problem, errors },
      this.draftForm,
      (general) => this.error.set(general),
      this.isChoiceOnly() ? CHOICE_ONLY_HIDDEN_FIELDS : HIDDEN_FIELDS,
    );
  }

  /** The map changed in the meantime. */
  private closeAndReadAgain(problem: ApiProblem): void {
    this.close();
    this.saved.emit();
    this.showAlert(problem);
  }

  /** Leaving the page stops the request (`ngOnDestroy`). */
  private answerOf(request: Observable<unknown>): Promise<unknown> {
    return new Promise((resolve, reject) => {
      this.saving = request.subscribe({ next: resolve, error: reject });
    });
  }

  /** Taking an element or Libero away brings back what they emptied; a new article stays. */
  private keepArticle(current: ArticleChoice, isChoiceOnly: boolean): void {
    const kept = this.articleChoice;
    if (isChoiceOnly) {
      this.wasChoiceOnly = true;
      return;
    }
    if (this.wasChoiceOnly && kept) {
      this.wasChoiceOnly = false;
      if (current.spotType === null) {
        this.draftForm.spotType().value.set(kept.spotType);
        this.draftForm.areaSeatCount().value.set(kept.areaSeatCount);
      }
      this.draftForm.firstLabel().value.set(current.firstLabel || kept.firstLabel);
      this.draftForm.sectorId().value.set(current.sectorId ?? kept.sectorId);
      return;
    }
    this.wasChoiceOnly = false;
    this.articleChoice = current;
  }

  private showAlert(problem: ApiProblem): void {
    this.alertError.set(problem);
    this.isAlertShown.set(true);
  }

  private close(): void {
    this.open.set(false);
    this.selectedTab.set(PanelTab.Article);
    this.clearChoices();
  }

  private showSpot(): void {
    const spot = this.spot();
    const start =
      spot === null
        ? new FillMapCellsRequest()
        : Object.assign(new FillMapCellsRequest(), {
            spotType: spot.spotType,
            firstLabel: spot.label,
            sectorId: spot.sectorId,
            areaSeatCount: spot.areaSeatCount,
            isAgreementOnly: spot.isAgreementOnly,
            beachElementId: spot.beachElementId,
          });
    this.articleChoice = null;
    this.wasChoiceOnly = false;
    this.draft.set(start);
    this.pristine.set(comparableJson(start));
  }

  private clearChoices(): void {
    this.error.set(null);
    this.isFreeing.set(false);
    clearApiFieldErrors(this.draftForm);
    this.showSpot();
    this.draftForm().reset();
    this.isEditing.set(false);
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.reading?.unsubscribe();
    this.beachReading?.unsubscribe();
    this.deletion?.unsubscribe();
    this.saving?.unsubscribe();
    this.sectors.destroy();
  }
}

/** The cells fill the rectangle from the first row and column to the last ones. */
function isRectangle(cells: readonly MapCell[]): boolean {
  const rows = cells.map(({ row }) => row ?? 0);
  const columns = cells.map(({ column }) => column ?? 0);
  const height = Math.max(...rows) - Math.min(...rows) + 1;
  const width = Math.max(...columns) - Math.min(...columns) + 1;
  return cells.length === 0 || height * width === cells.length;
}
