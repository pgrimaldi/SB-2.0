import { Reservation } from '../../../../../entities/bookings/reservation';
import { ReservationDetailAmounts } from '../../../../../entities/bookings/reservation-detail-amounts';
import { ReservationDetailCustomer } from '../../../../../entities/bookings/reservation-detail-customer';
import { ReservationDetailLine } from '../../../../../entities/bookings/reservation-detail-line';
import { BathhouseGeneralInformation } from '../../../../../entities/settings/bathhouse-configuration/bathhouse-general-information';
import { ReservationFormats } from '../reservation-formats';
import { summaryMessageOf, whatsappUrlOf } from './summary-message';

describe('summary message', () => {
  const line = (spotId: string, packageName: string): ReservationDetailLine => ({
    ...new ReservationDetailLine(),
    spotId,
    spotLabel: spotId.toUpperCase(),
    packageName,
  });
  const booking: Reservation = {
    ...new Reservation(),
    from: '2026-07-14',
    to: '2026-07-20',
    lines: [line('a1', 'Base'), line('a1', 'Base'), line('b2', 'Base')],
    amounts: {
      ...new ReservationDetailAmounts(),
      subtotal: 0,
      total: 60,
      deposit: 10,
      balanceDue: 50,
    },
  };
  const bathhouse: BathhouseGeneralInformation = {
    ...new BathhouseGeneralInformation(),
    bathhouseName: 'Bagno Riva',
    address: 'Via Mare 1',
    city: 'Rimini',
    phone: '0541 1',
  };
  const formats: ReservationFormats = {
    day: (day) => day,
    localDay: (day) => day,
    time: (time) => time,
    amount: (amount) => `${amount} €`,
    signedAmount: (amount) => `+${amount} €`,
  };
  const messageOf = (reservation: Reservation, property = bathhouse) =>
    summaryMessageOf(
      reservation,
      property,
      formats,
      (text, values) => `${text} **${Object.values(values).join(' ')}**`,
    );
  const customer = (phone: string | null, phoneCountryCode: string | null = '+39') => ({
    ...new ReservationDetailCustomer(),
    phone,
    phoneCountryCode,
  });

  it('should write a spot of more periods once and an imported booking without a subtotal with its total', () => {
    expect(messageOf(booking)).toEqual({
      booking: [
        'greeting **Bagno Riva**',
        'period **2026-07-14 2026-07-20**',
        'spots **A1, B2**',
        'packages **Base, Base**',
        'total **60 €**\nfinal_balance **60 €**\ndeposit **10 €**\nbalance_due **50 €**',
      ].join('\n\n'),
      contact: 'contact ****',
      phone: '0541 1',
      signature: 'Bagno Riva,\n\nVia Mare 1, Rimini',
    });
  });

  it.each([
    { paid: 10, payments: '' },
    { paid: 25, payments: 'payments **15 €**\n' },
    { paid: 4, payments: 'refunds **-6 €**\n' },
  ])('should write what was paid besides the deposit when $paid was paid', ({ paid, payments }) => {
    const amounts = { ...booking.amounts!, paid, balanceDue: 60 - paid };

    expect(messageOf({ ...booking, amounts }).booking).toContain(
      `deposit **10 €**\n${payments}balance_due **${60 - paid} €**`,
    );
  });

  it('should leave out what the booking and the property do not have, and the amounts the user cannot see', () => {
    expect(
      messageOf({ ...booking, lines: [], amounts: null }, { ...bathhouse, phone: null }),
    ).toMatchObject({
      booking: 'greeting **Bagno Riva**\n\nperiod **2026-07-14 2026-07-20**',
      contact: null,
    });
  });

  it.each([
    { phone: '340 111 2223', prefix: '+39', number: '393401112223' },
    { phone: '3401112223', prefix: null, number: '393401112223' },
    { phone: '00441234567890', prefix: '+39', number: '441234567890' },
    { phone: '+441234567890', prefix: '+39', number: '441234567890' },
  ])('should open the chat of $phone with the bold of WhatsApp', ({ phone, prefix, number }) => {
    const message = {
      booking: 'Ciao **Anna**',
      contact: 'Tel.',
      phone: '0541 1',
      signature: 'Riva & Mare,',
    };

    expect(whatsappUrlOf(customer(phone, prefix), message)).toBe(
      `https://wa.me/${number}?text=Ciao%20*Anna*%0A%0ATel.%200541%201%0A%0ARiva%20%26%20Mare%2C`,
    );
  });

  it.each([null, '', '0', '3401112223 / 3401112224'])('should not open a chat for %j', (phone) => {
    expect(whatsappUrlOf(customer(phone), messageOf(booking))).toBeNull();
  });
});
