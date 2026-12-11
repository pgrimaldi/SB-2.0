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
import { ApiProblem, ApiProblemArgs } from '../../../entities/errors/api-problem';
import { MAX_BULK_ITEMS } from '../../../entities/pagination/page';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { AlertPopup } from '../../shared/ui/dialogs/alert-popup/alert-popup';
import { ConfirmPopup } from '../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { PageSpinner } from '../../shared/ui/spinners/page-spinner/page-spinner';

/**
 * Translation group with `cancel`, `confirm`, `one.title`, `one.text` ({{name}}), `many.title` and
 * `many.text` ({{count}}); with `forceCode` also `forced.title`, `forced.cancel`, `forced.confirm`,
 * `forced.one` and `forced.many`, filled with the `args` of the error.
 */
@Component({
  selector: 'app-delete-items-popup',
  imports: [AlertPopup, ConfirmPopup, PageSpinner, TranslatePipe],
  templateUrl: './delete-items-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteItemsPopup<T = string> {
  readonly open = model(false);
  readonly idItems = input<readonly T[]>([]);
  readonly itemName = input<string | null>(null);
  readonly translationKey = input.required<string>();
  readonly action = input.required<(idItems: T[], force: boolean) => Observable<void>>();
  /** An error the user may override: the popup asks again and repeats the call with `force`. */
  readonly forceCode = input<string | null>(null);
  /** [X of both popups, warning of the error popup]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly deleted = output<readonly T[]>();
  readonly failed = output<ApiProblem>();

  private readonly auth = inject(AuthBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly maxItems = MAX_BULK_ITEMS;
  protected readonly isLoading = signal(false);
  protected readonly isErrorShown = signal(false);
  protected readonly isForceAsked = signal(false);
  protected readonly forcedArgs = signal<ApiProblemArgs>({});
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);

  protected deleteItems(force = false): void {
    const idItems = [...this.idItems()];
    if (this.isLoading() || !this.auth.user()?.propertyId || !idItems.length) {
      return;
    }
    this.open.set(false);
    this.isForceAsked.set(false);
    this.isLoading.set(true);
    this.action()(idItems, force).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.deleted.emit(idItems);
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        const [fieldError] = problem.errors ?? [];
        this.isLoading.set(false);
        if (!force && problem.code === this.forceCode()) {
          this.forcedArgs.set(problem.args ?? {});
          this.isForceAsked.set(true);
          return;
        }
        this.error.set(
          fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
        );
        this.isErrorShown.set(true);
        this.failed.emit(problem);
      },
    });
  }
}
