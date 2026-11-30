import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { DeleteItemsPopup } from '../../../../components/management/delete-items-popup/delete-items-popup';
import { DuplicateItemsPopup } from '../../../../components/management/duplicate-items-popup/duplicate-items-popup';
import { HourlyServiceAddItemPanel } from '../../../../components/management/settings/services/hourly-service-add-item-panel/hourly-service-add-item-panel';
import { HourlyServiceEditItemPanel } from '../../../../components/management/settings/services/hourly-service-edit-item-panel/hourly-service-edit-item-panel';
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
import { HourlyServiceItem } from '../../../../entities/settings/services/hourly-service-item';
import { CatalogService } from '../../../../services/api/catalog/catalog.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';

interface ServicesHourlyTexts {
  service: string;
}

@Component({
  selector: 'app-services-hourly',
  imports: [
    DeleteItemsPopup,
    DuplicateItemsPopup,
    HourlyServiceAddItemPanel,
    HourlyServiceEditItemPanel,
    PageTitle,
    Table,
    ReadErrorPopup,
    TranslatePipe,
  ],
  templateUrl: './services-hourly.html',
  styleUrl: './services-hourly.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicesHourly {
  private readonly auth = inject(AuthBehaviour);
  protected readonly catalog = inject(CatalogService);
  private readonly translateService = inject(TranslateService);

  protected readonly loadProblem = signal<ApiProblem | null>(null);
  protected readonly adding = signal(false);
  protected readonly editing = signal(false);
  protected readonly idHourlyServiceToEdit = signal<string | null>(null);
  protected readonly idSelectedHourlyServices = signal<readonly TableRowId[]>([]);
  protected readonly deleting = signal(false);
  protected readonly idHourlyServicesToDelete = signal<readonly string[]>([]);
  protected readonly hourlyServiceNameToDelete = signal<string | null>(null);
  protected readonly duplicating = signal(false);
  protected readonly idHourlyServicesToDuplicate = signal<readonly string[]>([]);
  protected readonly hourlyServiceNameToDuplicate = signal<string | null>(null);
  protected readonly params = computed<object | null>(() =>
    this.auth.user()?.propertyId ? {} : null,
  );
  protected readonly titleIcon = ['/assets/images/Services_HourlyTitle.png'] as const;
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
      'management.settings.services.hourly_services.table',
    ) as Observable<ServicesHourlyTexts>,
    { initialValue: { service: '' } },
  );
  protected readonly columns = computed<readonly TableColumn<HourlyServiceItem>[]>(() => [
    { field: 'serviceName', header: this.headers().service, sortable: true },
  ]);
  protected readonly isReadOnly = inject(PermissionBehaviour).isDenied(Permission.CatalogSettings);
  protected readonly rowActions = standardRowActions<HourlyServiceItem>(
    {
      delete: ({ idHourlyService, serviceName }) =>
        idHourlyService && this.askDelete([idHourlyService], serviceName),
      duplicate: ({ idHourlyService, serviceName }) =>
        idHourlyService && this.askDuplicate([idHourlyService], serviceName),
      edit: ({ idHourlyService }) => idHourlyService && this.openEdit(idHourlyService),
    },
    {},
    Permission.CatalogSettings,
  );

  protected readonly deleteHourlyServices = (idHourlyServices: string[]) =>
    this.catalog.deleteHourlyServiceItems(idHourlyServices);
  protected readonly duplicateHourlyServices = (idHourlyServices: string[]) =>
    this.catalog.duplicateHourlyServiceItems(idHourlyServices);

  protected showLoadError(error: unknown): void {
    this.loadProblem.set(toApiProblem(error));
  }

  protected openEdit(idHourlyService: string): void {
    this.idHourlyServiceToEdit.set(idHourlyService);
    this.editing.set(true);
  }

  protected askDelete(
    idHourlyServices: readonly TableRowId[],
    hourlyServiceName: string | null = null,
  ): void {
    this.idHourlyServicesToDelete.set(idHourlyServices.map(String));
    this.hourlyServiceNameToDelete.set(hourlyServiceName);
    this.deleting.set(true);
  }

  protected askDuplicate(
    idHourlyServices: readonly TableRowId[],
    hourlyServiceName: string | null = null,
  ): void {
    this.idHourlyServicesToDuplicate.set(idHourlyServices.map(String));
    this.hourlyServiceNameToDuplicate.set(hourlyServiceName);
    this.duplicating.set(true);
  }

  /** Only after "Duplica selezione" (no name): the chosen rows are done with. */
  protected afterDuplicate(): void {
    if (this.hourlyServiceNameToDuplicate() === null) {
      this.idSelectedHourlyServices.set([]);
    }
  }

  protected forgetDeleted(idHourlyServices: readonly (string | null)[]): void {
    this.idSelectedHourlyServices.update((idSelected) =>
      idSelected.filter(
        (idSelectedHourlyService) => !idHourlyServices.includes(String(idSelectedHourlyService)),
      ),
    );
  }

  protected reloadIfGone(
    problem: ApiProblem,
    table: { reload(): void },
    idHourlyServices: readonly (string | null)[],
  ): void {
    if (problem.code === ApiErrorCode.ServiceNotFound) {
      this.forgetDeleted(idHourlyServices);
      table.reload();
    }
  }

  protected reloadIfChanged(problem: ApiProblem, table: { reload(): void }): void {
    if (problem.code === ApiErrorCode.ResourceVersionConflict) {
      table.reload();
    }
  }
}
