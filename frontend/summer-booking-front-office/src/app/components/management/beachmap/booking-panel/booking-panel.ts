import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  DATE_FORMATS,
  DateLanguageBehaviour,
} from '../../../../behaviours/i18n/date-language.behaviour';
import { MapReservation } from '../../../../entities/beachmap/map-reservation';
import { ReservationLine } from '../../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../../entities/beachmap/reservation-service';
import { CustomerTag } from '../../../../entities/enums/customer-tag';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { ReservationServiceKind } from '../../../../entities/enums/reservation-service-kind';
import { Button, ButtonAppearance, ButtonSize } from '../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../shared/ui/buttons/icon-button/icon-button';
import { DetailSidePanel } from '../../../shared/ui/dialogs/detail-side-panel/detail-side-panel';
import { FilledTextField } from '../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledTextarea } from '../../../shared/ui/inputs/filled-textarea/filled-textarea';
import { NO_VALUE } from '../../../shared/ui/texts/no-value';
import { SectionTitle } from '../../../shared/ui/titles/section-title/section-title';
import { packageAmountOf } from '../../bookings/reservation-detail/package-amount';

/** Width of the panel, as a percentage of the page, and the least one: the map leaves it this room. */
export const BOOKING_PANEL_WIDTH_PERCENT = 25;
export const BOOKING_PANEL_MIN_WIDTH_REM = 24;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Day, month and year, as `01/06/2026` in Italian. */
const DAY: Intl.DateTimeFormatOptions = { ...DATE_FORMATS.display.dateInput, timeZone: 'UTC' };
export const CUSTOMER_TAG_ICONS: Readonly<Record<CustomerTag, string>> = {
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
 * The booking of a spot clicked on Mappa, as the read of the map gave it (no call of its own): spot,
 * days, payment, customer, a box for each spot of the booking (dates, agreement, package), services,
 * note, amounts, group and information icons. The map stays usable beside it. "Segnala ingresso"
 * only says it was clicked: the map reports the entrance.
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
    SectionTitle,
    TranslatePipe,
  ],
  templateUrl: './booking-panel.html',
  styleUrl: './booking-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingPanel {
  readonly open = model(false);
  readonly reservation = input<MapReservation | null>(null);
  /** The spot clicked, among the spots of the booking. */
  readonly idLine = input<string | null>(null);
  readonly spotIcon = input<string | null>(null);
  /** "Segnala ingresso" can be clicked, for the spot clicked. */
  readonly canReportEntrance = input(false);
  /** The entrance is being reported: the spinner in "Segnala ingresso". */
  readonly isReportingEntrance = input(false);
  /** "Apri prenotazione" was clicked: the id of the booking shown. */
  readonly openReservation = output<string>();
  /** "Segnala ingresso" was clicked. */
  readonly reportEntrance = output();

  private readonly dateLanguage = inject(DateLanguageBehaviour);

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
    const lineOf = (reservationLine: ReservationLine) => ({
      id: reservationLine.id,
      from: dayOf(reservationLine.from),
      to: dayOf(reservationLine.to),
      agreement: reservationLine.agreementPartnerName ?? '-',
      isAgreementDeleted:
        reservationLine.agreementPartnerId !== null &&
        reservationLine.agreementPartnerName === null,
      spotLabel: reservationLine.spotLabel ?? '',
      package: [
        {
          label: reservationLine.packageName ?? '',
          amount: amountOf(packageAmountOf(reservationLine)),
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
      customerName: reservation.customer?.fullName ?? NO_VALUE,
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
        icon: [CUSTOMER_TAG_ICONS[tag]],
        isOn: reservation.customerTags.includes(tag),
      })),
    };
  });

  /** As `1h` or `1h 30min`, in the language of the app. */
  protected openBooking(): void {
    const idReservation = this.reservation()?.id;
    if (idReservation) {
      this.openReservation.emit(idReservation);
    }
  }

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
