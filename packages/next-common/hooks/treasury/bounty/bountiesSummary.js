import BigNumber from "bignumber.js";

const statuses = ["Active", "Funded", "Proposed", "Approved"];

export function isBountyAmount(value) {
  if (typeof value === "bigint") return value >= 0n;
  if (typeof value === "string") return /^(\d+|0x[0-9a-f]+)$/i.test(value);
  return Number.isSafeInteger(value) && value >= 0;
}

export function calculateBountiesSummary(balances) {
  const groupedTotal = Object.fromEntries(
    statuses.map((status) => [status, { total: new BigNumber(0), count: 0 }]),
  );
  for (const { state, amount } of balances) {
    if (!statuses.includes(state)) continue;
    if (!isBountyAmount(amount)) throw new Error("Invalid bounty balance");
    const group = groupedTotal[state];
    group.count += 1;
    group.total = group.total.plus(amount);
  }

  // Proposed has its own displayed subtotal but is not committed funding.
  const { Active, Funded, Approved } = groupedTotal;
  const totalBalance = Active.total.plus(Funded.total).plus(Approved.total);
  if (!Approved.count) delete groupedTotal.Approved;
  return { groupedTotal, totalBalance };
}
