import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DateAdapter } from '@angular/material/core';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, firstValueFrom, map, switchMap } from 'rxjs';
import { AuthBehaviour } from '../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../behaviours/errors/error-text.behaviour';
import { FileDownloadBehaviour } from '../../../behaviours/files/file-download.behaviour';
import {
  dateRangeFilters,
  nextMonthsPeriod,
  nextWeekPeriod,
  thisWeekPeriod,
  todayPeriod,
} from '../../../behaviours/dates/date-periods';
import {
  DATE_FORMATS,
  DateLanguageBehaviour,
} from '../../../behaviours/i18n/date-language.behaviour';
import { COLUMN_MIN_WIDTHS } from '../../../components/management/column-min-widths';
import { ReservationCancelPopup } from '../../../components/management/bookings/reservation-cancel-popup/reservation-cancel-popup';
import { ReservationFiltersPopup } from '../../../components/management/bookings/reservation-filters-popup/reservation-filters-popup';
import { ReadErrorPopup } from '../../../components/management/read-error-popup/read-error-popup';
import { standardRowActions } from '../../../components/shared/tables/standard-row-actions';
import {
  Button,
  ButtonAppearance,
  ButtonSize,
} from '../../../components/shared/ui/buttons/button/button';
import { AlertPopup } from '../../../components/shared/ui/dialogs/alert-popup/alert-popup';
import { CenteredMessagePopup } from '../../../components/shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { ConfirmPopup } from '../../../components/shared/ui/dialogs/confirm-popup/confirm-popup';
import { FailurePopup } from '../../../components/shared/ui/dialogs/failure-popup/failure-popup';
import {
  DateRangeSelect,
  DateRangeSelectOption,
} from '../../../components/shared/ui/selects/date-range-select/date-range-select';
import { TableHeadingAction } from '../../../components/shared/ui/tables/table/table-heading-action';
import { TableIconAction } from '../../../components/shared/ui/tables/table/table-icon-action';
import { IconButton } from '../../../components/shared/ui/buttons/icon-button/icon-button';
import {
  Table,
  TableColumn,
  TableLoad,
  TableRowAction,
  TablePageRequest,
  TableRowId,
} from '../../../components/shared/ui/tables/table/table';
import { NO_VALUE } from '../../../components/shared/ui/texts/no-value';
import { PageSpinner } from '../../../components/shared/ui/spinners/page-spinner/page-spinner';
import { PageTitle } from '../../../components/shared/ui/titles/page-title/page-title';
import { Permission } from '../../../entities/auth/permission';
import { ReservationFilters } from '../../../entities/bookings/reservation-filters';
import { ReservationItem } from '../../../entities/bookings/reservation-item';
import { BookingListExportFormat } from '../../../entities/enums/booking-list-export-format';
import { BookingPaymentFilter } from '../../../entities/enums/booking-payment-filter';
import { FilterField } from '../../../entities/enums/filter-field';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { ReservationDetailOrigin } from '../../../entities/enums/reservation-detail-origin';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { TrashOrigin } from '../../../entities/enums/trash-origin';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../entities/errors/api-problem';
import { MAX_BULK_ITEMS, PageFilter } from '../../../entities/pagination/page';
import { BulkFailure, BulkResult } from '../../../entities/shared/bulk-result';
import { DateRange } from '../../../entities/shared/date-range';
import { ReservationsService } from '../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../services/api/errors/to-api-problem';
import { RESERVATION_ORIGIN_STATE, reservationDetailUrl } from '../bookings-pages';
import { DATABASE_TRASH_URL, TRASH_ORIGIN_STATE } from '../../settings/settings-pages';

interface ReservationsTexts {
  table: {
    customer: string;
    date_from: string;
    date_to: string;
    payment_status: string;
    spots: string;
    total: string;
    balance_due: string;
  };
  payment_status: Record<BookingPaymentFilter, string>;
  date_filter: {
    all: string;
    today: string;
    this_week: string;
    next_seven_days: string;
    next_month: string;
    next_six_months: string;
  };
}

