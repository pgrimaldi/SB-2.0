import { CanActivateFn, Route } from '@angular/router';
import { Permission } from '../../entities/auth/permission';
import { permissionGuard } from '../../behaviours/auth/permission.guard';

export interface SettingsPage {
  path: string;
  /** Translation key of the page name. */
  label: string;
  /** Who lacks it does not find the page in the menu nor open it; without it every user reads it. */
  readPermission?: Permission;
  /** Set once the page is built; without it the route shows nothing. */
  loadComponent?: Route['loadComponent'];
  /** Other screens of the page, not in the menu (e.g. its trash); their paths are under the page's. */
  subPages?: readonly Route[];
  /** A page with routes of its own (e.g. its tabs, `bathhouse-configuration/2`), loaded with it. */
  loadChildren?: Route['loadChildren'];
}

export const DATABASE_URL = '/settings/database';
export const DATABASE_TRASH_URL = `${DATABASE_URL}/trash`;
/** Key of the navigation state that tells the trash who opened it (`TrashOrigin`). */
export const TRASH_ORIGIN_STATE = 'trashOrigin';

/** In menu order. The single source of both the routes (app.routes.ts) and the side panel. */
export const SETTINGS_PAGES: readonly SettingsPage[] = [
  {
    path: 'bathhouse-configuration',
    label: 'management.settings.menu.property',
    readPermission: Permission.CatalogRead,
    loadChildren: () =>
      import('./bathhouse-configuration/bathhouse-configuration.routes').then(
        (routes) => routes.BATHHOUSE_CONFIGURATION_ROUTES,
      ),
  },
  {
    path: 'user-management',
    label: 'management.settings.menu.users',
    readPermission: Permission.StaffManage,
    loadComponent: () =>
      import('./user-management/user-management').then((component) => component.UserManagement),
    subPages: [
      {
        path: 'user-management/logs',
        canActivate: [settingsPageGuard(Permission.AuditRead)],
        loadComponent: () =>
          import('./user-management/user-management-logs/user-management-logs').then(
            (component) => component.UserManagementLogs,
          ),
      },
    ],
  },
  {
    path: 'seasons',
    label: 'management.settings.menu.seasons',
    readPermission: Permission.CatalogRead,
    loadChildren: () => import('./seasons/seasons.routes').then((routes) => routes.SEASONS_ROUTES),
  },
  {
    path: 'rows-and-sectors',
    label: 'management.settings.menu.sectors',
    readPermission: Permission.CatalogRead,
    loadComponent: () =>
      import('./rows-and-sectors/rows-and-sectors').then((component) => component.RowsAndSectors),
  },
  {
    path: 'map-configuration',
    label: 'management.settings.menu.map',
    readPermission: Permission.CatalogRead,
    loadComponent: () =>
      import('./map-configuration/map-configuration').then(
        (component) => component.MapConfiguration,
      ),
  },
  {
    path: 'warehouse-setting',
    label: 'management.settings.menu.warehouse',
    readPermission: Permission.InventoryRead,
    loadComponent: () =>
      import('./warehouse-setting/warehouse-setting').then(
        (component) => component.WarehouseSetting,
      ),
  },
  {
    path: 'catalog',
    label: 'management.settings.menu.price_list',
    readPermission: Permission.CatalogRead,
    loadChildren: () => import('./catalog/catalog.routes').then((routes) => routes.CATALOG_ROUTES),
  },
  {
    path: 'services',
    label: 'management.settings.menu.services',
    readPermission: Permission.CatalogRead,
    loadChildren: () =>
      import('./services/services.routes').then((routes) => routes.SERVICES_ROUTES),
  },
  {
    path: 'vouchers',
    label: 'management.settings.menu.discounts',
    readPermission: Permission.CatalogRead,
    loadComponent: () => import('./vouchers/vouchers').then((component) => component.Vouchers),
  },
  {
    path: 'sharing',
    label: 'management.settings.menu.sharing',
    readPermission: Permission.BookingsRead,
    loadComponent: () => import('./sharing/sharing').then((component) => component.Sharing),
  },
  {
    path: 'online-booking-configuration',
    label: 'management.settings.menu.online_bookings',
    readPermission: Permission.CatalogRead,
    loadComponent: () =>
      import('./online-booking-configuration/online-booking-configuration').then(
        (component) => component.OnlineBookingConfiguration,
      ),
  },
  {
    path: 'taxation',
    label: 'management.settings.menu.fiscalization',
    readPermission: Permission.CatalogSettings,
    loadComponent: () => import('./taxation/taxation').then((component) => component.Taxation),
  },
  {
    path: 'email-configuration',
    label: 'management.settings.menu.email',
    readPermission: Permission.CatalogSettings,
    loadComponent: () =>
      import('./email-configuration/email-configuration').then(
        (component) => component.EmailConfiguration,
      ),
  },
  {
    path: 'database',
    label: 'management.settings.menu.database',
    readPermission: Permission.BookingsList,
    loadComponent: () => import('./database/database').then((component) => component.Database),
    subPages: [
      {
        path: 'database/trash',
        canActivate: [settingsPageGuard(Permission.BookingsDelete)],
        loadComponent: () => import('./database/database').then((component) => component.Database),
        data: { isTrash: true },
      },
    ],
  },
  {
    path: 'contact-support',
    label: 'management.settings.menu.help',
    loadComponent: () =>
      import('./contact-support/contact-support').then((component) => component.ContactSupport),
  },
];

/** A settings address the user cannot read takes to the first page they can. */
export function settingsPageGuard(permission: Permission): CanActivateFn {
  return permissionGuard(permission, (permissions) => {
    const page = SETTINGS_PAGES.find(({ readPermission }) => permissions.can(readPermission));
    return page ? `/settings/${page.path}` : '/beachmap';
  });
}
