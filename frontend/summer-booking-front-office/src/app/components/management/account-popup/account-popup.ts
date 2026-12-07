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
} from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { MeBehaviour } from '../../../behaviours/auth/me.behaviour';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../behaviours/forms/unsaved-changes.behaviour';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import { PhonePrefixBehaviour } from '../../../behaviours/i18n/phone-prefix.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
} from '../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../behaviours/validation/validation-text.behaviour';
import { AccountSettings, USERNAME_MAX_LENGTH } from '../../../entities/account/account-settings';
import { Me } from '../../../entities/account/me';
import { UpdateMeRequest } from '../../../entities/account/update-me-request';
import { NotificationSoundScope } from '../../../entities/enums/notification-sound-scope';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { PHONE_MAX_LENGTH } from '../../../entities/settings/user-management/create-user-request';
import { MAX_EMAIL_LENGTH } from '../../../entities/shared/email-address';
import { IdentityService } from '../../../services/api/identity/identity.service';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { comparableJson, sameText, trimmedText } from '../../shared/forms/text-comparison';
import {
  emailAddress,
  phoneNumberWithoutPrefix,
  requiredText,
} from '../../shared/forms/validators';
import { Button, ButtonAppearance, ButtonSize } from '../../shared/ui/buttons/button/button';
import { IconButton } from '../../shared/ui/buttons/icon-button/icon-button';
import { Checkbox } from '../../shared/ui/checkboxes/checkbox/checkbox';
import { BasePopup } from '../../shared/ui/dialogs/base-popup/base-popup';
import { InfoPopup } from '../../shared/ui/dialogs/info-popup/info-popup';
import { FilledTextField } from '../../shared/ui/inputs/filled-text-field/filled-text-field';
import { Toggle } from '../../shared/ui/toggles/toggle/toggle';
import { AccountPasswordPopup } from '../account-password-popup/account-password-popup';
import { ReadErrorPopup } from '../read-error-popup/read-error-popup';
import { VersionConflictPopup } from '../version-conflict-popup/version-conflict-popup';

/** Answered to the current password: shown under it, in its popup. */
const PASSWORD_ERROR_CODES: readonly string[] = [
  ApiErrorCode.AuthCurrentPasswordIncorrect,
  ApiErrorCode.AuthReauthenticationRequired,
];

/**
 * The account of the signed-in user, from the last icon of the header: its data, license and
 * settings (sounds, map, two-factor authentication, news), from `GET /api/identity/me` read when the
 * session opened. Salva sends all of it with `PUT /api/identity/me`, with the current password when
 * the email changes or the two-factor authentication is turned off.
 */
