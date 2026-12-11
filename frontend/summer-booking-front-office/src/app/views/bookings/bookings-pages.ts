import { CanActivateFn, Route } from '@angular/router';
import { permissionGuard } from '../../behaviours/auth/permission.guard';
import { Permission } from '../../entities/auth/permission';

export interface BookingsPage {
  path: string;
  /** Translation key of the page name. */
  label: string;
  /** Who lacks it does not find the page in the panel nor open it; without it every user reads it. */
  readPermission?: Permission;
  /** Set once the page is built; without it the route shows nothing. */
  loadComponent?: Route['loadComponent'];
}

/** In menu order. The single source of both the routes (app.routes.ts) and the side panel. */
export const BOOKINGS_PAGES: readonly BookingsPage[] = [
  {
    path: 'reservations',
    label: 'management.bookings.menu.reservations',
    readPermission: Permission.BookingsList,
    loadComponent: () =>
      import('./reservations/reservations').then((component) => component.Reservations),
  },
  { path: 'transactions', label: 'management.bookings.menu.transactions' },
  { path: 'payment-requests', label: 'management.bookings.menu.payment_requests' },
  { path: 'online-reservations', label: 'management.bookings.menu.online_reservations' },
  {
    path: 'online-service-reservations',
    label: 'management.bookings.menu.online_service_reservations',
  },
  { path: 'sharing', label: 'management.bookings.menu.sharing' },
  { path: 'entrances', label: 'management.bookings.menu.entrances' },
  { path: 'payment-schedule', label: 'management.bookings.menu.payment_schedule' },
  { path: 'groups', label: 'management.bookings.menu.groups' },
];

/** A bookings address the user cannot read takes to the first page they can. */
export function bookingsPageGuard(permission: Permission): CanActivateFn {
  return permissionGuard(permission, (permissions) => {
    const page = BOOKINGS_PAGES.find(({ readPermission }) => permissions.can(readPermission));
    return page ? `/bookings/${page.path}` : '/beachmap';
  });
}
