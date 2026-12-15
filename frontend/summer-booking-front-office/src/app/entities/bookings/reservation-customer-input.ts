export class ReservationCustomerInput {
  customerId: string | null = null;
  fullName: string | null = null;
  email: string | null = null;
  phoneCountryCode: string | null = null;
  phone: string | null = null;
  isGeneric = false;
}
