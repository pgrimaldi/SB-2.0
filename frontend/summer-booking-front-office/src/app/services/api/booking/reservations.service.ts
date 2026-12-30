import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { BookingListExportRequest } from '../../../entities/bookings/booking-list-export-request';
import { CardServiceInput } from '../../../entities/bookings/card-service-input';
import { CreateExtraRequest } from '../../../entities/bookings/create-extra-request';
import { CreateReservationRequest } from '../../../entities/bookings/create-reservation-request';
import { DeleteReservationsRequest } from '../../../entities/bookings/delete-reservations-request';
import { DeleteReservationsResult } from '../../../entities/bookings/delete-reservations-result';
import { MoveReservationRequest } from '../../../entities/bookings/move-reservation-request';
import { PayServicesWithCardRequest } from '../../../entities/bookings/pay-services-with-card-request';
import { RecordPaymentRequest } from '../../../entities/bookings/record-payment-request';
import { ReleaseDaysRequest } from '../../../entities/bookings/release-days-request';
import { ReleasedDay } from '../../../entities/bookings/released-day';
import { RepeatBlock } from '../../../entities/bookings/repeat-block';
import { RepeatPlanRequest } from '../../../entities/bookings/repeat-plan-request';
import { RenewResult } from '../../../entities/bookings/renew-result';
import { Reservation } from '../../../entities/bookings/reservation';
import { ReservationAdjustment } from '../../../entities/bookings/reservation-adjustment';
import { ReservationAttachment } from '../../../entities/bookings/reservation-attachment';
import { ReservationAdditionalInput } from '../../../entities/bookings/reservation-additional-input';
import { ReservationDetailAdditional } from '../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../entities/bookings/reservation-detail-service';
import { ReservationEntrance } from '../../../entities/bookings/reservation-entrance';
import { ReservationExtra } from '../../../entities/bookings/reservation-extra';
import { ReservationGuest } from '../../../entities/bookings/reservation-guest';
import { ReservationMove } from '../../../entities/bookings/reservation-move';
import { ReservationReceipt } from '../../../entities/bookings/reservation-receipt';
import { ReservationTable } from '../../../entities/bookings/reservation-table';
import { ReservationGroup } from '../../../entities/beachmap/reservation-group';
import { ReservationItem } from '../../../entities/bookings/reservation-item';
import { SplitReservationRequest } from '../../../entities/bookings/split-reservation-request';
import { SpotHistoryItem } from '../../../entities/bookings/spot-history-item';
import { UpdateExtraRequest } from '../../../entities/bookings/update-extra-request';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { DiscountVoucherComboboxItem } from '../../../entities/combobox/discount-voucher-combobox-item';
import { PaymentMode } from '../../../entities/enums/payment-mode';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { CreatePaymentLinkRequest } from '../../../entities/payment/create-payment-link-request';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
import { UpdateEntryRequest } from '../../../entities/payment/update-entry-request';
import { SaveReservationRequest } from '../../../entities/bookings/save-reservation-request';
import { readBlobError } from '../errors/read-blob-error';
import { onlyFieldsOf } from '../only-fields-of';
import { ifMatch } from '../versions/version-headers';
import { dayOf, timeOf, utcMidnightOf } from './booking-days';

