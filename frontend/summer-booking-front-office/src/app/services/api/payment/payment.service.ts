import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PrepaidCard } from '../../../entities/payment/prepaid-card';
import { PrepaidCardItem } from '../../../entities/payment/prepaid-card-item';
import { PrepaidCardMovement } from '../../../entities/payment/prepaid-card-movement';
import { TopUpPrepaidCardRequest } from '../../../entities/payment/top-up-prepaid-card-request';
import { onlyFieldsOf } from '../only-fields-of';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/payment`;

  /** The id of the Stripe account connected to the property; null while none is connected. */
  readonly stripeInformation = (): Observable<string | null> =>
    this.httpClient.get<string | null>(`${this.endpoint}/get-stripe-information`);

  /** Null when the customer has none (204). */
  readonly prepaidCardOf = (idCustomer: string): Observable<PrepaidCard | null> =>
    this.httpClient
      .get<PrepaidCard | null>(
        `${this.endpoint}/prepaid-cards/by-customer/${encodeURIComponent(idCustomer)}`,
      )
      .pipe(map((card) => card && prepaidCardFrom(card)));

  readonly createPrepaidCard = (idCustomer: string): Observable<PrepaidCard> =>
    this.httpClient
      .post<PrepaidCard>(`${this.endpoint}/prepaid-cards`, { customerId: idCustomer })
      .pipe(map(prepaidCardFrom));

  readonly topUpPrepaidCard = (
    idCard: string,
    { amount, mode }: TopUpPrepaidCardRequest,
  ): Observable<PrepaidCard> =>
    this.httpClient
      .post<PrepaidCard>(`${this.prepaidCardUrl(idCard)}/top-ups`, { amount, mode })
      .pipe(map(prepaidCardFrom));

  /** To the email of its customer. */
  readonly sendPrepaidCard = (idCard: string): Observable<void> =>
    this.httpClient.post<void>(`${this.prepaidCardUrl(idCard)}/send`, null);

  /** With credit left it is refused (409 `payment.prepaid_card_has_credit`) until `isCreditLost`. */
  readonly deletePrepaidCard = (idCard: string, isCreditLost: boolean): Observable<void> =>
    this.httpClient.delete<void>(this.prepaidCardUrl(idCard), {
      params: { confirm: isCreditLost },
    });

  private prepaidCardUrl(idCard: string): string {
    return `${this.endpoint}/prepaid-cards/${encodeURIComponent(idCard)}`;
  }
}

function prepaidCardFrom(card: PrepaidCard): PrepaidCard {
  return {
    ...onlyFieldsOf(PrepaidCard, card),
    movements: card.movements.map((movement) => ({
      ...onlyFieldsOf(PrepaidCardMovement, movement),
      items: movement.items.map((item) => onlyFieldsOf(PrepaidCardItem, item)),
    })),
  };
}
