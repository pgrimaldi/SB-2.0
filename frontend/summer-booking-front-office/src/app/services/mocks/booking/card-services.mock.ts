import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { CardServiceInput } from '../../../entities/bookings/card-service-input';
import { PayServicesWithCardRequest } from '../../../entities/bookings/pay-services-with-card-request';
import { Reservation } from '../../../entities/bookings/reservation';
import { ReservationDetailService } from '../../../entities/bookings/reservation-detail-service';
import { ReservationServiceInput } from '../../../entities/bookings/reservation-service-input';
import { MAX_SERVICE_QUANTITY } from '../../../entities/bookings/save-reservation-request';
import { HttpMethod } from '../../../entities/enums/http-method';
import { LedgerEntryType } from '../../../entities/enums/ledger-entry-type';
import { LedgerSource } from '../../../entities/enums/ledger-source';
import { PaymentMode } from '../../../entities/enums/payment-mode';
import { PrepaidCardMovementSource } from '../../../entities/enums/prepaid-card-movement-source';
import { ReservationStatus } from '../../../entities/enums/reservation-status';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { LedgerEntry } from '../../../entities/payment/ledger-entry';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { languageOf } from '../catalog/service-tables.mock';
import { ReservationRow, UUID, trashedBookings } from '../database/database.mock';
import { MockFieldError, problem } from '../errors/problem.mock';
import { mockCreditOf, moveMockCredit } from '../payment/prepaid-cards.mock';
import {
  changedEntries,
  currentReservationOf,
  entriesOf,
  prevalentModeOf,
  round,
  rowOf,
  savedReservations,
  savedServicesOf,
  serviceInputOf,
  serviceLimitsOf,
  serviceLinesOf,
} from './reservation-detail.mock';

const MAX_CARD_SERVICES = 100;

function errorsOf(
  services: readonly CardServiceInput[],
  { from, to }: Reservation,
): MockFieldError[] {
  if (!services.length || services.length > MAX_CARD_SERVICES) {
    return [
      {
        field: 'services',
        code: services.length ? ApiErrorCode.ValidationInvalid : ApiErrorCode.ValidationRequired,
      },
    ];
  }
  return services.flatMap(({ quantity, date }, index) =>
    [
      ((quantity ?? 0) < 1 || (quantity ?? 0) > MAX_SERVICE_QUANTITY) && {
        field: `services[${index}].quantity`,
        code: ApiErrorCode.ValidationOutOfRange,
      },
      (!date || date < (from ?? '').slice(0, 10) || date > (to ?? '').slice(0, 10)) && {
        field: 'services',
        code: ApiErrorCode.ValidationOutOfRange,
      },
    ].filter((error) => error !== false),
  );
}

/**
 * The booking with other services paid with the card: its total and what is paid change by the same
 * amount, positive for a payment and negative when the credit goes back.
 */
function answer(
  request: HttpRequest<unknown>,
  row: ReservationRow,
  current: Reservation,
  services: ReservationDetailService[],
  amount: number,
  note: string,
): Observable<HttpEvent<unknown>> {
  const { amounts } = current;
  const idReservation = current.id ?? '';
  const isRefund = amount < 0;
  const entries = [
    ...entriesOf(row),
    {
      ...new LedgerEntry(),
      id: crypto.randomUUID(),
      reservationId: idReservation,
      type: isRefund ? LedgerEntryType.Refund : LedgerEntryType.Payment,
      mode: PaymentMode.PrepaidCard,
      source: LedgerSource.Wallet,
      amount,
      occurredAt: new Date().toISOString(),
      note,
    },
  ];
  const body: Reservation = {
    ...current,
    services,
    amounts: amounts && {
      ...amounts,
      total: round((amounts.total ?? 0) + amount),
      paid: round((amounts.paid ?? 0) + amount),
      prevalentPaymentMode: prevalentModeOf(entries),
    },
    version: (current.version ?? 0) + 1,
  };
  changedEntries.set(idReservation, entries);
  savedReservations.set(idReservation, body);
  return of(new HttpResponse({ status: 200, url: request.url, body })).pipe(delay(600));
}

