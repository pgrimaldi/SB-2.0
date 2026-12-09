import { Directive, ElementRef, OnDestroy, afterNextRender, inject } from '@angular/core';

/**
 * Keeps the children of the host all in one row when they fit at their natural width, otherwise all
 * one under the other: never a row split in two, whatever the language. The host gets
 * `data-stacked` when they do not fit, and its styles draw both layouts:
 *
 *   .buttons { display: grid; grid-template-columns: repeat(3, minmax(max-content, 1fr)); }
 *   .buttons[data-stacked] { grid-template-columns: minmax(0, 1fr); }
 *
 * Measured, never a fixed width: it follows resizes and late fonts.
 */
@Directive({ selector: '[appRowOrStack]' })
export class RowOrStack implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private frame = 0;
  private observer?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      this.measure();
      if ('fonts' in document) {
        void document.fonts.ready.then(() => this.schedule());
      }
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      // The measure runs in the next frame, so it converges without resize-observer loops.
      this.observer = new ResizeObserver(() => this.schedule());
      this.observer.observe(this.host.nativeElement);
    });
  }

  private schedule(): void {
    if (!this.frame) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.measure();
      });
    }
  }

  private measure(): void {
    const host = this.host.nativeElement;
    host.removeAttribute('data-stacked');
    if (host.scrollWidth > host.clientWidth) {
      host.setAttribute('data-stacked', '');
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
  }
}
