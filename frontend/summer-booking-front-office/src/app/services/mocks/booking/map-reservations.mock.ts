import { utcDayStart } from '../../../behaviours/dates/date-periods';
import { MapOccupant } from '../../../entities/beachmap/map-occupant';
import { MapReservation } from '../../../entities/beachmap/map-reservation';
import { ReservationLine } from '../../../entities/beachmap/reservation-line';
import { ReservationService } from '../../../entities/beachmap/reservation-service';
import { CustomerTag } from '../../../entities/enums/customer-tag';
import { PaymentStatus } from '../../../entities/enums/payment-status';
import { ReservationServiceKind } from '../../../entities/enums/reservation-service-kind';
import { mapSpotOf } from '../catalog/map.mock';
import { AFFILIATED_HOTELS } from '../database/database.mock';

const PACKAGES: readonly [string, number][] = [
  ['Ombrellone e 2 lettini', 15],
  ['Ombrellone e 1 lettino', 12],
  ['Ombrellone e 2 sdraio', 14],
];
const TAGS: readonly CustomerTag[][] = [
  [CustomerTag.Pets, CustomerTag.ArrowUp],
  [CustomerTag.Baby],
];
const DAY_MS = 24 * 60 * 60 * 1000;
/** The note was last changed yesterday at 14:30 UTC. */
const NOTE_UPDATED_AFTER_MS = -DAY_MS + 14.5 * 60 * 60 * 1000;

function daysOf(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
}

function sumOf(amounts: readonly (number | null)[]): number {
  return Math.round(amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0) * 100) / 100;
}

function idOf(prefix: string, index: number): string {
  return `9c4e2a10-5b3d-4f6e-8a7b-1c2d3e4f${prefix}${String(index).padStart(2, '0')}`;
}

/** A day as the backend writes it (`2027-07-15`), some days after. */
function dayAfter(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** A coffee and a pedal boat on the first booking, a hot shower on the second. */
function servicesOf(index: number, from: string, to: string): ReservationService[] {
  const service = (kind: ReservationServiceKind, name: string): ReservationService => ({
    ...new ReservationService(),
    id: idOf('5d', index * 2),
    kind,
    name,
    quantity: 1,
    date: from,
  });
  if (index === 0) {
    return [
      { ...service(ReservationServiceKind.Bar, 'caffè'), amount: 1.1 },
      {
        ...service(ReservationServiceKind.Hourly, 'Pedalò'),
        id: idOf('5d', index * 2 + 1),
        date: to,
        slotStart: '14:00:00',
        slotEnd: '15:00:00',
        amount: 15,
      },
    ];
  }
  return index === 1
    ? [{ ...service(ReservationServiceKind.Normal, 'Doccia calda'), quantity: 2, amount: 2 }]
    : [];
}

/**
 * The answer of `GET /api/booking/map/reservations`: the bookings of the map mock (`bookedOccupants`),
 * invented around them: the package of the spot, a deckchair more on every other booking, the
 * services of `servicesOf`, an agreement on the third and a deleted one on the fourth; group, note
 * and information icons on the first two. The first one has the same spot again the week after,
 * with an agreement.
 */
export function mapReservationsOf(occupants: readonly MapOccupant[]): MapReservation[] {
  return occupants.flatMap((occupant, index): MapReservation[] => {
    if (!occupant.spotId || !occupant.from || !occupant.to) {
      return [];
    }
    const spot = mapSpotOf(occupant.spotId);
    const days = daysOf(occupant.from, occupant.to);
    const [packageName, dailyPrice] = PACKAGES[index % PACKAGES.length];
    const additionalPrice = index % 2 === 0 ? 5 : 0;
    const [agreement] = AFFILIATED_HOTELS;
    const line: ReservationLine = {
      ...new ReservationLine(),
      id: occupant.lineId,
      spotId: occupant.spotId,
      spotLabel: spot?.label ?? null,
      sectorName: spot ? `Fila ${spot.row}` : null,
      from: occupant.from,
      to: occupant.to,
      packageName,
      amount: dailyPrice * days,
      agreementPartnerId: index === 2 ? agreement.id : index === 3 ? idOf('4d', index) : null,
      agreementPartnerName: index === 2 ? agreement.value : index === 3 ? 'Hotel Bellavista' : null,
      additionals: additionalPrice
        ? [{ name: 'sdraio', quantity: 1, amount: additionalPrice * days }]
        : [],
    };
    const lines: ReservationLine[] =
      index === 0
        ? [
            line,
            {
              ...line,
              id: idOf('5f', index),
              from: dayAfter(occupant.to, 7),
              to: dayAfter(occupant.to, 9),
              amount: dailyPrice * 3,
              agreementPartnerId: agreement.id,
              agreementPartnerName: agreement.value,
              additionals: [],
            },
          ]
        : [line];
    const services = servicesOf(index, occupant.from, occupant.to);
    const total = sumOf([
      ...lines.flatMap(({ amount, additionals }) => [
        amount,
        ...additionals.map((additional) => additional.amount),
      ]),
      ...services.map(({ amount }) => amount),
    ]);
    const balanceDue =
      occupant.paymentStatus === PaymentStatus.Unpaid
        ? total
        : occupant.paymentStatus === PaymentStatus.Partial
          ? Math.min(occupant.balanceDue ?? 0, total)
          : 0;
    return [
      {
        ...new MapReservation(),
        id: occupant.reservationId,
        customer: { id: idOf('6c', index), fullName: occupant.customerName },
        paymentStatus: occupant.paymentStatus,
        amounts: {
          total,
          deposit:
            occupant.paymentStatus === PaymentStatus.Partial ? sumOf([total, -balanceDue]) : 0,
          balanceDue,
        },
        note: occupant.hasNote ? 'Cliente abituale: preferisce la prima fila.' : null,
        noteUpdatedAt: occupant.hasNote
          ? new Date(Date.parse(utcDayStart(new Date())) + NOTE_UPDATED_AFTER_MS).toISOString()
          : null,
        noteUpdatedByName: occupant.hasNote ? 'Luca Verdi' : null,
        customerTags: TAGS[index] ?? [],
        lines,
        services,
        group:
          index === 0
            ? {
                id: idOf('5e', 0),
                name: `Prenotazioni estate ${occupant.customerName}`,
                reservationCount: 3,
              }
            : null,
      },
    ];
  });
}
