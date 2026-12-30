import { HttpStatusCode } from '@angular/common/http';
import { Injectable, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  Observable,
  Subscription,
  catchError,
  defer,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
} from 'rxjs';
import { comparableJson } from '../../components/shared/forms/text-comparison';
import { rangesOverlap } from '../../components/shared/forms/validators';
import { SelectOption } from '../../components/shared/ui/selects/select/select';
import { Permission } from '../../entities/auth/permission';
import { SpotStay } from '../../entities/beachmap/spot-stay';
import { AgreementPriceLists } from '../../entities/bookings/agreement-price-lists';
import { RepeatBlock } from '../../entities/bookings/repeat-block';
import { Reservation } from '../../entities/bookings/reservation';
import { ReservationDetailDraft } from '../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../entities/bookings/reservation-detail-service';
import { ReservationSpotDraft } from '../../entities/bookings/reservation-spot-draft';
import { SaveReservationRequest } from '../../entities/bookings/save-reservation-request';
import { SpotPeriod } from '../../entities/bookings/spot-period';
import { DayPart } from '../../entities/enums/day-part';
import { ReservationStatus } from '../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { ApiProblem } from '../../entities/errors/api-problem';
import { LedgerEntry } from '../../entities/payment/ledger-entry';
import { ReservationsService } from '../../services/api/booking/reservations.service';
import { CatalogService } from '../../services/api/catalog/catalog.service';
import { PriceListService } from '../../services/api/catalog/price-list.service';
import { toApiProblem } from '../../services/api/errors/to-api-problem';
import { onlyFieldsOf } from '../../services/api/only-fields-of';
import { AuthBehaviour } from '../auth/auth.behaviour';
import { PermissionBehaviour } from '../auth/permission.behaviour';
import { ErrorTextBehaviour } from '../errors/error-text.behaviour';
import { DropdownList } from '../forms/dropdown-list';
import { PhonePrefixBehaviour } from '../i18n/phone-prefix.behaviour';
import { firstFieldProblemOf } from '../validation/api-field-errors';
import {
  canSendServices,
  draftOf,
  isServiceAsRead,
  periodAdditionalsOf,
  periodLineOf,
  spotDraftOf,
  spotTermsOf,
} from './reservation-draft';
import { saveRequestOf } from './reservation-request';

/** Someone else changed the booking, or what is saved with it, after it was read. */
export function isVersionConflict({ code }: ApiProblem): boolean {
  return (
    code === ApiErrorCode.BookingVersionConflict || code === ApiErrorCode.ResourceVersionConflict
  );
}

/** The booking on the page is no longer there, or was cancelled after it was read. */
export function isReservationGone({ code }: Pick<ApiProblem, 'code'>): boolean {
  return (
    code === ApiErrorCode.BookingReservationNotFound ||
    code === ApiErrorCode.BookingReservationCancelled
  );
}

export function isNotFoundOrConflict({ status }: ApiProblem): boolean {
  return status === HttpStatusCode.NotFound || status === HttpStatusCode.Conflict;
}

/** The days, and the part of the day, in which a spot is booked. */
type SpotDays = Pick<ReservationDetailLine, 'spotId' | 'from' | 'to' | 'dayPart'>;

function spotDaysKey({ spotId, from, to, dayPart }: SpotDays): string {
  return [spotId, from, to, dayPart ?? DayPart.FullDay].join();
}

/**
 * Provided by the page of a booking: the booking open, its changes not saved yet and what more parts
 * of the page read. The page and its parts share one instance, which goes with the page; each part
 * keeps its own logic and makes its calls with `run`, `runEntry`, `send` or `saveAsRead`, one at a
 * time.
 */
@Injectable()
export class ReservationDetailBehaviour implements OnDestroy {
  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly catalog = inject(CatalogService);
  private readonly priceLists = inject(PriceListService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly phonePrefix = inject(PhonePrefixBehaviour);
  private readonly isWriteDenied = inject(PermissionBehaviour).isDenied(Permission.BookingsWrite);
  private readonly isPricingDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsPricing,
  );
  private readonly isWalletDenied = inject(PermissionBehaviour).isDenied(Permission.WalletUse);

