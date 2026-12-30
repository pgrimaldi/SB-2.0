import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { HttpMethod } from '../../../entities/enums/http-method';
import { PaymentMode } from '../../../entities/enums/payment-mode';
import { PrepaidCardMovementSource } from '../../../entities/enums/prepaid-card-movement-source';
import { PrepaidCard } from '../../../entities/payment/prepaid-card';
import { PaymentService } from './payment.service';

describe('PaymentService', () => {
  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return {
      payment: TestBed.inject(PaymentService),
      controller: TestBed.inject(HttpTestingController),
    };
  };

  it('should ask for the Stripe information without the property, taken from the token', () => {
    const { payment, controller } = setup();
    let account: string | null | undefined;

    payment.stripeInformation().subscribe((answer) => (account = answer));

    const call = controller.expectOne(
      ({ method, url, params }) =>
        method === HttpMethod.Get &&
        url === `${environment.apiBaseUrl}/payment/get-stripe-information` &&
        params.keys().length === 0,
    );
    expect(call.request.body).toBeNull();
    call.flush(null);
    expect(account).toBeNull();
    controller.verify();
  });

  it('should read the prepaid card of a customer with only the fields of the page, or null without one', () => {
    const { payment, controller } = setup();
    const url = `${environment.apiBaseUrl}/payment/prepaid-cards/by-customer/c1`;
    const card: PrepaidCard = {
      id: 'p1',
      cardNumber: '0A1B2C3D4E5F6071',
      email: 'nora@example.test',
      balance: -2,
      movements: [
        {
          source: PrepaidCardMovementSource.ServiceConsumption,
          amount: -2,
          occurredAt: '2026-06-01T08:40:00Z',
          items: [{ description: 'caffè', quantity: 2, lineTotal: 2 }],
        },
      ],
    };
    const answers: (PrepaidCard | null)[] = [];

    payment.prepaidCardOf('c1').subscribe((answer) => answers.push(answer));
    const [movement] = card.movements;
    controller.expectOne(url).flush({
      ...card,
      customerName: 'Nora',
      movements: [
        {
          ...movement,
          balanceAfter: -2,
          reversible: true,
          items: [{ ...movement.items[0], unitPrice: 1 }],
        },
      ],
    });
    payment.prepaidCardOf('c1').subscribe((answer) => answers.push(answer));
    controller.expectOne(url).flush(null, { status: 204, statusText: 'No Content' });

    expect(answers).toEqual([card, null]);
    controller.verify();
  });

  it('should make, top up, send and delete a prepaid card', () => {
    const { payment, controller } = setup();
    const url = `${environment.apiBaseUrl}/payment/prepaid-cards`;
    const topUp = { amount: 20.5, mode: PaymentMode.Cash };

    payment.createPrepaidCard('c1').subscribe();
    payment.topUpPrepaidCard('p1', topUp).subscribe();
    payment.sendPrepaidCard('p1').subscribe();
    payment.deletePrepaidCard('p1', true).subscribe();

    expect(
      controller
        .match(() => true)
        .map(({ request }) => [request.method, request.urlWithParams, request.body]),
    ).toEqual([
      [HttpMethod.Post, url, { customerId: 'c1' }],
      [HttpMethod.Post, `${url}/p1/top-ups`, topUp],
      [HttpMethod.Post, `${url}/p1/send`, null],
      [HttpMethod.Delete, `${url}/p1?confirm=true`, null],
    ]);
  });
});