/** The row as the table shows it: dates, amounts and enums already written in the current language. */
interface ReservationRow {
  idBooking: string | null;
  customerName: string;
  dateFrom: string | null;
  dateTo: string | null;
  paymentStatus: string;
  spotLabels: string;
  total: string;
  balanceDue: string;
}

const CURRENCY = 'EUR';
/** The name of the file when the server gives none, followed by its format. */
const EXPORT_FALLBACK_NAME = 'prenotazioni';
const OPEN_ICON = '/assets/images/GeneralIcon_ArrowRight.svg';
const RENEW_ICON = '/assets/images/GeneralIcon_Renew.svg';
const RENEW_FAILURE_TEXTS = 'management.bookings.reservations.renew_failure';
const BOOKING_LABEL_TEXT = 'management.bookings.reservations.cancel.booking';
/** Unicode first-strong isolate and its end: a name or a date keeps its order inside an Arabic line. */
const ISOLATE_START = '\u2068';
const ISOLATE_END = '\u2069';
type RenewReason =
  | 'not_found'
  | 'cancelled'
  | 'already_renewed'
  | 'outside_next_season'
  | 'period_missing'
  | 'package_missing'
  | 'spot_unavailable'
  | 'area_full';
/** The short reason of the bookings the backend did not renew; any other code shows its own message. */
const RENEW_REASONS: Readonly<Partial<Record<string, RenewReason>>> = {
  [ApiErrorCode.BookingReservationNotFound]: 'not_found',
  [ApiErrorCode.BookingReservationCancelled]: 'cancelled',
  [ApiErrorCode.BookingAlreadyRenewed]: 'already_renewed',
  [ApiErrorCode.BookingRenewalOutsideNextSeason]: 'outside_next_season',
  [ApiErrorCode.BookingRenewalPeriodMissing]: 'period_missing',
  [ApiErrorCode.BookingRenewalPackageMissing]: 'package_missing',
  [ApiErrorCode.BookingSpotUnavailable]: 'spot_unavailable',
  [ApiErrorCode.BookingAreaFull]: 'area_full',
};
const SPOT_SEPARATOR = ', ';

