import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { DateLanguageBehaviour } from '../../../../behaviours/i18n/date-language.behaviour';
import { DayPart } from '../../../../entities/enums/day-part';
import { PaymentStatus } from '../../../../entities/enums/payment-status';
import { DetailSidePanel } from '../../../shared/ui/dialogs/detail-side-panel/detail-side-panel';
import { TextPart, boldParts } from '../../../shared/ui/texts/bold-text';
import { TextParams, formatText } from '../../../shared/ui/texts/format-text';
import { SectionTitle } from '../../../shared/ui/titles/section-title/section-title';
import {
  BOOKING_BOX_DAY,
  BookingBox,
  BookingBoxContent,
  DayPartTexts,
} from '../booking-box/booking-box';
import {
  BOOKING_PANEL_MIN_WIDTH_REM,
  BOOKING_PANEL_WIDTH_PERCENT,
} from '../booking-panel/booking-panel';

/** The number of the spot in the sample boxes. */
const SAMPLE_SPOT = '123';
const PAYMENT_STATUSES = [PaymentStatus.Paid, PaymentStatus.Unpaid, PaymentStatus.Partial] as const;

/** The sign of the booked spots beside a text of the legend with the bookings hidden. */
enum HiddenSign {
  UnpaidNumber,
  Daily,
  Shared,
  Seasonal,
  Online,
  CheckIn,
  DayPartLetter,
}

/** Translation group `management.beachmap.legend`: its parts are missing until it is loaded. */
interface LegendTexts {
  readonly customer?: string;
  readonly payment?: Readonly<Record<'title' | PaymentStatus, string>>;
  readonly kind?: Readonly<
    Record<
      | 'title'
      | 'daily'
      | 'seasonal'
      | 'online'
      | 'morning'
      | 'afternoon'
      | 'agreement'
      | 'check_in'
      | 'arrival'
      | 'departure'
      | 'unpaid_departure'
      | 'note',
      string
    >
  >;
  readonly hidden_bookings?: Readonly<
    Record<
      'unpaid' | 'daily' | 'shared' | 'seasonal' | 'online' | 'check_in' | 'morning' | 'afternoon',
      string
    >
  >;
}

/**
 * A sign and, beside it, what it means: a sample box, or with the bookings hidden the sign of the
 * spots, with its text for the number and the letters.
 */
interface LegendRow {
  readonly box: BookingBoxContent | null;
  readonly sign: HiddenSign | null;
  readonly signText: string | null;
  readonly parts: readonly TextPart[];
}

interface LegendSection {
  readonly title: string;
  readonly rows: readonly LegendRow[];
}

/**
 * What the boxes of the booked spots on Mappa mean, each sign beside a sample box: the payment bar,
 * then kind, half day, agreement, check-in, arrival, departure and note. With the bookings hidden,
 * the signs of the spots in their place: the red number, then the dots of kind, Sharing, online and
 * check-in and the letters of the half days. Where the booking panel opens; the map stays usable
 * beside it.
 */
