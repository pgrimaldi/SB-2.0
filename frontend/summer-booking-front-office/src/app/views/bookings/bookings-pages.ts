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
  /** Pages opened from this one, under the same item of the panel. */
  subPages?: readonly Route[];
}

const RESERVATIONS_PATH = 'reservations';
export const RESERVATIONS_URL = `/bookings/${RESERVATIONS_PATH}`;
export const RESERVATION_ID_PARAM = 'idReservation';
/** In place of the id: the page of a booking not saved yet ("Nuova prenotazione"). */
export const NEW_RESERVATION = 'new';
/** Key of the navigation state that tells the page of a booking who opened it (`ReservationDetailOrigin`). */
export const RESERVATION_ORIGIN_STATE = 'reservationOrigin';
/** Key of the navigation state with the id of the booking whose customer a new one starts with. */
export const RESERVATION_SOURCE_STATE = 'reservationSource';
/**
 * Key of the navigation state with the spot a new booking starts with, its days and part of the day
 * (`Partial<ReservationDetailLine>`).
 */
export const RESERVATION_SPOT_STATE = 'reservationSpot';

/** The page of a booking, under the list of the bookings. */
export function reservationDetailUrl(idReservation: string): string[] {
  return [RESERVATIONS_URL, idReservation];
}

/** In menu order. The single source of both the routes (app.routes.ts) and the side panel. */
export const BOOKINGS_PAGES: readonly BookingsPage[] = [
  {
    path: RESERVATIONS_PATH,
    label: 'management.bookings.menu.reservations',
    readPermission: Permission.BookingsList,
    loadComponent: () =>
      import('./reservations/reservations').then((component) => component.Reservations),
    subPages: [
      {
        path: `${RESERVATIONS_PATH}/:${RESERVATION_ID_PARAM}`,
        canActivate: [bookingsPageGuard(Permission.BookingsRead)],
        loadComponent: () =>
          import('./reservations/reservation-detail/reservation-detail').then(
            (component) => component.ReservationDetail,
          ),
      },
    ],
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