  private readonly idProperty = computed(() => this.auth.user()?.propertyId ?? null);
  private readonly reservationValue = signal<Reservation | null>(null);
  readonly reservation = this.reservationValue.asReadonly();
  readonly idReservation = computed(() => this.reservation()?.id ?? null);
  private readonly addedLines = signal<readonly ReservationDetailLine[]>([]);
  /** The lines of the booking, then those that only the form has; each spot of the form has its own. */
  readonly lines = computed<readonly ReservationDetailLine[]>(() => [
    ...(this.reservation()?.lines ?? []),
    ...this.addedLines(),
  ]);
  /** A booking not saved yet has no id. */
  readonly isNew = computed(() => this.reservation() !== null && this.idReservation() === null);
  /**
   * The customer of a booking, also of a new one started from it, never changes: its details are
   * corrected in its card.
   */
  readonly isCustomerFixed = computed(() => !!this.reservation()?.customer);
  /** In the trash or cancelled, or none open. */
  readonly isGone = computed(() => {
    const reservation = this.reservation();
    return (
      !reservation ||
      reservation.isTrashed === true ||
      reservation.status === ReservationStatus.Cancelled
    );
  });

  /** The values of the form of the page. */
  readonly draft = signal(new ReservationDetailDraft());
  private readonly savedDraftValue = signal(this.draft());
  /** The form as the booking was read or saved. */
  readonly savedDraft = this.savedDraftValue.asReadonly();
  /** The spots of the form without those taken away with the bin. */
  readonly spotsLeft = computed(() => this.draft().spots.filter(({ isRemoved }) => !isRemoved));
  /** First and last day of the spots of the form, or of a booking of services alone. */
  readonly stay = computed(() => {
    const spots = this.spotsLeft();
    const days = (spots.length ? spots : [this.reservation()])
      .flatMap((period) => [period?.from ?? null, period?.to ?? null])
      .filter((day): day is string => day !== null)
      .sort();
    return { from: days.at(0) ?? null, to: days.at(-1) ?? null };
  });
  /** The booking has services that cannot be sent back: they all stay as they are. */
  readonly areServicesFixed = computed(() => {
    const reservation = this.reservation();
    return reservation !== null && !canSendServices(reservation);
  });
  /** Without spots nor services to send the backend refuses the booking: it needs a spot. */
  readonly isSpotMissing = computed(
    () => !this.spotsLeft().length && (this.areServicesFixed() || !this.draft().services.length),
  );
  /** The spots known to be free in their days: those of the booking as saved and those just chosen among the free ones. */
  private readonly freeSpotDays = signal<ReadonlySet<string>>(new Set());
  /** What the spots cost with the changes of the form is refused, for a reason that Salva would repeat. */
  readonly isPriceRefused = signal(false);
  readonly hasUnsavedChanges = computed(
    () => comparableJson(this.draft()) !== comparableJson(this.savedDraft()),
  );

  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  private readonly isActingValue = signal(false);
  /** A part of the page is making its call. */
  readonly isActing = this.isActingValue.asReadonly();
  private acting?: Subscription;

  private readonly entriesValue = signal<readonly LedgerEntry[]>([]);
  /** The payments of the booking, read with it. */
  readonly entries = this.entriesValue.asReadonly();
  private readonly entriesProblemValue = signal<ApiProblem | null>(null);
  /** Why the payments could not be read again after a change. */
  readonly entriesProblem = this.entriesProblemValue.asReadonly();

  private readonly reloadsValue = signal(0);
  /** Changes when the booking is to be read again. */
  readonly reloads = this.reloadsValue.asReadonly();
  private isConflictPending = false;

