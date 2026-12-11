import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormField, TreeValidationResult, form, readonly, submit } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../../../../behaviours/auth/me.behaviour';
import {
  apiFieldError,
  apiFieldErrors,
} from '../../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { MoveToTrashRequest } from '../../../../../entities/database/move-to-trash-request';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { BulkResult } from '../../../../../entities/shared/bulk-result';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { DatabaseService } from '../../../../../services/api/database/database.service';
import { requiredText } from '../../../../shared/forms/validators';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';

@Component({
  selector: 'app-confirm-delete-booking-popup',
  imports: [ConfirmPopup, FilledTextField, FormField, TranslatePipe],
  templateUrl: './confirm-delete-booking-popup.html',
  styleUrl: './confirm-delete-booking-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDeleteBookingPopup {
  readonly open = model(false);
  readonly idBookings = input<readonly string[]>([]);
  readonly confirmed = output<BulkResult>();
  /**
   * Any error but those of the password: the popup closes, the typed password goes, and the page
   * reads the bookings again (some may already be in the trash).
   */
  readonly failed = output<ApiProblem>();

  private readonly database = inject(DatabaseService);
  private readonly auth = inject(AuthBehaviour);
  private readonly me = inject(MeBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly eyeIcons = [
    '/assets/images/GeneralIcon_EyeClose.svg',
    '/assets/images/GeneralIcon_EyeStart.svg',
  ] as const;
  protected readonly username = this.me.email;
  protected readonly isLoading = signal(false);
  private readonly request = signal(new MoveToTrashRequest());
  protected readonly requestForm = form(this.request, (path) => {
    requiredText(path.password);
    readonly(path, () => this.isLoading());
  });
  protected readonly passwordError = this.validationText.message(this.requestForm.password);

  constructor() {
    // The typed password never stays in memory once the popup is closed.
    effect(() => {
      if (!this.open()) {
        untracked(() => this.reset());
      }
    });
  }

  protected confirm(): void {
    const ids = [...this.idBookings()];
    if (this.isLoading() || !this.auth.user()?.propertyId || !ids.length) {
      return;
    }
    void submit(this.requestForm, async (): Promise<TreeValidationResult> => {
      this.isLoading.set(true);
      try {
        const result = await firstValueFrom(this.database.moveToTrash({ ...this.request(), ids }));
        this.isLoading.set(false);
        this.open.set(false);
        this.confirmed.emit(result);
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (problem.code === ApiErrorCode.BookingPasswordInvalid) {
          return apiFieldError(this.requestForm.password, problem.code);
        }
        const passwordErrors = apiFieldErrors(problem, this.requestForm, ['ids']);
        if (passwordErrors.length) {
          return passwordErrors;
        }
        this.isLoading.set(false);
        this.open.set(false);
        this.failed.emit(problem);
        return undefined;
      } finally {
        this.isLoading.set(false);
      }
    });
  }

  private reset(): void {
    this.request.set(new MoveToTrashRequest());
    this.requestForm().reset();
  }
}
