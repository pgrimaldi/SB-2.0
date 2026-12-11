import {
  PathKind,
  SchemaPath,
  SchemaPathRules,
  SchemaPathTree,
  ValidationError,
  validate,
} from '@angular/forms/signals';
import { VoucherValidityPeriod } from '../../../../entities/settings/vouchers/voucher-validity-period';
import { rangesOverlap } from '../../../shared/forms/validators';

export const PERIOD_OVERLAP_KIND = 'vouchers.periods.overlap';

export interface PeriodOverlapError extends ValidationError {
  readonly kind: typeof PERIOD_OVERLAP_KIND;
}

/** A validity period with a day in common with another of the list: the message goes under its Al. */
export function noPeriodOverlap<TPathKind extends PathKind>(
  period: SchemaPathTree<VoucherValidityPeriod, PathKind.Item>,
  periods: SchemaPath<VoucherValidityPeriod[], SchemaPathRules.Supported, TPathKind>,
): void {
  validate(period.validTo, ({ valueOf }): PeriodOverlapError | undefined => {
    const own = valueOf(period);
    return valueOf(periods).some(
      (other) =>
        other !== own &&
        rangesOverlap(
          { startsOn: own.validFrom, endsOn: own.validTo },
          { startsOn: other.validFrom, endsOn: other.validTo },
        ),
    )
      ? { kind: PERIOD_OVERLAP_KIND }
      : undefined;
  });
}