  /**
   * Only a booking read whole can be saved: in the trash, cancelled or without its amounts (manual
   * prices and price applied come only with `bookings.amounts`) the backend would refuse it or lose
   * what the page could not read.
   */
  readonly isEditable = computed(
    () =>
      !this.isGone() &&
      !this.isLoading() &&
      !this.isWriteDenied() &&
      this.reservation()?.amounts !== null,
  );
  /** The manual discount and the surcharge are prices: they need what Salva needs and `bookings.pricing`. */
  readonly canChangePrices = computed(() => this.isEditable() && !this.isPricingDenied());
  /** The prepaid card of the customer can pay services of a saved booking, or get back what it paid. */
  readonly canPayWithCard = computed(
    () =>
      this.isEditable() &&
      !this.isNew() &&
      !!this.reservation()?.customer?.id &&
      !this.isActing() &&
      !this.isSaving() &&
      !this.isWalletDenied(),
  );

  readonly agreementPartners = new DropdownList(
    () => this.reservations.agreementPartnerCombobox(),
    this.errorText,
  );
  readonly agreementOptions = computed<readonly SelectOption[]>(() =>
    this.agreementPartners.items().map((partner) => ({ value: partner.id, label: partner.value })),
  );
  readonly packages = new DropdownList(() => this.priceLists.packageCombobox(), this.errorText);
  readonly packageOptions = computed<readonly SelectOption[]>(() =>
    this.packages.items().map((item) => ({ value: item.id, label: item.value })),
  );
  /** The additional items of the property, for the menu of its packages. */
  readonly additionalItems = new DropdownList(
    () => this.priceLists.additionalItemCombobox(),
    this.errorText,
  );
  readonly agreementPriceLists = new DropdownList(
    () => this.priceLists.agreementPriceListCombobox(),
    this.errorText,
  );
  /** The names of the packages and of the additional items, of the property and of the hotels. */
  readonly priceListNames = computed<ReadonlyMap<string, string>>(() => {
    const ofHotels = this.agreementPriceLists
      .items()
      .flatMap(({ priceList, voucher }) => [priceList, voucher])
      .flatMap((list) => (list ? [...list.packages, ...list.additionals] : []));
    return new Map(
      [...this.packages.items(), ...this.additionalItems.items(), ...ofHotels].map(
        ({ id, value }) => [id, value],
      ),
    );
  });
  /** The data of the property, read once for the popups that show them; after an error it is read again. */
  readonly bathhouse = defer(() => this.catalog.bathhouseConfigurationGeneral()).pipe(
    shareReplay(1),
  );

  constructor() {
    effect(() => {
      if (this.idProperty() !== null) {
        untracked(() => {
          this.agreementPartners.load();
          this.packages.load();
          this.additionalItems.load();
          this.agreementPriceLists.load();
        });
      }
    });
  }

  /** The form starts again from the booking read or saved. */
  show(reservation: Reservation, draft = draftOf(reservation)): void {
    this.savedDraftValue.set(draft);
    this.draft.set(draft);
    this.addedLines.set([]);
    const { dayPart } = draft;
    const saved = reservation.lines.filter(({ id }) => id !== null);
    this.freeSpotDays.set(new Set(saved.map((line) => spotDaysKey({ ...line, dayPart }))));
    this.reservationValue.set(reservation);
  }

  showEntries(entries: readonly LedgerEntry[]): void {
    this.entriesValue.set(entries);
    this.entriesProblemValue.set(null);
  }

  /** No booking open: its read failed. */
  clear(): void {
    this.reservationValue.set(null);
    this.showEntries([]);
    this.discardChanges();
  }

  discardChanges(): void {
    this.draft.set(this.savedDraft());
    this.addedLines.set([]);
  }

  /** What a part of the page changes of a line of a booking not saved yet; the form stays as it is. */
  changeLine(line: ReservationDetailLine, change: Partial<ReservationDetailLine>): void {
    const changed = (lines: readonly ReservationDetailLine[]) =>
      lines.map((other) => (other === line ? { ...line, ...change } : other));
    this.reservationValue.update(
      (reservation) => reservation && { ...reservation, lines: changed(reservation.lines) },
    );
    this.addedLines.update(changed);
  }

