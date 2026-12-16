import { routes } from '../../app.routes';
import { BOOKINGS_PAGES } from './bookings-pages';

describe('Bookings', () => {
  it('should open on its first page and have a route for every page of the menu', () => {
    const bookings = routes
      .flatMap((route) => route.children ?? [])
      .find((route) => route.path === 'bookings');

    expect(bookings?.children?.[0]).toMatchObject({ path: '', redirectTo: 'reservations' });
    expect(bookings?.children?.slice(1).map(({ path }) => path)).toEqual(
      BOOKINGS_PAGES.flatMap(({ path, subPages = [] }) => [
        path,
        ...subPages.map((subPage) => subPage.path),
      ]),
    );
  });
});
