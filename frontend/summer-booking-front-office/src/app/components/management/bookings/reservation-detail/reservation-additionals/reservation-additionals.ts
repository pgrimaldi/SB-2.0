import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { PriceListAdditional } from '../../../../../entities/bookings/price-list-additional';
import { ReservationAdditionalInput } from '../../../../../entities/bookings/reservation-additional-input';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { ReservationAdditionalDaysPopup } from '../reservation-additional-days-popup/reservation-additional-days-popup';
import { reservationFormatsOf } from '../reservation-formats';

/** An article of the menu, as chosen in the form or not. */
interface AdditionalRow {
  id: string;
  name: string;
  quantity: number | null;
  dates: readonly string[];
  isChosen: boolean;
  /** The days a voucher needs, when the booking is shorter. */
  missingDays: number | null;
  error: string | null;
}

/**
 * The articles that can be added to a package, each with how many and on which days: 0 is not booked.
 * Under them those out of the price list, which the booking keeps as they are.
 */
@Component({
  selector: 'app-reservation-additionals',
  imports: [Button, FilledNumberField, ReservationAdditionalDaysPopup, TranslatePipe],
  templateUrl: './reservation-additionals.html',
  styleUrl: './reservation-additionals.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationAdditionals {
  readonly title = input.required<string>();
  readonly items = input.required<readonly PriceListAdditional[]>();
  readonly form = input.required<FieldTree<ReservationAdditionalInput[]>>();
  /** The days of the spot. */
  readonly from = input.required<string | null>();
  readonly to = input.required<string | null>();
  readonly unlisted = input<readonly ReservationDetailAdditional[]>([]);
  readonly missingDays = input<ReadonlyMap<string, number>>(new Map());
  /** The articles could not be read. */
  readonly error = input<string | null>(null);
  readonly retryRequest = output<void>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly isDisabled = computed(() => this.form()().disabled());
  /** One chosen that is no longer in the menu stays, with its name. */
  protected readonly rows = computed<readonly AdditionalRow[]>(() => {
    const chosen = this.form()().value();
    const items = this.items();
    const names = this.booking.priceListNames();
    const read = this.booking
      .lines()
      .flatMap(({ additionals, voucherAdditionals }) => [...additionals, ...voucherAdditionals]);
    const others = chosen.flatMap(({ priceListId }) =>
      priceListId === null || items.some(({ id }) => id === priceListId)
        ? []
        : {
            id: priceListId,
            value:
              names.get(priceListId) ??
              read.find((additional) => additional.priceListId === priceListId)?.name ??
              '',
          },
    );
    return [...items, ...others].map(({ id, value }) => {
      const index = chosen.findIndex(({ priceListId }) => priceListId === id);
      const field = this.form()[index];
      return {
        id,
        name: value,
        quantity: index < 0 ? 0 : chosen[index].quantity,
        dates: chosen[index]?.dates ?? [],
        isChosen: index >= 0,
        missingDays: this.missingDays().get(id) ?? null,
        error:
          field &&
          (this.validationText.text(field.quantity) ?? this.validationText.text(field.dates)),
      };
    });
  });
  protected readonly idDaysOpen = signal<string | null>(null);
  protected readonly daysRow = computed(
    () => this.rows().find(({ id }) => id === this.idDaysOpen()) ?? null,
  );

  /** The quantity is written again from nothing: only a 0 takes the article away, with its days. */
  protected changeQuantity({ id, isChosen }: AdditionalRow, quantity: number | null): void {
    if (!isChosen && !quantity) {
      return;
    }
    this.form()().value.update((chosen) =>
      quantity === 0
        ? chosen.filter(({ priceListId }) => priceListId !== id)
        : isChosen
          ? chosen.map((item) => (item.priceListId === id ? { ...item, quantity } : item))
          : [...chosen, { priceListId: id, quantity, dates: [] }],
    );
    this.touch(id);
  }

  protected changeDates(dates: string[]): void {
    const id = this.idDaysOpen();
    this.form()().value.update((chosen) =>
      chosen.map((item) => (item.priceListId === id ? { ...item, dates } : item)),
    );
  }

  protected touch(id: string): void {
    const index = this.form()()
      .value()
      .findIndex(({ priceListId }) => priceListId === id);
    this.form()[index]?.().markAsTouched();
  }

  protected datesText(dates: readonly string[]): string {
    return dates.map((date) => this.formats().day(date)).join(', ');
  }
}