@Component({
  selector: 'app-account-popup',
  imports: [
    AccountPasswordPopup,
    Button,
    Checkbox,
    FilledTextField,
    FormField,
    IconButton,
    InfoPopup,
    ReadErrorPopup,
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
  private readonly meBehaviour = inject(MeBehaviour);
  private readonly identity = inject(IdentityService);
  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly infoIcon = ['/assets/images/GeneralIcon_Info.svg'] as const;
  /** [X, before the title]. */
  protected readonly infoPopupIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_InfoTitle.svg',
  ] as const;
  protected readonly isDateBarInfoShown = signal(false);
  protected readonly subscription = computed(() => this.meBehaviour.me()?.subscription ?? null);
  private readonly isRead = computed(() => !!this.meBehaviour.me());
  protected readonly readError = signal<ApiProblem | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isPasswordAsked = signal(false);
  protected readonly isConflictShown = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  protected readonly account = signal(new AccountSettings());
  private opened = new AccountSettings();
  protected readonly accountForm = form(this.account, (path) => {
    metadata(path.username, MAX_LENGTH, () => USERNAME_MAX_LENGTH);
    requiredText(path.email);
    emailAddress(path.email);
    metadata(path.email, MAX_LENGTH, () => MAX_EMAIL_LENGTH);
    phoneNumberWithoutPrefix(path.phone, PHONE_MAX_LENGTH);
    disabled(path, () => !this.isRead() || this.isLoading());
  });
  protected readonly usernameError = this.validationText.message(this.accountForm.username);
  protected readonly emailError = this.validationText.message(this.accountForm.email);
  protected readonly phoneError = this.validationText.message(this.accountForm.phone);
  protected readonly canSave = computed(() => this.isRead() && this.accountForm().valid());

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (!this.open()) {
        return;
      }
      const me = this.meBehaviour.me();
      untracked(() => {
        if (me) {
          this.fill(me);
        } else if (me === null) {
          this.readError.set(this.meBehaviour.problem());
          this.close();
        }
      });
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && comparableJson(this.account()) !== comparableJson(this.opened);
  }

  protected saveClicked(): void {
    const me = this.meBehaviour.me();
    if (!me || this.isLoading() || !this.canSave()) {
      return;
    }
    if (this.needsPassword(me)) {
      this.isPasswordAsked.set(true);
    } else {
      void this.save(null);
    }
  }

  /** For the popup of the current password. */
  protected readonly saveWithPassword = (password: string): Promise<ApiProblem | null> =>
    this.save(password);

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
    const sounds = new Set(me.notificationSounds);
    this.opened = {
      username: me.username,
      email: me.email,
      emailIsContact: me.emailIsContact,
      phone: me.phone,
      phoneIsContact: me.phoneIsContact,
      managementBookingSound: sounds.has(NotificationSoundScope.ManagementBooking),
      onlineBookingSound: sounds.has(NotificationSoundScope.OnlineBooking),
      managementServiceBookingSound: sounds.has(NotificationSoundScope.ManagementServiceBooking),
      onlineServiceBookingSound: sounds.has(NotificationSoundScope.OnlineServiceBooking),
      dateBarShown: me.dateBarShown,
      futureOccupationDateHidden: me.futureOccupationDateHidden,
      accountTwoFactorEnabled: me.accountTwoFactorEnabled,
      newsSectionEnabled: me.newsSectionEnabled,
    };
    this.account.set({ ...this.opened });
    this.accountForm().reset();
    this.error.set(null);
  }

  /** A new email, or the two-factor authentication turned off, needs the current password. */
  private needsPassword(me: Me): boolean {
    const account = this.account();
    return (
      !sameText(account.email, me.email) ||
      (me.accountTwoFactorEnabled && !account.accountTwoFactorEnabled)
    );
  }

  /** Answers the error of the current password, for its popup; null otherwise. */
  private async save(currentPassword: string | null): Promise<ApiProblem | null> {
    const me = this.meBehaviour.me();
    if (!me || this.isLoading()) {
      return null;
    }
    let passwordProblem: ApiProblem | null = null;
    await submit(this.accountForm, async (): Promise<TreeValidationResult> => {
      this.isLoading.set(true);
      this.error.set(null);
      try {
        const saved = await firstValueFrom(
          this.identity.updateMe(this.sent(me, currentPassword), me.version),
        );
        this.isLoading.set(false);
        this.close();
        this.meBehaviour.saved(saved);
        return undefined;
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (PASSWORD_ERROR_CODES.includes(problem.code)) {
          passwordProblem = problem;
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
    return passwordProblem;
  }

  /** What was read, with the changes of the user; the prefix goes only with a number. */
  private sent(me: Me, currentPassword: string | null): UpdateMeRequest {
    const account = this.account();
    const phone = trimmedText(account.phone);
    const sounds: [NotificationSoundScope, boolean][] = [
      [NotificationSoundScope.ManagementBooking, account.managementBookingSound],
      [NotificationSoundScope.OnlineBooking, account.onlineBookingSound],
      [NotificationSoundScope.ManagementServiceBooking, account.managementServiceBookingSound],
      [NotificationSoundScope.OnlineServiceBooking, account.onlineServiceBookingSound],
    ];
    return {
      username: trimmedText(account.username),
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
    };
  }

  /** Codes that come without `errors[]` but are about one field go under it. */
  private errorsOf(problem: ApiProblem): TreeValidationResult {
    if (problem.code === ApiErrorCode.AccountEmailTaken) {
      return apiFieldError(this.accountForm.email, problem.code, problem.args);
    }
    if (problem.code === ApiErrorCode.AccountUsernameTaken) {
      return apiFieldError(this.accountForm.username, problem.code, problem.args);
    }
    return apiFieldErrorsOrGeneral(problem, this.accountForm, (general) => this.error.set(general));
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
