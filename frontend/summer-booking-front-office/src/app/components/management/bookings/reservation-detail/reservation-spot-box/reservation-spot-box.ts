import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FieldTree, FormField } from '@angular/forms/signals';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { NO_AGREEMENT } from '../../../../../behaviours/bookings/reservation-draft';
import { agreementPriceListOf } from '../../../../../behaviours/bookings/reservation-request';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { SpotStay } from '../../../../../entities/beachmap/spot-stay';
import { ReservationDetailAdditional } from '../../../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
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
import { ChosenMapSpot, MapSpotsPopup } from '../../../map-spots-popup/map-spots-popup';
import { lineSpotOf, spotNameOf } from '../chosen-spot';
import { ReservationAbsencesPopup } from '../reservation-absences-popup/reservation-absences-popup';
import { daysOf, reservationFormatsOf } from '../reservation-formats';
import { ReservationMovePopup } from '../reservation-move-popup/reservation-move-popup';
import { ReservationRepeatPopup } from '../reservation-repeat-popup/reservation-repeat-popup';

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
    MapSpotsPopup,
    ReservationAbsencesPopup,
    ReservationMovePopup,
    ReservationRepeatPopup,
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
  /** Its popup stays in the page: the changes of spot can take this one away. */
  readonly seasonalRequest = output<ReservationSpotDraft>();

  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly translateService = inject(TranslateService);
  private readonly isMoveDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsMove);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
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
    spotNameOf(this.line().spotLabel, this.line().sectorName),
  );
  /** Only an area is booked by seats. */
  protected readonly seats = computed(() => (this.line().isArea ? this.line().seats : null));
  protected readonly days = computed(() =>
    daysOf(this.spot().from().value(), this.spot().to().value()),
  );
  protected readonly dayPartOptions = computed<readonly SelectOption<DayPart>[]>(() =>
    Object.values(DayPart).map((dayPart) => ({
      value: dayPart,
      label: this.dayPartTexts()?.[dayPart] ?? '',
    })),
  );
  protected readonly agreementPartners = this.booking.agreementPartners;
  protected readonly packages = this.booking.packages;
  protected readonly agreementChoices = computed<readonly SelectOption[]>(() => [
    { value: NO_AGREEMENT, label: this.noAgreementText() },
    ...this.booking.agreementOptions(),
  ]);
  /** The package of an agreement comes from its price list and is not among those of the property. */
  protected readonly isAgreementPackage = computed(
    () => agreementPriceListOf(this.line(), this.spot().agreementPartnerId().value()) !== null,
  );
  /** With the package as read, also when the property no longer has it. */
  protected readonly packageChoices = computed<readonly SelectOption[]>(() => {
    const { priceListId, packageName } = this.line();
    const options = this.booking.packageOptions();
    return !priceListId || options.some(({ value }) => value === priceListId)
      ? options
      : [{ value: priceListId, label: packageName ?? '' }, ...options];
  });
  /** The moves of the booking that brought here the days of this spot. */
  protected readonly movesShown = computed(() => {
    const { spotId } = this.line();
    const from = this.spot().from().value();
    const to = this.spot().to().value();
    return (this.booking.reservation()?.moves ?? [])
      .filter(
        (move) =>
          move.toSpotId === spotId &&
          !!from &&
          !!to &&
          !!move.from &&
          from <= move.from &&
          move.from <= to,
      )
      .map((move) => ({
        id: move.id,
        from: this.formats().day(move.from),
        to: this.formats().day(move.to),
        spotLabel: move.fromSpotLabel,
      }));
  });

  /** The spot of a new booking is chosen on the map, among those free in its days. */
  protected readonly isSpotChoosable = this.booking.isNew;
  protected readonly isSpotChoiceOpen = signal(false);
  protected readonly chosenSpotIds = computed(() => {
    const spotId = this.spot().spotId().value();
    return spotId === null ? [] : [spotId];
  });
  protected readonly stay = computed<SpotStay | null>(() => {
    const from = this.spot().from().value();
    const to = this.spot().to().value();
    return from && to ? { from, to, dayPart: this.dayPart()().value() ?? DayPart.FullDay } : null;
  });
  protected readonly takenSpotIds = computed(() => {
    const { line, from, to } = this.spot()().value();
    return this.booking.spotIdsTakenOn(from, to, line);
  });
  /** The last spot stays: without it the booking is to cancel. */
  protected readonly isRemovable = computed(() => this.booking.spotsLeft().length > 1);

  protected readonly isAbsencesOpen = signal(false);
  /** The days of a spot not saved yet are only in the form, and none of them is given away. */
  protected readonly absencesLine = computed(() => {
    const line = this.line();
    return line.id === null
      ? {
          ...line,
          from: this.spot().from().value(),
          to: this.spot().to().value(),
          releasedDays: [],
        }
      : line;
  });
  /** From today on, and never on an area, whose seats are not given away. */
  protected readonly canAddAbsences = computed(() => {
    const { spotId, isArea, to } = this.absencesLine();
    const today = utcDayStart(this.dateAdapter.today());
    return spotId !== null && !isArea && to !== null && to >= today;
  });

  protected readonly isRepeatOpen = signal(false);
  protected readonly canRepeat = computed(
    () =>
      this.spot().spotId().value() !== null &&
      (this.days() ?? 0) > 0 &&
      this.spot().from().valid() &&
      this.spot().to().valid(),
  );

  /** Only a seasonal spot, free in its days, that has some left from today on. */
  protected readonly canConfigureSeason = computed(() => {
    const to = this.spot().to().value();
    return (
      this.booking.draft().seasonal &&
      this.canRepeat() &&
      this.spot().spotId().valid() &&
      to !== null &&
      to >= utcDayStart(this.dateAdapter.today())
    );
  });

  protected readonly packageError = computed(
    () => this.packages.loadError() ?? this.validationText.text(this.spot().priceListId),
  );

  protected readonly isMoveOpen = signal(false);
  /** The backend moves only the spots it has, of a booking neither cancelled nor in the trash. */
  protected readonly canMove = computed(
    () =>
      this.line().id !== null &&
      !this.isMoveDenied() &&
      !this.booking.isGone() &&
      !this.booking.isActing() &&
      !this.booking.isSaving(),
  );

  constructor() {
    // The package is asked by something else that changes: without its error Salva is off with no reason.
    effect(() => {
      const isMissing = this.spot().priceListId().invalid() && !this.booking.isNew();
      const field = this.spot().priceListId();
      if (isMissing) {
        untracked(() => field.markAsTouched());
      }
    });
    // The spot chosen is no longer free in the days that change.
    effect(() => {
      const field = this.spot().spotId();
      if (field.value() !== null && field.errors().length) {
        untracked(() => field.markAsTouched());
      }
    });
  }

  protected chooseSpot([spot]: readonly ChosenMapSpot[]): void {
    const stay = this.stay();
    if (stay) {
      this.booking.keepAsFree({ ...stay, spotId: spot.id });
    }
    this.booking.changeLine(this.line(), lineSpotOf(spot));
    this.spot().spotId().value.set(spot.id);
  }

  /** The map closed without a choice: the spot is still to choose. */
  protected toggleSpotChoice(isOpen: boolean): void {
    this.isSpotChoiceOpen.set(isOpen);
    if (!isOpen) {
      this.spot().spotId().markAsTouched();
    }
  }

  /** Only Salva takes the spot away from the booking. */
  protected remove(): void {
    this.spot().isRemoved().value.set(true);
  }

  /** The days of an article bought only for some of them; none: all the stay of the spot. */
  protected datesOf({ dates }: ReservationDetailAdditional): string {
    return dates.map((date) => this.formats().day(date)).join(', ');
  }
}
