import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterOutlet } from '@angular/router';
import { ManagementFiltersBehaviour } from '../../behaviours/management/management-filters.behaviour';
import { ManagementHeader } from '../../components/management/header/management-header';
import { ManagementMenu } from '../../components/management/menu/management-menu';
import { UnsavedChangesPopup } from '../../components/management/unsaved-changes-popup/unsaved-changes-popup';

const MANAGEMENT_TITLE = 'Summer Booking';

/**
 * Gives the pages the real height of the header in `--layout-header-height`: one row on computers,
 * two or more when the filters wrap (tablet, phone, the Mappa below 1280px). The pages as tall as the
 * screen and the menus that stick below the header use it.
 */
@Component({
  selector: 'app-layout',
  imports: [ManagementHeader, ManagementMenu, RouterOutlet, UnsavedChangesPopup],
  providers: [ManagementFiltersBehaviour],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--layout-header-height]': 'headerHeight()' },
})
export class Layout implements OnDestroy {
  private readonly title = inject(Title);
  private readonly header = viewChild.required<ManagementHeader, ElementRef<HTMLElement>>(
    ManagementHeader,
    { read: ElementRef },
  );

  protected readonly headerHeight = signal<string | null>(null);

  private observer?: ResizeObserver;

  constructor() {
    // The public pages leave their own title in the browser tab.
    this.title.setTitle(MANAGEMENT_TITLE);
    afterNextRender(() => {
      const header = this.header().nativeElement;
      this.measure(header);
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      this.observer = new ResizeObserver(() => this.measure(header));
      this.observer.observe(header);
    });
  }

  private measure(header: HTMLElement): void {
    this.headerHeight.set(`${header.offsetHeight}px`);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