/** "Storico" starts from the latest booking, also those still to come. */
const SPOT_HISTORY_ORDER = { sortBy: 'from', sortDir: 'desc' } as const;

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/reservations`;

  readonly bookingList = (request: PageRequest): Observable<Page<ReservationItem>> =>
    this.httpClient.post<Page<ReservationItem>>(`${this.endpoint}/booking-list`, request);

  /** The list with the search, filters and sorting of the table, as a file: its name is in `Content-Disposition`. */
  readonly exportBookingList = (
    request: BookingListExportRequest,
  ): Observable<HttpResponse<Blob>> =>
    this.httpClient
      .post(`${this.endpoint}/export-booking-list`, request, {
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(catchError(readBlobError));

  /** "Storico": the bookings of a spot, past, current and future, without those in the trash. */
  readonly spotHistory = (
    idSpot: string,
    { page, pageSize }: Pick<PageRequest, 'page' | 'pageSize'>,
  ): Observable<Page<SpotHistoryItem>> =>
    this.httpClient
      .get<{ total: number; items: SpotHistoryItem[] }>(this.endpoint, {
        params: { spotId: idSpot, page, pageSize, ...SPOT_HISTORY_ORDER },
      })
      .pipe(
        map(({ total, items }) => ({
          total,
          rows: items.map((item) => ({
            ...onlyFieldsOf(SpotHistoryItem, item),
            from: utcMidnightOf(item.from),
            to: utcMidnightOf(item.to),
          })),
        })),
      );

  /**
   * One booking with everything its page shows: its days at UTC midnight, its times as `14:00`. What
   * the answer leaves out is empty.
   */
  readonly reservation = (idReservation: string): Observable<Reservation> =>
    this.httpClient
      .get<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}`)
      .pipe(map(reservationOf));

  /** "Stampa": the summary of the booking as a PDF, made by the backend in the language of the request. */
  readonly reservationPdf = (idReservation: string): Observable<HttpResponse<Blob>> =>
    this.httpClient
      .get(`${this.endpoint}/${encodeURIComponent(idReservation)}/pdf`, {
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(catchError(readBlobError));

  /** "Nuova prenotazione": the answer is the booking with its id, number and prices. */
  readonly createReservation = (request: SaveReservationRequest): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(this.endpoint, {
        reservation: sentReservationOf(request),
      } satisfies CreateReservationRequest)
      .pipe(map(reservationOf));

  /**
   * Saves the whole booking with the version it was read with (`If-Match`); its days go as the
   * backend's `2027-07-15`. The answer is the booking as saved, with its new version.
   */
  readonly saveReservation = (
    idReservation: string,
    request: SaveReservationRequest,
    version: number | null,
  ): Observable<Reservation> =>
    this.httpClient
      .put<Reservation>(
        `${this.endpoint}/${encodeURIComponent(idReservation)}`,
        sentReservationOf(request),
        { headers: ifMatch(version === null ? null : String(version)) },
      )
      .pipe(map(reservationOf));

  /** Check-in of the booking: the answer is the booking with its new version. */
  readonly checkIn = (idReservation: string): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/check-in`, null)
      .pipe(map(reservationOf));

  /**
   * Check-out, also before the last day: its spots are free from today (the check-in too, when it
   * was missing). The answer is the booking with its new version.
   */
  readonly checkOut = (idReservation: string): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/check-out`, null)
      .pipe(map(reservationOf));

  /** "Pagato" on: what is left to pay is recorded at once as a payment of today; the mode may be missing. */
  readonly markPaid = (idReservation: string, mode: PaymentMode | null): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/mark-paid`, {
        mode,
      })
      .pipe(map(reservationOf));

  /** "Pagato" off: the payment it had recorded is voided. */
  readonly unmarkPaid = (idReservation: string): Observable<Reservation> =>
    this.httpClient
      .delete<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/mark-paid`)
      .pipe(map(reservationOf));

  /**
   * "Aggiungi acconto": a payment of the day chosen. Over what is left to pay it is refused (409
   * `booking.payment_exceeds_balance`) until `confirmOverBalance`.
   */
  readonly recordPayment = (
    idReservation: string,
    request: RecordPaymentRequest,
  ): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/payments`, {
        ...request,
        date: request.date && dayOf(request.date),
      } satisfies RecordPaymentRequest)
      .pipe(map(reservationOf));

  /** "Aggiungi extra": the answer, as those of its change and removal, is the booking with its new total. */
  readonly addExtra = (
    idReservation: string,
    request: CreateExtraRequest,
  ): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(this.extrasUrl(idReservation), {
        ...request,
        date: request.date && dayOf(request.date),
      })
      .pipe(map(reservationOf));

  /** The payment recorded with the extra stays as it is. */
  readonly updateExtra = (
    idReservation: string,
    idExtra: string,
    request: UpdateExtraRequest,
  ): Observable<Reservation> =>
    this.httpClient
      .put<Reservation>(`${this.extrasUrl(idReservation)}/${encodeURIComponent(idExtra)}`, {
        ...request,
        date: request.date && dayOf(request.date),
      })
      .pipe(map(reservationOf));

  /** The payment recorded with the extra stays. */
  readonly deleteExtra = (idReservation: string, idExtra: string): Observable<Reservation> =>
    this.httpClient
      .delete<Reservation>(`${this.extrasUrl(idReservation)}/${encodeURIComponent(idExtra)}`)
      .pipe(map(reservationOf));

  /** "Paga con tessera": the services join the booking already paid by the card of its customer. */
  readonly payServicesWithCard = (
    idReservation: string,
    { services, confirmCapacity }: PayServicesWithCardRequest,
  ): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(this.cardServicesUrl(idReservation), {
        services: services.map(sentServiceOf),
        confirmCapacity,
      } satisfies PayServicesWithCardRequest)
      .pipe(map(reservationOf));

  /** What the service cost goes back on the card. */
  readonly deleteCardService = (
    idReservation: string,
    idService: string,
  ): Observable<Reservation> =>
    this.httpClient
      .delete<Reservation>(
        `${this.cardServicesUrl(idReservation)}/${encodeURIComponent(idService)}`,
      )
      .pipe(map(reservationOf));

  /**
   * "Segnala ingresso": the customer came in today on a spot of the booking (`idLine`, a line of the
   * booking). Once a day: repeated, the backend writes nothing more.
   */
  readonly reportEntrance = (idReservation: string, idLine: string): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/entrances`, {
        lineId: idLine,
      })
      .pipe(map(reservationOf));

  /** "Prenotazione ripetuta": the periods of a spot on the days of the week asked; it saves nothing. */
  readonly repeatPlan = (request: RepeatPlanRequest): Observable<RepeatBlock[]> =>
    this.httpClient
      .post<{ blocks: RepeatBlock[] }>(`${this.endpoint}/repeat-plan`, {
        ...request,
        from: request.from && dayOf(request.from),
        to: request.to && dayOf(request.to),
      } satisfies RepeatPlanRequest)
      .pipe(
        map(({ blocks }) =>
          blocks.map(({ from, to, busyDays }) => ({
            from: utcMidnightOf(from) ?? '',
            to: utcMidnightOf(to) ?? '',
            busyDays: busyDays.flatMap((day) => utcMidnightOf(day) ?? []),
          })),
        ),
      );

  /** "Sposta prenotazione": some days in a row of a spot go to another one, priced again. */
  readonly moveReservation = (
    idReservation: string,
    request: MoveReservationRequest,
  ): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/move`, {
        ...request,
        from: request.from && dayOf(request.from),
        to: request.to && dayOf(request.to),
      } satisfies MoveReservationRequest)
      .pipe(map(reservationOf));

  /** The days of a move go back to the spot they came from, joined to those it still has. */
  readonly deleteMove = (idReservation: string, idMove: string): Observable<Reservation> =>
    this.httpClient
      .delete<Reservation>(
        `${this.endpoint}/${encodeURIComponent(idReservation)}/moves/${encodeURIComponent(idMove)}`,
      )
      .pipe(map(reservationOf));

  /** "Aggiungi assenze programmate": the days of a spot when the customer is not there. */
  readonly releaseDays = (
    idReservation: string,
    request: ReleaseDaysRequest,
  ): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}/released-days`, {
        ...request,
        dates: request.dates.map(dayOf),
      } satisfies ReleaseDaysRequest)
      .pipe(map(reservationOf));

  /** The days go back to the customer; those taken off the bill are paid again. */
  readonly withdrawReleasedDays = (
    idReservation: string,
    offerIds: readonly string[],
  ): Observable<Reservation> =>
    this.httpClient
      .post<Reservation>(
        `${this.endpoint}/${encodeURIComponent(idReservation)}/released-days/withdraw`,
        { offerIds },
      )
      .pipe(map(reservationOf));

  /**
   * "Dividi conto": a booking for each spot, with the same customer. The answer is the booking itself,
   * left with its first spot, then the new ones.
   */
  readonly splitReservation = (
    idReservation: string,
    request: SplitReservationRequest,
  ): Observable<Reservation[]> =>
    this.httpClient
      .post<{ reservations: Reservation[] }>(
        `${this.endpoint}/${encodeURIComponent(idReservation)}/split`,
        request,
      )
      .pipe(map(({ reservations }) => reservations.map(reservationOf)));

  /**
   * "Invia pagamento": makes the link the customer pays with, in place of the one still open, and
   * sends it by email. `false`: the link is there but the email did not leave.
   */
  readonly createPaymentLink = (
    idReservation: string,
    request: CreatePaymentLinkRequest,
  ): Observable<boolean> =>
    this.httpClient
      .post<{ lastSentAt: string | null }>(
        `${environment.apiBaseUrl}/payment/reservations/${encodeURIComponent(idReservation)}/payment-links`,
        request,
      )
      .pipe(map(({ lastSentAt }) => lastSentAt !== null));

  /** The payments, deposits and refunds of a booking, for users who can see the amounts. */
  readonly paymentEntries = (idReservation: string): Observable<LedgerEntry[]> =>
    this.httpClient
      .get<LedgerEntry[]>(
        `${environment.apiBaseUrl}/payment/reservations/${encodeURIComponent(idReservation)}/entries`,
      )
      .pipe(map((entries) => entries.map((entry) => onlyFieldsOf(LedgerEntry, entry))));

  /** Answers with the payment, under a new id: the backend writes it again. */
  readonly updatePaymentEntry = (
    idEntry: string,
    request: UpdateEntryRequest,
  ): Observable<LedgerEntry> =>
    this.httpClient
      .put<LedgerEntry>(paymentEntryUrl(idEntry), {
        ...request,
        date: request.date && dayOf(request.date),
      })
      .pipe(map((entry) => onlyFieldsOf(LedgerEntry, entry)));

  readonly deletePaymentEntry = (idEntry: string): Observable<void> =>
    this.httpClient.delete<void>(paymentEntryUrl(idEntry));

  readonly attachments = (idReservation: string): Observable<ReservationAttachment[]> =>
    this.httpClient
      .get<ReservationAttachment[]>(this.attachmentsUrl(idReservation))
      .pipe(
        map((attachments) =>
          attachments.map((attachment) => onlyFieldsOf(ReservationAttachment, attachment)),
        ),
      );

  readonly uploadAttachment = (
    idReservation: string,
    file: File,
  ): Observable<ReservationAttachment> => {
    const form = new FormData();
    form.append('file', file);
    return this.httpClient
      .post<ReservationAttachment>(this.attachmentsUrl(idReservation), form)
      .pipe(map((attachment) => onlyFieldsOf(ReservationAttachment, attachment)));
  };

  readonly deleteAttachment = (idReservation: string, idAttachment: string): Observable<void> =>
    this.httpClient.delete<void>(
      `${this.attachmentsUrl(idReservation)}/${encodeURIComponent(idAttachment)}`,
    );

  readonly deleteReservations = ({
    ids,
    refund,
    voidReceipts,
    isVoucher,
    voucherPercentageValue,
    idVoucher,
    voucherReservationIds,
    voucherEmails,
  }: DeleteReservationsRequest): Observable<DeleteReservationsResult> =>
    this.httpClient
      .post<DeleteReservationsResult>(`${this.endpoint}/bulk-delete`, {
        ids,
        refund,
        voidReceipts,
        isVoucher,
        voucherPercentageValue,
        idVoucher,
        voucherReservationIds,
        voucherEmails,
      } satisfies DeleteReservationsRequest)
      .pipe(map((result) => ({ ...new DeleteReservationsResult(), ...result })));

  /** For the next season: one id for the row, all the chosen ones for the selection. */
  readonly renewReservations = (ids: readonly string[]): Observable<RenewResult> =>
    this.httpClient.post<RenewResult>(`${this.endpoint}/renew`, { ids });

  readonly groupCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(
      `${environment.apiBaseUrl}/booking/groups/group-combobox`,
      null,
    );

  readonly agreementPartnerCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(
      `${environment.apiBaseUrl}/catalog/agreement-partners/agreement-partner-combobox`,
      null,
    );

  /** The discounts a customer can still use: with a code, active, not expired and with uses left. */
  readonly discountCombobox = (): Observable<DiscountVoucherComboboxItem[]> =>
    this.httpClient.post<DiscountVoucherComboboxItem[]>(
      `${environment.apiBaseUrl}/catalog/discounts/discount-combobox`,
      null,
    );

  /** The active discounts with a code, their code as `value`: what the save of a booking takes. */
  readonly discountCodeCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(
      `${environment.apiBaseUrl}/catalog/discounts/discount-code-combobox`,
      null,
    );

  private extrasUrl(idReservation: string): string {
    return `${this.endpoint}/${encodeURIComponent(idReservation)}/extras`;
  }

  private cardServicesUrl(idReservation: string): string {
    return `${this.endpoint}/${encodeURIComponent(idReservation)}/card-services`;
  }

  private attachmentsUrl(idReservation: string): string {
    return `${this.endpoint}/${encodeURIComponent(idReservation)}/attachments`;
  }
}

