import { InjectionToken, Signal } from '@angular/core';

/**
 * The locale numbers are written in (e.g. `it-IT`: 7,5). Optional: without it the decimal separator
 * is a dot.
 */
export const NUMBER_LOCALE = new InjectionToken<Signal<string>>('NUMBER_LOCALE');
