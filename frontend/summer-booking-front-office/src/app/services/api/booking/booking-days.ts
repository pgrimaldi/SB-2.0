/** The backend's days (`2027-07-15`) as the app keeps them, at UTC midnight. */
export function utcMidnightOf(date: string | null | undefined): string | null {
  return date ? `${dayOf(date)}T00:00:00.000Z` : null;
}

export function dayOf(date: string): string {
  return date.slice(0, 10);
}

/** The backend's times (`14:00:00`) without the seconds. */
export function timeOf(time: string | null | undefined): string | null {
  return time ? time.slice(0, 5) : null;
}