  /** Chosen among the free ones: it is not asked again whether it is, until its days change. */
  keepAsFree(...spots: readonly SpotDays[]): void {
    this.freeSpotDays.update((free) => new Set([...free, ...spots.map(spotDaysKey)]));
  }

  /** The days for which to ask whether the spot of the form is free; none when it is already known. */
  stayToCheck({ spotId, from, to }: ReservationSpotDraft): SpotStay | undefined {
    const dayPart = this.draft().dayPart ?? DayPart.FullDay;
    return !spotId ||
      !from ||
      !to ||
      to < from ||
      this.freeSpotDays().has(spotDaysKey({ spotId, from, to, dayPart }))
      ? undefined
      : { from, to, dayPart, excludeReservationId: this.idReservation() };
  }

  /** A spot more in the form, free in its days, with no package yet. The booking changes with Salva. */
  addSpot(spot: Partial<ReservationDetailLine>): void {
    const line = { ...new ReservationDetailLine(), dayPart: this.draft().dayPart, ...spot };
    const index = this.lines().length;
    this.keepAsFree(line);
    this.addedLines.update((others) => [...others, line]);
    this.draft.update((draft) => ({
      ...draft,
      spots: [...draft.spots, spotDraftOf(line, index)],
    }));
  }

  /**
   * The spots of the form with days in common with those given: the backend refuses the same spot
   * twice in a day, even an area with seats left. `exceptLine` is the spot that asks.
   */
  spotIdsTakenOn(
    startsOn: string | null,
    endsOn: string | null,
    exceptLine?: number,
  ): ReadonlySet<string> {
    return new Set(
      this.spotsLeft().flatMap(({ line, spotId, from, to }) =>
        spotId !== null &&
        line !== exceptLine &&
        rangesOverlap({ startsOn, endsOn }, { startsOn: from, endsOn: to })
          ? [spotId]
          : [],
      ),
    );
  }

  /**
   * A service added or changed on a day that is not of the booking. The others keep their day also
   * when the booking changes its own.
   */
  isServiceOutsideStay(service: ReservationDetailService): boolean {
    const { from, to } = this.stay();
    const { date } = service;
    return (
      date !== null &&
      ((from !== null && date < from) || (to !== null && date > to)) &&
      !isServiceAsRead(service, this.savedDraft().services)
    );
  }

  /**
   * As the backend: a spot goes without a package, of the property or of the hotel, only with a voucher,
   * or when it was read without one, its price agreed in the old management system, and nothing of it
   * changes.
   */
  needsPackage(spot: ReservationSpotDraft): boolean {
    const line = this.lines()[spot.line];
    if (!line || spot.hasVoucher) {
      return false;
    }
    const draft = this.draft();
    const saved = this.savedDraft();
    return (
      line.id === null ||
      line.priceListId !== null ||
      line.agreementPriceListId !== null ||
      line.voucherPriceListId !== null ||
      draft.dayPart !== saved.dayPart ||
      draft.seasonal !== saved.seasonal ||
      comparableJson(spot) !== comparableJson(saved.spots.at(spot.line))
    );
  }

  /** The price lists of a hotel; `null` when it has none, or they are not read yet. */
  priceListsOf(agreementPartnerId: string | null): AgreementPriceLists | null {
    return (
      this.agreementPriceLists
        .items()
        .find(({ idAgreementPartner }) => idAgreementPartner === agreementPartnerId) ?? null
    );
  }

  /** The package of a spot is one of the hotel, or is to be chosen among them. */
  usesAgreementPriceList(spot: ReservationSpotDraft): boolean {
    return (
      spot.agreementPriceListId !== null ||
      (spot.priceListId === null && !!this.priceListsOf(spot.agreementPartnerId)?.priceList)
    );
  }

