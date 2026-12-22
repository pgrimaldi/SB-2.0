import { AgreementBookingFilter } from '../database/existing-booking-filters';
import { BookingPaymentFilter } from '../enums/booking-payment-filter';
import { ExpiringFilter } from '../enums/expiring-filter';
import { OnlineFilter } from '../enums/online-filter';
import { ReservationKind } from '../enums/reservation-kind';

/** The choices of the Filtri popup of the Prenotazioni page: one list per filter of `booking-list`. */
export class ReservationFilters {
  paymentStatuses: BookingPaymentFilter[] = [];
  seasonalBookings: AgreementBookingFilter[] = [];
  idAffiliatedHotels: string[] = [];
  idGroups: string[] = [];
  expiringPeriods: ExpiringFilter[] = [];
  onlineChannels: OnlineFilter[] = [];
  voucherBookings: AgreementBookingFilter[] = [];
  reservationKinds: ReservationKind[] = [];
}
