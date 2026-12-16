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
  disabled,
  form,
  metadata,
  submit,
  validate,
} from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { NavigationEnd, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, filter, firstValueFrom } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { MeBehaviour } from '../../../behaviours/auth/me.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../behaviours/forms/unsaved-changes.behaviour';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import { ManagementFiltersBehaviour } from '../../../behaviours/management/management-filters.behaviour';
import { PhonePrefixBehaviour } from '../../../behaviours/i18n/phone-prefix.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
  clearApiFieldErrors,
} from '../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../behaviours/validation/validation-text.behaviour';
import { AccountSettings } from '../../../entities/account/account-settings';
import { EmailCodeRequired } from '../../../entities/account/email-code-required';
import { Me } from '../../../entities/account/me';
import { SavedMe } from '../../../entities/account/saved-me';
import { UpdateMeRequest } from '../../../entities/account/update-me-request';
import { AuthSession } from '../../../entities/auth/credentials';
import { NotificationSoundScope } from '../../../entities/enums/notification-sound-scope';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { PHONE_MAX_LENGTH } from '../../../entities/settings/user-management/create-user-request';
import { MAX_EMAIL_LENGTH } from '../../../entities/shared/email-address';
import { IdentityService } from '../../../services/api/identity/identity.service';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { onlyFieldsOf } from '../../../services/api/only-fields-of';
import {
  comparableJson,
  sameText,
  sameTextIgnoringCase,
  trimmedText,
} from '../../shared/forms/text-comparison';
import {
  emailAddress,
  phoneNumberWithoutPrefix,
  requiredText,
} from '../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../shared/ui/buttons/button/button';
import { IconButton } from '../../shared/ui/buttons/icon-button/icon-button';
import { Checkbox } from '../../shared/ui/checkboxes/checkbox/checkbox';
import { AlertPopup } from '../../shared/ui/dialogs/alert-popup/alert-popup';
import { BasePopup } from '../../shared/ui/dialogs/base-popup/base-popup';
import { InfoPopup } from '../../shared/ui/dialogs/info-popup/info-popup';
import { MessagePopup } from '../../shared/ui/dialogs/message-popup/message-popup';
import { FilledTextField } from '../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FormRow } from '../../shared/ui/forms/form-row/form-row';
import { FormRowLabel } from '../../shared/ui/forms/form-row/form-row-label';
import { RowOrStack } from '../../shared/layout/row-or-stack/row-or-stack';
import { FilledTextFieldLabelAction } from '../../shared/ui/inputs/filled-text-field/filled-text-field-label-action';
import { Toggle } from '../../shared/ui/toggles/toggle/toggle';
import { AccountEmailCodePopup } from '../account-email-code-popup/account-email-code-popup';
import { AccountPasswordPopup } from '../account-password-popup/account-password-popup';
import { AccountResetPasswordPopup } from '../account-reset-password-popup/account-reset-password-popup';
import { ReadErrorPopup } from '../read-error-popup/read-error-popup';
import { VersionConflictPopup } from '../version-conflict-popup/version-conflict-popup';

/** Answered to the current password: shown in an alert, the Account popup stays open. */
const PASSWORD_ERROR_CODES: readonly string[] = [
  ApiErrorCode.AuthCurrentPasswordIncorrect,
  ApiErrorCode.AuthReauthenticationRequired,
  ApiErrorCode.AuthTooManyAttempts,
];

/** Answered to the code of the new email: shown under its field, the popup of the code stays open. */
const EMAIL_CODE_ERROR_CODES: readonly string[] = [
  ApiErrorCode.AuthOtpInvalid,
  ApiErrorCode.AuthTooManyAttempts,
];

/** The name of the code in `UpdateMeRequest`, as in `errors[]` of the backend. */
export const EMAIL_CODE_FIELD = 'emailCode' satisfies keyof UpdateMeRequest;
const EMAIL_CODE_REQUIRED_FIELD = 'emailCodeRequired' satisfies keyof EmailCodeRequired;

