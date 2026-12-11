import { ComboboxItem } from '../combobox/combobox-item';

export enum BookingTypologyFilter {
  Daily = 'daily',
  MultiDay = 'multi_day',
  SevenDays = 'seven_days',
  FourteenDays = 'fourteen_days',
  Monthly = 'monthly',
  Seasonal = 'seasonal',
}

export enum AgreementBookingFilter {
  Yes = 'yes',
  No = 'no',
}

export enum PaymentStatusFilter {
  Unpaid = 'unpaid',
  Paid = 'paid',
  Partial = 'partial',
}

export class ExistingBookingFilters {
  bookingTypologies: BookingTypologyFilter[] = [];
  agreementBookings: AgreementBookingFilter[] = [];
  affiliatedHotels: ComboboxItem[] = [];
  paymentStatuses: PaymentStatusFilter[] = [];
}
