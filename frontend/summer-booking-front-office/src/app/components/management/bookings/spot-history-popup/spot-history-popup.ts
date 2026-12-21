import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialogConfig } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, map, tap } from 'rxjs';
import { DateLanguageBehaviour } from '../../../../behaviours/i18n/date-language.behaviour';
import { SpotHistoryItem } from '../../../../entities/bookings/spot-history-item';
import { ReservationStatus } from '../../../../entities/enums/reservation-status';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import { BasePopup } from '../../../shared/ui/dialogs/base-popup/base-popup';
import { FilledSelect } from '../../../shared/ui/selects/filled-select/filled-select';
import { SelectOption } from '../../../shared/ui/selects/select/select';
import {
  TABLE_PAGE_SIZE,
  Table,
  TableColumn,
  TableLoad,
  TableRowAction,
  TableTexts,
} from '../../../shared/ui/tables/table/table';
import { NO_VALUE } from '../../../shared/ui/texts/no-value';
import { COLUMN_MIN_WIDTHS } from '../../column-min-widths';
import { ReadErrorPopup } from '../../read-error-popup/read-error-popup';
import {
  ReservationFormats,
  reservationFormatsOf,
} from '../reservation-detail/reservation-formats';

/** Translation group `management.bookings.spot_history`. */
type SpotHistoryTexts = Readonly<
  Record<
    'customer' | 'from' | 'to' | 'spot' | 'total' | 'balance_due' | 'cancelled' | 'open',
    string
  >
>;

/** The row as the table shows it: days and amounts already written in the current language. */
type SpotHistoryRow = Readonly<
  Record<'customerName' | 'from' | 'to' | 'spotLabels' | 'total' | 'balanceDue', string>
> & { id: string | null };

const SPOT_SEPARATOR = ', ';

/**
 * "Storico": all the bookings of a spot, past, current and future, each with "Apri". With more than
 * one spot to look at, the user chooses which.
 */
@Component({
  selector: 'app-spot-history-popup',
  imports: [FilledSelect, ReadErrorPopup, Table, TranslatePipe],
  templateUrl: './spot-history-popup.html',
  styleUrl: './spot-history-popup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The popup is rendered by Material in an overlay outside this component.
  encapsulation: ViewEncapsulation.None,
})
export class SpotHistoryPopup extends BasePopup {
  /** The spots by their id. */
  readonly spots = input<readonly SelectOption[]>([]);
  /** The booking on the page, which has no "Apri"; `null` where none is open. */
  readonly idCurrentReservation = input<string | null>(null);
  /** The id of the booking to open. */
  readonly opened = output<string>();

  private readonly reservations = inject(ReservationsService);
  private readonly translateService = inject(TranslateService);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));

  protected readonly idSpot = linkedSignal<string | null>(() => this.spots().at(0)?.value ?? null);
  protected readonly params = computed(() => {
    const idSpot = this.idSpot();
    return idSpot === null ? null : { idSpot };
  });
  /** Fewer bookings than a page of the table: the popup is only as tall as they need. */
  protected readonly isShort = signal(true);
  protected readonly loadProblem = signal<ApiProblem | null>(null);

  private readonly texts = toSignal(
    this.translateService.stream(
      'management.bookings.spot_history',
    ) as Observable<SpotHistoryTexts>,
  );
  private readonly allTableTexts = toSignal(
    this.translateService.stream('table') as Observable<TableTexts>,
  );
  /** The column of "Apri" has no title. */
  protected readonly tableTexts = computed<TableTexts>(() => ({
    ...this.allTableTexts(),
    actions: {},
  }));
  protected readonly columns = computed<readonly TableColumn<SpotHistoryRow>[]>(() => {
    const texts = this.texts();
    return [
      {
        field: 'customerName',
        header: texts?.customer ?? '',
        minWidth: COLUMN_MIN_WIDTHS.name,
        width: 24,
      },
      { field: 'from', header: texts?.from ?? '', minWidth: COLUMN_MIN_WIDTHS.date },
      { field: 'to', header: texts?.to ?? '', minWidth: COLUMN_MIN_WIDTHS.date },
      { field: 'spotLabels', header: texts?.spot ?? '', minWidth: 7 },
      { field: 'total', header: texts?.total ?? '', minWidth: COLUMN_MIN_WIDTHS.amount },
      { field: 'balanceDue', header: texts?.balance_due ?? '', minWidth: COLUMN_MIN_WIDTHS.amount },
    ];
  });
  protected readonly rowActions = computed<readonly TableRowAction<SpotHistoryRow>[]>(() => [
    {
      label: '',
      icon: '',
      text: this.texts()?.open,
      action: ({ id }) => id && this.opened.emit(id),
      isHidden: ({ id }) => id === this.idCurrentReservation(),
    },
  ]);

  protected readonly load: TableLoad<{ idSpot: string }, SpotHistoryRow> = ({
    idSpot,
    page,
    pageSize,
  }) =>
    this.reservations.spotHistory(idSpot, { page, pageSize }).pipe(
      tap(({ total }) => this.isShort.set(total <= TABLE_PAGE_SIZE)),
      map(({ total, rows }) => ({
        total,
        rows: rows.map((item) => rowOf(item, this.formats(), this.texts()?.cancelled ?? '')),
      })),
    );

  /** An empty list would say the spot has no bookings: the error takes its place, Riprova opens it again. */
  protected showLoadError(error: unknown): void {
    this.loadProblem.set(toApiProblem(error));
    this.close();
  }

  protected dialogConfig(): MatDialogConfig {
    return {
      width: 'min(58rem, 90vw)',
      maxWidth: 'none',
      panelClass: 'spot__history__popup__panel',
      // No "Apri" looks focused when the popup opens.
      autoFocus: 'dialog',
    };
  }
}

/** Nothing is due for a cancelled booking: the word takes the place of the amount. */
function rowOf(
  item: SpotHistoryItem,
  formats: ReservationFormats,
  cancelledText: string,
): SpotHistoryRow {
  return {
    id: item.id,
    customerName: item.customerName ?? NO_VALUE,
    from: formats.day(item.from) ?? NO_VALUE,
    to: formats.day(item.to) ?? NO_VALUE,
    spotLabels: item.spotLabels.join(SPOT_SEPARATOR) || NO_VALUE,
    total: formats.amount(item.total) ?? NO_VALUE,
    balanceDue:
      item.status === ReservationStatus.Cancelled
        ? cancelledText
        : (formats.amount(item.balanceDue) ?? NO_VALUE),
  };
}
