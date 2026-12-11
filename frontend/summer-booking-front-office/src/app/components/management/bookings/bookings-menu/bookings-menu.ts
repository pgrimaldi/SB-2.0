import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { I18nText } from '../../../i18n/i18n-text/i18n-text';

export interface BookingsLink {
  route: string;
  label: string;
}

@Component({
  selector: 'app-bookings-menu',
  imports: [I18nText, RouterLink, RouterLinkActive],
  templateUrl: './bookings-menu.html',
  styleUrl: './bookings-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingsMenu {
  readonly links = input.required<readonly BookingsLink[]>();
}
