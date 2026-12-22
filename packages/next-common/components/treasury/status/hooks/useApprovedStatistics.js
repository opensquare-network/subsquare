import { useMemo } from "react";
import { useChainSettings } from "next-common/context/chain";
import { useFiatPriceSnapshot } from "next-common/hooks/useFiatPrice";
import {
  getTreasuryAmount,
  sumTreasuryValues,
  valueNativeAmount,
} from "next-common/utils/treasury/valuation";

// Approved spends may contain a hex-encoded balance (e.g. Kusama spend 26).
function normalizeAmount(amount) {
  if (typeof amount === "string" && /^0x[0-9a-f]+$/i.test(amount)) {
    return BigInt(amount);
  }
  return amount;
}

export default function useApprovedStatistics(query, getAsset) {
  const { result, loading, failed, retry } = query;
  const { decimals } = useChainSettings();
  const { price, loading: priceLoading } = useFiatPriceSnapshot();

  const { valuation, awaitingPrice } = useMemo(() => {
    let awaitingPrice = false;
    const valuation = sumTreasuryValues(result?.items, (item) => {
      const asset = getAsset(item);
      const amount = normalizeAmount(asset.amount);
      if (!asset.native) {
        if (!Number.isInteger(asset.decimals)) return null;
        return getTreasuryAmount(amount, asset.decimals);
      }

      const nativeAmount = getTreasuryAmount(amount, decimals);
      const value = valueNativeAmount(nativeAmount, price);
      if (priceLoading && nativeAmount !== null && value === null) {
        awaitingPrice = true;
      }
      return value;
    });
    return { valuation, awaitingPrice };
  }, [result, getAsset, decimals, price, priceLoading]);

  return {
    total: result?.total,
    totalAmount: valuation.total,
    valuation,
    loading,
    awaitingPrice,
    failed,
    retry,
  };
}
