import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { ReservationMove } from '../../../../../entities/bookings/reservation-move';
import { ReservationSpotDraft } from '../../../../../entities/bookings/reservation-spot-draft';
import { DayPart } from '../../../../../entities/enums/day-part';
import { RowOrStack } from '../../../../shared/layout/row-or-stack/row-or-stack';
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
export const NO_AGREEMENT = '';

/** The price list of the agreement as read: it stays only with the same partner. */
export function agreementPriceListOf(
  line: ReservationDetailLine,
  agreementPartnerId: string | null,
): string | null {
  return (agreementPartnerId || null) === line.agreementPartnerId
    ? line.agreementPriceListId
    : null;
}

/**
 * One spot of the booking for a stretch of days in the form of the page, with the moves that brought
 * days onto it; the part of the day is one for the whole booking, as the backend keeps it.
 */
@Component({
  selector: 'app-reservation-spot-box',
  imports: [
    Button,
    FilledDateField,
    FilledNumberField,
    FilledSelect,
    FilledTextField,
    FormField,
    IconButton,
    RowOrStack,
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
  readonly spot = input.required<FieldTree<ReservationSpotDraft>>();
  readonly dayPart = input.required<FieldTree<DayPart | null>>();
  readonly moves = input<readonly ReservationMove[]>([]);
  /** The agreement partners of the property, with the text of a failed read for under the field. */
  readonly agreementOptions = input<readonly SelectOption[]>([]);
  readonly agreementError = input<string | null>(null);
  readonly agreementOpenRequest = output<void>();
  /** The packages of the property, with the text of a failed read for under the field. */
  readonly packageOptions = input<readonly SelectOption[]>([]);
  readonly packageError = input<string | null>(null);
  readonly packageOpenRequest = output<void>();
  /** A booking not saved yet: its spot is chosen on the map. */
  readonly isSpotChoosable = input(false);
  readonly spotChoiceRequest = output<void>();
  /** Not the only spot left: a booking keeps at least one. */
  readonly isRemovable = input(false);
  readonly removeRequest = output<void>();
  /** The spot still has days to give away. */
  readonly canAddAbsences = input(false);
  readonly absencesRequest = output<void>();

  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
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
  protected readonly days = computed(() =>
    daysOf(this.spot().from().value(), this.spot().to().value()),
  );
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
  /** The package of an agreement comes from its price list and is not among those of the property. */
  protected readonly isAgreementPackage = computed(
    () => agreementPriceListOf(this.line(), this.spot().agreementPartnerId().value()) !== null,
  );
  /** With the package as read, also when the property no longer has it. */
  protected readonly packageChoices = computed<readonly SelectOption[]>(() => {
    const { priceListId, packageName } = this.line();
    const options = this.packageOptions();
    return !priceListId || options.some(({ value }) => value === priceListId)
      ? options
      : [{ value: priceListId, label: packageName ?? '' }, ...options];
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
