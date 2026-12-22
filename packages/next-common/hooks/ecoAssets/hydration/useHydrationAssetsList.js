import { useMemo } from "react";
import BigNumber from "bignumber.js";
import useAssetsTotal from "./useAssetsTotal";

function compareAssets(a, b) {
  if (a.fiatValue && b.fiatValue) {
    return BigNumber(b.fiatValue).comparedTo(a.fiatValue);
  }
  if (a.fiatValue) return -1;
  if (b.fiatValue) return 1;
  return (a.symbol || "").localeCompare(b.symbol || "");
}

export default function useHydrationAssetsList(address) {
  const { assets, balance, isLoading } = useAssetsTotal(address, {
    tokensOnly: true,
  });
  const sorted = useMemo(() => [...assets].sort(compareAssets), [assets]);
  return { assets: sorted, balance, isLoading };
}
