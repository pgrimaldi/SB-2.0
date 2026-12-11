import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { MAX_BULK_ITEMS } from '../../../entities/pagination/page';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { AlertPopup } from '../../shared/ui/dialogs/alert-popup/alert-popup';
import { ConfirmPopup } from '../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { PageSpinner } from '../../shared/ui/spinners/page-spinner/page-spinner';

/**
 * Translation group with `cancel`, `confirm`, `one.title`, `one.text` ({{name}}), `many.title` and
 * `many.text` ({{count}}).
 */
@Component({
  selector: 'app-duplicate-items-popup',
  imports: [AlertPopup, ConfirmPopup, PageSpinner, TranslatePipe],
  templateUrl: './duplicate-items-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DuplicateItemsPopup {
  readonly open = model(false);
  readonly idItems = input<readonly string[]>([]);
  readonly itemName = input<string | null>(null);
  readonly translationKey = input.required<string>();
  readonly action = input.required<(idItems: string[]) => Observable<void>>();
  /** [X of both popups, warning of the error popup]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly duplicated = output<readonly string[]>();
  readonly failed = output<ApiProblem>();

  private readonly auth = inject(AuthBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly maxItems = MAX_BULK_ITEMS;
  protected readonly isLoading = signal(false);
  protected readonly isErrorShown = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  protected duplicateItems(): void {
    const idItems = [...this.idItems()];
    if (this.isLoading() || !this.auth.user()?.propertyId || !idItems.length) {
      return;
    }
    this.open.set(false);
    this.isLoading.set(true);
    this.action()(idItems).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.duplicated.emit(idItems);
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        const [fieldError] = problem.errors ?? [];
        this.isLoading.set(false);
        this.error.set(
          fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
        );
        this.isErrorShown.set(true);
        this.failed.emit(problem);
      },
    });
  }
}
