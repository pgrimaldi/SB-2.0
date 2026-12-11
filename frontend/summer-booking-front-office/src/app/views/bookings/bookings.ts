import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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
  protected readonly links: readonly BookingsLink[] = BOOKINGS_PAGES.map(({ path, label }) => ({
    route: `/bookings/${path}`,
    label,
  }));
}
