import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PermissionBehaviour } from '../../behaviours/auth/permission.behaviour';
import {
  BookingsLink,
  BookingsMenu,
} from '../../components/management/bookings/bookings-menu/bookings-menu';
import { BOOKINGS_PAGES } from './bookings-pages';

@Component({
  selector: 'app-bookings',
  imports: [RouterOutlet, BookingsMenu],
  templateUrl: './bookings.html',
  styleUrl: './bookings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Bookings {
  private readonly permissions = inject(PermissionBehaviour);

  protected readonly links = computed<readonly BookingsLink[]>(() =>
    BOOKINGS_PAGES.filter(({ readPermission }) => this.permissions.can(readPermission)).map(
      ({ path, label }) => ({ route: `/bookings/${path}`, label }),
    ),
  );
}
