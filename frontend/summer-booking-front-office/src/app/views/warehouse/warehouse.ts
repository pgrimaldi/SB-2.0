import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../behaviours/auth/auth.behaviour';
import { COLUMN_MIN_WIDTHS } from '../../components/management/column-min-widths';
import { ReadErrorPopup } from '../../components/management/read-error-popup/read-error-popup';
import {
  Table,
  TableColumn,
  TableColumnAlign,
} from '../../components/shared/ui/tables/table/table';
import { PageTitle } from '../../components/shared/ui/titles/page-title/page-title';
import { WarehouseItem } from '../../entities/warehouse/warehouse-item';
import { WarehouseService } from '../../services/api/warehouse/warehouse.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';
import { ApiProblem } from '../../entities/errors/api-problem';

interface WarehouseHeaders {
  name: string;
  total: string;
  available: string;
}

@Component({
  selector: 'app-warehouse',
  imports: [PageTitle, ReadErrorPopup, Table, TranslatePipe],
  templateUrl: './warehouse.html',
  styleUrl: './warehouse.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Warehouse {
  private readonly auth = inject(AuthBehaviour);
  protected readonly warehouse = inject(WarehouseService);
  private readonly translateService = inject(TranslateService);

  protected readonly loadProblem = signal<ApiProblem | null>(null);
  protected readonly params = computed<object | null>(() =>
    this.auth.user()?.propertyId ? {} : null,
  );
  protected readonly titleIcon = ['/assets/images/GeneralIcon_Warehouse.svg'] as const;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  /**
   * In the table's order: [search magnifier, search X, duplicate chosen, delete chosen, create].
   * No title icon: the page has its own title.
   */
  protected readonly tableIcons = [
    '/assets/images/GeneralIcon_Search.svg',
    '/assets/images/GeneralIcon_Clear.svg',
    '/assets/images/GeneralIcon_DuplicateSelected.svg',
    '/assets/images/GeneralIcon_DeleteSelected.svg',
    '/assets/images/GeneralIcon_Add.svg',
  ] as const;

  private readonly headers = toSignal(
    this.translateService.stream('management.warehouse.table') as Observable<WarehouseHeaders>,
    { initialValue: { name: '', total: '', available: '' } },
  );
  protected readonly columns = computed<readonly TableColumn<WarehouseItem>[]>(() => [
    {
      field: 'name',
      header: this.headers().name,
      minWidth: COLUMN_MIN_WIDTHS.itemName,
      width: 50,
      sortable: true,
    },
    {
      field: 'totalQuantity',
      header: this.headers().total,
      align: TableColumnAlign.Center,
      sortable: true,
    },
    {
      field: 'availableQuantity',
      header: this.headers().available,
      align: TableColumnAlign.Center,
      sortable: true,
    },
  ]);

  protected showLoadError(error: unknown): void {
    this.loadProblem.set(toApiProblem(error));
  }
}