/** The new session of this browser, after a save that closed every session of the account. */
function sessionOf(answer: SavedMe | EmailCodeRequired): AuthSession | null {
  return EMAIL_CODE_REQUIRED_FIELD in answer ? null : (answer.session ?? null);
}

enum AccountErrorKind {
  ContactMethodRequired = 'account.contact_method_required',
  ContactPhoneRequired = 'account.contact_phone_required',
}

/**
 * The account of the signed-in user, from the last icon of the header: its data, license and
 * settings (sounds, map, two-factor authentication, news), from `GET /api/identity/me` read when the
 * session opened. Salva sends all of it with `PUT /api/identity/me`, with the current password when
 * the email or the mobile number changes or the two-factor authentication is turned on or off. A new
 * email is saved, with all the rest, only with the code the backend sends to it. "Reimposta password"
 * changes the password in a popup of its own.
 */
@Component({
  selector: 'app-account-popup',
  imports: [
    AccountEmailCodePopup,
    AccountPasswordPopup,
    AccountResetPasswordPopup,
    AlertPopup,
    Button,
    Checkbox,
    FilledTextField,
    FilledTextFieldLabelAction,
    FormField,
    FormRow,
    FormRowLabel,
    IconButton,
    InfoPopup,
    MessagePopup,
    ReadErrorPopup,
    RowOrStack,
    Toggle,
    TranslatePipe,
    VersionConflictPopup,
  ],
  templateUrl: './account-popup.html',
  styleUrl: './account-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class AccountPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthBehaviour);
  private readonly meBehaviour = inject(MeBehaviour);
  private readonly identity = inject(IdentityService);
  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly filters = inject(ManagementFiltersBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly infoIcon = ['/assets/images/GeneralIcon_Info.svg'] as const;
  /** [X, before the title]. */
  protected readonly infoPopupIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_InfoTitle.svg',
  ] as const;
  protected readonly isDateBarInfoShown = signal(false);
  protected readonly isEmailInfoShown = signal(false);
  protected readonly isPhoneInfoShown = signal(false);
  protected readonly isTwoFactorInfoShown = signal(false);
  /** [X, before the title]. */
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  /**
   * The user as read when the popup was filled: Salva sends it back, with its version, even if the
   * user is read again meanwhile (newer data then gives a conflict, never a silent overwrite).
   */
  private readonly shown = signal<Me | null>(null);
  protected readonly subscription = computed(() => this.shown()?.subscription ?? null);
  private readonly isRead = computed(() => this.shown() !== null);
  protected readonly readError = signal<ApiProblem | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isPasswordAsked = signal(false);
  protected readonly isResetPasswordShown = signal(false);
  protected readonly isEmailCodeAsked = signal(false);
  protected readonly emailCodeMinutes = signal(0);
  protected readonly newEmail = computed(() => trimmedText(this.account().email) ?? '');
  /** The current password, kept only while the popup of the email code is open. */
  private emailCodePassword: string | null = null;
  protected readonly isConflictShown = signal(false);
  protected readonly isSavedShown = signal(false);
  protected readonly isPasswordErrorShown = signal(false);
  private readonly passwordProblem = signal<ApiProblem | null>(null);
  protected readonly passwordErrorMessage = this.errorText.message(this.passwordProblem);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly account = signal(new AccountSettings());
  private opened = new AccountSettings();
  protected readonly accountForm = form(this.account, (path) => {
    requiredText(path.email);
    emailAddress(path.email);
    metadata(path.email, MAX_LENGTH, () => MAX_EMAIL_LENGTH);
    phoneNumberWithoutPrefix(path.phone, PHONE_MAX_LENGTH);
    validate(path.phone, ({ value, valueOf }) =>
      valueOf(path.phoneIsContact) && !trimmedText(value())
        ? { kind: AccountErrorKind.ContactPhoneRequired }
        : undefined,
    );
    validate(path.emailIsContact, ({ value, valueOf }) =>
      value() || valueOf(path.phoneIsContact)
        ? undefined
        : { kind: AccountErrorKind.ContactMethodRequired },
    );
    // Until the sign-in asks the code of the second step, turned on it would keep the user out.
    disabled(path.accountTwoFactorEnabled, () => this.shown()?.accountTwoFactorEnabled !== true);
    disabled(path, () => !this.isRead() || this.isLoading());
  });
  protected readonly emailError = this.validationText.message(this.accountForm.email);
  protected readonly phoneError = this.validationText.message(this.accountForm.phone);
  protected readonly contactMethodsError = this.validationText.message(
    this.accountForm.emailIsContact,
  );
  protected readonly phoneIsContactError = this.validationText.message(
    this.accountForm.phoneIsContact,
  );
  /** Errors of the backend on a switch, under it. */
  protected readonly switchErrors = {
    managementBookingSound: this.validationText.message(this.accountForm.managementBookingSound),
    onlineBookingSound: this.validationText.message(this.accountForm.onlineBookingSound),
    managementServiceBookingSound: this.validationText.message(
      this.accountForm.managementServiceBookingSound,
    ),
    onlineServiceBookingSound: this.validationText.message(
      this.accountForm.onlineServiceBookingSound,
    ),
    dateBarShown: this.validationText.message(this.accountForm.dateBarShown),
    futureOccupationDateHidden: this.validationText.message(
      this.accountForm.futureOccupationDateHidden,
    ),
    accountTwoFactorEnabled: this.validationText.message(this.accountForm.accountTwoFactorEnabled),
    newsSectionEnabled: this.validationText.message(this.accountForm.newsSectionEnabled),
  };
  protected readonly canSave = computed(() => this.isRead() && this.accountForm().valid());
  private readonly navigation: Subscription;

  constructor() {
    super();
    this.unsaved.watch(this);
    // Filled once for each opening, so a new read never takes away the edits. Closed, it keeps
    // nothing: opened again before the user is read, it shows no old edits or errors.
    effect(() => {
      if (!this.open()) {
        untracked(() => this.clear());
        return;
      }
      const me = this.meBehaviour.me();
      untracked(() => {
        if (me && !this.shown()) {
          this.fill(me);
        } else if (me === null) {
          this.readError.set(this.meBehaviour.problem());
          this.close();
        }
      });
    });
    effect(() => {
      if (!this.isEmailCodeAsked()) {
        this.emailCodePassword = null;
      }
    });
    // It lives in the header, which stays: Back and Forward of the browser would leave it open.
    this.navigation = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.pageChanged());
  }

  hasUnsavedChanges(): boolean {
    return this.open() && comparable(this.account()) !== comparable(this.opened);
  }

  protected saveClicked(): void {
    const me = this.shown();
    if (!me || this.isLoading() || !this.canSave()) {
      return;
    }
    if (!this.hasUnsavedChanges()) {
      this.close();
    } else if (this.needsPassword(me)) {
      this.isPasswordAsked.set(true);
    } else {
      void this.save(null);
    }
  }

  /** For the popup of the current password. */
  protected readonly saveWithPassword = async (password: string): Promise<void> => {
    await this.save(password);
  };

  /** For the popup of the email code. */
  protected readonly saveWithEmailCode = (code: string): Promise<ApiProblem | null> =>
    this.save(this.emailCodePassword, code);

  /** For the popup of the email code: the first step again, the backend sends a new code. */
  protected readonly resendEmailCode = (): Promise<ApiProblem | null> =>
    this.save(this.emailCodePassword);

  protected async leave(): Promise<void> {
    if (!this.isLoading() && (await this.unsaved.confirmDiscard(this))) {
      this.close();
    }
  }

  protected async backToMap(): Promise<void> {
    if (!this.isLoading() && (await this.unsaved.confirmDiscard(this))) {
      this.close();
      void this.router.navigateByUrl('/beachmap');
    }
  }

  /** Ok (or the X) of the message of the saved data: the Mappa is read again. */
  protected savedShownChange(isShown: boolean): void {
    this.isSavedShown.set(isShown);
    if (!isShown) {
      this.filters.mapReload.update((reload) => reload + 1);
    }
  }

  protected retryRead(): void {
    this.meBehaviour.reload();
    this.open.set(true);
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(36rem, 95vw)',
      maxWidth: 'none',
      maxHeight: '95vh',
      panelClass: 'account__popup__panel',
      disableClose: true,
      autoFocus: 'input',
    };
  }

  private fill(me: Me): void {
    this.shown.set(me);
    const sounds = new Set(me.notificationSounds);
    this.opened = {
      email: me.email,
      emailIsContact: me.emailIsContact,
      phone: me.phone,
      phoneIsContact: me.phoneIsContact,
      managementBookingSound: sounds.has(NotificationSoundScope.ManagementBooking),
      onlineBookingSound: sounds.has(NotificationSoundScope.OnlineBooking),
      managementServiceBookingSound: sounds.has(NotificationSoundScope.ManagementServiceBooking),
      onlineServiceBookingSound: sounds.has(NotificationSoundScope.OnlineServiceBooking),
      // Missing (backend not updated yet): shown, as the Mappa does.
      dateBarShown: me.dateBarShown !== false,
      futureOccupationDateHidden: me.futureOccupationDateHidden,
      accountTwoFactorEnabled: me.accountTwoFactorEnabled,
      newsSectionEnabled: me.newsSectionEnabled,
    };
    this.account.set({ ...this.opened });
    this.accountForm().reset();
    clearApiFieldErrors(this.accountForm);
    // A reading that already breaks a rule of the contact methods says at once why Salva is off.
    this.accountForm.emailIsContact().markAsTouched();
    this.accountForm.phone().markAsTouched();
    this.error.set(null);
  }

  private clear(): void {
    this.shown.set(null);
    this.opened = new AccountSettings();
    this.account.set(new AccountSettings());
    this.accountForm().reset();
    this.error.set(null);
  }

  /**
   * A new email (case does not count, as for the backend) or mobile number, or the two-factor
   * authentication turned on or off, needs the current password.
   */
  private needsPassword(me: Me): boolean {
    return this.renewsSession(me) || !sameText(this.account().phone, me.phone);
  }

  /** A new email or the two-factor authentication turned on or off closes every session. */
  private renewsSession(me: Me): boolean {
    const account = this.account();
    return (
      !sameTextIgnoringCase(account.email, me.email) ||
      me.accountTwoFactorEnabled !== account.accountTwoFactorEnabled
    );
  }

  /**
   * Answers the error for the field of the email code, when the popup of the code is open and the
   * error is about it; any other answer closes that popup.
   */
  private async save(
    currentPassword: string | null,
    emailCode: string | null = null,
  ): Promise<ApiProblem | null> {
    const me = this.shown();
    if (!me || this.isLoading()) {
      return null;
    }
    const isEmailCodeStep = this.isEmailCodeAsked();
    let emailCodeProblem: ApiProblem | null = null;
    await submit(this.accountForm, async (): Promise<TreeValidationResult> => {
      this.isLoading.set(true);
      this.error.set(null);
      try {
        const request = this.sent(me, currentPassword, emailCode);
        const answer = await firstValueFrom(
          this.renewsSession(me)
            ? this.auth.renewWith(
                () => this.identity.updateMe(request, me.version, true),
                sessionOf,
              )
            : this.identity.updateMe(request, me.version),
        );
        if (answer === null) {
          return undefined;
        }
        if (EMAIL_CODE_REQUIRED_FIELD in answer) {
          // A popup of the code closed while a new one was asked stays closed.
          if (!isEmailCodeStep || this.isEmailCodeAsked()) {
            this.emailCodePassword = currentPassword;
            this.emailCodeMinutes.set(Math.ceil(answer.expiresIn / 60));
            this.isEmailCodeAsked.set(true);
          }
          return undefined;
        }
        this.isLoading.set(false);
        this.isEmailCodeAsked.set(false);
        this.close();
        this.meBehaviour.saved(onlyFieldsOf(Me, answer));
        this.isSavedShown.set(true);
        return undefined;
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (isEmailCodeStep && isAboutEmailCode(problem)) {
          emailCodeProblem = codeErrorOf(problem);
          return undefined;
        }
        this.isEmailCodeAsked.set(false);
        if (PASSWORD_ERROR_CODES.includes(problem.code)) {
          this.passwordProblem.set(problem);
          this.isPasswordErrorShown.set(true);
          return undefined;
        }
        if (problem.code === ApiErrorCode.ResourceVersionConflict) {
          this.isConflictShown.set(true);
          this.isLoading.set(false);
          this.close();
          this.meBehaviour.reload();
          return undefined;
        }
        return this.errorsOf(problem);
      } finally {
        this.isLoading.set(false);
      }
    });
    return emailCodeProblem;
  }

  /** What was read, with the changes of the user; the prefix goes only with a number. */
  private sent(me: Me, currentPassword: string | null, emailCode: string | null): UpdateMeRequest {
    const account = this.account();
    const phone = trimmedText(account.phone);
    const sounds: [NotificationSoundScope, boolean][] = [
      [NotificationSoundScope.ManagementBooking, account.managementBookingSound],
      [NotificationSoundScope.OnlineBooking, account.onlineBookingSound],
      [NotificationSoundScope.ManagementServiceBooking, account.managementServiceBookingSound],
      [NotificationSoundScope.OnlineServiceBooking, account.onlineServiceBookingSound],
    ];
    return {
      email: trimmedText(account.email),
      firstName: me.firstName,
      lastName: me.lastName,
      phoneCountryCode: this.phonePrefix.prefixFor(phone, me.phoneCountryCode),
      phone,
      emailIsContact: account.emailIsContact,
      phoneIsContact: account.phoneIsContact,
      notificationSounds: sounds.filter(([, isOn]) => isOn).map(([scope]) => scope),
      dateBarShown: account.dateBarShown,
      futureOccupationDateHidden: account.futureOccupationDateHidden,
      accountTwoFactorEnabled: account.accountTwoFactorEnabled,
      newsSectionEnabled: account.newsSectionEnabled,
      currentPassword,
      emailCode,
    };
  }

  /** Codes that come without `errors[]` but are about one field go under it. */
  private errorsOf(problem: ApiProblem): TreeValidationResult {
    if (problem.code === ApiErrorCode.AccountEmailTaken) {
      return apiFieldError(this.accountForm.email, problem.code, problem.args);
    }
    return apiFieldErrorsOrGeneral(problem, this.accountForm, (general) => this.error.set(general));
  }

  private pageChanged(): void {
    for (const isShown of [
      this.isDateBarInfoShown,
      this.isEmailInfoShown,
      this.isPhoneInfoShown,
      this.isTwoFactorInfoShown,
      this.isPasswordAsked,
      this.isResetPasswordShown,
      this.isEmailCodeAsked,
      this.isPasswordErrorShown,
      this.isConflictShown,
      this.isSavedShown,
    ]) {
      isShown.set(false);
    }
    this.readError.set(null);
    this.open.set(false);
  }

  override ngOnDestroy(): void {
    this.navigation.unsubscribe();
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}

/** Wrong or expired code, too many tries, or errors (e.g. a 400) on the code only. */
function isAboutEmailCode(problem: ApiProblem): boolean {
  const errors = problem.errors ?? [];
  return (
    EMAIL_CODE_ERROR_CODES.includes(problem.code) ||
    (errors.length > 0 && errors.every(({ field }) => field === EMAIL_CODE_FIELD))
  );
}

/** The error to show under the code: the one on its field, when there is one. */
function codeErrorOf(problem: ApiProblem): ApiProblem {
  const error = problem.errors?.find(({ field }) => field === EMAIL_CODE_FIELD);
  return error ? { ...problem, code: error.code, args: error.args } : problem;
}

/** The email counts without case, as for the backend. */
function comparable(account: AccountSettings): string {
  return comparableJson({ ...account, email: trimmedText(account.email)?.toLowerCase() ?? null });
}
