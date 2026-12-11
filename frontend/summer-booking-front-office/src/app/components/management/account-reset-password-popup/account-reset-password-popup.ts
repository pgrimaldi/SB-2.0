import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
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
  validate,
} from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../../behaviours/auth/me.behaviour';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../behaviours/forms/unsaved-changes.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
} from '../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../behaviours/validation/validation-text.behaviour';
import { CURRENT_PASSWORD_MAX_LENGTH } from '../../../entities/account/change-password-request';
import { PasswordChange } from '../../../entities/account/password-change';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../entities/errors/api-problem';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../../entities/settings/user-management/create-user-request';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { IdentityService } from '../../../services/api/identity/identity.service';
import { comparableJson } from '../../shared/forms/text-comparison';
import { passwordRules, requiredText } from '../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../shared/ui/buttons/button/button';
import { IconButton } from '../../shared/ui/buttons/icon-button/icon-button';
import { BasePopup } from '../../shared/ui/dialogs/base-popup/base-popup';
import { InfoPopup } from '../../shared/ui/dialogs/info-popup/info-popup';
import { MessagePopup } from '../../shared/ui/dialogs/message-popup/message-popup';
import { FilledTextField } from '../../shared/ui/inputs/filled-text-field/filled-text-field';
import { RowOrStack } from '../../shared/layout/row-or-stack/row-or-stack';
import { FilledTextFieldLabelAction } from '../../shared/ui/inputs/filled-text-field/filled-text-field-label-action';

/** Answered to the current password: shown under its field, the popup stays open. */
const CURRENT_PASSWORD_ERROR_CODES: readonly string[] = [
  ApiErrorCode.AuthCurrentPasswordIncorrect,
  ApiErrorCode.AuthTooManyAttempts,
];

enum ResetPasswordErrorKind {
  Mismatch = 'account.password_mismatch',
}

/**
 * "Reimposta password" of the Account popup: the current password and the new one, typed twice, with
 * `POST /api/identity/me/password`, which closes every session of the account and opens a new one
 * here. The passwords are compared and sent as typed, never trimmed.
 */
@Component({
  selector: 'app-account-reset-password-popup',
  imports: [
    Button,
    FilledTextField,
    FilledTextFieldLabelAction,
    FormField,
    IconButton,
    InfoPopup,
    MessagePopup,
    RowOrStack,
    TranslatePipe,
  ],
  templateUrl: './account-reset-password-popup.html',
  styleUrl: './account-reset-password-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class AccountResetPasswordPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly auth = inject(AuthBehaviour);
  private readonly me = inject(MeBehaviour);
  private readonly identity = inject(IdentityService);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly eyeIcons = [
    '/assets/images/GeneralIcon_EyeClose.svg',
    '/assets/images/GeneralIcon_EyeStart.svg',
  ] as const;
  protected readonly infoIcon = ['/assets/images/GeneralIcon_Info.svg'] as const;
  /** [X, before the title]. */
  protected readonly infoPopupIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_InfoTitle.svg',
  ] as const;
  protected readonly username = this.me.email;
  protected readonly isRulesInfoShown = signal(false);
  protected readonly isChangedShown = signal(false);
  protected readonly isLoading = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  private readonly passwords = signal(new PasswordChange());
  protected readonly passwordForm = form(this.passwords, (path) => {
    requiredText(path.currentPassword);
    metadata(path.currentPassword, MAX_LENGTH, () => CURRENT_PASSWORD_MAX_LENGTH);
    requiredText(path.newPassword);
    passwordRules(path.newPassword, PASSWORD_MIN_LENGTH);
    metadata(path.newPassword, MAX_LENGTH, () => PASSWORD_MAX_LENGTH);
    requiredText(path.repeatedPassword);
    validate(path.repeatedPassword, ({ value, valueOf }) =>
      !value() || value() === valueOf(path.newPassword)
        ? undefined
        : { kind: ResetPasswordErrorKind.Mismatch },
    );
    readonly(path, () => this.isLoading());
  });
  protected readonly currentPasswordError = this.validationText.message(
    this.passwordForm.currentPassword,
  );
  protected readonly newPasswordError = this.validationText.message(this.passwordForm.newPassword);
  protected readonly repeatedPasswordError = this.validationText.message(
    this.passwordForm.repeatedPassword,
  );
  protected readonly canSave = computed(() => this.passwordForm().valid());

  constructor() {
    super();
    this.unsaved.watch(this);
    // The typed passwords never stay in memory once the popup is closed.
    effect(() => {
      this.open();
      untracked(() => this.reset());
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && comparableJson(this.passwords()) !== comparableJson(new PasswordChange());
  }

  protected save(): void {
    if (this.isLoading() || !this.canSave()) {
      return;
    }
    void submit(this.passwordForm, async (): Promise<TreeValidationResult> => {
      this.isLoading.set(true);
      this.error.set(null);
      try {
        const passwords = this.passwords();
        const isRenewed = await firstValueFrom(
          this.auth.renew(() => this.identity.changePassword(passwords)),
        );
        this.isLoading.set(false);
        this.close();
        this.isChangedShown.set(isRenewed);
        return undefined;
      } catch (error: unknown) {
        return this.errorsOf(toApiProblem(error));
      } finally {
        this.isLoading.set(false);
      }
    });
  }

  protected async leave(): Promise<void> {
    if (!this.isLoading() && (await this.unsaved.confirmDiscard(this))) {
      this.close();
    }
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 95vw)',
      maxWidth: 'none',
      maxHeight: '95vh',
      panelClass: 'account__reset__password__popup__panel',
      disableClose: true,
      autoFocus: 'input',
    };
  }

  private reset(): void {
    this.passwords.set(new PasswordChange());
    this.passwordForm().reset();
    this.error.set(null);
  }

  private errorsOf(problem: ApiProblem): TreeValidationResult {
    if (CURRENT_PASSWORD_ERROR_CODES.includes(problem.code)) {
      return apiFieldError(this.passwordForm.currentPassword, problem.code, problem.args);
    }
    return apiFieldErrorsOrGeneral(problem, this.passwordForm, (general) =>
      this.error.set(general),
    );
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