function paymentEntryUrl(idEntry: string): string {
  return `${environment.apiBaseUrl}/payment/entries/${encodeURIComponent(idEntry)}`;
}

function sentReservationOf(request: SaveReservationRequest): SaveReservationRequest {
  const sentDay = (date: string | null) => date && dayOf(date);
  return {
    ...request,
    from: sentDay(request.from),
    to: sentDay(request.to),
    spots: request.spots.map((spot) => ({
      ...spot,
      from: sentDay(spot.from),
      to: sentDay(spot.to),
      additionals: spot.additionals.map(sentAdditionalOf),
      voucherAdditionals: spot.voucherAdditionals.map(sentAdditionalOf),
    })),
    services: request.services?.map(sentServiceOf) ?? null,
  };
}

function sentAdditionalOf(additional: ReservationAdditionalInput): ReservationAdditionalInput {
  return { ...additional, dates: additional.dates.map(dayOf) };
}

function sentServiceOf<T extends CardServiceInput>(service: T): T {
  return {
    ...service,
    date: service.date && dayOf(service.date),
    startTime: service.startTime && `${service.startTime}:00`,
  };
}

/** A guest may still come as a name alone, without the contacts. */
function guestOf(guest: ReservationGuest | string): ReservationGuest {
  return typeof guest === 'string'
    ? { ...new ReservationGuest(), fullName: guest }
    : onlyFieldsOf(ReservationGuest, guest);
}

