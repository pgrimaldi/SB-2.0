import {
  ChangeDetectionStrategy,
  Component,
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
import { EMPTY } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { Button, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';

/** "Nessun codice", the first choice: the booking without a discount code. */
const NO_CODE = '';

/**
 * "Applica codice sconto": the discount code of the booking, among the active discounts with a code
 * of Sconti e voucher, starting from the one it has. The page saves it.
 */
@Component({
  selector: 'app-reservation-discount-code-popup',
  imports: [Button, FilledSelect, TranslatePipe],
  templateUrl: './reservation-discount-code-popup.html',
  styleUrl: './reservation-discount-code-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationDiscountCodePopup extends BasePopup {
  readonly discountCode = input<string | null>(null);
  readonly isLoading = input(false);
  readonly error = input<string | null>();
  /** The code to save; `null` with "Nessun codice". */
  readonly applied = output<string | null>();

  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly translateService = inject(TranslateService);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly ButtonSize = ButtonSize;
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
  protected readonly isApplyDisabled = computed(() => this.choice() === null || this.isLoading());

  constructor() {
    super();
    effect(() => this.setClosable(!this.isLoading()));
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.choice.set(this.discountCode());
          this.codes.clear();
          this.codes.load();
        });
      }
    });
  }

  protected apply(): void {
    const choice = this.choice();
    if (this.isApplyDisabled() || choice === null) {
      return;
    }
    this.applied.emit(choice === NO_CODE ? null : choice);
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
