import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, Subscription, catchError, map, of, switchMap, tap } from 'rxjs';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import {
  DATE_FORMATS,
  DateLanguageBehaviour,
} from '../../../../behaviours/i18n/date-language.behaviour';
import { Reservation } from '../../../../entities/beachmap/reservation';
import { ReservationLine } from '../../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../../entities/beachmap/reservation-service';
import { CustomerTag } from '../../../../entities/enums/customer-tag';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { ComboboxItem } from '../../../../entities/combobox/combobox-item';
import { ReservationServiceKind } from '../../../../entities/enums/reservation-service-kind';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { BookingReservationService } from '../../../../services/api/booking/booking-reservation.service';
import { DatabaseService } from '../../../../services/api/database/database.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../shared/ui/buttons/icon-button/icon-button';
import { DetailSidePanel } from '../../../shared/ui/dialogs/detail-side-panel/detail-side-panel';
import { FilledTextField } from '../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledTextarea } from '../../../shared/ui/inputs/filled-textarea/filled-textarea';
import { Spinner } from '../../../shared/ui/spinners/spinner/spinner';
import { SectionTitle } from '../../../shared/ui/titles/section-title/section-title';
import { ReadErrorPopup } from '../../read-error-popup/read-error-popup';

/** Width of the panel, as a percentage of the page, and the least one: the map leaves it this room. */
export const BOOKING_PANEL_WIDTH_PERCENT = 25;
export const BOOKING_PANEL_MIN_WIDTH_REM = 24;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Day, month and year, as `01/06/2026` in Italian. */
const DAY: Intl.DateTimeFormatOptions = { ...DATE_FORMATS.display.dateInput, timeZone: 'UTC' };
const TAG_ICONS: Readonly<Record<CustomerTag, string>> = {
  [CustomerTag.Pets]: '/assets/images/beach_booking_dog.svg',
  [CustomerTag.Wheelchair]: '/assets/images/beach_booking_disabled.svg',
  [CustomerTag.Baby]: '/assets/images/beach_booking_baby.svg',
  [CustomerTag.Smoking]: '/assets/images/beach_booking_smoking.svg',
  [CustomerTag.Lock]: '/assets/images/beach_booking_lock.svg',
  [CustomerTag.Question]: '/assets/images/beach_booking_question.svg',
  [CustomerTag.Warning]: '/assets/images/beach_booking_exclamation.svg',
  [CustomerTag.Check]: '/assets/images/beach_booking_check.svg',
  [CustomerTag.Cross]: '/assets/images/beach_booking_cross.svg',
  [CustomerTag.ArrowUp]: '/assets/images/beach_booking_arrow_up.svg',
  [CustomerTag.Car]: '/assets/images/beach_booking_parking.svg',
};

/** A line of a box: what, its price and, for the services, the day and the time slot. */
interface BookingPanelRow {
  label: string;
  amount: string | null;
  date: string | null;
  slot: string | null;
  /** An article added to the package, in plain text under it. */
  isExtra: boolean;
}

/** Minutes between two times of the same day (`14:00`, `15:30`). */
function minutesBetween(start: string, end: string): number {
  const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return minutesOf(end) - minutesOf(start);
}

/**
 * The booking of a spot clicked on Mappa, read at every opening: spot, days, payment, customer, a box
 * for each spot of the booking (dates, agreement, package), services, note, amounts, group and
 * information icons. The map stays usable beside it; a failed read closes it and shows the error.
 */