function additionalOf(additional: ReservationDetailAdditional): ReservationDetailAdditional {
  return {
    ...onlyFieldsOf(ReservationDetailAdditional, additional),
    dates: additional.dates.map((date) => utcMidnightOf(date) ?? date),
  };
}

function reservationOf(answer: Reservation): Reservation {
  const amounts = answer.amounts;
  return {
    ...onlyFieldsOf(Reservation, answer),
    from: utcMidnightOf(answer.from),
    to: utcMidnightOf(answer.to),
    customer: answer.customer && {
      ...onlyFieldsOf(ReservationDetailCustomer, answer.customer),
      marketingConsent: answer.customer.marketingConsent ?? null,
    },
    amounts: amounts && {
      ...onlyFieldsOf(ReservationDetailAmounts, amounts),
      manualDiscount:
        amounts.manualDiscount && onlyFieldsOf(ReservationAdjustment, amounts.manualDiscount),
      surcharge: amounts.surcharge && onlyFieldsOf(ReservationAdjustment, amounts.surcharge),
    },
    customerTags: [...answer.customerTags],
    guests: answer.guests.map(guestOf),
    lines: answer.lines.map((line) => ({
      ...onlyFieldsOf(ReservationDetailLine, line),
      from: utcMidnightOf(line.from),
      to: utcMidnightOf(line.to),
      voucherName: line.voucherName ?? null,
      voucherAmount: line.voucherAmount ?? null,
      additionals: line.additionals.map(additionalOf),
      voucherAdditionals: (line.voucherAdditionals ?? []).map(additionalOf),
      releasedDays: line.releasedDays.map((day) => ({
        ...onlyFieldsOf(ReleasedDay, day),
        date: utcMidnightOf(day.date),
      })),
      freedDates: (line.freedDates ?? []).map((date) => utcMidnightOf(date) ?? date),
    })),
    updatedByName: answer.updatedByName ?? null,
    warnings: [...answer.warnings],
    group: answer.group && onlyFieldsOf(ReservationGroup, answer.group),
    services: answer.services.map((service) => ({
      ...onlyFieldsOf(ReservationDetailService, service),
      date: utcMidnightOf(service.date),
      slotStart: timeOf(service.slotStart),
      slotEnd: timeOf(service.slotEnd),
      isPaidWithCard: service.isPaidWithCard ?? false,
    })),
    tables: answer.tables.map((table) => ({
      ...onlyFieldsOf(ReservationTable, table),
      date: utcMidnightOf(table.date),
      slotStart: timeOf(table.slotStart),
      slotEnd: timeOf(table.slotEnd),
      tableSeats: [...table.tableSeats],
    })),
    extras: (answer.extras ?? []).map((extra) => ({
      ...onlyFieldsOf(ReservationExtra, extra),
      date: utcMidnightOf(extra.date),
    })),
    receipts: (answer.receipts ?? []).map((receipt) => onlyFieldsOf(ReservationReceipt, receipt)),
    entrances: (answer.entrances ?? []).map((entrance) =>
      onlyFieldsOf(ReservationEntrance, entrance),
    ),
    moves: (answer.moves ?? []).map((move) => ({
      ...onlyFieldsOf(ReservationMove, move),
      from: utcMidnightOf(move.from),
      to: utcMidnightOf(move.to),
    })),
  };
}
