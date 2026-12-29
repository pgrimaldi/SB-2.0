import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DateAdapter } from '@angular/material/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ReservationDetailBehaviour } from '../../../../../behaviours/bookings/reservation-detail.behaviour';
import { utcDayStart } from '../../../../../behaviours/dates/date-periods';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DateLanguageBehaviour } from '../../../../../behaviours/i18n/date-language.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import { ReservationExtra } from '../../../../../entities/bookings/reservation-extra';
import { LedgerEntryType } from '../../../../../entities/enums/ledger-entry-type';
import { LedgerSource } from '../../../../../entities/enums/ledger-source';
import { PaymentMode } from '../../../../../entities/enums/payment-mode';
import { ReservationPrint } from '../../../../../entities/enums/reservation-print';
import { UserRole } from '../../../../../entities/enums/user-role';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { LedgerEntry } from '../../../../../entities/payment/ledger-entry';
import { ReservationsService } from '../../../../../services/api/booking/reservations.service';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { ConfirmPopup } from '../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { NO_VALUE } from '../../../../shared/ui/texts/no-value';
import { ReservationPaymentPopup } from '../reservation-payment-popup/reservation-payment-popup';
import { ReservationExtraPopup } from '../reservation-extra-popup/reservation-extra-popup';
import { reservationFormatsOf } from '../reservation-formats';
import { ReservationPrintPopup } from '../reservation-print-popup/reservation-print-popup';

const EXTRA_TYPE = 'extra';

/** What the backend lets change or delete: not the refunds, nor what "Dividi conto" moved. */
const CHANGEABLE_TYPES: readonly (LedgerEntryType | null)[] = [
  LedgerEntryType.Deposit,
  LedgerEntryType.Payment,
];
const CHANGEABLE_SOURCES: readonly (LedgerSource | null)[] = [
  LedgerSource.Manual,
  LedgerSource.OnlineGateway,
  LedgerSource.PaymentLink,
];

/** A row of "Movimenti": a payment, or an extra of the booking with its description. */
interface MovementRow {
  id: string | null;
  type: LedgerEntryType | typeof EXTRA_TYPE | null;
  amount: number | null;
  /** At UTC midnight. */
  day: string | null;
  mode: PaymentMode | null;
  extra: ReservationExtra | null;
  entry: LedgerEntry | null;
}

