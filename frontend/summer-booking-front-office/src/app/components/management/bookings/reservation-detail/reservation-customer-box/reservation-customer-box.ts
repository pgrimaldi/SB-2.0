import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import {
  PhoneCountry,
  PhonePrefixBehaviour,
} from '../../../../../behaviours/i18n/phone-prefix.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { ReservationGuest } from '../../../../../entities/bookings/reservation-guest';
import { MAX_GUESTS } from '../../../../../entities/bookings/save-reservation-request';
import { PhonePrefix } from '../../../../../entities/enums/phone-prefix';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledIconSelect } from '../../../../shared/ui/selects/filled-icon-select/filled-icon-select';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { ReservationGuestPopup } from '../reservation-guest-popup/reservation-guest-popup';

/**
 * The customer of the booking in the form of the page, with the guests under it; with Utente generico
 * the booking has no customer.
 */
@Component({
  selector: 'app-reservation-customer-box',
  imports: [
    Button,
    Checkbox,
    FilledIconSelect,
    FilledTextField,
    FormField,
    IconButton,
    ReservationGuestPopup,
    SectionTitle,
    Toggle,
    TranslatePipe,
  ],
  templateUrl: './reservation-customer-box.html',
  styleUrl: './reservation-customer-box.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationCustomerBox {
  readonly form = input.required<FieldTree<ReservationDetailDraft>>();

  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly customerIcon = ['/assets/images/Beachmap_Customer.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;

  protected readonly prefixOptions = this.phonePrefix.options;
  protected readonly phoneCountry = computed(() =>
    this.phonePrefix.countryOf(this.form().phoneCountryCode().value()),
  );
  protected readonly guestsShown = computed(() =>
    this.form()
      .guests()
      .value()
      .map((guest) => ({ ...guest, phone: phoneOf(guest) })),
  );
  protected readonly canAddGuest = computed(
    () => !this.form().guests().disabled() && this.guestsShown().length < MAX_GUESTS,
  );
  protected readonly isGuestOpen = signal(false);
  /** The place in the list of the guest open in the popup; `null` for a new one. */
  private readonly guestIndex = signal<number | null>(null);
  protected readonly guestToEdit = computed(() => {
    const index = this.guestIndex();
    return index === null ? null : (this.form().guests().value().at(index) ?? null);
  });

  protected setPhoneCountry(country: PhoneCountry): void {
    const prefix = this.form().phoneCountryCode();
    prefix.value.set(PhonePrefix[country]);
    prefix.markAsDirty();
  }

  protected openGuest(index: number | null): void {
    this.guestIndex.set(index);
    this.isGuestOpen.set(true);
  }

  protected keepGuest(guest: ReservationGuest): void {
    const edited = this.guestIndex();
    this.form()
      .guests()
      .value.update((guests) =>
        edited === null
          ? [...guests, guest]
          : guests.map((current, index) => (index === edited ? guest : current)),
      );
  }

  protected removeGuest(removed: number): void {
    this.form()
      .guests()
      .value.update((guests) => guests.filter((_guest, index) => index !== removed));
  }
}

/** The number with its prefix, which the backend may send with or without the +. */
function phoneOf({ phoneCountryCode, phone }: ReservationGuest): string | null {
  const prefix = phoneCountryCode?.trim().replace(/^\+/, '');
  return phone && prefix ? `+${prefix} ${phone}` : phone;
}
