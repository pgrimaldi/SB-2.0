/** What was paid besides the deposits: less than nothing when more was given back. */
export function otherPaymentsOf(paid: number | null, deposit: number | null): number {
  return paid === null ? 0 : Math.round((paid - (deposit ?? 0)) * 100) / 100;
}
