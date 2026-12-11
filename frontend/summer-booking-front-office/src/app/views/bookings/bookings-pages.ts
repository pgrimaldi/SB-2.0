import { Route } from '@angular/router';

export interface BookingsPage {
  path: string;
  /** Translation key of the page name. */
  label: string;
  /** Set once the page is built; without it the route shows nothing. */
  loadComponent?: Route['loadComponent'];
}

/** In menu order. The single source of both the routes (app.routes.ts) and the side panel. */
export const BOOKINGS_PAGES: readonly BookingsPage[] = [
  { path: 'reservations', label: 'management.bookings.menu.reservations' },
  { path: 'transactions', label: 'management.bookings.menu.transactions' },
  { path: 'payment-requests', label: 'management.bookings.menu.payment_requests' },
  { path: 'sharing', label: 'management.bookings.menu.sharing' },
  { path: 'payment-schedule', label: 'management.bookings.menu.payment_schedule' },
  { path: 'groups', label: 'management.bookings.menu.groups' },
];