@Component({
  selector: 'app-booking-panel',
  imports: [
    Button,
    DetailSidePanel,
    FilledTextField,
    FilledTextarea,
    IconButton,
    NgTemplateOutlet,
    ReadErrorPopup,
    SectionTitle,
    Spinner,
    TranslatePipe,
  ],
  templateUrl: './booking-panel.html',
  styleUrl: './booking-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingPanel {
  readonly open = model(false);
  readonly idReservation = input<string | null>(null);
  /** The spot clicked, among the spots of the booking. */
  readonly idLine = input<string | null>(null);
  readonly spotIcon = input<string | null>(null);

  private readonly reservations = inject(BookingReservationService);
  private readonly database = inject(DatabaseService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly PaymentStatus = PaymentStatus;
  protected readonly BOOKING_PANEL_WIDTH_PERCENT = BOOKING_PANEL_WIDTH_PERCENT;
  protected readonly BOOKING_PANEL_MIN_WIDTH_REM = BOOKING_PANEL_MIN_WIDTH_REM;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;
  protected readonly customerIcon = '/assets/images/Beachmap_Customer.svg';
  protected readonly calendarIcon = '/assets/images/GeneralIcon_Calendar.svg';
  protected readonly packageIcon = ['/assets/images/Beachmap_Package.svg'] as const;
  protected readonly barIcon = ['/assets/images/Beachmap_Bar.svg'] as const;
  protected readonly servicesIcon = ['/assets/images/Beachmap_Services.svg'] as const;
  protected readonly hourlyIcon = ['/assets/images/Beachmap_Hourly.svg'] as const;
  protected readonly agreementIcon = ['/assets/images/Beachmap_Agreement.svg'] as const;
  protected readonly groupIcon = ['/assets/images/Beachmap_Group.svg'] as const;
  protected readonly readError = signal<ApiProblem | null>(null);
  private readonly reservation = signal<Reservation | null>(null);
  /** Read once, the first time a booking has an agreement; after an error at the next opening. */
  private readonly partners = signal<readonly ComboboxItem[] | null>(null);
  private readonly partnersError = signal<ApiProblem | null>(null);
  /** The names could not be read: the panel shows the rest and the error in place of the name. */
  protected readonly partnersErrorMessage = this.errorText.message(this.partnersError);

  /** What the panel shows, ready to show, in the language of the app. */
  protected readonly details = computed(() => {
    const reservation = this.reservation();
    if (!reservation) {
      return null;
    }
    const locale = this.dateLanguage.locale();
    const day = new Intl.DateTimeFormat(locale, DAY);
    const localDay = new Intl.DateTimeFormat(locale, DATE_FORMATS.display.dateInput);
    const time = new Intl.DateTimeFormat(locale, DATE_FORMATS.display.timeInput);
    const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
    const dayOf = (date: string | null) => (date ? day.format(new Date(date)) : null);
    const amountOf = (amount: number | null) => (amount === null ? null : price.format(amount));
    const line =
      reservation.lines.find(({ id }) => id === this.idLine()) ?? reservation.lines.at(0) ?? null;
    const partners = this.partners();
    const lineOf = (reservationLine: ReservationLine) => ({
      id: reservationLine.id,
      from: dayOf(reservationLine.from),
      to: dayOf(reservationLine.to),
      idAgreement: reservationLine.agreementPartnerId,
      agreement: reservationLine.agreementPartnerId
        ? (partners?.find(({ id }) => id === reservationLine.agreementPartnerId)?.value ?? null)
        : '-',
      spotLabel: reservationLine.spotLabel ?? '',
      package: [
        {
          label: reservationLine.packageName ?? '',
          amount: amountOf(reservationLine.amount),
          date: null,
          slot: null,
          isExtra: false,
        },
        ...reservationLine.additionals.map((additional): BookingPanelRow => ({
          label: `+ ${additional.quantity ?? 1} ${additional.name ?? ''}`,
          amount: amountOf(additional.amount),
          date: null,
          slot: null,
          isExtra: true,
        })),
      ],
    });
    const rowOf = (service: ReservationService): BookingPanelRow => ({
      label:
        service.kind === ReservationServiceKind.Hourly
          ? (service.name ?? '')
          : `${service.quantity ?? 1} ${service.name ?? ''}`,
      amount: amountOf(service.amount),
      date: dayOf(service.date),
      slot:
        service.slotStart && service.slotEnd
          ? `${this.durationOf(service.slotStart, service.slotEnd, locale)} - ${service.slotStart} / ${service.slotEnd}`
          : null,
      isExtra: false,
    });
    const rowsOf = (...kinds: ReservationServiceKind[]) =>
      reservation.services.filter(({ kind }) => kind !== null && kinds.includes(kind)).map(rowOf);
    const amounts = reservation.amounts;
    const noteUpdatedAt = reservation.noteUpdatedAt ? new Date(reservation.noteUpdatedAt) : null;
    return {
      title: [line?.sectorName, line?.spotLabel].filter(Boolean).join(' - '),
      days:
        line?.from && line.to
          ? Math.round((Date.parse(line.to) - Date.parse(line.from)) / DAY_MS) + 1
          : null,
      paymentStatus: reservation.paymentStatus,
      customerName: reservation.customer?.fullName ?? null,
      lines: reservation.lines.map(lineOf),
      barServices: rowsOf(ReservationServiceKind.Bar),
      services: rowsOf(ReservationServiceKind.Normal, ReservationServiceKind.AutomaticPrice),
      hourlyServices: rowsOf(ReservationServiceKind.Hourly),
      note: reservation.note,
      noteUpdated: noteUpdatedAt && {
        date: localDay.format(noteUpdatedAt),
        time: time.format(noteUpdatedAt),
        user: reservation.noteUpdatedByName,
      },
      amounts: amounts && {
        total: amountOf(amounts.total),
        deposit: amountOf(amounts.deposit),
        balanceDue: amountOf(amounts.balanceDue),
      },
      group: reservation.group,
      tags: Object.values(CustomerTag).map((tag) => ({
        tag,
        icon: [TAG_ICONS[tag]],
        isOn: reservation.customerTags.includes(tag),
      })),
    };
  });

  constructor() {
    effect((onCleanup) => {
      const idReservation = this.idReservation();
      if (!this.open() || !idReservation) {
        return;
      }
      const subscription = untracked(() => this.read(idReservation));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected retryRead(): void {
    this.open.set(true);
  }

  private read(idReservation: string): Subscription {
    this.reservation.set(null);
    this.partnersError.set(null);
    return this.reservations
      .reservation(idReservation)
      .pipe(switchMap((reservation) => this.withPartners(reservation)))
      .subscribe({
        next: (reservation) => this.reservation.set(reservation),
        error: (error: unknown) => {
          this.readError.set(toApiProblem(error));
          this.open.set(false);
        },
      });
  }

  /** The names of the agreements are read only when a booking has one, once. */
  private withPartners(reservation: Reservation): Observable<Reservation> {
    const hasAgreement = reservation.lines.some(({ agreementPartnerId }) => agreementPartnerId);
    if (!hasAgreement || this.partners()) {
      return of(reservation);
    }
    return this.database.affiliatedHotelCombobox().pipe(
      tap((partners) => this.partners.set(partners)),
      map(() => reservation),
      catchError((error: unknown) => {
        this.partnersError.set(toApiProblem(error));
        return of(reservation);
      }),
    );
  }

  /** As `1h` or `1h 30min`, in the language of the app. */
  private durationOf(start: string, end: string, locale: string): string {
    const minutes = minutesBetween(start, end);
    const unit = (value: number, name: string) =>
      new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'narrow' }).format(
        value,
      );
    return [
      minutes >= 60 ? unit(Math.floor(minutes / 60), 'hour') : null,
      minutes % 60 ? unit(minutes % 60, 'minute') : null,
    ]
      .filter(Boolean)
      .join(' ');
  }
}
