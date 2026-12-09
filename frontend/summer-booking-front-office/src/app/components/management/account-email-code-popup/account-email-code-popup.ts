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
import { TranslatePipe } from '@ngx-translate/core';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import { apiFieldError } from '../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../behaviours/validation/validation-text.behaviour';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { trimmedText } from '../../shared/forms/text-comparison';
import { requiredText } from '../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../shared/ui/buttons/button/button';
import { ConfirmPopup } from '../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { FilledTextField } from '../../shared/ui/inputs/filled-text-field/filled-text-field';

/** Digits only, as the backend wants a code (`VerifyOtpRequestValidator`). */
const EMAIL_CODE_PATTERN = /^[0-9]{4,10}$/;
const EMAIL_CODE_MAX_LENGTH = 10;

enum EmailCodeErrorKind {
  Digits = 'account.email_code_digits',
}

/** The code sent to the new email, asked by the Account popup before saving it. */
@Component({
  selector: 'app-account-email-code-popup',
  imports: [Button, ConfirmPopup, FilledTextField, FormField, TranslatePipe],
  templateUrl: './account-email-code-popup.html',
  styleUrl: './account-email-code-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountEmailCodePopup {
  readonly open = model(false);
  /** The new email the code was sent to. */
  readonly email = input.required<string>();
  /** Minutes the code is valid for. */
  readonly minutes = input.required<number>();
  /** Saves with the typed code; answers the error to show under the field, if any. */
  readonly save = input.required<(code: string) => Promise<ApiProblem | null>>();
  /** Has a new code sent; answers the error to show under the field, if any. */
  readonly resend = input.required<() => Promise<ApiProblem | null>>();

  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly isLoading = signal(false);
  protected readonly isResending = signal(false);
  protected readonly isResent = signal(false);
  private readonly resendProblem = signal<ApiProblem | null>(null);
  private readonly code = signal<string | null>(null);
  protected readonly codeForm = form(this.code, (path) => {
    requiredText(path);
    metadata(path, MAX_LENGTH, () => EMAIL_CODE_MAX_LENGTH);
    validate(path, ({ value }) => {
      const code = trimmedText(value());
      return code && !EMAIL_CODE_PATTERN.test(code)
        ? { kind: EmailCodeErrorKind.Digits }
        : undefined;
    });
    readonly(path, () => this.isLoading() || this.isResending());
  });
  private readonly validationError = this.validationText.message(this.codeForm);
  private readonly resendError = this.errorText.message(this.resendProblem);
  protected readonly codeError = computed(() => this.resendError() ?? this.validationError());

  constructor() {
    effect(() => {
      if (!this.open()) {
        untracked(() => this.reset());
      }
    });
    // The error of Rimanda codice is about the code that was there: a new one takes it away.
    effect(() => {
      this.code();
      untracked(() => this.resendProblem.set(null));
    });
  }

  protected confirm(): void {
    if (this.isLoading() || this.isResending()) {
      return;
    }
    this.resendProblem.set(null);
    this.isResent.set(false);
    void submit(this.codeForm, async (): Promise<TreeValidationResult> => {
      this.isLoading.set(true);
      try {
        const problem = await this.save()(trimmedText(this.code()) ?? '');
        return problem ? apiFieldError(this.codeForm, problem.code, problem.args) : undefined;
      } finally {
        this.isLoading.set(false);
      }
    });
  }

  protected async resendClicked(): Promise<void> {
    if (this.isLoading() || this.isResending()) {
      return;
    }
    this.isResending.set(true);
    this.isResent.set(false);
    try {
      const problem = await this.resend()();
      if (problem) {
        this.resendProblem.set(problem);
      } else {
        this.code.set(null);
        this.codeForm().reset();
        this.isResent.set(true);
      }
    } finally {
      this.isResending.set(false);
    }
  }

  private reset(): void {
    this.code.set(null);
    this.codeForm().reset();
    this.resendProblem.set(null);
    this.isResent.set(false);
  }
}
