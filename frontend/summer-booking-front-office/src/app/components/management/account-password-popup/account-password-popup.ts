import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import {
  FormField,
  MAX_LENGTH,
  TreeValidationResult,
  form,
  metadata,
  readonly,
  submit,
} from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { MeBehaviour } from '../../../behaviours/auth/me.behaviour';
import { ValidationTextBehaviour } from '../../../behaviours/validation/validation-text.behaviour';
import { CURRENT_PASSWORD_MAX_LENGTH } from '../../../entities/account/change-password-request';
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
  /** Saves with the typed password; the popup closes with the answer, whatever it is. */
  readonly save = input.required<(password: string) => Promise<void>>();

  private readonly me = inject(MeBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly eyeIcons = [
    '/assets/images/GeneralIcon_EyeClose.svg',
    '/assets/images/GeneralIcon_EyeStart.svg',
  ] as const;
  protected readonly username = this.me.email;
  protected readonly isLoading = signal(false);
  private readonly password = signal<string | null>(null);
  protected readonly passwordForm = form(this.password, (path) => {
    requiredText(path);
    metadata(path, MAX_LENGTH, () => CURRENT_PASSWORD_MAX_LENGTH);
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
        await this.save()(this.password() ?? '');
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
