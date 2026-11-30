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
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  MAX_LENGTH,
  applyWhen,
  disabled,
  form,
  max,
  metadata,
  readonly,
  required,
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
import { Permission } from '../../../../entities/auth/permission';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import {
  MAX_MAP_AREA_SEAT_COUNT,
  MAX_MAP_SPOT_LABEL_LENGTH,
} from '../../../../entities/configuration/map-spot-limits';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { WarehouseArticle } from '../../../../entities/warehouse/warehouse-article';
import { SectorService } from '../../../../services/api/catalog/sector.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { WarehouseService } from '../../../../services/api/warehouse/warehouse.service';
import { comparableJson } from '../../../shared/forms/text-comparison';
import { greaterThan, requiredText } from '../../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { SidePanel } from '../../../shared/ui/dialogs/side-panel/side-panel';
import { SidePanelButtons } from '../../../shared/ui/dialogs/side-panel/side-panel-buttons';
import { SelectOption } from '../../../shared/ui/selects/select/select';
import { Spinner } from '../../../shared/ui/spinners/spinner/spinner';
import { TabGroup, TabGroupTab } from '../../../shared/ui/tabs/tab-group/tab-group';
import { ConfigurationArticleTab } from '../configuration-article-tab/configuration-article-tab';

enum PanelTab {
  Article,
  BeachElement,
}

/** Translation group `management.configuration.panel`. */
interface ConfigurationPanelTexts {
  tabs: {
    article: string;
    beach_element: string;
  };
}

/**
 * Side panel of the chosen cell of the map: a quarter of the page, never narrower than 30rem so that
 * its two tabs fit, also next to the scroll bar of a long list. An article or a beach element goes in the cell.
 * It opens only to look at: Modifica lets the fields be changed, Annulla goes back.
 */
@Component({
  selector: 'app-configuration-panel',
  imports: [
    Button,
    ConfigurationArticleTab,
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

  private readonly translateService = inject(TranslateService);
  private readonly warehouse = inject(WarehouseService);
  private readonly sectorService = inject(SectorService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  /** Putting an article on the map wants the permission to change it. */
  private readonly isReadOnly = inject(PermissionBehaviour).isDenied(Permission.CatalogSettings);

  protected readonly PanelTab = PanelTab;
  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly isEditing = signal(false);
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
  /** The chosen article is an area: its maximum number of seats is needed. */
  private readonly isAreaChosen = computed(() => {
    const spotType = this.draft().spotType;
    return !!this.articles()?.some(({ code, isArea }) => isArea && code === spotType);
  });
  /** What goes in the cell: article, number or name and row are needed, and the maximum of an area. */
  private readonly draft = signal(new FillMapCellsRequest());
  protected readonly draftForm = form(this.draft, (path) => {
    readonly(path, () => !this.isEditing());
    // A checkbox has no read-only state: it is off instead.
    disabled(path.isAgreementOnly, () => !this.isEditing());
    required(path.spotType);
    requiredText(path.firstLabel);
    metadata(path.firstLabel, MAX_LENGTH, () => MAX_MAP_SPOT_LABEL_LENGTH);
    required(path.sectorId);
    applyWhen(
      path,
      () => this.isAreaChosen(),
      (area) => {
        greaterThan(area.areaSeatCount, 0);
        max(area.areaSeatCount, MAX_MAP_AREA_SEAT_COUNT);
      },
    );
  });
  protected readonly isSaveDisabled = computed(() => this.draftForm().invalid());
  private reading?: Subscription;

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => {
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
  }

  ngOnDestroy(): void {
    this.reading?.unsubscribe();
    this.sectors.clear();
  }

  hasUnsavedChanges(): boolean {
    return (
      this.isEditing() && comparableJson(this.draft()) !== comparableJson(new FillMapCellsRequest())
    );
  }

  protected startEdit(): void {
    if (!this.isEditDisabled()) {
      this.isEditing.set(true);
    }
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

  /** It opens again on the first tab, with nothing chosen and only to look at. */
  private close(): void {
    this.open.set(false);
    this.selectedTab.set(PanelTab.Article);
    this.clearChoices();
  }

  private clearChoices(): void {
    this.draft.set(new FillMapCellsRequest());
    this.draftForm().reset();
    this.isEditing.set(false);
  }
}
