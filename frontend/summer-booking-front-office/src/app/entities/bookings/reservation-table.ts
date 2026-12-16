export class ReservationTable {
  id: string | null = null;
  tableServiceId: string | null = null;
  name: string | null = null;
  date: string | null = null;
  slotStart: string | null = null;
  slotEnd: string | null = null;
  covers: number | null = null;
  tableSeats: number[] = [];
  depositDue: number | null = null;
}