/** The payments and the extras of the booking, and its receipts, each with its buttons. */
@Component({
  selector: 'app-reservation-payments',
  imports: [
    Button,
    ConfirmPopup,
    IconButton,
    ReservationPaymentPopup,
    ReservationExtraPopup,
    ReservationPrintPopup,
    TranslatePipe,
  ],
  templateUrl: './reservation-payments.html',
  styleUrl: './reservation-payments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationPayments {
  private readonly booking = inject(ReservationDetailBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  private readonly auth = inject(AuthBehaviour);
  private readonly isVoidDenied = inject(PermissionBehaviour).isDenied(Permission.PaymentsVoid);
  private readonly isRecordDenied = inject(PermissionBehaviour).isDenied(Permission.PaymentsRecord);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly prints = Object.values(ReservationPrint);
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly cancelIcon = ['/assets/images/GeneralIcon_CloseRed.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;

  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  /** From the oldest day; an extra comes before the payments of its day. */
  protected readonly movements = computed(() => {
    const { amount, day } = this.formats();
    const extras = (this.booking.reservation()?.extras ?? []).map((extra): MovementRow => ({
      id: extra.id,
      type: EXTRA_TYPE,
      amount: extra.amount,
      day: extra.date,
      mode: null,
      extra,
      entry: null,
    }));
    const payments = this.booking.entries().map((entry): MovementRow => ({
      id: entry.id,
      type: entry.type,
      amount: entry.amount,
      day: entry.occurredAt && utcDayStart(new Date(entry.occurredAt)),
      mode: entry.mode,
      extra: null,
      entry,
    }));
    return [...extras, ...payments]
      .sort((first, second) => (first.day ?? '').localeCompare(second.day ?? ''))
      .map((row) => ({
        ...row,
        amount: amount(row.amount) ?? NO_VALUE,
        day: day(row.day) ?? NO_VALUE,
      }));
  });
  protected readonly canChangeExtras = computed(
    () => this.booking.isEditable() && !this.booking.isSaving() && !this.isActing(),
  );
  private readonly canChangePayments = computed(
    () =>
      !this.booking.isGone() &&
      !!this.booking.reservation()?.amounts &&
      !this.booking.isLoading() &&
      !this.booking.isSaving() &&
      !this.isActing(),
  );
  protected readonly canAddDeposit = computed(
    () => this.canChangePayments() && !this.isRecordDenied(),
  );
  protected readonly isPaymentOpen = signal(false);
  /** `null` for a new deposit. */
  protected readonly entryToEdit = signal<LedgerEntry | null>(null);
  protected readonly entryToDelete = signal<LedgerEntry | null>(null);
  protected readonly entryToDeleteText = computed(() => ({
    amount: this.formats().amount(this.entryToDelete()?.amount ?? null),
  }));
  protected readonly isExtraOpen = signal(false);
  /** `null` for a new one. */
  protected readonly extraToEdit = signal<ReservationExtra | null>(null);
  protected readonly extraToDelete = signal<ReservationExtra | null>(null);
  protected readonly extraToDeleteText = computed(() => ({
    description: this.extraToDelete()?.description,
    amount: this.formats().amount(this.extraToDelete()?.amount ?? null),
  }));
  private readonly deleteProblem = signal<ApiProblem | null>(null);
  protected readonly deleteErrorMessage = this.errorText.message(this.deleteProblem);
  protected readonly entriesErrorMessage = this.errorText.message(this.booking.entriesProblem);
  protected readonly isActing = this.booking.isActing;
  protected readonly receiptsShown = computed(() =>
    (this.booking.reservation()?.receipts ?? []).map((receipt) => ({
      id: receipt.id,
      date: this.formats().localDay(receipt.issuedAt),
      time: this.formats().time(receipt.issuedAt),
      amount: this.formats().amount(receipt.amount) ?? NO_VALUE,
      isCancelled: receipt.isCancelled === true,
    })),
  );
  protected readonly hasReceipt = computed(() =>
    this.receiptsShown().some(({ isCancelled }) => !isCancelled),
  );
  protected readonly canPrint = computed(
    () =>
      !this.booking.isGone() &&
      !!this.booking.reservation()?.amounts &&
      this.booking.entriesProblem() === null,
  );

  protected canDeleteEntry({ type, source }: LedgerEntry): boolean {
    return (
      this.canChangePayments() &&
      !this.isVoidDenied() &&
      CHANGEABLE_TYPES.includes(type) &&
      CHANGEABLE_SOURCES.includes(source)
    );
  }

  /** The backend lets the daily cashier change only the payments of today. */
  protected canEditEntry(entry: LedgerEntry): boolean {
    return (
      this.canDeleteEntry(entry) &&
      (this.auth.user()?.role !== UserRole.DailyCashOperator ||
        (entry.occurredAt !== null &&
          this.dateAdapter.sameDate(new Date(entry.occurredAt), this.dateAdapter.today())))
    );
  }

  protected openPayment(entry: LedgerEntry | null): void {
    this.entryToEdit.set(entry);
    this.isPaymentOpen.set(true);
  }

  protected askDeleteEntry(entry: LedgerEntry): void {
    this.deleteProblem.set(null);
    this.entryToDelete.set(entry);
  }

  protected deleteEntry(): void {
    const idEntry = this.entryToDelete()?.id ?? null;
    if (idEntry === null) {
      return;
    }
    this.deleteProblem.set(null);
    this.booking.runEntry(
      this.reservations.deletePaymentEntry(idEntry),
      () => this.entryToDelete.set(null),
      (problem) => this.deleteProblem.set(problem),
    );
  }

  protected openExtra(extra: ReservationExtra | null): void {
    this.extraToEdit.set(extra);
    this.isExtraOpen.set(true);
  }

  protected askDeleteExtra(extra: ReservationExtra): void {
    this.deleteProblem.set(null);
    this.extraToDelete.set(extra);
  }

  protected deleteExtra(): void {
    const idExtra = this.extraToDelete()?.id ?? null;
    if (idExtra === null) {
      return;
    }
    this.deleteProblem.set(null);
    this.booking.run(
      (idReservation) => this.reservations.deleteExtra(idReservation, idExtra),
      () => this.extraToDelete.set(null),
      (problem) => this.deleteProblem.set(problem),
    );
  }

  protected readEntriesAgain(): void {
    this.booking.readEntriesAgain();
  }
}
