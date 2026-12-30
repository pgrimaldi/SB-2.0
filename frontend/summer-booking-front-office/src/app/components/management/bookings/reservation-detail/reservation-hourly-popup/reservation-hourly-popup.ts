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
import { Observable, map, of } from 'rxjs';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { durationText, timeAfter } from '../../../../../behaviours/dates/times';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { ReservationDetailService } from '../../../../../entities/bookings/reservation-detail-service';
import { ReservationHourlyServiceItem } from '../../../../../entities/bookings/reservation-hourly-service-item';
import { MAX_SERVICE_QUANTITY } from '../../../../../entities/bookings/save-reservation-request';
import { ReservationServiceKind } from '../../../../../entities/enums/reservation-service-kind';
import { CatalogService } from '../../../../../services/api/catalog/catalog.service';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { BasePopup } from '../../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledDateField } from '../../../../shared/ui/inputs/filled-date-field/filled-date-field';
import { FilledTimeField } from '../../../../shared/ui/inputs/filled-time-field/filled-time-field';
import { QuantityStepper } from '../../../../shared/ui/inputs/quantity-stepper/quantity-stepper';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationServiceList } from '../reservation-service-list/reservation-service-list';

const DAY_START = '00:00';
/** The backend keeps no slot that ends at midnight. */
const DAY_END = '23:59';

/** A duration the service can be booked for on the day chosen. */
interface HourlyDuration {
  id: string | null;
  minutes: number;
  price: number | null;
  /** The hours of its availability, when the day has more than one. */
  hours: string | null;
  /** When it can start; `null` when at any time from `firstStart` to `lastStart`. */
  startTimes: readonly string[] | null;
  firstStart: string;
  lastStart: string;
}

/**
 * The day, how long and when to book an hourly service, each time in the quantity chosen. The hours
 * and the prices are those of the day.
 */
