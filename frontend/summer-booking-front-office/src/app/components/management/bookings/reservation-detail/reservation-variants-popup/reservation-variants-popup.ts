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
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationBarServiceItem } from '../../../../../entities/bookings/reservation-bar-service-item';
import { MAX_SERVICE_QUANTITY } from '../../../../../entities/bookings/save-reservation-request';
import { Button } from '../../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { QuantityStepper } from '../../../../shared/ui/inputs/quantity-stepper/quantity-stepper';
import { reservationFormatsOf } from '../reservation-formats';

/** The service without a variant. */
const NO_VARIANT = null;

/** The variants chosen, `null` for the service without one, each in this quantity. */
export interface ChosenVariants {
  variants: readonly (string | null)[];
  quantity: number;
}

/** "Scegli tra le varianti": more of them together, or none. */
@Component({
  selector: 'app-reservation-variants-popup',
  imports: [Button, Checkbox, QuantityStepper, TranslatePipe],
  templateUrl: './reservation-variants-popup.html',
  styleUrl: './reservation-variants-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationVariantsPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  readonly service = input<ReservationBarServiceItem | null>(null);
  readonly confirmed = output<ChosenVariants>();

  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly NO_VARIANT = NO_VARIANT;
  protected readonly maxQuantity = MAX_SERVICE_QUANTITY;
  protected readonly quantityIcons = [
    '/assets/images/GeneralIcon_RemoveBlue.svg',
    '/assets/images/GeneralIcon_AddBlue.svg',
  ] as const;
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly price = computed(() => this.formats().amount(this.service()?.price ?? null));
  protected readonly variants = computed(() =>
    (this.service()?.variants ?? []).map(({ variantName, price }) => ({
      name: variantName,
      surcharge: price ? this.formats().signedAmount(price) : null,
    })),
  );
  protected readonly chosen = signal<readonly (string | null)[]>([]);
  protected readonly quantity = signal(1);

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.chosen.set([]);
          this.quantity.set(1);
        });
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.open() && (this.chosen().length > 0 || this.quantity() !== 1);
  }

  protected choose(variant: string | null, isChosen: boolean): void {
    this.chosen.update((chosen) => {
      const others = chosen.filter(
        (other) => other !== variant && (other === NO_VARIANT) === (variant === NO_VARIANT),
      );
      return isChosen ? [...others, variant] : others;
    });
  }

  protected confirm(): void {
    if (!this.chosen().length) {
      return;
    }
    this.confirmed.emit({ variants: this.chosen(), quantity: this.quantity() });
    this.close();
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(22rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__variants__popup__panel',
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
