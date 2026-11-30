import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import { CatalogService } from '../../services/api/catalog/catalog.service';
import { AuthBehaviour } from '../auth/auth.behaviour';

/**
 * The VAT a new item of the catalogue starts from: the first rate of the country of the property
 * (`GET /api/catalog/lookups/vat-options`), read once per property. An empty field is an exempt item.
 */
@Injectable({ providedIn: 'root' })
export class VatRateBehaviour {
  private readonly catalog = inject(CatalogService);
  private readonly auth = inject(AuthBehaviour);
  private read: { idProperty: string; rate: Observable<number | null> } | null = null;

  /** Null when the property has no rate or the read fails: the field then starts empty. */
  firstRate(): Observable<number | null> {
    const idProperty = this.auth.user()?.propertyId;
    if (!idProperty) {
      return of(null);
    }
    if (this.read?.idProperty !== idProperty) {
      const rate = this.catalog.vatOptions().pipe(
        map(({ rates }) => rates[0] ?? null),
        catchError(() => {
          this.read = null;
          return of(null);
        }),
        shareReplay(1),
      );
      this.read = { idProperty, rate };
    }
    return this.read.rate;
  }
}
