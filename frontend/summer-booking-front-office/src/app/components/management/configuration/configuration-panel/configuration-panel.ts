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
} from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, Subscription, firstValueFrom } from 'rxjs';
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
import { ApiProblem } from '../../../../entities/errors/api-problem';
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
import { ConfigurationArticleTab } from '../configuration-article-tab/configuration-article-tab';
import { ConfigurationBeachElementTab } from '../configuration-beach-element-tab/configuration-beach-element-tab';

enum PanelTab {
  Article,
  BeachElement,
}

/** Width of the panel: a quarter of the page, never narrower than 30rem so that its two tabs fit. */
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

/** Translation group `management.configuration.panel`. */
interface ConfigurationPanelTexts {
  tabs: {
    article: string;
    beach_element: string;
  };
  beach_elements: { readonly [code: string]: string };
}

/**
 * Side panel of the chosen cells of the map: a quarter of the page, never narrower than 30rem so that
 * its two tabs fit, also next to the scroll bar of a long list. It leaves the map usable, to choose
 * more empty cells. An article or a beach element goes in the cells.
 * It opens only to look at: Modifica lets the fields be changed, Annulla goes back, Salva puts the
 * article in the cells, or changes the spot already in the one chosen, and closes the panel. Libero,
 * in a cell with a spot, takes it away after asking.
 */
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
  ],
  templateUrl: './configuration-panel.html',
  styleUrl: './configuration-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationPanel implements UnsavedChanges, OnDestroy {
  readonly open = model(false);
  /** Icons as image paths: [X]. */
  readonly pathIcon = input<readonly string[] | null>();
  /** The cells chosen on the grid, where Salva puts the article (one spot each). */
  readonly cells = input<readonly MapCell[]>([]);
  /** The spot already in the one cell chosen, if any: the panel shows it and Salva changes it. */
  readonly spot = input<MapSpot | null>(null);
  /** The map has changed (or a spot was no longer there): it is read again. */
  readonly saved = output<void>();

  private readonly translateService = inject(TranslateService);
  private readonly mapService = inject(MapService);
  private readonly warehouse = inject(WarehouseService);
  private readonly sectorService = inject(SectorService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  /** Putting an article on the map wants the permission to change it. */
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
  /** Libero is chosen: Salva takes the spot away, after asking. */
  protected readonly isFreeing = signal(false);
  protected readonly isDeletionAsked = signal(false);
  private readonly deletionError = signal<ApiProblem | null>(null);
  protected readonly deletionErrorMessage = this.errorText.message(this.deletionError);
  private readonly alertError = signal<ApiProblem | null>(null);
  protected readonly alertMessage = this.errorText.message(this.alertError);
  protected readonly isAlertShown = signal(false);
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  protected readonly selectedTab = signal<number>(PanelTab.Article);
  /** The rows and sectors of the property, read at the first opening. */
  protected readonly sectors = new DropdownList(
    () => this.sectorService.sectorCombobox(),
    this.errorText,
  );
  protected readonly sectorOptions = computed<readonly SelectOption[]>(() =>
    this.sectors.items().map(({ id, value }) => ({ value: id, label: value })),
  );
  private areSectorsAsked = false;
  /** The fixed list of the articles, read at the first opening: null until the answer. */
  protected readonly articles = signal<readonly WarehouseArticle[] | null>(null);
  private readonly isReadingArticles = signal(false);
  private readonly articlesError = signal<ApiProblem | null>(null);
  protected readonly articlesErrorMessage = this.errorText.message(this.articlesError);
  /** Who may not read the list gets no Riprova. */
  protected readonly isArticlesRetryUseless = computed(
    () => this.articlesError()?.status === HttpStatusCode.Forbidden,
  );
  /** The beach elements, read the first time their tab is shown: null until the answer. */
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
  /** Modifica wants the list of the articles read. */
  protected readonly isEditDisabled = computed(() => this.isReadOnly() || this.articles() === null);
  /** A beach element is chosen: it has no number, row or partner structures. */
  private readonly isBeachElementChosen = computed(
    () => this.draft().spotType === BEACH_ELEMENT_SPOT_TYPE,
  );
  /** With Libero or a beach element only the choice counts. */
  private readonly isChoiceOnly = computed(() => this.isFreeing() || this.isBeachElementChosen());
  /** A beach element in the cell: the panel opens on its tab. */
  private readonly isBeachElementSpot = computed(
    () => this.spot()?.spotType === BEACH_ELEMENT_SPOT_TYPE,
  );
  /** An element on more cells changes only into another element: an article takes one cell. */
  protected readonly canChooseArticle = computed(() => {
    const spot = this.spot();
    return (
      !this.isBeachElementSpot() || ((spot?.rowSpan ?? 1) <= 1 && (spot?.columnSpan ?? 1) <= 1)
    );
  });
  /** Name of the spot in the question of Libero: its number or name, or the name of its element. */
  protected readonly spotName = computed(() => {
    const spot = this.spot();
    const element = this.beachElements()?.find(({ id }) => id === spot?.beachElementId);
    return (
      spot?.label ??
      ((element?.code && this.texts()?.beach_elements[element.code]) || element?.name) ??
      ''
    );
  });
  /** More cells with an article: the buttons of the order are on. */
  protected readonly canOrder = computed(() => this.cells().length > 1 && !this.isChoiceOnly());
  /** An area takes one cell: with more chosen it cannot be chosen. */
  protected readonly canChooseArea = computed(() => this.cells().length <= 1);
  /**
   * The chosen article is an area: its maximum number of seats is needed, and the page adds no other
   * cell meanwhile.
   */
  readonly isAreaChosen = computed(() => {
    const spotType = this.draft().spotType;
    return !!this.articles()?.some(({ code, isArea }) => isArea && code === spotType);
  });
  /** What goes in the cell: article, number or name and row are needed, and the maximum of an area. */
  private readonly draft = signal(new FillMapCellsRequest());
  /** The form as it opened: empty for an empty cell, the spot for a cell with one. */
  private readonly pristine = signal(comparableJson(new FillMapCellsRequest()));
  protected readonly draftForm = form(this.draft, (path) => {
    readonly(path, () => !this.isEditing() || this.isSaving());
    // With Libero or a beach element only the choice counts.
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
      (element) => required(element.beachElementId),
    );
    applyWhen(
      path,
      () => this.isAreaChosen(),
      (area) => {
        greaterThan(area.areaSeatCount, 0);
        max(area.areaSeatCount, MAX_MAP_AREA_SEAT_COUNT);
      },
    );
  });
  protected readonly isSaveDisabled = computed(
    () => this.cells().length === 0 || this.draftForm().invalid(),
  );
  private reading?: Subscription;
  private beachReading?: Subscription;
  private deletion?: Subscription;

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
          if (!this.areSectorsAsked) {
            this.areSectorsAsked = true;
            this.sectors.load();
          }
        });
      }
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

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.reading?.unsubscribe();
    this.beachReading?.unsubscribe();
    this.deletion?.unsubscribe();
    this.sectors.clear();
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

  /**
   * The whole form: in empty cells the backend makes a spot of it in each, in a cell with a spot it
   * changes that spot (nothing changed: the panel only closes); with Libero it asks before taking it
   * away.
   */
  protected save(): void {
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
        if (idSpot === null) {
          await firstValueFrom(this.mapService.fillCells({ ...this.draft(), cells: [...cells] }));
        } else {
          await firstValueFrom(
            this.mapService.updateSpot(idSpot, {
              spotType,
              label: firstLabel,
              sectorId,
              areaSeatCount,
              isAgreementOnly,
              beachElementId,
            }),
          );
        }
        this.isSaving.set(false);
        this.close();
        this.saved.emit();
        return undefined;
      } catch (error: unknown) {
        return this.saveErrors(toApiProblem(error));
      } finally {
        this.isSaving.set(false);
      }
    });
  }

  protected closeDeletion(isOpen: boolean): void {
    if (!isOpen && !this.isSaving()) {
      this.isDeletionAsked.set(false);
    }
  }

  /** Libero, once confirmed: the spot goes away and its cell is empty again. */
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
          this.spotGone(problem);
        } else {
          this.deletionError.set(problem);
        }
      },
    });
  }

  /** Annulla: what was chosen is lost, after asking, and the panel is again only to look at. */
  protected async requestCancel(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.clearChoices();
    }
  }

  /** X, Esc and a click outside: with changes, first the question about losing them. */
  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  /** The list is the same for every property: once read, it is not read again. */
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

  /** The catalogue is the same for every property: once read, it is not read again. */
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

  /** Under the field it is about, or under the tabs; a spot no longer there closes the panel. */
  private saveErrors(problem: ApiProblem): TreeValidationResult {
    if (problem.code === ApiErrorCode.MapSpotNotFound) {
      this.spotGone(problem);
      return undefined;
    }
    if (problem.code === ApiErrorCode.MapSpotBooked) {
      this.showAlert(problem);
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
      HIDDEN_FIELDS,
    );
  }

  /** Deleted by someone else in the meantime: the map is read again and the alert says so. */
  private spotGone(problem: ApiProblem): void {
    this.close();
    this.saved.emit();
    this.showAlert(problem);
  }

  private showAlert(problem: ApiProblem): void {
    this.alertError.set(problem);
    this.isAlertShown.set(true);
  }

  /** It opens again on the first tab, only to look at. */
  private close(): void {
    this.open.set(false);
    this.selectedTab.set(PanelTab.Article);
    this.clearChoices();
  }

  /** The form starts from the spot of the cell, or empty. */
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
}
