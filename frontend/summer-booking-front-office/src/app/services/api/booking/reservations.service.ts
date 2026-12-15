import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DeleteReservationsRequest } from '../../../entities/bookings/delete-reservations-request';
import { ReleasedDay } from '../../../entities/bookings/released-day';
import { Reservation } from '../../../entities/bookings/reservation';
import { ReservationAdjustment } from '../../../entities/bookings/reservation-adjustment';
import { ReservationDetailAdditional } from '../../../entities/bookings/reservation-detail-additional';
import { ReservationDetailAmounts } from '../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../entities/bookings/reservation-detail-line';
import { ReservationDetailService } from '../../../entities/bookings/reservation-detail-service';
import { ReservationEntrance } from '../../../entities/bookings/reservation-entrance';
import { ReservationMove } from '../../../entities/bookings/reservation-move';
import { ReservationReceipt } from '../../../entities/bookings/reservation-receipt';
import { ReservationTable } from '../../../entities/bookings/reservation-table';
import { ReservationGroup } from '../../../entities/beachmap/reservation-group';
import { ReservationItem } from '../../../entities/bookings/reservation-item';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
import { BulkResult } from '../../../entities/shared/bulk-result';
import { onlyFieldsOf } from '../only-fields-of';
import { timeOf, utcMidnightOf } from './booking-days';

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/booking/reservations`;

  readonly bookingList = (request: PageRequest): Observable<Page<ReservationItem>> =>
    this.httpClient.post<Page<ReservationItem>>(`${this.endpoint}/booking-list`, request);

  /**
   * One booking with everything its page shows: its days at UTC midnight, its times as `14:00`. The
   * fields the backend does not send yet (receipts, entrances, moves, name of the last editor,
   * marketing consent) are empty.
   */
  readonly reservation = (idReservation: string): Observable<Reservation> =>
    this.httpClient
      .get<Reservation>(`${this.endpoint}/${encodeURIComponent(idReservation)}`)
      .pipe(map(reservationOf));

  /** The payments, deposits and refunds of a booking, for users who can see the amounts. */
  readonly paymentEntries = (idReservation: string): Observable<LedgerEntry[]> =>
    this.httpClient
      .get<LedgerEntry[]>(
        `${environment.apiBaseUrl}/payment/reservations/${encodeURIComponent(idReservation)}/entries`,
      )
      .pipe(map((entries) => entries.map((entry) => onlyFieldsOf(LedgerEntry, entry))));

  readonly deleteReservations = ({
    ids,
    refund,
    voidReceipts,
    voucherPercentage,
  }: DeleteReservationsRequest): Observable<BulkResult> =>
    this.httpClient.post<BulkResult>(`${this.endpoint}/bulk-delete`, {
      ids,
      refund,
      voidReceipts,
      voucherPercentage,
    } satisfies DeleteReservationsRequest);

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
    guests: [...answer.guests],
    lines: answer.lines.map((line) => ({
      ...onlyFieldsOf(ReservationDetailLine, line),
      from: utcMidnightOf(line.from),
      to: utcMidnightOf(line.to),
      agreementDiscount: line.agreementDiscount ?? null,
      additionals: line.additionals.map((additional) => ({
        ...onlyFieldsOf(ReservationDetailAdditional, additional),
        dates: additional.dates.map((date) => utcMidnightOf(date) ?? date),
      })),
      releasedDays: line.releasedDays.map((day) => ({
        ...onlyFieldsOf(ReleasedDay, day),
        date: utcMidnightOf(day.date),
      })),
    })),
    updatedByName: answer.updatedByName ?? null,
    warnings: [...answer.warnings],
    group: answer.group && onlyFieldsOf(ReservationGroup, answer.group),
    services: answer.services.map((service) => ({
      ...onlyFieldsOf(ReservationDetailService, service),
      date: utcMidnightOf(service.date),
      slotStart: timeOf(service.slotStart),
      slotEnd: timeOf(service.slotEnd),
    })),
    tables: answer.tables.map((table) => ({
      ...onlyFieldsOf(ReservationTable, table),
      date: utcMidnightOf(table.date),
      slotStart: timeOf(table.slotStart),
      slotEnd: timeOf(table.slotEnd),
      tableSeats: [...table.tableSeats],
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