@Component({
  selector: 'app-reservations',
  imports: [
    AlertPopup,
    Button,
    CenteredMessagePopup,
    ConfirmPopup,
    DateRangeSelect,
    FailurePopup,
    IconButton,
    PageSpinner,
    PageTitle,
    ReadErrorPopup,
    ReservationCancelPopup,
    ReservationFiltersPopup,
    Table,
    TableHeadingAction,
    TableIconAction,
    TranslatePipe,
  ],
  templateUrl: './reservations.html',
  styleUrl: './reservations.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reservations {
  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly translateService = inject(TranslateService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly router = inject(Router);
  private readonly fileDownload = inject(FileDownloadBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly BookingListExportFormat = BookingListExportFormat;
  protected readonly ButtonSize = ButtonSize;
  protected readonly loadProblem = signal<ApiProblem | null>(null);
  protected readonly params = computed<object | null>(() =>
    this.auth.user()?.propertyId ? {} : null,
  );
  protected readonly dateRange = signal<DateRange | null>(null);
  protected readonly reservationFilters = signal(new ReservationFilters());
  protected readonly filters = computed(() => [
    ...dateRangeFilters(this.dateRange()),
    ...pageFiltersOf(this.reservationFilters()),
  ]);
  protected readonly idSelectedBookings = signal<readonly TableRowId[]>([]);
  protected readonly isFiltersOpen = signal(false);
  protected readonly maxItems = MAX_BULK_ITEMS;
  protected readonly isTooManyShown = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly idPaidBookingsToCancel = signal<readonly string[]>([]);
  /** Of the pages read so far: the bookings with something paid are cancelled with a refund or a voucher. */
  private readonly idPaidBookings = new Set<string>();
  protected readonly idBookingsToDelete = signal<readonly string[]>([]);
  protected readonly customerNameToDelete = signal<string | null>(null);
  protected readonly isFailureShown = signal(false);
  /** The first reason why some bookings stayed where they were. */
  private readonly failure = signal<ApiProblem | null>(null);
  protected readonly failureMessage = this.errorText.message(this.failure);
  /** The file being made: one at a time. */
  protected readonly exportingFormat = signal<BookingListExportFormat | null>(null);
  private readonly downloadError = signal<ApiProblem | null>(null);
  protected readonly downloadErrorMessage = this.errorText.message(this.downloadError);
  protected readonly isDownloadErrorShown = signal(false);
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly trashIcon = '/assets/images/GeneralIcon_DeleteWhite.svg';
  /** "Rinnova selezione", beside the buttons of the chosen rows. */
  protected readonly renewSelectedIcon = ['/assets/images/GeneralIcon_RenewSelected.svg'] as const;
  /** [X, warning]. */
  protected readonly alertIcons = [
    '/assets/images/GeneralIcon_Close.svg',
    '/assets/images/GeneralIcon_Warning.svg',
  ] as const;
  /** In the table's order: [search magnifier, search X, duplicate chosen, delete chosen]. */
  protected readonly tableIcons = [
    '/assets/images/GeneralIcon_Search.svg',
    '/assets/images/GeneralIcon_Clear.svg',
    '/assets/images/GeneralIcon_DuplicateSelected.svg',
    '/assets/images/GeneralIcon_DeleteSelected.svg',
  ] as const;
  /** In the select's order: [open, previous month, next month]. */
  protected readonly dateFilterIcons = [
    '/assets/images/GeneralIcon_DateFilterOpen.svg',
    '/assets/images/GeneralIcon_Previous.svg',
    '/assets/images/GeneralIcon_Next.svg',
  ] as const;
  private readonly dateFilterTexts = toSignal(
    this.translateService.stream('management.bookings.reservations.date_filter') as Observable<
      ReservationsTexts['date_filter']
    >,
    {
      initialValue: {
        all: '',
        today: '',
        this_week: '',
        next_seven_days: '',
        next_month: '',
        next_six_months: '',
      },
    },
  );
  protected readonly dateOptions = computed<readonly DateRangeSelectOption[]>(() => {
    const texts = this.dateFilterTexts();
    const today = this.dateAdapter.today();
    return [
      { label: texts.all, range: null },
      { label: texts.today, range: todayPeriod(today) },
      { label: texts.this_week, range: thisWeekPeriod(today) },
      { label: texts.next_seven_days, range: nextWeekPeriod(today) },
      { label: texts.next_month, range: nextMonthsPeriod(today, 1) },
      { label: texts.next_six_months, range: nextMonthsPeriod(today, 6) },
    ];
  });
  private readonly headers = toSignal(
    this.translateService.stream('management.bookings.reservations.table') as Observable<
      ReservationsTexts['table']
    >,
    {
      initialValue: {
        customer: '',
        date_from: '',
        date_to: '',
        payment_status: '',
        spots: '',
        total: '',
        balance_due: '',
      },
    },
  );
  private readonly isCustomersReadDenied = inject(PermissionBehaviour).isDenied(
    Permission.CustomersRead,
  );
  private readonly isAmountsDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsAmounts,
  );
  protected readonly columns = computed<readonly TableColumn<ReservationRow>[]>(() => [
    {
      field: 'customerName',
      header: this.headers().customer,
      width: 18,
      minWidth: COLUMN_MIN_WIDTHS.name,
      sortable: !this.isCustomersReadDenied(),
    },
    {
      field: 'dateFrom',
      header: this.headers().date_from,
      minWidth: COLUMN_MIN_WIDTHS.date,
      sortable: true,
    },
    {
      field: 'dateTo',
      header: this.headers().date_to,
      minWidth: COLUMN_MIN_WIDTHS.date,
      sortable: true,
    },
    {
      field: 'paymentStatus',
      header: this.headers().payment_status,
      minWidth: 12,
      width: 18,
      sortable: true,
    },
    { field: 'spotLabels', header: this.headers().spots, minWidth: 7, sortable: true },
    {
      field: 'total',
      header: this.headers().total,
      minWidth: COLUMN_MIN_WIDTHS.amount,
      sortable: !this.isAmountsDenied(),
    },
    {
      field: 'balanceDue',
      header: this.headers().balance_due,
      minWidth: COLUMN_MIN_WIDTHS.amount,
      sortable: !this.isAmountsDenied(),
    },
  ]);
  protected readonly isDeleteDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsDelete,
  );
  private readonly deleteAction = standardRowActions<ReservationRow>(
    {
      delete: ({ idBooking, customerName }) =>
        idBooking && this.askDelete([idBooking], customerName),
    },
    {},
    Permission.BookingsDelete,
  );
  private readonly openLabel = toSignal(
    this.translateService.stream('management.bookings.reservations.open') as Observable<string>,
    { initialValue: '' },
  );
  private readonly renewLabel = toSignal(
    this.translateService.stream('management.bookings.reservations.renew') as Observable<string>,
    { initialValue: '' },
  );
  private readonly isReadDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsRead);
  protected readonly isRenewDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsMove);
  protected readonly isRenewAsked = signal(false);
  protected readonly idBookingsToRenew = signal<readonly string[]>([]);
  protected readonly isRenewing = signal(false);
  protected readonly isRenewFailureShown = signal(false);
  /** One line for each booking not renewed, with its reason; none when the whole call failed. */
  protected readonly renewFailureLines = signal<readonly string[]>([]);
  /** How many were renewed out of the chosen ones, when some were and some were not. */
  protected readonly renewCount = signal<string | null>(null);
  protected readonly isRenewedShown = signal(false);
  protected readonly renewedCount = signal(0);
  private readonly renewProblem = signal<ApiProblem | null>(null);
  protected readonly renewProblemMessage = this.errorText.message(this.renewProblem);
  /** [no X, red cross]. */
  protected readonly failureIcons = ['', '/assets/images/GeneralIcon_CloseRed.svg'] as const;
  /** The rows of the pages read so far, to say which bookings were not renewed. */
  private readonly rowsById = new Map<string, ReservationRow>();
  protected readonly rowActions = computed<readonly TableRowAction<ReservationRow>[]>(() => [
    ...this.deleteAction(),
    {
      label: this.renewLabel(),
      icon: RENEW_ICON,
      action: ({ idBooking }) => idBooking && this.askRenew([idBooking]),
      isDisabled: () => this.isRenewDenied(),
    },
    {
      label: this.openLabel(),
      icon: OPEN_ICON,
      action: ({ idBooking }) => idBooking && this.open(idBooking),
      isDisabled: () => this.isReadDenied(),
    },
  ]);

  /** The texts are asked with each page: after a language change they are those of the new one. */
  protected readonly load: TableLoad<object, ReservationRow> = (request) =>
    this.reservations.bookingList(request).pipe(
      switchMap((page) =>
        (
          this.translateService.get(
            'management.bookings.reservations',
          ) as Observable<ReservationsTexts>
        ).pipe(
          map((texts) => {
            const locale = this.dateLanguage.locale();
            const day = new Intl.DateTimeFormat(locale, {
              ...DATE_FORMATS.display.dateInput,
              timeZone: 'UTC',
            });
            const price = new Intl.NumberFormat(locale, { style: 'currency', currency: CURRENCY });
            page.rows.forEach(({ idBooking, paymentStatus }) => {
              if (idBooking && paymentStatus && paymentStatus !== PaymentStatus.Unpaid) {
                this.idPaidBookings.add(idBooking);
              } else if (idBooking) {
                this.idPaidBookings.delete(idBooking);
              }
            });
            const rows = page.rows.map((item) => toRow(item, texts, day, price));
            rows.forEach((row) => row.idBooking && this.rowsById.set(row.idBooking, row));
            return { total: page.total, rows };
          }),
        ),
      ),
    );

  /** Some bookings may be gone meanwhile: the answer says which, the rest went to the trash. */
  /** Name and dates as the table shows them. */
  protected readonly bookingLabel = (idBooking: string): string => {
    const row = this.rowsById.get(idBooking);
    return row
      ? (this.translateService.instant(BOOKING_LABEL_TEXT, {
          name: isolated(row.customerName),
          from: isolated(row.dateFrom ?? NO_VALUE),
          to: isolated(row.dateTo ?? NO_VALUE),
        }) as string)
      : NO_VALUE;
  };

  protected clearFilters(): void {
    this.reservationFilters.set(new ReservationFilters());
    this.dateRange.set(null);
  }

  /** The trash of the Database page, which goes back here with its arrow. */
  protected openTrash(): void {
    void this.router.navigateByUrl(DATABASE_TRASH_URL, {
      state: { [TRASH_ORIGIN_STATE]: TrashOrigin.Reservations },
    });
  }

  protected showLoadError(error: unknown): void {
    this.loadProblem.set(toApiProblem(error));
  }

  protected askDelete(idBookings: readonly TableRowId[], customerName: string | null = null): void {
    if (idBookings.length > MAX_BULK_ITEMS) {
      this.isTooManyShown.set(true);
      return;
    }
    this.idBookingsToDelete.set(idBookings.map(String));
    this.customerNameToDelete.set(customerName);
    this.idPaidBookingsToCancel.set(
      idBookings.map(String).filter((idBooking) => this.idPaidBookings.has(idBooking)),
    );
    this.cancelling.set(true);
  }

  /** Done or not found, none of them stays chosen; the table shows them where they are now. */
  /** Also after an error: some bookings may already be in the trash. */
  protected afterDelete(table: { reload(): void }): void {
    this.forget(this.idBookingsToDelete());
    table.reload();
  }

  protected showDeleteFailure({ failed: [first] }: BulkResult): void {
    this.failure.set(first ? { status: 0, code: first.code } : null);
    this.isFailureShown.set(!!first);
  }

  protected askRenew(idBookings: readonly TableRowId[]): void {
    if (idBookings.length > MAX_BULK_ITEMS) {
      this.isTooManyShown.set(true);
      return;
    }
    this.idBookingsToRenew.set(idBookings.map(String));
    this.isRenewAsked.set(true);
  }

  /** Renewed or not, none of them stays chosen; after an error some may already be renewed. */
  protected async renew(table: { reload(): void }): Promise<void> {
    const idBookings = this.idBookingsToRenew();
    if (this.isRenewing() || !this.auth.user()?.propertyId || !idBookings.length) {
      return;
    }
    this.isRenewAsked.set(false);
    this.isRenewing.set(true);
    try {
      const { succeeded, failed } = await firstValueFrom(
        this.reservations.renewReservations(idBookings),
      );
      this.renewProblem.set(null);
      this.renewFailureLines.set(failed.map((failure) => this.renewFailureLine(failure)));
      this.renewedCount.set(succeeded.length);
      this.renewCount.set(
        succeeded.length && failed.length
          ? (this.translateService.instant(`${RENEW_FAILURE_TEXTS}.count`, {
              renewed: succeeded.length,
              total: succeeded.length + failed.length,
            }) as string)
          : null,
      );
    } catch (error: unknown) {
      const problem = toApiProblem(error);
      const [fieldError] = problem.errors ?? [];
      this.renewProblem.set(
        fieldError ? { ...problem, code: fieldError.code, args: fieldError.args } : problem,
      );
      this.renewFailureLines.set([]);
      this.renewedCount.set(0);
      this.renewCount.set(null);
    } finally {
      this.isRenewing.set(false);
    }
    this.forget(idBookings);
    const isFailed = this.renewProblem() !== null || this.renewFailureLines().length > 0;
    this.isRenewFailureShown.set(isFailed);
    this.isRenewedShown.set(!isFailed && this.renewedCount() > 0);
    table.reload();
  }

  protected exportFile(
    table: { currentRequest(): TablePageRequest | null },
    format: BookingListExportFormat,
  ): void {
    void this.download(table.currentRequest(), format);
  }

  /** "Esporta" saves the file, "Stampa" shows it in a new tab; both with what the table is showing. */
  private async download(
    request: TablePageRequest | null,
    format: BookingListExportFormat,
  ): Promise<void> {
    if (!request || this.exportingFormat()) {
      return;
    }
    const { search, filters, sortField, sortDirection } = request;
    const tab = format === BookingListExportFormat.Pdf ? this.fileDownload.openTab() : null;
    this.exportingFormat.set(format);
    try {
      const file = await firstValueFrom(
        this.reservations.exportBookingList({ search, filters, sortField, sortDirection, format }),
      );
      if (tab) {
        this.fileDownload.show(file, tab);
      } else {
        this.fileDownload.save(file, `${EXPORT_FALLBACK_NAME}.${format}`);
      }
    } catch (error: unknown) {
      tab?.close();
      this.downloadError.set(toApiProblem(error));
      this.isDownloadErrorShown.set(true);
    } finally {
      this.exportingFormat.set(null);
    }
  }

  private open(idBooking: string): void {
    void this.router.navigate(reservationDetailUrl(idBooking), {
      state: { [RESERVATION_ORIGIN_STATE]: ReservationDetailOrigin.Reservations },
    });
  }

  /** Name and dates as the table shows them, then the reason; the reason alone for a row not read. */
  private renewFailureLine({ id, code }: BulkFailure): string {
    const reason = RENEW_REASONS[code];
    const text = reason
      ? (this.translateService.instant(`${RENEW_FAILURE_TEXTS}.reasons.${reason}`) as string)
      : this.errorText.instant(code);
    const row = this.rowsById.get(id);
    return row
      ? (this.translateService.instant(`${RENEW_FAILURE_TEXTS}.line`, {
          name: isolated(row.customerName),
          from: isolated(row.dateFrom ?? NO_VALUE),
          to: isolated(row.dateTo ?? NO_VALUE),
          reason: text,
        }) as string)
      : text;
  }

  private forget(idBookings: readonly string[]): void {
    this.idSelectedBookings.update((idSelected) =>
      idSelected.filter((idSelectedBooking) => !idBookings.includes(String(idSelectedBooking))),
    );
  }
}

