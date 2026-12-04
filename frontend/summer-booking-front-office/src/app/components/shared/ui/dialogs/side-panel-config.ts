import { MatDialogConfig } from '@angular/material/dialog';

/** Portrait screens and phones, also held sideways: there the panel is a popup in the middle. */
export const SIDE_PANEL_POPUP =
  '(orientation: portrait), (max-width: 47.99rem), (max-height: 29.99rem)';

export interface SidePanelOptions {
  /** The window of the page, to know the screen. */
  view: Window | null;
  isRtl: boolean;
  /** Width of the panel, as a percentage of the page. */
  widthPercent: number;
  /** The panel never gets narrower than this, in rem; none with null. */
  minWidthRem: number | null;
  /** The page behind is veiled; the popup of the small screens always has the veil. */
  hasBackdrop: boolean;
  /** The class of the panel, e.g. `side__panel` gives `side__panel__panel` and `side__panel__popup`. */
  block: string;
}

/**
 * The dialog options of the panels sliding in from the side of the page (`app-side-panel`,
 * `app-detail-side-panel`): on small screens a popup in the middle. Each panel adds how it closes.
 */
export function sidePanelConfig(options: SidePanelOptions): MatDialogConfig {
  const { view, isRtl, widthPercent, minWidthRem, hasBackdrop, block } = options;
  if (view?.matchMedia(SIDE_PANEL_POPUP).matches) {
    return {
      width: 'min(44rem, 90vw)',
      maxWidth: 'none',
      maxHeight: '90vh',
      panelClass: [`${block}__panel`, `${block}__popup`],
      autoFocus: 'dialog',
    };
  }
  return {
    width: `${widthPercent}vw`,
    minWidth: minWidthRem === null ? undefined : `${minWidthRem}rem`,
    maxWidth: 'none',
    height: '100%',
    maxHeight: 'none',
    position: isRtl ? { left: '0' } : { right: '0' },
    hasBackdrop,
    panelClass: `${block}__panel`,
    enterAnimationDuration: 0,
    exitAnimationDuration: 0,
    autoFocus: 'dialog',
  };
}