  /**
   * The spot of the form stays only in `periods`, in which it is free, one spot for each in its place,
   * all as it was; with one period only its days change. The booking changes with Salva.
   */
  repeatSpot(
    repeated: ReservationSpotDraft,
    periods: readonly Pick<RepeatBlock, 'from' | 'to'>[],
  ): void {
    if (periods.length > 1) {
      this.arrangeSpots(
        [repeated],
        periods.map(({ from, to }) => ({ from: from ?? '', to: to ?? '', source: repeated })),
      );
      return;
    }
    const [{ from, to }] = periods;
    const { dayPart } = this.draft();
    this.keepAsFree({ spotId: repeated.spotId, from, to, dayPart });
    this.draft.update((draft) => ({
      ...draft,
      spots: draft.spots.map((spot) =>
        spot.line === repeated.line ? { ...spot, from, to } : spot,
      ),
    }));
  }

  /**
   * `replaced`, spots of the form, give way to `periods` in the place of the first one. A spot left as
   * it was, or back as in the booking saved, keeps all its data. The booking changes with Salva.
   * Returns the spots that took their place.
   */
  arrangeSpots(
    replaced: readonly ReservationSpotDraft[],
    periods: readonly SpotPeriod[],
  ): readonly ReservationSpotDraft[] {
    const lines = this.lines();
    const { dayPart } = this.draft();
    const added: ReservationDetailLine[] = [];
    const sources = new Set<number>();
    const spots = periods.map((period): ReservationSpotDraft => {
      const { from, to, source, spot } = period;
      const isFirst = !sources.has(source.line);
      sources.add(source.line);
      const kept = [source, ...this.savedDraft().spots].find(
        (other) =>
          !spot &&
          other.spotId === source.spotId &&
          other.from === from &&
          other.to === to &&
          spotTermsOf(other) === spotTermsOf(source),
      );
      if (kept) {
        return kept;
      }
      const line = periodLineOf(lines[source.line], period, isFirst);
      const { spotId } = line;
      const isLeft = replaced.some(
        (other) =>
          other.spotId === spotId &&
          other.from !== null &&
          other.to !== null &&
          other.from <= from &&
          to <= other.to,
      );
      if (spot || isLeft) {
        this.keepAsFree({ spotId, from, to, dayPart });
      }
      return {
        ...onlyFieldsOf(ReservationSpotDraft, source),
        line: lines.length + added.push(line) - 1,
        spotId,
        from,
        to,
        additionals: periodAdditionalsOf(source.additionals, period),
        voucherAdditionals: periodAdditionalsOf(source.voucherAdditionals, period),
      };
    });
    const [first, ...others] = replaced.map(({ line }) => line);
    this.addedLines.update((before) => [...before, ...added]);
    this.draft.update((draft) => ({
      ...draft,
      spots: draft.spots.flatMap((spot) =>
        spot.line === first ? spots : others.includes(spot.line) ? [] : spot,
      ),
    }));
    return spots;
  }

  reload(): void {
    this.reloadsValue.update((reloads) => reloads + 1);
  }

  /** Someone else changed the booking: it is read again and then the page says so. */
  reloadAfterConflict(): void {
    this.isConflictPending = true;
    this.reload();
  }

  /** Once for each conflict, when the booking is read again. */
  takeConflict(): boolean {
    const isPending = this.isConflictPending;
    this.isConflictPending = false;
    return isPending;
  }

  requestOf(reservation: Reservation, draft: ReservationDetailDraft): SaveReservationRequest {
    return saveRequestOf(reservation, this.lines(), draft, this.phonePrefix);
  }

  /** A call that answers with the booking: what the user changed and has not saved stays in the form. */
  run(
    call: (idReservation: string) => Observable<Reservation>,
    done: () => void,
    failed: (problem: ApiProblem) => void,
    isReadAgain = isNotFoundOrConflict,
  ): void {
    this.send(
      call,
      (reservation) => {
        this.showKeepingChanges(reservation);
        done();
      },
      failed,
      isReadAgain,
    );
  }

