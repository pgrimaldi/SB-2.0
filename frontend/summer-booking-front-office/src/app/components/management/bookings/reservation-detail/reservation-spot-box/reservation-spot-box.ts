import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationMove } from '../../../../../entities/bookings/reservation-move';
import { DayPart } from '../../../../../entities/enums/day-part';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledNumberField } from '../../../../shared/ui/inputs/filled-number-field/filled-number-field';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledSelect } from '../../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../../shared/ui/selects/select/select';
import { SectionTitle } from '../../../../shared/ui/titles/section-title/section-title';
import { Toggle } from '../../../../shared/ui/toggles/toggle/toggle';
import { daysOf, reservationFormatsOf } from '../reservation-formats';

/** The empty choice of the agreements: the spot has none. */
const NO_AGREEMENT = '';

/** One spot of the booking for a stretch of days, with the moves that brought days onto it. */
@Component({
  selector: 'app-reservation-spot-box',
  imports: [
    Button,
    FilledDateField,
    FilledNumberField,
    FilledSelect,
    FilledTextField,
    IconButton,
    SectionTitle,
    Toggle,
    TranslatePipe,
  ],
  templateUrl: './reservation-spot-box.html',
  styleUrl: './reservation-spot-box.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationSpotBox {
  readonly line = input.required<ReservationDetailLine>();
  readonly moves = input<readonly ReservationMove[]>([]);
  /** The agreement partners of the property, with the text of a failed read for under the field. */
  readonly agreementOptions = input<readonly SelectOption[]>([]);
  readonly agreementError = input<string | null>(null);
  readonly agreementOpenRequest = output<void>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly NO_AGREEMENT = NO_AGREEMENT;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly agreementIcon = ['/assets/images/Beachmap_Agreement.svg'] as const;
  protected readonly packageIcon = ['/assets/images/Beachmap_Package.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly repeatIcon = ['/assets/images/UserManagement_ActionRepeat.svg'] as const;
  protected readonly moveIcon = ['/assets/images/Beachmap_MoveBooking.svg'] as const;

  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  private readonly dayPartTexts = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.spot.day_part',
    ) as Observable<Record<DayPart, string>>,
  );
  private readonly noAgreementText = toSignal(
    this.translateService.stream(
      'management.bookings.reservation_detail.spot.no_agreement',
    ) as Observable<string>,
    { initialValue: '' },
  );

  protected readonly label = computed(() =>
    [this.line().spotLabel, this.line().sectorName].filter(Boolean).join(' - '),
  );
  protected readonly days = computed(() => daysOf(this.line().from, this.line().to));
  protected readonly dayPartOptions = computed<readonly SelectOption<DayPart>[]>(() =>
    Object.values(DayPart).map((dayPart) => ({
      value: dayPart,
      label: this.dayPartTexts()?.[dayPart] ?? '',
    })),
  );
  protected readonly agreementChoices = computed<readonly SelectOption[]>(() => [
    { value: NO_AGREEMENT, label: this.noAgreementText() },
    ...this.agreementOptions(),
  ]);
  protected readonly packageOptions = computed<readonly SelectOption[]>(() => {
    const { priceListId, packageName } = this.line();
    return priceListId ? [{ value: priceListId, label: packageName ?? '' }] : [];
  });
  protected readonly movesShown = computed(() =>
    this.moves().map((move) => ({
      id: move.id,
      from: this.formats().day(move.from),
      to: this.formats().day(move.to),
      spotLabel: move.fromSpotLabel,
    })),
  );

  /** The days of an article bought only for some of them; none: all the stay of the spot. */
  protected datesOf({ dates }: ReservationDetailAdditional): string {
    return dates.map((date) => this.formats().day(date)).join(', ');
  }
}
