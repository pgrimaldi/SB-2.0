import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { TableErrorPopup } from '../../shared/ui/dialogs/table-error-popup/table-error-popup';

/**
 * A save answered 409 `resource.version_conflict`, or another 409 handled the same way: someone
 * changed the data after the read. The caller reads the data again and shows this.
 */
@Component({
  selector: 'app-version-conflict-popup',
  imports: [TableErrorPopup, TranslatePipe],
  templateUrl: './version-conflict-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VersionConflictPopup {
  readonly open = model(false);
  /** The code of the 409: its text shows. */
  readonly code = input<ApiErrorCode>(ApiErrorCode.ResourceVersionConflict);
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();
}
