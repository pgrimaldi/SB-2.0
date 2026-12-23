import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './behaviours/auth/auth.guard';
import {
  languageActivateGuard,
  languageMatchGuard,
  redirectToPreferredLanguage,
} from './behaviours/i18n/language.guards';
import { unsavedChangesGuard } from './behaviours/forms/unsaved-changes.guard';
import { SETTINGS_PAGES, settingsPageGuard } from './views/settings/settings-pages';
import { BOOKINGS_PAGES, bookingsPageGuard } from './views/bookings/bookings-pages';
import { permissionGuard } from './behaviours/auth/permission.guard';
import { Permission } from './entities/auth/permission';

export const routes: Routes = [
  {
    path: ':lang',
    canMatch: [languageMatchGuard],
    canActivate: [languageActivateGuard],
    children: [
      {
        path: 'home',
        canActivate: [guestGuard],
        loadComponent: () => import('./views/hub/home/home').then((component) => component.Home),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home',
      },
    ],
  },
  {
    path: 'home',
    pathMatch: 'full',
    redirectTo: redirectToPreferredLanguage('home'),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: redirectToPreferredLanguage('home'),
  },
  // Private management area. After the redirects, so that "/" still goes to the home;
  // the session is checked on entering the layout and on every page change inside it.
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('./views/layout/layout').then((component) => component.Layout),
    children: [
      {
        path: 'beachmap',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./views/beachmap/beachmap').then((component) => component.Beachmap),
      },
      // Like the settings: a page not built yet (no `loadComponent` in BOOKINGS_PAGES) gets an empty
      // route; the section opens on its first page.
      {
        path: 'bookings',
        loadComponent: () =>
          import('./views/bookings/bookings').then((component) => component.Bookings),
        children: [
          { path: '', pathMatch: 'full', redirectTo: BOOKINGS_PAGES[0].path },
          ...BOOKINGS_PAGES.flatMap(({ path, readPermission, loadComponent, subPages = [] }) => [
            {
              path,
              canActivate: readPermission ? [bookingsPageGuard(readPermission)] : [],
              ...(loadComponent
                ? { loadComponent, canDeactivate: [unsavedChangesGuard] }
                : { children: [] }),
            },
            ...subPages.map((subPage) => ({ ...subPage, canDeactivate: [unsavedChangesGuard] })),
          ]),
        ],
      },
      {
        path: 'warehouse',
        canActivate: [permissionGuard(Permission.InventoryRead)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./views/warehouse/warehouse').then((component) => component.Warehouse),
      },
      {
        path: 'configuration',
        canActivate: [permissionGuard(Permission.CatalogRead)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./views/configuration/configuration').then(
            (component) => component.Configuration,
          ),
      },
      // Every menu page has its route already; a page not built yet (no `loadComponent` in
      // SETTINGS_PAGES) gets an empty one. The section opens on its first page.
      {
        path: 'settings',
        loadComponent: () =>
          import('./views/settings/settings').then((component) => component.Settings),
        children: [
          { path: '', pathMatch: 'full', redirectTo: SETTINGS_PAGES[0].path },
          ...SETTINGS_PAGES.flatMap(
            ({ path, readPermission, loadComponent, loadChildren, subPages = [] }) => [
              {
                path,
                canActivate: readPermission ? [settingsPageGuard(readPermission)] : [],
                ...(loadChildren
                  ? { loadChildren }
                  : loadComponent
                    ? { loadComponent, canDeactivate: [unsavedChangesGuard] }
                    : { children: [] }),
              },
              ...subPages.map((subPage) => ({ ...subPage, canDeactivate: [unsavedChangesGuard] })),
            ],
          ),
        ],
      },
    ],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./views/errors/not-found/not-found').then((component) => component.NotFound),
  },
];
