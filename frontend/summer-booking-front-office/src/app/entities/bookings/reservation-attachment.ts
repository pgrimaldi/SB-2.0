/** A file attached to a booking. */
export class ReservationAttachment {
  id: string | null = null;
  fileName: string | null = null;
  /** To download the file, for a few minutes; null once the file is deleted, at the end of its year. */
  url: string | null = null;
}
