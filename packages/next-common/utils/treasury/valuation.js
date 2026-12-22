import BigNumber from "bignumber.js";
import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";

function valueSpend(spend, native, price) {
  const amount = spend?.amount;
  if (
    (typeof amount !== "string" &&
      typeof amount !== "bigint" &&
      !Number.isSafeInteger(amount)) ||
    !/^\d+$/.test(amount)
  ) {
    return null;
  }

  const units = new BigNumber(amount);
  const symbol = spend.symbol || spend.assetKind?.symbol;
  if (symbol === "USDC" || symbol === "USDT") {
    return units.shiftedBy(-SYMBOL_DECIMALS[symbol]);
  }
  if (!symbol || symbol !== native.symbol) return null;
  if (units.isZero()) return units;
  if (!Number.isInteger(native.decimals) || native.decimals < 0) return null;

  const quote = new BigNumber(price);
  if (!quote.isFinite() || !quote.gt(0)) return null;
  return units.shiftedBy(-native.decimals).times(quote);
}

export function getTreasuryValuation(spends, native, price) {
  if (!Array.isArray(spends)) {
    return { status: "unavailable", total: null, knownValue: null };
  }

  let knownValue = new BigNumber(0);
  let priced = 0;
  for (const spend of spends) {
    const value = valueSpend(spend, native, price);
    if (value !== null) {
      knownValue = knownValue.plus(value);
      priced++;
    }
  }

  // An empty set is a confirmed zero. Only complete valuations have a total.
  if (priced === spends.length) {
    return { status: "complete", total: knownValue, knownValue };
  }
  if (priced === 0) {
    return { status: "unavailable", total: null, knownValue: null };
  }
  return { status: "partial", total: null, knownValue };
}
