/** The price of the package alone: the one of a spot has its additionals in it. */
export function packageAmountOf({
  amount,
  additionals,
}: {
  amount: number | null;
  additionals: readonly { amount: number | null }[];
}): number | null {
  return amount === null
    ? null
    : additionals.reduce(
        (cents, additional) => cents - Math.round((additional.amount ?? 0) * 100),
        Math.round(amount * 100),
      ) / 100;
}
