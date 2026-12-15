import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { HttpStatusCode } from '@angular/common/http';
import { Subscription, forkJoin, map, of } from 'rxjs';
import { AuthBehaviour } from '../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../behaviours/forms/dropdown-list';
import { DateLanguageBehaviour } from '../../../../behaviours/i18n/date-language.behaviour';
import { ReservationCustomerBox } from '../../../../components/management/bookings/reservation-detail/reservation-customer-box/reservation-customer-box';
import { ReservationEntrancesPopup } from '../../../../components/management/bookings/reservation-detail/reservation-entrances-popup/reservation-entrances-popup';
import { reservationFormatsOf } from '../../../../components/management/bookings/reservation-detail/reservation-formats';
import { ReservationPayments } from '../../../../components/management/bookings/reservation-detail/reservation-payments/reservation-payments';
import { ReservationSpotBox } from '../../../../components/management/bookings/reservation-detail/reservation-spot-box/reservation-spot-box';
import { ReservationSummary } from '../../../../components/management/bookings/reservation-detail/reservation-summary/reservation-summary';
import {
  Button,
  ButtonAppearance,
  ButtonSize,
} from '../../../../components/shared/ui/buttons/button/button';
import { Checkbox } from '../../../../components/shared/ui/checkboxes/checkbox/checkbox';
import { DATA_RELOAD } from '../../../../components/shared/ui/data/data-reload';
import { FilledTextarea } from '../../../../components/shared/ui/inputs/filled-textarea/filled-textarea';
import { SelectOption } from '../../../../components/shared/ui/selects/select/select';
import { PageSpinner } from '../../../../components/shared/ui/spinners/page-spinner/page-spinner';
import { SectionTitle } from '../../../../components/shared/ui/titles/section-title/section-title';
import { Permission } from '../../../../entities/auth/permission';
import { Reservation } from '../../../../entities/bookings/reservation';
import { ReservationMove } from '../../../../entities/bookings/reservation-move';
import { ReservationDetailOrigin } from '../../../../entities/enums/reservation-detail-origin';
import { ApiProblem } from '../../../../entities/errors/api-problem';
import { LedgerEntry } from '../../../../entities/payment/ledger-entry';
import { ReservationsService } from '../../../../services/api/booking/reservations.service';
import { toApiProblem } from '../../../../services/api/errors/to-api-problem';
import {
  RESERVATIONS_URL,
  RESERVATION_ID_PARAM,
  RESERVATION_ORIGIN_STATE,
} from '../../bookings-pages';

const BACK_URLS: Readonly<Record<ReservationDetailOrigin, string>> = {
  [ReservationDetailOrigin.Reservations]: RESERVATIONS_URL,
  [ReservationDetailOrigin.Beachmap]: '/beachmap',
};

/** Who opened the page, from the state of the navigation (kept by the browser on reload); the list by default. */
function originOf(state: unknown): ReservationDetailOrigin {
  const origin = (state as Record<string, unknown> | null)?.[RESERVATION_ORIGIN_STATE];
  return (
    Object.values(ReservationDetailOrigin).find((value) => value === origin) ??
    ReservationDetailOrigin.Reservations
  );
}

/**
 * The page of a booking, opened from the list of the bookings or from Mappa: what the booking is
 * (customer, spots, services, note) and what it costs (summary, payments, receipts, entrances).
 */
