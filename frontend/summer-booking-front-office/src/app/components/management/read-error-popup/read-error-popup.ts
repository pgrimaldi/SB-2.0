import { HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { TableErrorPopup } from '../../shared/ui/dialogs/table-error-popup/table-error-popup';

/**
 * A read failed: the list of a table, or the read at the opening of an edit popup or panel (the
 * caller closes it and shows this instead of an empty form). Riprova is missing for a 404, where the
 * element is gone, and for a 403, where the user may not read it.
 */
@Component({
  selector: 'app-read-error-popup',
  imports: [TableErrorPopup, TranslatePipe],
  templateUrl: './read-error-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReadErrorPopup {
  readonly problem = model<ApiProblem | null>(null);
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly retry = output<void>();

  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly isRetryUseless = computed(() => {
    const status = this.problem()?.status;
    return status === HttpStatusCode.NotFound || status === HttpStatusCode.Forbidden;
  });
  protected readonly message = this.errorText.message(this.problem);

  protected closed(isOpen: boolean): void {
    if (!isOpen) {
      this.problem.set(null);
    }
  }
}
