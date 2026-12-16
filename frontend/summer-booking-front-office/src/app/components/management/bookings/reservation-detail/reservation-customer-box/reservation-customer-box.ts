import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import {
  PhoneCountry,
  PhonePrefixBehaviour,
} from '../../../../../behaviours/i18n/phone-prefix.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ReservationDetailDraft } from '../../../../../entities/bookings/reservation-detail-draft';
import { PhonePrefix } from '../../../../../entities/enums/phone-prefix';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledIconSelect } from '../../../../shared/ui/selects/filled-icon-select/filled-icon-select';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';

/** The customer of the booking in the form of the page; with Utente generico the booking has none. */
@Component({
  selector: 'app-reservation-customer-box',
  imports: [
    Button,
    Checkbox,
    FilledIconSelect,
    FilledTextField,
    FormField,
    IconButton,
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
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;

  protected readonly prefixOptions = this.phonePrefix.options;
  protected readonly phoneCountry = computed(() =>
    this.phonePrefix.countryOf(this.form().phoneCountryCode().value()),
  );

  protected setPhoneCountry(country: PhoneCountry): void {
    const prefix = this.form().phoneCountryCode();
    prefix.value.set(PhonePrefix[country]);
    prefix.markAsDirty();
  }
}
