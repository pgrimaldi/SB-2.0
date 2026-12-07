import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { FormField, TreeValidationResult, form, readonly, submit } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { apiFieldError } from '../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../behaviours/validation/validation-text.behaviour';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { requiredText } from '../../shared/forms/validators';
import { ConfirmPopup } from '../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FilledTextField } from '../../shared/ui/inputs/filled-text-field/filled-text-field';

/** The current password, asked by the Account popup before a save that needs it. */
@Component({
  selector: 'app-account-password-popup',
  imports: [ConfirmPopup, FilledTextField, FormField, TranslatePipe],
  templateUrl: './account-password-popup.html',
  styleUrl: './account-password-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPasswordPopup {
  readonly open = model(false);
  /** Saves with the typed password: answers its error, or null and the popup closes. */
  readonly save = input.required<(password: string) => Promise<ApiProblem | null>>();

  private readonly auth = inject(AuthBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly eyeIcons = [
    '/assets/images/GeneralIcon_EyeClose.svg',
    '/assets/images/GeneralIcon_EyeStart.svg',
  ] as const;
  protected readonly username = computed(() => this.auth.user()?.email ?? '');
  protected readonly isLoading = signal(false);
  private readonly password = signal<string | null>(null);
  protected readonly passwordForm = form(this.password, (path) => {
    requiredText(path);
    readonly(path, () => this.isLoading());
  });
  protected readonly passwordError = this.validationText.message(this.passwordForm);

  constructor() {
    // The typed password never stays in memory once the popup is closed.
    effect(() => {
      if (!this.open()) {
        untracked(() => this.reset());
      }
    });
  }

  protected confirm(): void {
    if (this.isLoading()) {
      return;
    }
    void submit(this.passwordForm, async (): Promise<TreeValidationResult> => {
      this.isLoading.set(true);
      try {
        const problem = await this.save()(this.password() ?? '');
        if (problem) {
          return apiFieldError(this.passwordForm, problem.code, problem.args);
        }
        this.isLoading.set(false);
        this.open.set(false);
        return undefined;
      } finally {
        this.isLoading.set(false);
      }
    });
  }

  private reset(): void {
    this.password.set(null);
    this.passwordForm().reset();
  }
}
