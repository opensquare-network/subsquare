import BigNumber from "bignumber.js";

// Accounts follow the subscription key order, including missing and empty slots.
export function getAssetsWithBalances(
  metadata,
  accounts,
  { transferableField = "transferrable", frozenBalance = "0" } = {},
) {
  if (!metadata || !accounts) return [];

  const rows = [];
  for (const [index, asset] of metadata.entries()) {
    const account = accounts[index];
    if (!account || account.isNone) continue;

    const value = account.unwrap();
    const balance = value.balance?.toString() || "0";
    if (new BigNumber(balance).isZero()) continue;

    rows.push({
      ...asset,
      balance,
      [transferableField]: value.status?.isFrozen ? frozenBalance : balance,
    });
  }
  return rows;
}
