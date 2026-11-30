import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { DeleteItemsPopup } from '../../../../components/management/delete-items-popup/delete-items-popup';
import { DuplicateItemsPopup } from '../../../../components/management/duplicate-items-popup/duplicate-items-popup';
import { TableServiceAddItemPanel } from '../../../../components/management/settings/services/table-service-add-item-panel/table-service-add-item-panel';
import { TableServiceEditItemPanel } from '../../../../components/management/settings/services/table-service-edit-item-panel/table-service-edit-item-panel';
import { standardRowActions } from '../../../../components/shared/tables/standard-row-actions';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../../entities/auth/permission';
import { ReadErrorPopup } from '../../../../components/management/read-error-popup/read-error-popup';
import {
  Table,
  TableColumn,
  TableRowId,
} from '../../../../components/shared/ui/tables/table/table';
import { PageTitle } from '../../../../components/shared/ui/titles/page-title/page-title';
import { ApiErrorCode } from '../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { TableServiceItem } from '../../../../entities/settings/services/table-service-item';
import { CatalogService } from '../../../../services/api/catalog/catalog.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';

interface TableBookingTexts {
  service_name: string;
}

@Component({
  selector: 'app-table-booking',
  imports: [
    DeleteItemsPopup,
    DuplicateItemsPopup,
    PageTitle,
    Table,
    ReadErrorPopup,
    TableServiceAddItemPanel,
    TableServiceEditItemPanel,
    TranslatePipe,
  ],
  templateUrl: './table-booking.html',
  styleUrl: './table-booking.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableBooking {
  private readonly auth = inject(AuthBehaviour);
  protected readonly catalog = inject(CatalogService);
  private readonly translateService = inject(TranslateService);

  protected readonly loadProblem = signal<ApiProblem | null>(null);
  protected readonly adding = signal(false);
  protected readonly editing = signal(false);
  protected readonly idTableServiceToEdit = signal<string | null>(null);
  protected readonly idSelectedTableServices = signal<readonly TableRowId[]>([]);
  protected readonly deleting = signal(false);
  protected readonly idTableServicesToDelete = signal<readonly string[]>([]);
  protected readonly tableServiceNameToDelete = signal<string | null>(null);
  protected readonly duplicating = signal(false);
  protected readonly idTableServicesToDuplicate = signal<readonly string[]>([]);
  protected readonly tableServiceNameToDuplicate = signal<string | null>(null);
  protected readonly params = computed<object | null>(() =>
    this.auth.user()?.propertyId ? {} : null,
  );
  protected readonly titleIcon = ['/assets/images/Services_TableBookingTitle.png'] as const;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  /** [X, warning]. */
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  /** In the table's order: [search magnifier, search X, duplicate chosen, delete chosen, create]. */
  protected readonly tableIcons = [
    '/assets/images/GeneralIcon_Search.svg',
    '/assets/images/GeneralIcon_Clear.svg',
    '/assets/images/GeneralIcon_DuplicateSelected.svg',
    '/assets/images/GeneralIcon_DeleteSelected.svg',
    '/assets/images/GeneralIcon_Add.svg',
  ] as const;
  private readonly headers = toSignal(
    this.translateService.stream(
      'management.settings.services.table_booking.table',
    ) as Observable<TableBookingTexts>,
    { initialValue: { service_name: '' } },
  );
  protected readonly columns = computed<readonly TableColumn<TableServiceItem>[]>(() => [
    { field: 'serviceName', header: this.headers().service_name, sortable: true },
  ]);
  protected readonly isReadOnly = inject(PermissionBehaviour).isDenied(Permission.CatalogSettings);
  protected readonly rowActions = standardRowActions<TableServiceItem>(
    {
      delete: ({ idTableService, serviceName }) =>
        idTableService && this.askDelete([idTableService], serviceName),
      duplicate: ({ idTableService, serviceName }) =>
        idTableService && this.askDuplicate([idTableService], serviceName),
      edit: ({ idTableService }) => idTableService && this.openEdit(idTableService),
    },
    {},
    Permission.CatalogSettings,
  );

  protected readonly deleteTableServices = (idTableServices: string[]) =>
    this.catalog.deleteTableServiceItems(idTableServices);
  protected readonly duplicateTableServices = (idTableServices: string[]) =>
    this.catalog.duplicateTableServiceItems(idTableServices);

  protected showLoadError(error: unknown): void {
    this.loadProblem.set(toApiProblem(error));
  }

  protected openEdit(idTableService: string): void {
    this.idTableServiceToEdit.set(idTableService);
    this.editing.set(true);
  }

  protected askDelete(
    idTableServices: readonly TableRowId[],
    tableServiceName: string | null = null,
  ): void {
    this.idTableServicesToDelete.set(idTableServices.map(String));
    this.tableServiceNameToDelete.set(tableServiceName);
    this.deleting.set(true);
  }

  protected askDuplicate(
    idTableServices: readonly TableRowId[],
    tableServiceName: string | null = null,
  ): void {
    this.idTableServicesToDuplicate.set(idTableServices.map(String));
    this.tableServiceNameToDuplicate.set(tableServiceName);
    this.duplicating.set(true);
  }

  /** Only after "Duplica selezione" (no name): the chosen rows are done with. */
  protected afterDuplicate(): void {
    if (this.tableServiceNameToDuplicate() === null) {
      this.idSelectedTableServices.set([]);
    }
  }

  protected forgetDeleted(idTableServices: readonly (string | null)[]): void {
    this.idSelectedTableServices.update((idSelected) =>
      idSelected.filter(
        (idSelectedTableService) => !idTableServices.includes(String(idSelectedTableService)),
      ),
    );
  }

  protected reloadIfGone(
    problem: ApiProblem,
    table: { reload(): void },
    idTableServices: readonly (string | null)[],
  ): void {
    if (problem.code === ApiErrorCode.ServiceTableServiceNotFound) {
      this.forgetDeleted(idTableServices);
      table.reload();
    }
  }

  protected reloadIfChanged(problem: ApiProblem, table: { reload(): void }): void {
    if (problem.code === ApiErrorCode.ResourceVersionConflict) {
      table.reload();
    }
  }
}
