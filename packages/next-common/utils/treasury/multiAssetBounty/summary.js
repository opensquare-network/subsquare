import BigNumber from "bignumber.js";
import { groupBy } from "lodash-es";
import { getAssetInfoFromAssetKind } from "./assetKind";

function isValidAmount(value) {
  return (
    (typeof value === "string" ||
      typeof value === "bigint" ||
      Number.isSafeInteger(value)) &&
    /^\d+$/.test(value)
  );
}

function summarizeGroup(bounties, chainDecimals, chainSymbol) {
  const count = bounties.length;
  const assets = new Map();
  for (const bounty of bounties) {
    const { assetKind, value } = bounty.onchainData ?? {};
    if (!isValidAmount(value)) return { count, assets: null };

    const { symbol, decimals } = getAssetInfoFromAssetKind(
      assetKind,
      chainDecimals,
      chainSymbol,
    );
    const total = new BigNumber(value).plus(assets.get(symbol)?.total ?? 0);
    assets.set(symbol, { symbol, decimals, total });
  }
  return { count, assets: Array.from(assets.values()) };
}

export function calculateMultiAssetBountiesSummary(
  bounties,
  chainDecimals,
  chainSymbol,
) {
  const { Created = [], Funded = [], Active = [] } = groupBy(bounties, "state");
  // Preserve first appearance within Created before adding Funded-only assets.
  return {
    approved: summarizeGroup(
      [...Created, ...Funded],
      chainDecimals,
      chainSymbol,
    ),
    active: summarizeGroup(Active, chainDecimals, chainSymbol),
  };
}
