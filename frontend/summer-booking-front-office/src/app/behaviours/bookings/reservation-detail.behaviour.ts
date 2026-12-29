import { HttpStatusCode } from '@angular/common/http';
import { Injectable, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, Subscription, defer, shareReplay } from 'rxjs';
import { comparableJson } from '../../components/shared/forms/text-comparison';
import { SelectOption } from '../../components/shared/ui/selects/select/select';
import { Permission } from '../../entities/auth/permission';
import { RepeatBlock } from '../../entities/bookings/repeat-block';
import { Reservation } from '../../entities/bookings/reservation';
import { ReservationDetailDraft } from '../../entities/bookings/reservation-detail-draft';
import { ReservationDetailLine } from '../../entities/bookings/reservation-detail-line';
import { ReservationSpotDraft } from '../../entities/bookings/reservation-spot-draft';
import { SaveReservationRequest } from '../../entities/bookings/save-reservation-request';
import { ReservationStatus } from '../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../entities/errors/api-error-codes';
import { ApiProblem } from '../../entities/errors/api-problem';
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
import { draftOf, repeatedLinesOf } from './reservation-draft';
import { saveRequestOf } from './reservation-request';

/** Someone else changed the booking, or what is saved with it, after it was read. */
export function isVersionConflict({ code }: ApiProblem): boolean {
  return (
    code === ApiErrorCode.BookingVersionConflict || code === ApiErrorCode.ResourceVersionConflict
  );
}

/**
 * Provided by the page of a booking: the booking open, its changes not saved yet and what more parts
 * of the page read. The page and its parts share one instance, which goes with the page; each part
 * keeps its own logic and makes its calls with `run`, `send` or `saveAsRead`, one at a time.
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
  readonly hasUnsavedChanges = computed(
    () => comparableJson(this.draft()) !== comparableJson(this.savedDraft()),
  );

  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  private readonly isActingValue = signal(false);
  /** A part of the page is making its call. */
  readonly isActing = this.isActingValue.asReadonly();
  private acting?: Subscription;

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
        });
      }
    });
  }

  /** The form starts again from the booking read or saved. */
  show(reservation: Reservation, draft = draftOf(reservation)): void {
    this.savedDraftValue.set(draft);
    this.draft.set(draft);
    this.addedLines.set([]);
    this.reservationValue.set(reservation);
  }

  /** No booking open: its read failed. */
  clear(): void {
    this.reservationValue.set(null);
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

  /**
   * The spot of the form stays only in `periods`, one spot for each in its place, all as it was; with
   * one period only its days change. The booking changes with Salva.
   */
  repeatSpot(
    repeated: ReservationSpotDraft,
    periods: readonly Pick<RepeatBlock, 'from' | 'to'>[],
  ): void {
    const lines = this.lines();
    const added =
      periods.length > 1 ? repeatedLinesOf(lines[repeated.line], repeated, periods) : [];
    const spots = periods.map(({ from, to }, index): ReservationSpotDraft => {
      const line = added.at(index);
      return {
        ...onlyFieldsOf(ReservationSpotDraft, repeated),
        line: line ? lines.length + index : repeated.line,
        from,
        to,
        additionalQuantities: line
          ? line.additionals.map(({ quantity }) => quantity)
          : [...repeated.additionalQuantities],
      };
    });
    this.addedLines.update((others) => [...others, ...added]);
    this.draft.update((draft) => ({
      ...draft,
      spots: draft.spots.flatMap((spot) => (spot.line === repeated.line ? spots : spot)),
    }));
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
  ): void {
    this.send(
      call,
      (reservation) => {
        const draft = this.hasUnsavedChanges() ? this.draft() : null;
        const addedLines = this.addedLines();
        this.show(reservation);
        if (draft) {
          this.draft.set(draft);
          this.addedLines.set(addedLines);
        }
        done();
      },
      failed,
    );
  }

  /**
   * A call of a part of the page, apart from Salva and never together with another; a booking gone
   * (404) or cancelled meanwhile (409) is read again.
   */
  send<T>(
    call: (idReservation: string) => Observable<T>,
    done: (answer: T) => void,
    failed: (problem: ApiProblem) => void,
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
        if (
          problem.status === HttpStatusCode.NotFound ||
          problem.status === HttpStatusCode.Conflict
        ) {
          this.reload();
        }
      },
    });
  }

  /**
   * Saves the booking as read, with only `change`: what the user changed and has not saved stays in
   * the form, for Salva. A change made meanwhile by someone else reads the booking again, as Salva does.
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
    );
  }

  ngOnDestroy(): void {
    this.acting?.unsubscribe();
    this.agreementPartners.destroy();
    this.packages.destroy();
  }
}
