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
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EMPTY, Observable } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import {
  FilterOptionTexts,
  filterOptionsOf,
} from '../../../../behaviours/database/existing-booking-filter-options';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../behaviours/forms/unsaved-changes.behaviour';
import { ReservationFilters } from '../../../../entities/bookings/reservation-filters';
import { BookingPaymentFilter } from '../../../../entities/enums/booking-payment-filter';
import { ExpiringFilter } from '../../../../entities/enums/expiring-filter';
import { OnlineFilter } from '../../../../entities/enums/online-filter';
import { ReservationKind } from '../../../../entities/enums/reservation-kind';
import { AgreementBookingFilter } from '../../../../entities/database/existing-booking-filters';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledMultiSelect } from '../../../shared/ui/selects/filled-multi-select/filled-multi-select';
import { SelectOption } from '../../../shared/ui/selects/select/select';
import { comparableJson } from '../../../shared/forms/text-comparison';

@Component({
  selector: 'app-reservation-filters-popup',
  imports: [Button, FilledMultiSelect, TranslatePipe],
  templateUrl: './reservation-filters-popup.html',
  styleUrl: './reservation-filters-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationFiltersPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  readonly filters = input(new ReservationFilters());
  readonly applied = output<ReservationFilters>();

  private readonly translateService = inject(TranslateService);
  private readonly reservations = inject(ReservationsService);
  private readonly auth = inject(AuthBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  private readonly paymentStatusTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.payment_status',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly paymentStatusOptions = computed(() =>
    filterOptionsOf(Object.values(BookingPaymentFilter), this.paymentStatusTexts()),
  );
  protected readonly paymentStatusChoice = signal<readonly BookingPaymentFilter[]>([]);
  private readonly yesNoTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.filters.yes_no',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly yesNoOptions = computed(() =>
    filterOptionsOf(Object.values(AgreementBookingFilter), this.yesNoTexts()),
  );
  private readonly expiringTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.filters.expiring.options',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly expiringOptions = computed(() =>
    filterOptionsOf(Object.values(ExpiringFilter), this.expiringTexts()),
  );
  protected readonly expiringChoice = signal<readonly ExpiringFilter[]>([]);
  private readonly onlineTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.filters.online.options',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly onlineOptions = computed(() =>
    filterOptionsOf(Object.values(OnlineFilter), this.onlineTexts()),
  );
  protected readonly onlineChoice = signal<readonly OnlineFilter[]>([]);
  protected readonly seasonalChoice = signal<readonly AgreementBookingFilter[]>([]);
  protected readonly voucherChoice = signal<readonly AgreementBookingFilter[]>([]);
  private readonly bookingTypologyTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservations.filters.booking_typology.options',
    ) as Observable<FilterOptionTexts>,
  );
  protected readonly bookingTypologyOptions = computed(() =>
    filterOptionsOf(Object.values(ReservationKind), this.bookingTypologyTexts()),
  );
  protected readonly bookingTypologyChoice = signal<readonly ReservationKind[]>([]);
  protected readonly agreementPartners = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.reservations.agreementPartnerCombobox() : EMPTY),
    this.errorText,
  );
  protected readonly agreementPartnerOptions = computed<readonly SelectOption[]>(() =>
    this.agreementPartners.items().map((partner) => ({ value: partner.id, label: partner.value })),
  );
  protected readonly agreementPartnerChoice = signal<readonly string[]>([]);
  protected readonly groups = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.reservations.groupCombobox() : EMPTY),
    this.errorText,
  );
  protected readonly groupOptions = computed<readonly SelectOption[]>(() =>
    this.groups.items().map((group) => ({ value: group.id, label: group.value })),
  );
  protected readonly groupChoice = signal<readonly string[]>([]);
  private pristineChoices = '';

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.reset();
          this.agreementPartners.clear();
          this.agreementPartners.load();
          this.groups.clear();
          this.groups.load();
        });
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && this.choices() !== this.pristineChoices;
  }

  /** One tick at most: a new tick replaces the previous one, removing it leaves no choice. */
  protected singleTick<K extends string>(
    previous: readonly K[],
    ticked: readonly K[],
  ): readonly K[] {
    const added = ticked.filter((value) => !previous.includes(value));
    return added.length > 0 ? added.slice(-1) : ticked;
  }

  /** Only changed filters go to the page, so the table is read again only when they change. */
  protected apply(): void {
    if (this.choices() !== this.pristineChoices) {
      this.applied.emit(this.chosenFilters());
    }
    this.close();
  }

  protected async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(32rem, 90vw)',
      maxWidth: 'none',
      position: { top: '6.875rem' },
      panelClass: 'reservation__filters__popup__panel',
      disableClose: true,
      autoFocus: false,
    };
  }

  private reset(): void {
    const filters = this.filters();
    this.paymentStatusChoice.set(filters.paymentStatuses);
    this.seasonalChoice.set(filters.seasonalBookings);
    this.agreementPartnerChoice.set(filters.idAffiliatedHotels);
    this.groupChoice.set(filters.idGroups);
    this.expiringChoice.set(filters.expiringPeriods);
    this.onlineChoice.set(filters.onlineChannels);
    this.voucherChoice.set(filters.voucherBookings);
    this.bookingTypologyChoice.set(filters.reservationKinds);
    this.pristineChoices = this.choices();
  }

  private chosenFilters(): ReservationFilters {
    return {
      paymentStatuses: [...this.paymentStatusChoice()],
      seasonalBookings: [...this.seasonalChoice()],
      idAffiliatedHotels: [...this.agreementPartnerChoice()],
      idGroups: [...this.groupChoice()],
      expiringPeriods: [...this.expiringChoice()],
      onlineChannels: [...this.onlineChoice()],
      voucherBookings: [...this.voucherChoice()],
      reservationKinds: [...this.bookingTypologyChoice()],
    };
  }

  private choices(): string {
    return comparableJson(this.chosenFilters());
  }

  override ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.agreementPartners.destroy();
    this.groups.destroy();
    super.ngOnDestroy();
  }
}