@Component({
  selector: 'app-reservation-hourly-popup',
  imports: [
    Button,
    Checkbox,
    FilledDateField,
    FilledTimeField,
    QuantityStepper,
    ReservationServiceList,
    TranslatePipe,
  ],
  templateUrl: './reservation-hourly-popup.html',
  styleUrl: './reservation-hourly-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class ReservationHourlyPopup extends BasePopup implements UnsavedChanges, OnDestroy {
  /** With the hours of `day`: only those of another day are read. */
  readonly service = input<ReservationHourlyServiceItem | null>(null);
  readonly day = input.required<string>();
  readonly confirmed = output<ReservationDetailService[]>();

  private readonly catalog = inject(CatalogService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly maxQuantity = MAX_SERVICE_QUANTITY;
  protected readonly calendarIcon = ['/assets/images/GeneralIcon_Calendar.svg'] as const;
  protected readonly quantityIcons = [
    '/assets/images/GeneralIcon_RemoveBlue.svg',
    '/assets/images/GeneralIcon_AddBlue.svg',
  ] as const;

  protected readonly stay = inject(ReservationDetailBehaviour).stay;
  protected readonly chosenDay = signal<string | null>(null);
  protected readonly quantity = signal(1);
  /** The start times of each duration chosen, by its id. */
  private readonly chosen = signal<ReadonlyMap<string | null, readonly string[]>>(new Map());
  protected readonly durations = new DropdownList(
    () => this.durationsOf(this.chosenDay()),
    this.errorText,
  );
  protected readonly isLoading = computed(
    () => !this.durations.isRead() && !this.durations.loadError(),
  );
  protected readonly durationRows = computed(() => {
    const locale = this.dateLanguage.locale();
    const formats = reservationFormatsOf(locale);
    return this.durations.items().map((duration) => {
      const { id, minutes, price, hours, startTimes, firstStart, lastStart } = duration;
      const starts = this.chosen().get(id);
      const written = startTimes ? undefined : starts?.at(0);
      const isOutside = written !== undefined && !canStartAt(duration, written);
      const length = durationText(minutes, locale);
      return {
        id,
        text: hours ? `${length} (${hours})` : length,
        price: formats.amount(price),
        starts,
        times: startTimes?.map((start) => ({ start, end: timeAfter(start, minutes) })),
        range: { from: firstStart, to: lastStart },
        isOutside,
        end: written && !isOutside ? timeAfter(written, minutes) : null,
      };
    });
  });
  protected readonly canConfirm = computed(() => {
    const chosen = this.durations.items().filter(({ id }) => this.chosen().has(id));
    return (
      chosen.length > 0 &&
      chosen.every((duration) => {
        const starts = this.chosen().get(duration.id) ?? [];
        return starts.length > 0 && starts.every((start) => canStartAt(duration, start));
      })
    );
  });

  constructor() {
    super();
    this.unsaved.watch(this);
    effect(() => {
      if (this.open()) {
        untracked(() => {
          this.quantity.set(1);
          this.chooseDay(this.day());
        });
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return (
      this.open() &&
      (this.chosen().size > 0 || this.quantity() !== 1 || this.chosenDay() !== this.day())
    );
  }

  protected chooseDay(day: string | null): void {
    this.chosenDay.set(day);
    this.chosen.set(new Map());
    this.durations.clear();
    this.durations.load();
  }

  protected chooseDuration(id: string | null, isChosen: boolean): void {
    this.chosen.update((chosen) => {
      const others = [...chosen].filter(([other]) => other !== id);
      return new Map(isChosen ? [...others, [id, []]] : others);
    });
  }

  protected toggleTime(id: string | null, start: string): void {
    this.chosen.update((chosen) => {
      const starts = chosen.get(id) ?? [];
      return new Map(chosen).set(
        id,
        starts.includes(start) ? starts.filter((other) => other !== start) : [...starts, start],
      );
    });
  }

  protected writeStart(id: string | null, start: string | null): void {
    this.chosen.update((chosen) => new Map(chosen).set(id, start === null ? [] : [start]));
  }

  protected confirm(): void {
    if (!this.canConfirm()) {
      return;
    }
    this.confirmed.emit(
      this.durations.items().flatMap(({ id, minutes, price }) =>
        [...(this.chosen().get(id) ?? [])].sort().map((start) => ({
          ...new ReservationDetailService(),
          serviceId: this.service()?.idHourlyService ?? null,
          kind: ReservationServiceKind.Hourly,
          name: this.service()?.serviceName ?? null,
          quantity: this.quantity(),
          date: this.chosenDay(),
          slotStart: start,
          slotEnd: timeAfter(start, minutes),
          timeSlotId: id,
          amount: price === null ? null : price * this.quantity(),
        })),
      ),
    );
    this.close();
  }

  protected override closeRequested(): void {
    void this.leave();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(22rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'reservation__hourly__popup__panel',
      disableClose: true,
    };
  }

  private durationsOf(day: string | null): Observable<HourlyDuration[]> {
    const service = this.service();
    const services =
      day === null || day === this.day()
        ? of([service])
        : this.catalog.reservationHourlyServiceList(day);
    return services.pipe(
      map((read) =>
        hourlyDurationsOf(
          read.find((other) => other?.idHourlyService === service?.idHourlyService) ?? null,
        ),
      ),
    );
  }

  private async leave(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.close();
    }
  }

  override ngOnDestroy(): void {
    this.durations.destroy();
    this.unsaved.unwatch(this);
    super.ngOnDestroy();
  }
}

function hourlyDurationsOf(service: ReservationHourlyServiceItem | null): HourlyDuration[] {
  const availabilities = service?.availabilities ?? [];
  return availabilities.flatMap(({ startTime, endTime, timeSlots }) =>
    timeSlots.map(({ idTimeSlot, durationMinutes, price, startTimes }) => ({
      id: idTimeSlot,
      minutes: durationMinutes ?? 0,
      price,
      hours: availabilities.length > 1 && startTime && endTime ? `${startTime} - ${endTime}` : null,
      startTimes,
      firstStart: startTime ?? DAY_START,
      lastStart: timeAfter(endTime ?? DAY_END, -(durationMinutes ?? 0)),
    })),
  );
}

function canStartAt({ startTimes, firstStart, lastStart }: HourlyDuration, start: string): boolean {
  return startTimes ? startTimes.includes(start) : firstStart <= start && start <= lastStart;
}