@Component({
  selector: 'app-legend-panel',
  imports: [BookingBox, DetailSidePanel, SectionTitle, TranslatePipe],
  templateUrl: './legend-panel.html',
  styleUrl: './legend-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegendPanel {
  readonly open = model(false);
  /** The bookings are hidden by the eye of Mappa. */
  readonly hidesBookings = input(false);

  private readonly translateService = inject(TranslateService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);

  protected readonly BOOKING_PANEL_WIDTH_PERCENT = BOOKING_PANEL_WIDTH_PERCENT;
  protected readonly BOOKING_PANEL_MIN_WIDTH_REM = BOOKING_PANEL_MIN_WIDTH_REM;
  protected readonly SAMPLE_SPOT = SAMPLE_SPOT;
  protected readonly HiddenSign = HiddenSign;
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;

  private readonly texts = toSignal(
    this.translateService.stream('management.beachmap.legend') as Observable<LegendTexts>,
  );
  private readonly dayPartTexts = toSignal(
    this.translateService.stream('management.beachmap.day_part') as Observable<DayPartTexts>,
  );
  private readonly agreementBadge = toSignal(
    this.translateService.stream('management.beachmap.agreement') as Observable<string>,
  );

  protected readonly sections = computed((): LegendSection[] => {
    const texts = this.texts();
    const morning = this.dayPartTexts()?.[DayPart.Morning] ?? '';
    const afternoon = this.dayPartTexts()?.[DayPart.Afternoon] ?? '';
    if (this.hidesBookings()) {
      const hidden = texts?.hidden_bookings;
      const signRow = (
        text: string | undefined,
        sign: HiddenSign,
        signText: string | null = null,
      ): LegendRow => ({ box: null, sign, signText, parts: boldParts(text) });
      return [
        {
          title: texts?.payment?.title ?? '',
          rows: [signRow(hidden?.unpaid, HiddenSign.UnpaidNumber, SAMPLE_SPOT)],
        },
        {
          title: texts?.kind?.title ?? '',
          rows: [
            signRow(hidden?.daily, HiddenSign.Daily),
            signRow(hidden?.shared, HiddenSign.Shared),
            signRow(hidden?.seasonal, HiddenSign.Seasonal),
            signRow(hidden?.online, HiddenSign.Online),
            signRow(hidden?.check_in, HiddenSign.CheckIn),
            signRow(hidden?.morning, HiddenSign.DayPartLetter, morning),
            signRow(hidden?.afternoon, HiddenSign.DayPartLetter, afternoon),
          ],
        },
      ];
    }
    const badge = this.agreementBadge() ?? '';
    const format = new Intl.DateTimeFormat(this.dateLanguage.locale(), BOOKING_BOX_DAY);
    // Days that fit the line of the box in every language; a whole season fits without the spaces.
    const year = new Date().getUTCFullYear();
    const sample: BookingBoxContent = {
      hasNote: false,
      dayPartLetter: null,
      customerName: texts?.customer ?? null,
      startDate: format.format(Date.UTC(year, 6, 11)),
      endDate: format.format(Date.UTC(year, 6, 13)),
      isArrival: false,
      isDeparture: false,
      isUnpaidDeparture: false,
      agreementBadge: null,
      awaitsCheckIn: false,
      paymentStatus: null,
      isDaily: false,
      isSeasonal: false,
      isOnline: false,
    };
    const row = (
      text: string | undefined,
      box: Partial<BookingBoxContent>,
      params: TextParams = {},
    ): LegendRow => ({
      box: { ...sample, ...box },
      sign: null,
      signText: null,
      parts: boldParts(formatText(text, params)),
    });
    return [
      {
        title: texts?.payment?.title ?? '',
        rows: PAYMENT_STATUSES.map((paymentStatus) =>
          row(texts?.payment?.[paymentStatus], { paymentStatus }),
        ),
      },
      {
        title: texts?.kind?.title ?? '',
        rows: [
          row(texts?.kind?.daily, {
            isDaily: true,
            endDate: format.format(Date.UTC(year, 6, 11)),
          }),
          row(texts?.kind?.seasonal, {
            isSeasonal: true,
            startDate: format.format(Date.UTC(year, 5, 1)),
            endDate: format.format(Date.UTC(year, 8, 30)),
          }),
          row(texts?.kind?.online, { isOnline: true }),
          row(texts?.kind?.morning, { dayPartLetter: morning }, { letter: morning }),
          row(texts?.kind?.afternoon, { dayPartLetter: afternoon }, { letter: afternoon }),
          row(texts?.kind?.agreement, { agreementBadge: badge }, { badge }),
          row(texts?.kind?.check_in, { awaitsCheckIn: true }),
          row(texts?.kind?.arrival, { isArrival: true }),
          row(texts?.kind?.departure, { isDeparture: true }),
          row(texts?.kind?.unpaid_departure, { isDeparture: true, isUnpaidDeparture: true }),
          row(texts?.kind?.note, { hasNote: true }),
        ],
      },
    ];
  });
}