/**
 * `POST /api/booking/reservations/{id}/card-services` (`PayServicesWithCardRequest`) and `DELETE
 * …/card-services/{lineId}`, as asked in section 29 of the requests: the services join the booking paid
 * with the card of its customer, or one goes away and gives its credit back. 400 with the fields not
 * valid, 404 and 409 as the check-in, 404 `booking.card_service_not_found`,
 * `payment.prepaid_card_not_found` and `pricing.variant_not_found`, 409
 * `booking.service_capacity_exceeded` when it is not confirmed, 422
 * `payment.prepaid_card_insufficient_credit` with the credit and `payment.invalid_amount` for nothing to
 * pay; 401 without a valid access token.
 */
export const cardServiceMock = (
  request: HttpRequest<unknown>,
  idReservation: string,
  idService: string | null,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const row = UUID.test(idReservation) ? rowOf(idReservation) : null;
  if (!row || trashedBookings.has(idReservation)) {
    return problem(request, 404, ApiErrorCode.BookingReservationNotFound);
  }
  const current = currentReservationOf(row);
  if (current.status === ReservationStatus.Cancelled) {
    return problem(request, 409, ApiErrorCode.BookingReservationCancelled);
  }
  const idCustomer = current.customer?.id ?? '';
  const credit = mockCreditOf(idCustomer);
  if (request.method === HttpMethod.Delete) {
    const service = current.services.find(
      ({ id, isPaidWithCard }) => isPaidWithCard && id === idService,
    );
    if (!service) {
      return problem(request, 404, ApiErrorCode.BookingCardServiceNotFound);
    }
    if (credit === null) {
      return problem(request, 404, ApiErrorCode.PaymentPrepaidCardNotFound);
    }
    const { name, quantity, amount } = service;
    moveMockCredit(idCustomer, {
      source: PrepaidCardMovementSource.Reversal,
      amount,
      items: [{ description: name, quantity, lineTotal: amount }],
    });
    return answer(
      request,
      row,
      current,
      current.services.filter((other) => other !== service),
      -(amount ?? 0),
      name ?? '',
    );
  }

  const { services = [], confirmCapacity = false } = (request.body ??
    {}) as Partial<PayServicesWithCardRequest>;
  const errors = errorsOf(services, current);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  if (credit === null) {
    return problem(request, 404, ApiErrorCode.PaymentPrepaidCardNotFound);
  }
  const language = languageOf(request);
  const inputs = services.map((service) => ({ ...new ReservationServiceInput(), ...service }));
  const lines = serviceLinesOf(inputs, language);
  if (!Array.isArray(lines)) {
    return problem(request, 404, lines);
  }
  const violations = serviceLimitsOf(
    [...current.services.map(serviceInputOf), ...inputs],
    language,
  );
  if (violations.length && !confirmCapacity) {
    return problem(request, 409, ApiErrorCode.BookingServiceCapacityExceeded, {
      args: { violations },
    });
  }
  const amount = round(lines.reduce((sum, line) => sum + (line.amount ?? 0), 0));
  if (!amount) {
    return problem(request, 422, ApiErrorCode.PaymentInvalidAmount);
  }
  if (amount > credit) {
    return problem(request, 422, ApiErrorCode.PaymentPrepaidCardInsufficientCredit, {
      args: { balance: credit },
    });
  }
  moveMockCredit(idCustomer, {
    source: PrepaidCardMovementSource.ReservationSettlement,
    amount: -amount,
    items: lines.map(({ description, quantity, amount: lineTotal }) => ({
      description,
      quantity,
      lineTotal,
    })),
  });
  const added = savedServicesOf(current, inputs, language).map((service) => ({
    ...service,
    id: crypto.randomUUID(),
    isPaidWithCard: true,
  }));
  return answer(
    request,
    row,
    current,
    [...current.services, ...added],
    amount,
    added.map(({ name }) => name).join(', '),
  );
};
