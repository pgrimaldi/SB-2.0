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

  private activeItem?: HTMLElement;
  private menuWidth = 0;

  /** Scrolls the menu alone, never the page, until the item is in its middle. */
  protected showItem(menu: HTMLElement, item: HTMLElement): void {
    this.activeItem = item;
    this.menuWidth = menu.clientWidth;
    const view = menu.getBoundingClientRect();
    const box = item.getBoundingClientRect();
    menu.scrollLeft += box.left + box.width / 2 - (view.left + view.width / 2);
    menu.scrollTop += box.top + box.height / 2 - (view.top + view.height / 2);
  }

  /** Only the width counts: phones also resize when the address bar hides. */
  protected onResize(menu: HTMLElement): void {
    if (this.activeItem && menu.clientWidth !== this.menuWidth) {
      this.showItem(menu, this.activeItem);
    }
  }
}
