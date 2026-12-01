import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ValidationTextBehaviour } from '../../../../behaviours/validation/validation-text.behaviour';
import { FillMapCellsRequest } from '../../../../entities/configuration/fill-map-cells-request';
import { WarehouseArticle } from '../../../../entities/warehouse/warehouse-article';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../shared/ui/checkboxes/checkbox/checkbox';
import { FilledNumberField } from '../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledTextField } from '../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledSelect } from '../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../shared/ui/selects/select/select';

interface ArticleNames {
  readonly [code: string]: string;
}

/** The orders of the numbering, by the keys of their names in `horizontal_order` and `vertical_order`. */
enum HorizontalOrder {
  LeftToRight = 'left_to_right',
  RightToLeft = 'right_to_left',
}

enum VerticalOrder {
  SeaToInland = 'sea_to_inland',
  InlandToSea = 'inland_to_sea',
}

interface OrderTexts {
  horizontal_order: Record<HorizontalOrder, string>;
  vertical_order: Record<VerticalOrder, string>;
}

/** In the order of the backend. */
function codesOf(articles: readonly WarehouseArticle[], isArea: boolean): string[] {
  // Without `isArea` in the answer (asked to the backend) every article is a single one.
  return articles.flatMap((article) =>
    article.mapPlaceable && !!article.isArea === isArea && article.code ? [article.code] : [],
  );
}

@Component({
  selector: 'app-configuration-article-tab',
  imports: [
    Button,
    Checkbox,
    FilledNumberField,
    FilledSelect,
    FilledTextField,
    FormField,
    TranslatePipe,
  ],
  templateUrl: './configuration-article-tab.html',
  styleUrl: './configuration-article-tab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationArticleTab {
  readonly form = input.required<FieldTree<FillMapCellsRequest>>();
  readonly articles = input.required<readonly WarehouseArticle[]>();
  readonly sectorOptions = input<readonly SelectOption[]>([]);
  readonly sectorsError = input<string | null>(null);
  readonly sectorsRetry = output<void>();
  readonly canBeFreed = input(false);
  readonly isFree = model(false);
  readonly canOrder = input(false);
  readonly canChooseArticle = input(true);
  readonly canChooseArea = input(true);

  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly translateService = inject(TranslateService);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly leftToRightIcon = ['/assets/images/Configuration_ArrowRight.svg'] as const;
  protected readonly rightToLeftIcon = ['/assets/images/Configuration_ArrowLeft.svg'] as const;
  protected readonly seaToInlandIcon = ['/assets/images/Configuration_ArrowDown.svg'] as const;
  protected readonly inlandToSeaIcon = ['/assets/images/Configuration_ArrowUp.svg'] as const;
  /** The name of "Max" in its messages, e.g. "Il valore del massimo deve essere superiore a 0". */
  protected readonly AREA_SEAT_COUNT_NAME =
    'management.configuration.panel.field_names.area_seat_count';

  protected readonly singles = computed(() => codesOf(this.articles(), false));
  protected readonly areas = computed(() => codesOf(this.articles(), true));
  protected readonly selectedSpotType = computed(() => this.form().spotType().value());
  protected readonly HorizontalOrder = HorizontalOrder;
  protected readonly VerticalOrder = VerticalOrder;
  protected readonly isReadonly = computed(() => this.form()().readonly());
  protected readonly areArticlesOff = computed(() => this.isReadonly() || !this.canChooseArticle());
  protected readonly areAreasOff = computed(() => this.areArticlesOff() || !this.canChooseArea());
  private readonly orderTexts = toSignal(
    this.translateService.stream('management.configuration.panel') as Observable<OrderTexts>,
    { initialValue: null },
  );
  protected readonly horizontalOptions = computed<readonly SelectOption<HorizontalOrder>[]>(() =>
    Object.values(HorizontalOrder).map((value) => ({
      value,
      label: this.orderTexts()?.horizontal_order[value] ?? '',
    })),
  );
  protected readonly verticalOptions = computed<readonly SelectOption<VerticalOrder>[]>(() =>
    Object.values(VerticalOrder).map((value) => ({
      value,
      label: this.orderTexts()?.vertical_order[value] ?? '',
    })),
  );
  protected readonly isLeftToRight = computed(() => this.form().numbering.leftToRight().value());
  protected readonly isSeaToInland = computed(() => this.form().numbering.seaToInland().value());
  protected readonly horizontalOrder = computed(() =>
    !this.canOrder()
      ? null
      : this.isLeftToRight()
        ? HorizontalOrder.LeftToRight
        : HorizontalOrder.RightToLeft,
  );
  protected readonly verticalOrder = computed(() =>
    !this.canOrder()
      ? null
      : this.isSeaToInland()
        ? VerticalOrder.SeaToInland
        : VerticalOrder.InlandToSea,
  );
  /** A code without a name of its own (new in the backend) shows the code. */
  protected readonly names = toSignal<ArticleNames, ArticleNames>(
    this.translateService.stream(
      'management.configuration.panel.articles',
    ) as Observable<ArticleNames>,
    { initialValue: {} },
  );

  /**
   * The boxes follow the choice at once: with a second click before the page is drawn again the box
   * ticked first would keep its tick. The maximum belongs to one area.
   */
  protected choose(code: string, isChecked: boolean): void {
    this.form()
      .spotType()
      .value.set(isChecked ? code : null);
    this.form().areaSeatCount().value.set(null);
    this.form().beachElementId().value.set(null);
    if (isChecked) {
      this.isFree.set(false);
    }
    this.changeDetector.detectChanges();
  }

  protected orderHorizontally(order: HorizontalOrder | null): void {
    if (order !== null) {
      this.form()
        .numbering.leftToRight()
        .value.set(order === HorizontalOrder.LeftToRight);
    }
  }

  protected orderVertically(order: VerticalOrder | null): void {
    if (order !== null) {
      this.form()
        .numbering.seaToInland()
        .value.set(order === VerticalOrder.SeaToInland);
    }
  }

  protected chooseFree(isChecked: boolean): void {
    if (isChecked) {
      this.form().spotType().value.set(null);
      this.form().areaSeatCount().value.set(null);
      this.form().beachElementId().value.set(null);
    }
    this.isFree.set(isChecked);
    this.changeDetector.detectChanges();
  }
}