@Component({
  selector: 'app-reservation-detail',
  imports: [
    Button,
    Checkbox,
    FilledTextarea,
    PageSpinner,
    ReservationCustomerBox,
    ReservationEntrancesPopup,
    ReservationPayments,
    ReservationSpotBox,
    ReservationSummary,
    RouterLink,
    SectionTitle,
    TranslatePipe,
  ],
  templateUrl: './reservation-detail.html',
  styleUrl: './reservation-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationDetail implements OnDestroy {
  private readonly auth = inject(AuthBehaviour);
  private readonly reservations = inject(ReservationsService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly dateLanguage = inject(DateLanguageBehaviour);
  private readonly dataReload = inject(DATA_RELOAD, { optional: true });

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly backIcon = '/assets/images/GeneralIcon_Previous.svg';
  protected readonly closeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly addIcon = ['/assets/images/GeneralIcon_AddBlue.svg'] as const;
  protected readonly servicesIcon = ['/assets/images/Beachmap_Services.svg'] as const;
  protected readonly attachIcon = ['/assets/images/UserManagement_ActionAttachment.svg'] as const;

  protected readonly backUrl = BACK_URLS[originOf(inject(Location).getState())];
  private readonly idReservation = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get(RESERVATION_ID_PARAM))),
    { initialValue: null },
  );
  private readonly idProperty = computed(() => this.auth.user()?.propertyId ?? null);
  private readonly isAmountsDenied = inject(PermissionBehaviour).isDenied(
    Permission.BookingsAmounts,
  );
  private readonly reloads = signal(0);
  protected readonly reservation = signal<Reservation | null>(null);
  protected readonly entries = signal<readonly LedgerEntry[]>([]);
  protected readonly isLoading = signal(false);
  private readonly error = signal<ApiProblem | null>(null);
  protected readonly errorMessage = this.errorText.message(this.error);
  /** A booking that is gone (404) or that the user may not read (403) is not read again. */
  protected readonly isRetryUseless = computed(() => {
    const status = this.error()?.status;
    return status === HttpStatusCode.NotFound || status === HttpStatusCode.Forbidden;
  });
  protected readonly isEntrancesOpen = signal(false);
  protected readonly agreementPartners = new DropdownList(
    () => this.reservations.agreementPartnerCombobox(),
    this.errorText,
  );
  protected readonly agreementOptions = computed<readonly SelectOption[]>(() =>
    this.agreementPartners.items().map((partner) => ({ value: partner.id, label: partner.value })),
  );

  /** Only that day, as the backend counts it: not seasonal, first and last day the same. */
  protected readonly isDaily = computed(() => {
    const reservation = this.reservation();
    return !!reservation?.from && !reservation.isSeasonal && reservation.from === reservation.to;
  });
  /** The moves of the booking under the spot they brought the days to. */
  protected readonly movesByLine = computed(() => {
    const moves = new Map<string, ReservationMove[]>();
    const reservation = this.reservation();
    for (const move of reservation?.moves ?? []) {
      const line = reservation?.lines.find(
        ({ spotId, from, to }) =>
          spotId === move.toSpotId &&
          !!from &&
          !!to &&
          !!move.from &&
          from <= move.from &&
          move.from <= to,
      );
      if (line?.id) {
        moves.set(line.id, [...(moves.get(line.id) ?? []), move]);
      }
    }
    return moves;
  });
  private readonly formats = computed(() => reservationFormatsOf(this.dateLanguage.locale()));
  protected readonly lastEntrance = computed(() => {
    const enteredAt = this.reservation()?.entrances.at(0)?.enteredAt ?? null;
    return (
      enteredAt && {
        date: this.formats().localDay(enteredAt),
        time: this.formats().time(enteredAt),
      }
    );
  });
  protected readonly updated = computed(() => {
    const reservation = this.reservation();
    return reservation?.updatedAt
      ? {
          date: this.formats().localDay(reservation.updatedAt),
          time: this.formats().time(reservation.updatedAt),
          user: reservation.updatedByName,
        }
      : null;
  });

  constructor() {
    effect((onCleanup) => {
      this.reloads();
      this.dataReload?.();
      const idReservation = this.idReservation();
      const isAmountsDenied = this.isAmountsDenied();
      if (this.idProperty() === null || idReservation === null) {
        return;
      }
      const subscription = untracked(() => this.load(idReservation, isAmountsDenied));
      onCleanup(() => subscription.unsubscribe());
    });
    effect(() => {
      if (this.idProperty() !== null) {
        untracked(() => this.agreementPartners.load());
      }
    });
  }

  ngOnDestroy(): void {
    this.agreementPartners.destroy();
  }

  protected reload(): void {
    this.reloads.update((reloads) => reloads + 1);
  }

  private load(idReservation: string, isAmountsDenied: boolean): Subscription {
    this.error.set(null);
    this.isLoading.set(true);
    return forkJoin({
      reservation: this.reservations.reservation(idReservation),
      entries: isAmountsDenied ? of([]) : this.reservations.paymentEntries(idReservation),
    }).subscribe({
      next: ({ reservation, entries }) => {
        this.reservation.set(reservation);
        this.entries.set(entries);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.reservation.set(null);
        this.entries.set([]);
        this.error.set(toApiProblem(error));
        this.isLoading.set(false);
      },
    });
  }
}
