import BigNumber from "bignumber.js";
import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";

export function getTreasuryAmount(amount, decimals) {
  if (
    (typeof amount !== "string" &&
      typeof amount !== "bigint" &&
      !Number.isSafeInteger(amount)) ||
    !/^\d+$/.test(amount)
  ) {
    return null;
  }

  const units = new BigNumber(amount);
  if (units.isZero()) return units;
  if (!Number.isInteger(decimals) || decimals < 0) return null;
  return units.shiftedBy(-decimals);
}

export function valueNativeAmount(amount, price) {
  if (amount === null || amount.isZero()) return amount;
  const quote = new BigNumber(price);
  if (!quote.isFinite() || !quote.gt(0)) return null;
  return amount.times(quote);
}

export function getTreasuryValuation(spends, native, price) {
  return sumTreasuryValues(spends, (spend) => {
    const symbol = spend?.symbol || spend?.assetKind?.symbol;
    if (symbol === "USDC" || symbol === "USDT") {
      return getTreasuryAmount(spend.amount, SYMBOL_DECIMALS[symbol]);
    }
    if (!symbol || symbol !== native.symbol) return null;
    return valueNativeAmount(
      getTreasuryAmount(spend.amount, native.decimals),
      price,
    );
  });
}

export function sumTreasuryValues(spends, valueOf) {
  if (!Array.isArray(spends)) {
    return { status: "unavailable", total: null, knownValue: null };
  }

  let knownValue = new BigNumber(0);
  let priced = 0;
  for (const spend of spends) {
    const value = valueOf(spend);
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
