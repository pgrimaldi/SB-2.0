import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EMPTY } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { MAX_VOUCHER_CODE_LENGTH } from '../../../../../entities/settings/vouchers/voucher-add-item-request';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';

/** "Nessun codice", the first choice: the booking without a discount code. */
const NO_CODE = '';

/**
 * "Applica codice sconto": the discount code of the booking, among the active discounts with a code
 * of Sconti e voucher, starting from the one it has, or written by hand, as the voucher given with a
 * cancellation, which is not in the dropdown. Saved at once, on the booking as read.
 */
@Component({
  selector: 'app-reservation-discount-code-popup',
  imports: [Button, FilledSelect, FilledTextField, TranslatePipe],
  templateUrl: './reservation-discount-code-popup.html',
  styleUrl: './reservation-discount-code-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationDiscountCodePopup extends BasePopup {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly translateService = inject(TranslateService);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly ButtonSize = ButtonSize;
  protected readonly isLoading = this.booking.isActing;
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  private readonly discountCode = computed(
    () => this.booking.reservation()?.amounts?.discountCode ?? null,
  );
  protected readonly maxCodeLength = MAX_VOUCHER_CODE_LENGTH;
  protected readonly codes = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.reservations.discountCodeCombobox() : EMPTY),
    this.errorText,
  );
  private readonly noCodeText = toSignal(
    this.translateService.stream('management.bookings.reservation_detail.code_popup.none'),
    { initialValue: '' },
  );
  /** The code of the booking stays a choice also when it is no longer an active one. */
  protected readonly options = computed<readonly SelectOption[]>(() => {
    const codes = this.codes.items().map(({ value }) => value);
    const current = this.discountCode();
    return [
      { value: NO_CODE, label: this.noCodeText() },
      ...(current && !codes.includes(current) ? [current] : []).map((code) => ({
        value: code,
        label: code,
      })),
      ...codes.map((code) => ({ value: code, label: code })),
    ];
  });
  protected readonly choice = signal<string | null>(null);
  protected readonly codeText = signal<string | null>(null);
  /** Takes the place of the choice of the dropdown, which is off and empty in the meantime. */
  protected readonly writtenCode = computed(() => this.codeText()?.trim() || null);
  private readonly code = computed(() => this.writtenCode() ?? this.choice());
  protected readonly isApplyDisabled = computed(() => this.code() === null || this.isLoading());

  constructor() {
    super();
    effect(() => this.setClosable(!this.isLoading()));
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.error.set(null);
          this.choice.set(this.discountCode());
          this.codeText.set(null);
          this.codes.clear();
          this.codes.load();
        });
      }
    });
  }

  protected apply(): void {
    const code = this.code();
    if (this.isApplyDisabled() || code === null) {
      return;
    }
    this.error.set(null);
    this.booking.saveAsRead(
      { discountCode: code === NO_CODE ? null : code },
      () => this.close(),
      (problem) => this.error.set(problem),
    );
  }

  protected override isCloseDisabled(): boolean {
    return this.isLoading();
  }

  override ngOnDestroy(): void {
    this.codes.destroy();
    super.ngOnDestroy();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(28rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__discount__code__popup__panel',
      autoFocus: 'dialog',
    };
  }
}
