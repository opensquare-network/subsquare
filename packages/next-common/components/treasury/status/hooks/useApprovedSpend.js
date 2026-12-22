import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";
import useApprovedList from "./useApprovedList";
import useApprovedStatistics from "./useApprovedStatistics";

export default function useApprovedSpend() {
  return useApprovedList("treasury/spends", "index");
}

function getSpendAsset(item) {
  const { assetKind, amount } = item.extracted ?? {};
  // Only the native type uses the chain quote, even for a matching symbol.
  if (assetKind?.type === "native") return { amount, native: true };
  return { amount, decimals: SYMBOL_DECIMALS[assetKind?.symbol] };
}

export function useApprovedSpendStatistics() {
  const query = useApprovedSpend();
  return useApprovedStatistics(query, getSpendAsset);
}
