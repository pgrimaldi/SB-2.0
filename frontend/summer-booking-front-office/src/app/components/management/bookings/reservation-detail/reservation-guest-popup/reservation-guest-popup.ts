import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormField, MAX_LENGTH, form, metadata } from '@angular/forms/signals';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import {
  PhoneCountry,
  PhonePrefixBehaviour,
} from '../../../../../behaviours/i18n/phone-prefix.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ReservationGuest } from '../../../../../entities/bookings/reservation-guest';
import { GUEST_NAME_MAX_LENGTH } from '../../../../../entities/bookings/save-reservation-request';
import { PhonePrefix } from '../../../../../entities/enums/phone-prefix';
import { PHONE_MAX_LENGTH } from '../../../../../entities/settings/user-management/create-user-request';
import { MAX_EMAIL_LENGTH } from '../../../../../entities/shared/email-address';
import { comparableJson, trimmedText } from '../../../../shared/forms/text-comparison';
import { emailAddress, phoneNumber, requiredText } from '../../../../shared/forms/validators';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledIconSelect } from '../../../../shared/ui/selects/filled-icon-select/filled-icon-select';

/**
 * "Aggiungi ospiti" and, with a guest, "Modifica ospite": only the name is mandatory. It hands the
 * guest over and closes; the page saves it with the booking.
 */
@Component({
  selector: 'app-reservation-guest-popup',
  imports: [Button, FilledIconSelect, FilledTextField, FormField, TranslatePipe],
  templateUrl: './reservation-guest-popup.html',
  styleUrl: './reservation-guest-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationGuestPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  /** The guest to change; `null` for a new one. */
  readonly guest = input<ReservationGuest | null>(null);
  readonly confirmed = output<ReservationGuest>();

  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonSize = ButtonSize;
  protected readonly prefixOptions = this.phonePrefix.options;
  private readonly draft = signal(new ReservationGuest());
  protected readonly guestForm = form(this.draft, (path) => {
    requiredText(path.fullName);
    metadata(path.fullName, MAX_LENGTH, () => GUEST_NAME_MAX_LENGTH);
    phoneNumber(path.phone, PHONE_MAX_LENGTH);
    emailAddress(path.email);
    metadata(path.email, MAX_LENGTH, () => MAX_EMAIL_LENGTH);
  });
  protected readonly fullNameError = this.validationText.message(this.guestForm.fullName);
  protected readonly phoneError = this.validationText.message(this.guestForm.phone);
  protected readonly emailError = this.validationText.message(this.guestForm.email);
  protected readonly phoneCountry = computed(() =>
    this.phonePrefix.countryOf(this.draft().phoneCountryCode),
  );
  private pristine = '';

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.draft.set({ ...new ReservationGuest(), ...this.guest() });
          this.pristine = comparableJson(this.draft());
          this.guestForm().reset();
        });
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && comparableJson(this.draft()) !== this.pristine;
  }

  protected setPhoneCountry(country: PhoneCountry): void {
    this.guestForm.phoneCountryCode().value.set(PhonePrefix[country]);
  }

  protected confirm(): void {
    if (this.guestForm().invalid()) {
      return;
    }
    const { id, fullName, phoneCountryCode, phone, email } = this.draft();
    this.confirmed.emit({
      id,
      fullName: trimmedText(fullName),
      phoneCountryCode: this.phonePrefix.prefixFor(phone, phoneCountryCode),
      phone: trimmedText(phone),
      email: trimmedText(email),
    });
    this.close();
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(64rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__guest__popup__panel',
      disableClose: true,
    };
  }

  private async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}