/** One filter per field with its chosen values; a field with no choice is left out. */
function pageFiltersOf(filters: ReservationFilters): PageFilter[] {
  const all: PageFilter[] = [
    { field: FilterField.PaymentStatus, value: [...filters.paymentStatuses] },
    { field: FilterField.SeasonalBooking, value: [...filters.seasonalBookings] },
    { field: FilterField.IdAffiliatedHotel, value: [...filters.idAffiliatedHotels] },
    { field: FilterField.IdGroup, value: [...filters.idGroups] },
    { field: FilterField.Expiring, value: [...filters.expiringPeriods] },
    { field: FilterField.Online, value: [...filters.onlineChannels] },
    { field: FilterField.VoucherBooking, value: [...filters.voucherBookings] },
    { field: FilterField.ReservationKind, value: [...filters.reservationKinds] },
  ];
  return all.filter(({ value }) => value.length);
}

function isolated(text: string): string {
  return `${ISOLATE_START}${text}${ISOLATE_END}`;
}

function toRow(
  item: ReservationItem,
  texts: ReservationsTexts,
  day: Intl.DateTimeFormat,
  price: Intl.NumberFormat,
): ReservationRow {
  const amountOf = (amount: number | null | undefined) =>
    typeof amount === 'number' ? price.format(amount) : NO_VALUE;
  const status =
    item.reservationStatus === ReservationStatus.Cancelled
      ? texts.payment_status.cancelled
      : item.paymentStatus && (texts.payment_status[item.paymentStatus] ?? item.paymentStatus);
  return {
    idBooking: item.idBooking,
    customerName: item.customerName ?? NO_VALUE,
    dateFrom: item.dateFrom ? day.format(new Date(item.dateFrom)) : null,
    dateTo: item.dateTo ? day.format(new Date(item.dateTo)) : null,
    paymentStatus: status ?? NO_VALUE,
    spotLabels: item.spotLabels?.length ? item.spotLabels.join(SPOT_SEPARATOR) : NO_VALUE,
    total: amountOf(item.total),
    balanceDue: amountOf(item.balanceDue),
  };
}
