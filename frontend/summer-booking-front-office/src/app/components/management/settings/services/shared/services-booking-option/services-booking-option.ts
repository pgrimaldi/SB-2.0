import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ValidationTextBehaviour } from '../../../../../../behaviours/validation/validation-text.behaviour';
import {
  BOOKING_TIME_INTERVAL_MINUTES,
  BookingTimeInterval,
} from '../../../../../../entities/enums/booking-time-interval';
import { ServiceBookingOption } from '../../../../../../entities/settings/services/service-booking-option';
import { Button, ButtonSize } from '../../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../../shared/ui/buttons/icon-button/icon-button';
import { InfoPopup } from '../../../../../shared/ui/dialogs/info-popup/info-popup';
import { FormRow } from '../../../../../shared/ui/forms/form-row/form-row';
import { FormRowLabel } from '../../../../../shared/ui/forms/form-row/form-row-label';
import { FilledDateField } from '../../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledNumberField } from '../../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledTimeField } from '../../../../../shared/ui/inputs/filled-time-field/filled-time-field';
import { FilledSelect } from '../../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../../shared/ui/selects/select/select';
import { SectionTitle } from '../../../../../shared/ui/titles/section-title/section-title';

interface TimeIntervalTexts {
  none: string;
  fifteen_minutes: string;
  thirty_minutes: string;
  forty_five_minutes: string;
  one_hour: string;
  two_hours: string;
}

const TIME_INTERVAL_KEYS: Readonly<Record<BookingTimeInterval, keyof TimeIntervalTexts>> = {
  [BookingTimeInterval.FifteenMinutes]: 'fifteen_minutes',
  [BookingTimeInterval.ThirtyMinutes]: 'thirty_minutes',
  [BookingTimeInterval.FortyFiveMinutes]: 'forty_five_minutes',
  [BookingTimeInterval.OneHour]: 'one_hour',
  [BookingTimeInterval.TwoHours]: 'two_hours',
};

@Component({
  selector: 'app-services-booking-option',
  imports: [
    Button,
    FilledDateField,
    FilledNumberField,
    FilledSelect,
    FilledTimeField,
    FormField,
    FormRow,
    FormRowLabel,
    IconButton,
    InfoPopup,
    SectionTitle,
    TranslatePipe,
  ],
  templateUrl: './services-booking-option.html',
  styleUrl: './services-booking-option.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicesBookingOption {
  /** The booking options of the form of the panel, which validates and saves them. */
  readonly form = input.required<FieldTree<ServiceBookingOption[]>>();
  /** Only to look at: adding and removing an option are off. */
  readonly isReadonly = input(false);

  private readonly translateService = inject(TranslateService);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonSize = ButtonSize;
  protected readonly addIcon = ['/assets/images/GeneralIcon_Add.svg'] as const;
  protected readonly removeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly clockIcon = ['/assets/images/GeneralIcon_Clock.svg'] as const;
  protected readonly infoIcon = ['/assets/images/GeneralIcon_Info.svg'] as const;
  /** [X, before the title]. */
  protected readonly infoPopupIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_InfoTitle.svg',
  ] as const;
  protected readonly showingTimeIntervalInfo = signal(false);

  private readonly timeIntervalTexts = toSignal(
    this.translateService.stream(
      'management.settings.services.form.bookings.time_intervals',
    ) as Observable<TimeIntervalTexts>,
    { initialValue: null },
  );
  /** First the empty choice, to take the interval away. */
  protected readonly timeIntervalOptions = computed<
    readonly SelectOption<BookingTimeInterval | ''>[]
  >(() => [
    { value: '', label: this.timeIntervalTexts()?.none ?? '' },
    ...Object.values(BookingTimeInterval).map((value) => ({
      value,
      label: this.timeIntervalTexts()?.[TIME_INTERVAL_KEYS[value]] ?? '',
    })),
  ]);

  /** The choice of those minutes, the empty one for null; none for other minutes, which stay until one is chosen. */
  protected timeIntervalOf(minutes: number | null): BookingTimeInterval | '' | null {
    if (minutes === null) {
      return '';
    }
    return (
      Object.values(BookingTimeInterval).find(
        (value) => BOOKING_TIME_INTERVAL_MINUTES[value] === minutes,
      ) ?? null
    );
  }

  protected chooseTimeInterval(
    field: FieldTree<number | null>,
    interval: BookingTimeInterval | '' | null,
  ): void {
    field().value.set(interval ? BOOKING_TIME_INTERVAL_MINUTES[interval] : null);
    field().markAsDirty();
  }

  protected addOption(): void {
    this.form()().value.update((options) => [...options, new ServiceBookingOption()]);
  }

  protected removeOption(index: number): void {
    this.form()().value.update((options) =>
      options.filter((_, optionIndex) => optionIndex !== index),
    );
  }
}