  /** As `run`, for a call that changes the payments too: they are read again before it ends. */
  runPayment(
    call: (idReservation: string) => Observable<Reservation>,
    done: () => void,
    failed: (problem: ApiProblem) => void,
    isReadAgain = isNotFoundOrConflict,
  ): void {
    this.run(
      (idReservation) =>
        call(idReservation).pipe(
          switchMap((reservation) => this.entriesOf(idReservation).pipe(map(() => reservation))),
        ),
      done,
      failed,
      isReadAgain,
    );
  }

  /**
   * As `run`, for a call on a payment, which does not answer with the booking: it is read again with its
   * payments. The change is done by then, so when that fails the page itself is read again.
   */
  runEntry(
    call: Observable<unknown>,
    done: () => void,
    failed: (problem: ApiProblem) => void,
    isReadAgain = isNotFoundOrConflict,
  ): void {
    this.send(
      (idReservation) =>
        call.pipe(
          switchMap(() =>
            forkJoin([
              this.reservations.reservation(idReservation),
              this.entriesOf(idReservation),
            ]).pipe(
              map(([reservation]) => reservation),
              catchError(() => of(null)),
            ),
          ),
        ),
      (reservation) => {
        if (reservation) {
          this.showKeepingChanges(reservation);
        } else {
          this.reload();
        }
        done();
      },
      failed,
      isReadAgain,
    );
  }

  readEntriesAgain(): void {
    this.send(
      (idReservation) => this.entriesOf(idReservation),
      () => undefined,
      () => undefined,
    );
  }

  /**
   * A call of a part of the page, apart from Salva and never together with another. After the errors
   * of `isReadAgain` the booking is read again, and the changes not saved yet are lost.
   */
  send<T>(
    call: (idReservation: string) => Observable<T>,
    done: (answer: T) => void,
    failed: (problem: ApiProblem) => void,
    isReadAgain = isNotFoundOrConflict,
  ): void {
    const idReservation = this.idReservation();
    if (idReservation === null || this.isActing() || this.isSaving()) {
      return;
    }
    this.isActingValue.set(true);
    this.acting?.unsubscribe();
    this.acting = call(idReservation).subscribe({
      next: (answer) => {
        this.isActingValue.set(false);
        done(answer);
      },
      error: (error: unknown) => {
        const problem = firstFieldProblemOf(toApiProblem(error));
        this.isActingValue.set(false);
        failed(problem);
        if (isReadAgain(problem)) {
          this.reload();
        }
      },
    });
  }

  /**
   * Saves the booking as read, with only `change`: what the user changed and has not saved stays in
   * the form, for Salva, also after an error. The booking is read again only when someone else changed
   * it meanwhile, as Salva does, or when it is gone.
   */
  saveAsRead(
    change: Partial<SaveReservationRequest>,
    done: () => void,
    failed: (problem: ApiProblem) => void,
  ): void {
    const reservation = this.reservation();
    if (!reservation || !this.isEditable()) {
      return;
    }
    const request = { ...this.requestOf(reservation, this.savedDraft()), ...change };
    this.run(
      (idReservation) =>
        this.reservations.saveReservation(idReservation, request, reservation.version),
      done,
      (problem) => {
        if (isVersionConflict(problem)) {
          this.reloadAfterConflict();
          done();
        } else {
          failed(problem);
        }
      },
      isReservationGone,
    );
  }

  private showKeepingChanges(reservation: Reservation): void {
    const draft = this.hasUnsavedChanges() ? this.draft() : null;
    const addedLines = this.addedLines();
    this.show(reservation);
    if (draft) {
      this.draft.set(draft);
      this.addedLines.set(addedLines);
    }
  }

  /** The change is already done: when only its payments cannot be read, the page says so in their box. */
  private entriesOf(idReservation: string): Observable<void> {
    return this.reservations.paymentEntries(idReservation).pipe(
      map((entries) => this.showEntries(entries)),
      catchError((error: unknown) => {
        this.entriesProblemValue.set(toApiProblem(error));
        return of(undefined);
      }),
    );
  }

  ngOnDestroy(): void {
    this.acting?.unsubscribe();
    this.agreementPartners.destroy();
    this.packages.destroy();
  }
}
