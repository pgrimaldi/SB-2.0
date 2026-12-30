import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { PAYMENT_MAX_AMOUNT } from '../../../entities/bookings/record-payment-request';
import { HttpMethod } from '../../../entities/enums/http-method';
import { MANUAL_PAYMENT_MODES } from '../../../entities/enums/payment-mode';
import { PrepaidCardMovementSource } from '../../../entities/enums/prepaid-card-movement-source';
import { ApiErrorCode } from '../../../entities/errors/api-error-codes';
import { PrepaidCard } from '../../../entities/payment/prepaid-card';
import { PrepaidCardMovement } from '../../../entities/payment/prepaid-card-movement';
import { TopUpPrepaidCardRequest } from '../../../entities/payment/top-up-prepaid-card-request';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { mockCustomerOf } from '../booking/reservation-detail.mock';
import { MockFieldError, problem } from '../errors/problem.mock';

const DELAY = 500;
const NUMBER_BYTES = 8;
/** The only customer with a card at first. */
const CARD_OWNER = 'Nora Pervinca';

/** The cards by the id of their customer; null for none. */
const cards = new Map<string, PrepaidCard | null>();

function numberOf(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(NUMBER_BYTES)), (byte) =>
    byte.toString(16).padStart(2, '0').toUpperCase(),
  ).join('');
}

function newCardOf(email: string | null): PrepaidCard {
  return {
    ...new PrepaidCard(),
    id: crypto.randomUUID(),
    cardNumber: numberOf(),
    email,
    balance: 0,
  };
}

function boughtOn(
  occurredAt: string,
  quantity: number,
  description: string,
  lineTotal: number,
): PrepaidCardMovement {
  return {
    source: PrepaidCardMovementSource.ServiceConsumption,
    amount: -lineTotal,
    occurredAt,
    items: [{ description, quantity, lineTotal }],
  };
}

function cardOf(idCustomer: string): PrepaidCard | null {
  const known = cards.get(idCustomer);
  if (known !== undefined) {
    return known;
  }
  const customer = mockCustomerOf(idCustomer);
  const card =
    customer?.fullName === CARD_OWNER
      ? {
          ...newCardOf(customer.email),
          balance: 5,
          movements: [
            boughtOn('2026-06-02T14:20:00Z', 1, 'pedalò', 10),
            boughtOn('2026-06-01T09:05:00Z', 2, 'croissant', 5),
            boughtOn('2026-06-01T08:40:00Z', 1, 'caffè', 1),
            // From the old management system: without what was bought.
            {
              source: PrepaidCardMovementSource.ServiceConsumption,
              amount: -4,
              occurredAt: '2025-08-20T10:00:00Z',
              items: [],
            },
            {
              source: PrepaidCardMovementSource.TopUp,
              amount: 25,
              occurredAt: '2025-08-19T08:00:00Z',
              items: [],
            },
          ],
        }
      : null;
  cards.set(idCustomer, card);
  return card;
}

/** The credit of the card of a customer; null without a card. */
export function mockCreditOf(idCustomer: string): number | null {
  return cardOf(idCustomer)?.balance ?? null;
}

/** What a booking takes from the card of its customer, or gives back when the amount is positive. */
export function moveMockCredit(
  idCustomer: string,
  movement: Omit<PrepaidCardMovement, 'occurredAt'>,
): void {
  const card = cardOf(idCustomer);
  if (card) {
    cards.set(idCustomer, {
      ...card,
      balance: Math.round(((card.balance ?? 0) + (movement.amount ?? 0)) * 100) / 100,
      movements: [{ ...movement, occurredAt: new Date().toISOString() }, ...card.movements],
    });
  }
}

function topUpErrorsOf({
  amount = null,
  mode = null,
}: Partial<TopUpPrepaidCardRequest>): MockFieldError<keyof TopUpPrepaidCardRequest>[] {
  return [
    (amount === null || amount <= 0 || amount > PAYMENT_MAX_AMOUNT) && {
      field: 'amount' as const,
      code: ApiErrorCode.ValidationOutOfRange,
    },
    mode !== null &&
      !MANUAL_PAYMENT_MODES.includes(mode) && {
        field: 'mode' as const,
        code: ApiErrorCode.ValidationInvalid,
      },
  ].filter((error) => error !== false);
}

const answer = (request: HttpRequest<unknown>, status: number, body: PrepaidCard | null = null) =>
  of(new HttpResponse({ status, url: request.url, body })).pipe(delay(DELAY));

/** `GET /api/payment/prepaid-cards/by-customer/{customerId}`: 204 when the customer has no card. */
export const customerPrepaidCardMock = (
  request: HttpRequest<unknown>,
  idCustomer: string,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const card = cardOf(idCustomer);
  return answer(request, card ? 200 : 204, card);
};

/**
 * `POST /api/payment/prepaid-cards`: 404 `payment.prepaid_card_customer_not_found`, 422
 * `payment.prepaid_card_customer_without_contacts`, 409 `payment.prepaid_card_exists`.
 */
export const createPrepaidCardMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const { customerId = '' } = (request.body ?? {}) as { customerId?: string };
  const customer = mockCustomerOf(customerId);
  if (!customer) {
    return problem(request, 404, ApiErrorCode.PaymentPrepaidCardCustomerNotFound);
  }
  if (!customer.email && !customer.phone) {
    return problem(request, 422, ApiErrorCode.PaymentPrepaidCardCustomerWithoutContacts);
  }
  if (cardOf(customerId)) {
    return problem(request, 409, ApiErrorCode.PaymentPrepaidCardExists);
  }
  const card = newCardOf(customer.email);
  cards.set(customerId, card);
  return answer(request, 201, card);
};

/**
 * `POST /api/payment/prepaid-cards/{id}/top-ups`, `POST …/{id}/send` and `DELETE …/{id}?confirm=`: 404
 * `payment.prepaid_card_not_found`, 422 `payment.prepaid_card_without_email`, 409
 * `payment.prepaid_card_has_credit` with the credit when it is not confirmed.
 */
export const prepaidCardMock = (
  request: HttpRequest<unknown>,
  idCard: string,
  action: string | null,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const [idCustomer, card] = [...cards].find(([, other]) => other?.id === idCard) ?? [];
  if (!idCustomer || !card) {
    return problem(request, 404, ApiErrorCode.PaymentPrepaidCardNotFound);
  }
  const balance = card.balance ?? 0;
  if (request.method === HttpMethod.Delete) {
    if (balance > 0 && request.params.get('confirm') !== 'true') {
      return problem(request, 409, ApiErrorCode.PaymentPrepaidCardHasCredit, { args: { balance } });
    }
    cards.set(idCustomer, null);
    return answer(request, 204);
  }
  if (action === 'send') {
    return card.email
      ? answer(request, 204)
      : problem(request, 422, ApiErrorCode.PaymentPrepaidCardWithoutEmail);
  }
  const topUp = (request.body ?? {}) as Partial<TopUpPrepaidCardRequest>;
  const errors = topUpErrorsOf(topUp);
  if (errors.length) {
    return problem(request, 400, ApiErrorCode.ValidationFailed, { errors });
  }
  const amount = topUp.amount ?? 0;
  const toppedUp: PrepaidCard = {
    ...card,
    balance: Math.round((balance + amount) * 100) / 100,
    movements: [
      {
        source: PrepaidCardMovementSource.TopUp,
        amount,
        occurredAt: new Date().toISOString(),
        items: [],
      },
      ...card.movements,
    ],
  };
  cards.set(idCustomer, toppedUp);
  return answer(request, 200, toppedUp);
};
